"""
Procure native Ukrainian & Swedish word recordings (Lingua Libre / Wiktionary)
and isolated IPA phoneme recordings from Wikimedia Commons under open CC licenses.
Uses PyAV (av) + numpy + scipy to normalize audio and export:
  1. public/audio/words/<id>.wav    (browser-safe PCM / normalized for Web Audio API)
  2. public/audio/phonemes/<id>.wav (isolated IPA phoneme audio)
  3. assets/audio_16k/<id>.wav      (16kHz mono PCM for BAS WebMAUS forced alignment)
  4. public/audio/manifest.json     (full CC attribution & speaker metadata)
"""
import json
import os
import re
import urllib.parse
import urllib.request
import wave
from pathlib import Path

import av
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "audio_raw"
WAV16_DIR = ROOT / "assets" / "audio_16k"
PUB_WORDS = ROOT / "public" / "audio" / "words"
PUB_PHONEMES = ROOT / "public" / "audio" / "phonemes"
MANIFEST_PATH = ROOT / "public" / "audio" / "manifest.json"

for d in (RAW_DIR, WAV16_DIR, PUB_WORDS, PUB_PHONEMES):
    d.mkdir(parents=True, exist_ok=True)

HEADERS = {"User-Agent": "ArticuLabResearch/1.0 (https://github.com/articulab)"}

WORD_TARGETS = [
    # Swedish
    {"id": "sv_sj", "lang": "sv", "word": "sju", "ll_q": "Q9027", "prefix": "Sv"},
    {"id": "sv_tj", "lang": "sv", "word": "tjugo", "ll_q": "Q9027", "prefix": "Sv"},
    {"id": "sv_retro_s", "lang": "sv", "word": "fors", "ll_q": "Q9027", "prefix": "Sv"},
    {"id": "sv_retro_t", "lang": "sv", "word": "karta", "ll_q": "Q9027", "prefix": "Sv"},
    {"id": "sv_y", "lang": "sv", "word": "ny", "ll_q": "Q9027", "prefix": "Sv"},
    {"id": "sv_ubar", "lang": "sv", "word": "nu", "ll_q": "Q9027", "prefix": "Sv"},
    {"id": "sv_i", "lang": "sv", "word": "ni", "ll_q": "Q9027", "prefix": "Sv"},
    # Ukrainian
    {"id": "uk_t_hard", "lang": "uk", "word": "там", "ll_q": "Q8798", "prefix": "Uk"},
    {"id": "uk_t_soft", "lang": "uk", "word": "тінь", "ll_q": "Q8798", "prefix": "Uk"},
    {"id": "uk_n_soft", "lang": "uk", "word": "ніч", "ll_q": "Q8798", "prefix": "Uk"},
    {"id": "uk_h", "lang": "uk", "word": "гора", "ll_q": "Q8798", "prefix": "Uk"},
    {"id": "uk_g", "lang": "uk", "word": "ґанок", "ll_q": "Q8798", "prefix": "Uk"},
    {"id": "uk_x", "lang": "uk", "word": "хата", "ll_q": "Q8798", "prefix": "Uk"},
    {"id": "uk_y_vowel", "lang": "uk", "word": "син", "ll_q": "Q8798", "prefix": "Uk"},
    {"id": "uk_ch", "lang": "uk", "word": "час", "ll_q": "Q8798", "prefix": "Uk"},
]

# Known Wikimedia Commons IPA phoneme recording file titles
IPA_PHONEME_CANDIDATES = {
    "sv_sj": ["File:Voiceless dorso-palatal velar fricative.ogg", "File:Sj-ljudet.ogg"],
    "sv_tj": ["File:Voiceless alveolo-palatal sibilant.ogg"],
    "sv_retro_s": ["File:Voiceless retroflex sibilant.ogg"],
    "sv_retro_t": ["File:Voiceless retroflex stop.oga", "File:Voiceless retroflex plosive.ogg"],
    "sv_y": ["File:Close front rounded vowel.ogg"],
    "sv_ubar": ["File:Close central rounded vowel.ogg"],
    "sv_i": ["File:Close front unrounded vowel.ogg"],
    "sv_n": ["File:Alveolar nasal.ogg"],
    "uk_t_hard": ["File:Voiceless alveolar plosive.ogg"],
    "uk_h": ["File:Voiced glottal fricative.ogg"],
    "uk_g": ["File:Voiced velar plosive 02.ogg", "File:Voiced velar plosive.ogg"],
    "uk_x": ["File:Voiceless velar fricative.ogg"],
    "uk_y_vowel": ["File:Near-close near-front unrounded vowel.ogg"],
    "uk_ch": ["File:Voiceless palato-alveolar affricate.ogg"],
}


