"""
Step 4 (Network-only, stdlib-only, Wikimedia-policy-compliant polite batching):
Download remaining native Swedish & Ukrainian words (including час and complex cluster words)
plus isolated IPA phoneme recordings from Wikimedia Commons under open CC licenses.
Reuses cached files in assets/audio_raw/ and paces downloads cleanly to prevent HTTP 429.
"""
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "audio_raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)
RAW_MANIFEST = RAW_DIR / "raw_manifest.json"

HEADERS = {
    "User-Agent": "ArticuLab/1.0 (https://github.com/articulab; phonetics educational portfolio) Python-urllib/3"
}

WORD_TARGETS = [
    # Core Swedish (already cached)
    {"id": "sv_sj", "lang": "sv", "word": "sju", "prefix": "Sv", "ll_q": "Q9027"},
    {"id": "sv_tj", "lang": "sv", "word": "tjugo", "prefix": "Sv", "ll_q": "Q9027"},
    {"id": "sv_retro_s", "lang": "sv", "word": "fors", "prefix": "Sv", "ll_q": "Q9027"},
    {"id": "sv_retro_t", "lang": "sv", "word": "karta", "prefix": "Sv", "ll_q": "Q9027"},
    {"id": "sv_y", "lang": "sv", "word": "ny", "prefix": "Sv", "ll_q": "Q9027"},
    {"id": "sv_ubar", "lang": "sv", "word": "nu", "prefix": "Sv", "ll_q": "Q9027"},
    {"id": "sv_i", "lang": "sv", "word": "ni", "prefix": "Sv", "ll_q": "Q9027"},
    # Complex cluster Swedish words
    {"id": "seq_sv_stjarna", "lang": "sv", "word": "stjärna", "prefix": "Sv", "ll_q": "Q9027"},
    {"id": "seq_sv_skjuta", "lang": "sv", "word": "skjuta", "prefix": "Sv", "ll_q": "Q9027"},
    # Core Ukrainian (7 cached + час new)
    {"id": "uk_t_hard", "lang": "uk", "word": "там", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "uk_t_soft", "lang": "uk", "word": "тінь", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "uk_n_soft", "lang": "uk", "word": "ніч", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "uk_h", "lang": "uk", "word": "гора", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "uk_g", "lang": "uk", "word": "ґанок", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "uk_x", "lang": "uk", "word": "хата", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "uk_y_vowel", "lang": "uk", "word": "син", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "uk_ch", "lang": "uk", "word": "час", "prefix": "Uk", "ll_q": "Q8798"},
    # Complex cluster Ukrainian words
    {"id": "seq_uk_shchastya", "lang": "uk", "word": "щастя", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "seq_uk_bdzhola", "lang": "uk", "word": "бджола", "prefix": "Uk", "ll_q": "Q8798"},
    {"id": "seq_uk_zdorovya", "lang": "uk", "word": "здоров'я", "prefix": "Uk", "ll_q": "Q8798"},
]

# Isolated IPA phoneme recordings (shared across matching Swedish/Ukrainian phonemes in manifest)
IPA_PHONEME_CANDIDATES = {
    "sv_sj": ["File:Voiceless dorso-palatal velar fricative.ogg", "File:Sj-ljudet.ogg"],
    "sv_tj": ["File:Voiceless alveolo-palatal sibilant.ogg"],
    "sv_retro_s": ["File:Voiceless retroflex sibilant.ogg"],
    "sv_retro_t": ["File:Voiceless retroflex stop.oga", "File:Voiceless retroflex plosive.ogg"],
    "sv_retro_n": ["File:Retroflex nasal.ogg"],
    "sv_y": ["File:Close front rounded vowel.ogg"],
    "sv_ubar": ["File:Close central rounded vowel.ogg"],
    "sv_u": ["File:Close back rounded vowel.ogg"],
    "sv_i": ["File:Close front unrounded vowel.ogg"],
    "sv_oe_long": ["File:Close-mid front rounded vowel.ogg"],
    "sv_ng": ["File:Velar nasal.ogg"],
    "sv_n": ["File:Alveolar nasal.ogg"],
    "sv_r": ["File:Alveolar trill.ogg"],
    "uk_t_hard": ["File:Voiceless alveolar plosive.ogg"],
    "uk_h": ["File:Voiced glottal fricative.ogg"],
    "uk_g": ["File:Voiced velar plosive 02.ogg", "File:Voiced velar plosive.ogg"],
    "uk_x": ["File:Voiceless velar fricative.ogg"],
    "uk_y_vowel": ["File:Near-close near-front unrounded vowel.ogg"],
    "uk_ch": ["File:Voiceless palato-alveolar affricate.ogg"],
    "uk_dzh": ["File:Voiced palato-alveolar affricate.ogg"],
    "uk_sh": ["File:Voiceless palato-alveolar sibilant.ogg"],
    "uk_v": ["File:Labiodental approximant.ogg"],
}


def urlopen_polite(url: str, timeout: int = 25, retries: int = 4) -> bytes:
    delay = 3.5
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                print(f"    [429 backoff {delay:.1f}s]", flush=True)
                time.sleep(delay)
                delay *= 2.0
                continue
            raise


def api_get(params: dict) -> dict:
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    return json.loads(urlopen_polite(url).decode("utf-8"))


def strip_html(s: str) -> str:
    return re.sub(r"<[^>]+>", "", s or "").strip()


