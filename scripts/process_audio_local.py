"""
Step 5b (Local-only, runs inside sandbox using PyAV + numpy):
Normalize downloaded native audio files, trim silence, export:
  - public/audio/words/<id>.wav    (24kHz mono normalized for Web Audio API)
  - public/audio/phonemes/<id>.wav (24kHz mono normalized)
  - assets/audio_16k/<id>.wav      (16kHz mono PCM for BAS WebMAUS / MFA / SPARC)
  - public/audio/manifest.json
"""
import json
import wave
from pathlib import Path

import av
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RAW_MANIFEST = ROOT / "assets" / "audio_raw" / "raw_manifest.json"
WAV16_DIR = ROOT / "assets" / "audio_16k"
PUB_WORDS = ROOT / "public" / "audio" / "words"
PUB_PHONEMES = ROOT / "public" / "audio" / "phonemes"
MANIFEST_PATH = ROOT / "public" / "audio" / "manifest.json"

for d in (WAV16_DIR, PUB_WORDS, PUB_PHONEMES):
    d.mkdir(parents=True, exist_ok=True)


def decode_and_export_wav(raw_path: Path, out_browser_wav: Path, out_16k_wav: Path | None = None) -> dict:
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

    peak = float(np.max(np.abs(samples))) if len(samples) else 0.0
    if peak > 1e-5:
        samples = samples * (0.84 / peak)

    abs_s = np.abs(samples)
    above = np.where(abs_s > 0.025)[0]
    if len(above) > 0:
        pad = int(0.075 * 24000)
        start = max(0, int(above[0]) - pad)
        end = min(len(samples), int(above[-1]) + pad)
        if end - start > int(0.14 * 24000):
            samples = samples[start:end]

    duration_sec = round(len(samples) / 24000.0, 3)

    pcm24 = np.clip(samples * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(out_browser_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(pcm24.tobytes())

    if out_16k_wav is not None:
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


def main():
    raw = json.loads(RAW_MANIFEST.read_text(encoding="utf-8"))
    manifest = {"words": {}, "phonemes": {}}

    for pid, meta in raw["words"].items():
        raw_path = Path(meta["rawFile"])
        pub_wav = PUB_WORDS / f"{pid}.wav"
        wav16 = WAV16_DIR / f"{pid}.wav"
        stats = decode_and_export_wav(raw_path, pub_wav, wav16)
        manifest["words"][pid] = {
            **{k: v for k, v in meta.items() if k != "rawFile"},
            "url": f"./audio/words/{pid}.wav",
            "durationSec": stats["durationSec"],
            "envelope": stats["envelope"],
        }
        print(f"  [WORD] {pid:12s} ({meta['word']:6s}) -> {stats['durationSec']:.2f}s")

    for pid, meta in raw["phonemes"].items():
        raw_path = Path(meta["rawFile"])
        pub_wav = PUB_PHONEMES / f"{pid}.wav"
        stats = decode_and_export_wav(raw_path, pub_wav, None)
        manifest["phonemes"][pid] = {
            **{k: v for k, v in meta.items() if k != "rawFile"},
            "url": f"./audio/phonemes/{pid}.wav",
            "durationSec": stats["durationSec"],
            "envelope": stats["envelope"],
        }
        print(f"  [IPA]  {pid:12s} -> {stats['durationSec']:.2f}s")

    if "sv_ubar" in manifest["words"]:
        manifest["words"]["sv_n"] = {**manifest["words"]["sv_ubar"]}

    # Share isolated IPA recordings across equivalent phoneme IDs in both languages
    ipa_aliases = {
        "uk_i": "sv_i",
        "uk_u": "sv_u",
        "uk_n_hard": "sv_n",
        "uk_r_hard": "sv_r",
        "sv_t": "uk_t_hard",
        "sv_g": "uk_g",
        "sv_i_short": "uk_y_vowel",
    }
    for alias_id, src_id in ipa_aliases.items():
        if src_id in manifest["phonemes"] and alias_id not in manifest["phonemes"]:
            manifest["phonemes"][alias_id] = {**manifest["phonemes"][src_id]}

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nProcessed manifest: {MANIFEST_PATH} (words={len(manifest['words'])}, phonemes={len(manifest['phonemes'])})")


if __name__ == "__main__":
    main()