def api_get(params: dict) -> dict:
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def strip_html(s: str) -> str:
    return re.sub(r"<[^>]+>", "", s or "").strip()


def fetch_file_info(titles: list[str]) -> list[dict]:
    if not titles:
        return []
    data = api_get({
        "action": "query",
        "titles": "|".join(titles),
        "prop": "imageinfo",
        "iiprop": "url|extmetadata|mime|size",
        "format": "json",
    })
    pages = data.get("query", {}).get("pages", {})
    results = []
    for p in pages.values():
        if "missing" in p or "imageinfo" not in p:
            continue
        info = p["imageinfo"][0]
        meta = info.get("extmetadata", {})
        results.append({
            "title": p["title"],
            "url": info["url"],
            "pageUrl": info.get("descriptionurl", ""),
            "mime": info.get("mime", ""),
            "artist": strip_html(meta.get("Artist", {}).get("value", "Wikimedia contributor")),
            "license": strip_html(meta.get("LicenseShortName", {}).get("value", "CC BY-SA")),
            "licenseUrl": strip_html(meta.get("LicenseUrl", {}).get("value", "")),
        })
    return results


def search_word_audio(word: str, ll_q: str, prefix: str) -> dict | None:
    # 1. Exact Wiktionary-style filenames first (fast & exact)
    exact_candidates = [
        f"File:{prefix}-{word}.ogg",
        f"File:{prefix}-{word}.wav",
        f"File:{prefix}-{word}.oga",
        f"File:{prefix.lower()}-{word}.ogg",
    ]
    found = fetch_file_info(exact_candidates)
    if found:
        return found[0]

    # 2. Search Wikimedia Commons File namespace for Lingua Libre recordings: LL-Q9027 (swe)-...-sju.wav
    queries = [
        f'intitle:"LL-{ll_q}" intitle:"-{word}."',
        f'intitle:"{prefix}-{word}"',
        f'intitle:"LL-{ll_q}" "{word}"',
    ]
    for q in queries:
        res = api_get({
            "action": "query",
            "list": "search",
            "srnamespace": 6,
            "srlimit": 10,
            "srsearch": q,
            "format": "json",
        })
        hits = res.get("query", {}).get("search", [])
        # Filter strictly for exact word match at end of filename before extension
        pattern = re.compile(rf"[-_ ]{re.escape(word)}\.(wav|ogg|oga|flac|mp3)$", re.IGNORECASE)
        matched_titles = [h["title"] for h in hits if pattern.search(h["title"])]
        if matched_titles:
            infos = fetch_file_info(matched_titles[:4])
            # Prefer .wav or .ogg
            if infos:
                infos.sort(key=lambda x: (0 if x["title"].lower().endswith(".wav") else 1))
                return infos[0]
    return None


