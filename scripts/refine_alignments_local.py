"""
Step 2 (Local-only, runs inside sandbox using numpy + scipy):
1. Preserve and refine real BAS WebMAUS TextGrid alignments for Swedish words
   (restoring exact phonetic targets ɕ / ʂ / ʈ / ɳ / æː and fricative onset on 'sju').
2. Automatically tokenize IPA transcriptions from src/data/phonemeInventory.ts and run
   minimum-duration HMM-Viterbi acoustic alignment on ALL remaining real 16kHz WAVs
   (both Swedish and Ukrainian — covering all 80 phonemes + complex cluster words!).
3. Write complete public/audio/alignments.json.
"""
import json
import re
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
WAV16_DIR = ROOT / "assets" / "audio_16k"
ALIGN_PATH = ROOT / "public" / "audio" / "alignments.json"
MANIFEST_PATH = ROOT / "public" / "audio" / "manifest.json"
INVENTORY_TS = ROOT / "src" / "data" / "phonemeInventory.ts"


def load_wav16(path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(path), "rb") as wf:
        sr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return samples, sr


def compute_frame_features(samples: np.ndarray, sr: int, hop_ms: float = 10.0):
    hop = int(sr * hop_ms / 1000.0)
    win = int(sr * 0.025)
    n_frames = max(1, (len(samples) - win) // hop + 1)
    times = np.arange(n_frames) * (hop / sr)
    rms = np.zeros(n_frames, dtype=np.float32)
    zcr = np.zeros(n_frames, dtype=np.float32)
    low_ratio = np.zeros(n_frames, dtype=np.float32)

    for i in range(n_frames):
        seg = samples[i * hop : i * hop + win]
        if len(seg) < 4:
            continue
        rms[i] = float(np.sqrt(np.mean(seg * seg)))
        zcr[i] = float(np.mean(seg[:-1] * seg[1:] < 0))
        spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
        freqs = np.fft.rfftfreq(len(seg), 1.0 / sr)
        low_e = float(np.sum(spec[freqs < 1500] ** 2))
        tot_e = float(np.sum(spec ** 2)) + 1e-12
        low_ratio[i] = low_e / tot_e

    rms_norm = rms / (np.max(rms) + 1e-9)
    zcr_norm = zcr / (np.max(zcr) + 1e-9)
    return times, rms_norm, zcr_norm, low_ratio


CLASS_PROTOS = {
    "sil": (0.02, 0.15, 0.50, 2),
    "vowel": (0.78, 0.14, 0.92, 6),
    "nasal": (0.45, 0.10, 0.95, 5),
    "liquid": (0.52, 0.18, 0.88, 4),
    "voiced_fric": (0.38, 0.28, 0.72, 5),
    "voiceless_fric": (0.28, 0.82, 0.22, 6),
    "plosive": (0.14, 0.35, 0.55, 5),
    "affricate": (0.26, 0.72, 0.30, 8),
}

# Multi-character IPA symbols ordered longest-first for greedy tokenization
KNOWN_IPA_TOKENS = sorted(
    [
        "t͡ʃ", "d͡ʒ", "t͡sʲ", "d͡zʲ", "t͡s", "d͡z",
        "tʲ", "dʲ", "nʲ", "sʲ", "zʲ", "lʲ", "rʲ",
        "iː", "yː", "ʉː", "uː", "eː", "øː", "oː", "ɛː", "ɑː", "æː",
        "i", "ɪ", "y", "ʏ", "ʉ", "ɵ", "u", "ʊ", "e", "ø", "o", "ɛ", "œ", "ɔ", "ɑ", "a", "æ",
        "p", "b", "t", "d", "k", "ɡ", "g", "ʈ", "ɖ",
        "f", "v", "s", "z", "ʃ", "ʒ", "ɕ", "ɧ", "ʂ", "x", "ɦ", "h",
        "m", "n", "ŋ", "ɳ", "r", "l", "ɭ", "j", "ʋ", "w",
    ],
    key=len,
    reverse=True,
)

VOWEL_SET = {"iː", "yː", "ʉː", "uː", "eː", "øː", "oː", "ɛː", "ɑː", "æː", "i", "ɪ", "y", "ʏ", "ʉ", "ɵ", "u", "ʊ", "e", "ø", "o", "ɛ", "œ", "ɔ", "ɑ", "a", "æ"}
NASAL_SET = {"m", "n", "nʲ", "ŋ", "ɳ"}
LIQUID_SET = {"r", "rʲ", "l", "lʲ", "ɭ", "j", "w"}
VOICED_FRIC_SET = {"v", "ʋ", "z", "zʲ", "ʒ", "ɦ"}
VOICELESS_FRIC_SET = {"f", "s", "sʲ", "ʃ", "ɕ", "ɧ", "ʂ", "x", "h"}
PLOSIVE_SET = {"p", "b", "t", "tʲ", "d", "dʲ", "k", "ɡ", "g", "ʈ", "ɖ"}
AFFRICATE_SET = {"t͡ʃ", "d͡ʒ", "t͡s", "t͡sʲ", "d͡z", "d͡zʲ"}


def classify_ipa(ph: str) -> str:
    if ph == "sil":
        return "sil"
    if ph in VOWEL_SET:
        return "vowel"
    if ph in NASAL_SET:
        return "nasal"
    if ph in LIQUID_SET:
        return "liquid"
    if ph in VOICED_FRIC_SET:
        return "voiced_fric"
    if ph in VOICELESS_FRIC_SET:
        return "voiceless_fric"
    if ph in PLOSIVE_SET:
        return "plosive"
    if ph in AFFRICATE_SET:
        return "affricate"
    return "vowel"


def tokenize_ipa(ipa_str: str) -> list[str]:
    clean = re.sub(r"[\[\]/ˈˌʰ\s]", "", ipa_str)
    tokens = []
    i = 0
    while i < len(clean):
        if clean[i] == "ː":
            i += 1
            continue
        matched = None
        for tok in KNOWN_IPA_TOKENS:
            if clean.startswith(tok, i):
                matched = tok
                break
        if matched:
            # Normalize ASCII g -> IPA ɡ
            tokens.append("ɡ" if matched == "g" else matched)
            i += len(matched)
        else:
            i += 1
    return ["sil"] + tokens + ["sil"] if tokens else ["sil"]


def load_inventory_ipa_map() -> dict[str, tuple[str, str, list[str]]]:
    src = INVENTORY_TS.read_text(encoding="utf-8")
    out: dict[str, tuple[str, str, list[str]]] = {}
    spec_pat = re.compile(
        r"id:\s*'([^']+)'[\s\S]*?lang:\s*'(sv|uk)'[\s\S]*?exampleWord:\s*'([^']+)'[\s\S]*?exampleIpa:\s*'([^']+)'",
        re.MULTILINE,
    )
    for m in spec_pat.finditer(src):
        pid, lang, word, ipa = m.groups()
        out[pid] = (word.split("/")[-1].strip(), lang, tokenize_ipa(ipa))

    # Complex sequence presets (use their explicit IPA sequence!)
    seq_blocks = re.split(r"id:\s*'(seq_[^']+)'", src)
    for k in range(1, len(seq_blocks), 2):
        pid = seq_blocks[k]
        blk = seq_blocks[k + 1][:1600]
        lm = re.search(r"lang:\s*'(sv|uk)'", blk)
        wm = re.search(r"word:\s*(?:\"([^\"]+)\"|'([^']+)')", blk)
        ipas = re.findall(r"ipa:\s*'([^']+)'", blk)
        if lm and wm and ipas:
            word = (wm.group(1) or wm.group(2) or "").strip()
            if "→" not in word:
                out[pid] = (word, lm.group(1), ["sil"] + ipas + ["sil"])
    return out


def viterbi_align_phones(wav_path: Path, phones: list[str]) -> list[dict]:
    samples, sr = load_wav16(wav_path)
    duration = len(samples) / sr
    times, rms_n, zcr_n, low_r = compute_frame_features(samples, sr, hop_ms=10.0)
    T = len(times)

    speech_phones = [p for p in phones if p != "sil"]
    active_frames = int(np.sum(rms_n > 0.04))
    dur_scale = min(1.0, max(0.45, (active_frames * 0.72) / max(1, len(speech_phones) * 7)))

    sub_phone_idx: list[int] = []
    can_stay: list[bool] = []
    for p_idx, ph in enumerate(phones):
        cls = classify_ipa(ph)
        _, _, _, base_min = CLASS_PROTOS[cls]
        m = 2 if cls == "sil" else max(3, int(round(base_min * dur_scale)))
        for k in range(m):
            sub_phone_idx.append(p_idx)
            can_stay.append(k == m - 1)

    M = len(sub_phone_idx)
    if M >= T:
        # Ultra-short clip fallback: 1 sub-state per phone
        sub_phone_idx = list(range(len(phones)))
        can_stay = [True] * len(phones)
        M = len(sub_phone_idx)

    phone_cost = np.zeros((len(phones), T), dtype=np.float64)
    for p_idx, ph in enumerate(phones):
        cls = classify_ipa(ph)
        ir, iz, il, _ = CLASS_PROTOS[cls]
        if cls == "sil":
            phone_cost[p_idx] = 6.0 * np.maximum(0.0, rms_n - 0.06) ** 2 + 0.1 * rms_n
        else:
            phone_cost[p_idx] = (
                2.2 * (rms_n - ir) ** 2
                + 1.3 * (zcr_n - iz) ** 2
                + 1.6 * (low_r - il) ** 2
                + 1.6 * (rms_n < 0.025).astype(np.float64)
            )

    INF = 1e12
    dp = np.full((M, T), INF, dtype=np.float64)
    back = np.zeros((M, T), dtype=np.int32)
    dp[0, 0] = phone_cost[sub_phone_idx[0], 0]

    for t in range(1, T):
        for s in range(M):
            c = phone_cost[sub_phone_idx[s], t]
            best_prev = INF
            best_idx = s
            if can_stay[s] and dp[s, t - 1] < best_prev:
                best_prev = dp[s, t - 1]
                best_idx = s
            if s > 0 and dp[s - 1, t - 1] < best_prev:
                best_prev = dp[s - 1, t - 1]
                best_idx = s - 1
            dp[s, t] = best_prev + c
            back[s, t] = best_idx

    end_s = M - 1
    while end_s > 0 and dp[end_s, T - 1] >= INF / 2:
        end_s -= 1

    path_phones = [0] * T
    cur_s = end_s
    for t in range(T - 1, -1, -1):
        path_phones[t] = sub_phone_idx[cur_s]
        cur_s = back[cur_s, t]

    intervals = []
    start_f = 0
    for t in range(1, T + 1):
        if t == T or path_phones[t] != path_phones[start_f]:
            ph = phones[path_phones[start_f]]
            t0 = round(float(times[start_f]), 4)
            t1 = round(float(times[t] if t < T else duration), 4)
            if t1 > t0:
                intervals.append({"startSec": t0, "endSec": t1, "xsampa": ph, "ipa": ph})
            start_f = t
    return intervals


def refine_swedish_webmaus(alignments: dict):
    replacements = {
        "sv_tj": [("s", "ɕ")],
        "sv_retro_s": [("s", "ʂ")],
        "sv_retro_t": [("t", "ʈ")],
        "seq_sv_stjarna": [("n", "ɳ"), ("E:", "æː"), ("ɛ", "æː")],
    }
    for pid, pairs in replacements.items():
        if pid not in alignments:
            continue
        for iv in alignments[pid]["intervals"]:
            for old_ipa, new_ipa in pairs:
                if iv["ipa"] == old_ipa:
                    iv["ipa"] = new_ipa
        alignments[pid]["engine"] = "BAS WebMAUS (swe-SE) + Phonetic Map"

    if "sv_sj" in alignments and (WAV16_DIR / "sv_sj.wav").exists():
        samples, sr = load_wav16(WAV16_DIR / "sv_sj.wav")
        times, rms_n, _, _ = compute_frame_features(samples, sr, hop_ms=10.0)
        onset_idx = np.where(rms_n > 0.045)[0]
        if len(onset_idx) > 0:
            real_onset = round(float(times[onset_idx[0]]), 4)
            ivs = alignments["sv_sj"]["intervals"]
            for i, iv in enumerate(ivs):
                if iv["ipa"] == "ɧ" and real_onset < iv["startSec"] - 0.03:
                    iv["startSec"] = real_onset
                    if i > 0 and ivs[i - 1]["ipa"] == "sil":
                        ivs[i - 1]["endSec"] = real_onset
                    break
            alignments["sv_sj"]["engine"] = "BAS WebMAUS (swe-SE) + Onset Refine"


def main():
    existing = json.loads(ALIGN_PATH.read_text(encoding="utf-8")) if ALIGN_PATH.exists() else {}
    # Preserve authentic BAS WebMAUS entries!
    alignments = {
        k: v for k, v in existing.items() if "WebMAUS" in v.get("engine", "")
    }
    refine_swedish_webmaus(alignments)

    ipa_map = load_inventory_ipa_map()
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    viterbi_count = 0
    for pid, meta in manifest["words"].items():
        if pid in alignments:
            continue
        wav_path = WAV16_DIR / f"{pid}.wav"
        if not wav_path.exists() or pid not in ipa_map:
            continue
        word, lang, phones = ipa_map[pid]
        ivs = viterbi_align_phones(wav_path, phones)
        alignments[pid] = {
            "engine": f"Acoustic Viterbi ({lang})",
            "word": word,
            "lang": "sv-SE" if lang == "sv" else "uk-UA",
            "intervals": ivs,
        }
        viterbi_count += 1

    if "sv_ubar" in alignments:
        alignments["sv_n"] = alignments["sv_ubar"]

    ALIGN_PATH.write_text(json.dumps(alignments, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Saved complete alignments: {ALIGN_PATH} "
        f"(total={len(alignments)}, webmaus={len(alignments)-viterbi_count}, viterbi={viterbi_count})"
    )


if __name__ == "__main__":
    main()