def batch_file_info(titles: list[str]) -> dict[str, dict]:
    found = {}
    for start in range(0, len(titles), 40):
        chunk = titles[start : start + 40]
        data = api_get({
            "action": "query",
            "titles": "|".join(chunk),
            "prop": "imageinfo",
            "iiprop": "url|extmetadata|mime|size",
            "format": "json",
        })
        for p in data.get("query", {}).get("pages", {}).values():
            if "missing" in p or "imageinfo" not in p:
                continue
            info = p["imageinfo"][0]
            meta = info.get("extmetadata", {})
            found[p["title"]] = {
                "title": p["title"],
                "url": info["url"],
                "pageUrl": info.get("descriptionurl", ""),
                "mime": info.get("mime", ""),
                "artist": strip_html(meta.get("Artist", {}).get("value", "Wikimedia contributor")),
                "license": strip_html(meta.get("LicenseShortName", {}).get("value", "CC BY-SA")),
                "licenseUrl": strip_html(meta.get("LicenseUrl", {}).get("value", "")),
            }
        time.sleep(1.0)
    return found


def search_ll_fallback(word: str, ll_q: str) -> dict | None:
    res = api_get({
        "action": "query",
        "list": "search",
        "srnamespace": 6,
        "srlimit": 8,
        "srsearch": f'intitle:"LL-{ll_q}" intitle:"{word}"',
        "format": "json",
    })
    time.sleep(1.0)
    hits = res.get("query", {}).get("search", [])
    pat = re.compile(rf"[-_ ]{re.escape(word)}\.(wav|ogg|oga|flac)$", re.IGNORECASE)
    matched = [h["title"] for h in hits if pat.search(h["title"])]
    if not matched:
        return None
    infos = batch_file_info(matched[:3])
    return list(infos.values())[0] if infos else None


def main():
    raw = {"words": {}, "phonemes": {}}

    word_titles = []
    for item in WORD_TARGETS:
        word_titles.append(f"File:{item['prefix']}-{item['word']}.ogg")
        word_titles.append(f"File:{item['prefix']}-{item['word']}.wav")
    ipa_titles = [t for lst in IPA_PHONEME_CANDIDATES.values() for t in lst]

    print("Batch querying Wikimedia Commons metadata...", flush=True)
    info_map = batch_file_info(word_titles + ipa_titles)
    print(f"Found {len(info_map)} direct matches in batch metadata.", flush=True)

    print("\n=== 1. Native Word Recordings (Core + Complex Clusters) ===", flush=True)
    for item in WORD_TARGETS:
        pid = item["id"]
        word = item["word"]
        info = info_map.get(f"File:{item['prefix']}-{word}.ogg") or info_map.get(f"File:{item['prefix']}-{word}.wav")
        if not info:
            try:
                info = search_ll_fallback(word, item["ll_q"])
            except Exception as exc:
                print(f"  [ERR]  {pid} ({word}): {exc}", flush=True)
                continue
        if not info:
            print(f"  [MISS] {pid} ({word})", flush=True)
            continue

        ext = os.path.splitext(info["title"])[1] or ".ogg"
        raw_path = RAW_DIR / f"word_{pid}{ext}"
        if raw_path.exists() and raw_path.stat().st_size > 1000:
            tag = "CACHE"
        else:
            try:
                raw_path.write_bytes(urlopen_polite(info["url"]))
                time.sleep(2.6)
                tag = "DL"
            except Exception as exc:
                print(f"  [ERR]  {pid} ({word}): {exc}", flush=True)
                continue

        raw["words"][pid] = {
            "word": word,
            "lang": item["lang"],
            "rawFile": str(raw_path),
            "sourceTitle": info["title"],
            "sourcePage": info["pageUrl"],
            "artist": info["artist"],
            "license": info["license"],
            "licenseUrl": info["licenseUrl"],
        }
        print(f"  [{tag:5s}] {pid:18s} ({word:8s}) -> {info['title']} ({info['license']})", flush=True)

    print("\n=== 2. Isolated IPA Phoneme Recordings ===", flush=True)
    for pid, candidates in IPA_PHONEME_CANDIDATES.items():
        info = next((info_map[c] for c in candidates if c in info_map), None)
        if not info:
            print(f"  [MISS] ipa {pid}", flush=True)
            continue
        ext = os.path.splitext(info["title"])[1] or ".ogg"
        raw_path = RAW_DIR / f"ipa_{pid}{ext}"
        if raw_path.exists() and raw_path.stat().st_size > 1000:
            tag = "CACHE"
        else:
            try:
                raw_path.write_bytes(urlopen_polite(info["url"]))
                time.sleep(2.6)
                tag = "DL"
            except Exception as exc:
                print(f"  [ERR]  ipa {pid}: {exc}", flush=True)
                continue

        raw["phonemes"][pid] = {
            "rawFile": str(raw_path),
            "sourceTitle": info["title"],
            "sourcePage": info["pageUrl"],
            "artist": info["artist"],
            "license": info["license"],
            "licenseUrl": info["licenseUrl"],
        }
        print(f"  [{tag:5s}] ipa {pid:14s} -> {info['title']} ({info['license']})", flush=True)

    RAW_MANIFEST.write_text(json.dumps(raw, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"\nSaved raw manifest: {RAW_MANIFEST} (words={len(raw['words'])}, phonemes={len(raw['phonemes'])})",
        flush=True,
    )


if __name__ == "__main__":
    main()