def decode_and_export_wav(raw_path: Path, out_browser_wav: Path, out_16k_wav: Path | None = None) -> dict:
    """Decode any audio (ogg/wav/flac) with PyAV, trim long silence, peak-normalize, compute waveform envelope."""
    container = av.open(str(raw_path))
    stream = container.streams.audio[0]
    resampler = av.audio.resampler.AudioResampler(format="flt", layout="mono", rate=24000)
    chunks = []
    for frame in container.decode(stream):
        for rframe in resampler.resample(frame):
            arr = rframe.to_ndarray()
            chunks.append(arr.reshape(-1))
    container.close()

    samples = np.concatenate(chunks).astype(np.float32) if chunks else np.zeros(2400, dtype=np.float32)

    # Peak normalize to -1.5 dBFS (0.84)
    peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
    if peak > 1e-5:
        samples = samples * (0.84 / peak)

    # Trim excessive leading/trailing silence (>120ms) while keeping clean 60ms breathing room
    abs_s = np.abs(samples)
    above = np.where(abs_s > 0.025)[0]
    if len(above) > 0:
        pad = int(0.07 * 24000)
        start = max(0, int(above[0]) - pad)
        end = min(len(samples), int(above[-1]) + pad)
        if end - start > int(0.15 * 24000):
            samples = samples[start:end]

    duration_sec = round(len(samples) / 24000.0, 3)

    # Export clean 24kHz 16-bit PCM WAV for browser Web Audio API (universal & crystal-clear)
    pcm24 = np.clip(samples * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(out_browser_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(pcm24.tobytes())

    # Optional 16kHz mono PCM WAV for BAS WebMAUS / MFA / SPARC
    if out_16k_wav is not None:
        # Linear resample 24k -> 16k
        n16 = int(round(len(samples) * (16000.0 / 24000.0)))
        x_old = np.linspace(0.0, 1.0, len(samples), endpoint=False)
        x_new = np.linspace(0.0, 1.0, n16, endpoint=False)
        s16 = np.interp(x_new, x_old, samples)
        pcm16 = np.clip(s16 * 32767.0, -32768, 32767).astype(np.int16)
        with wave.open(str(out_16k_wav), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(16000)
            wf.writeframes(pcm16.tobytes())

    # Compute 80-bin normalized RMS waveform envelope for UI visualization
    n_bins = 80
    edges = np.linspace(0, len(samples), n_bins + 1, dtype=int)
    env = []
    for i in range(n_bins):
        seg = samples[edges[i] : max(edges[i] + 1, edges[i + 1])]
        rms = float(np.sqrt(np.mean(seg * seg))) if len(seg) else 0.0
        env.append(rms)
    max_env = max(env) or 1.0
    env_norm = [round(v / max_env, 3) for v in env]

    return {"durationSec": duration_sec, "envelope": env_norm}


def download_file(url: str, dest: Path):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as resp:
        dest.write_bytes(resp.read())


def main():
    manifest = {"words": {}, "phonemes": {}}

    print("=== 1. Procuring Native Word Recordings (Lingua Libre / Wiktionary) ===")
    for item in WORD_TARGETS:
        pid = item["id"]
        word = item["word"]
        info = search_word_audio(word, item["ll_q"], item["prefix"])
        if not info:
            print(f"  [MISS] {pid} ({word})")
            continue
        ext = os.path.splitext(info["title"])[1] or ".ogg"
        raw_path = RAW_DIR / f"word_{pid}{ext}"
        download_file(info["url"], raw_path)
        pub_wav = PUB_WORDS / f"{pid}.wav"
        wav16 = WAV16_DIR / f"{pid}.wav"
        audio_stats = decode_and_export_wav(raw_path, pub_wav, wav16)
        manifest["words"][pid] = {
            "word": word,
            "lang": item["lang"],
            "url": f"./audio/words/{pid}.wav",
            "durationSec": audio_stats["durationSec"],
            "envelope": audio_stats["envelope"],
            "sourceTitle": info["title"],
            "sourcePage": info["pageUrl"],
            "artist": info["artist"],
            "license": info["license"],
            "licenseUrl": info["licenseUrl"],
        }
        print(
            f"  [OK]   {pid:12s} ({word:6s}) -> {audio_stats['durationSec']:.2f}s | "
            f"{info['title']} ({info['license']})"
        )

    print("\n=== 2. Procuring Isolated IPA Phoneme Recordings (Wikimedia Commons) ===")
    for pid, titles in IPA_PHONEME_CANDIDATES.items():
        infos = fetch_file_info(titles)
        if not infos:
            print(f"  [MISS] phoneme {pid}")
            continue
        info = infos[0]
        ext = os.path.splitext(info["title"])[1] or ".ogg"
        raw_path = RAW_DIR / f"ipa_{pid}{ext}"
        download_file(info["url"], raw_path)
        pub_wav = PUB_PHONEMES / f"{pid}.wav"
        audio_stats = decode_and_export_wav(raw_path, pub_wav, None)
        manifest["phonemes"][pid] = {
            "url": f"./audio/phonemes/{pid}.wav",
            "durationSec": audio_stats["durationSec"],
            "envelope": audio_stats["envelope"],
            "sourceTitle": info["title"],
            "sourcePage": info["pageUrl"],
            "artist": info["artist"],
            "license": info["license"],
            "licenseUrl": info["licenseUrl"],
        }
        print(
            f"  [OK]   ipa {pid:12s} -> {audio_stats['durationSec']:.2f}s | "
            f"{info['title']} ({info['license']})"
        )

    # Share Swedish 'nu' audio for sv_n as well if sv_ubar succeeded
    if "sv_ubar" in manifest["words"]:
        manifest["words"]["sv_n"] = {**manifest["words"]["sv_ubar"]}

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSaved manifest: {MANIFEST_PATH} (words={len(manifest['words'])}, phonemes={len(manifest['phonemes'])})")


if __name__ == "__main__":
    main()
