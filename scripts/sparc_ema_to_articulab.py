"""
SPARC (UC Berkeley Speech Articulatory Coding) -> ArticuLab Timeline Converter.

Usage (on GPU / Google Colab or local PyTorch environment):
  pip install git+https://github.com/Berkeley-Speech-Group/Speech-Articulatory-Coding.git
  python scripts/sparc_ema_to_articulab.py \
      --wav assets/audio_16k/sv_sj.wav \
      --alignment public/audio/alignments.json \
      --id sv_sj \
      --out public/audio/sparc_sv_sj.json

Why Hybrid (SPARC EMA + Forced Alignment)?
  - SPARC (WavLM-large backbone, 'multi' multilingual checkpoint) extracts
    50Hz (20ms) real human vocal-tract kinematics directly from native audio:
      EMA 12 dims: [TT_x, TT_y, TB_x, TB_y, TD_x, TD_y, UL_x, UL_y, LL_x, LL_y, LI_x, LI_y]
      Source 3 dims: pitch (F0), periodicity (voicing), loudness
  - Limitation of EMA sensors: EMA pellets are glued to tongue/lips/lower incisor,
    so they do NOT directly measure velum (soft palate) opening.
  - Therefore, we fuse SPARC continuous kinematics (tongue tip/dorsum/jaw/lips/voicing)
    with WebMAUS/MFA phoneme intervals (nasal velum opening + manner tags) to produce
    anatomically complete 50Hz ArticuLab JSON frames!
"""
import argparse
import json
from pathlib import Path
import numpy as np


def zscore_to_unit(arr: np.ndarray, lo: float = -2.2, hi: float = 2.2) -> np.ndarray:
    return np.clip((arr - lo) / (hi - lo), 0.0, 1.0)


def convert_sparc_code_to_articulab_frames(
    ema_12: np.ndarray,
    periodicity: np.ndarray,
    fps: float = 50.0,
    phoneme_intervals: list[dict] | None = None,
) -> list[dict]:
    """
    Map normalized 50Hz SPARC EMA matrix [T, 12] + periodicity [T]
    into ArticuLab ArticulatoryState keyframes.

    Standard SPARC / MNGU0 EMA channel order:
      0,1: Tongue Tip (TT x, y)   | +x = anterior (front), +y = superior (up)
      2,3: Tongue Blade (TB x, y)
      4,5: Tongue Dorsum (TD x, y)
      6,7: Upper Lip (UL x, y)
      8,9: Lower Lip (LL x, y)
     10,11: Lower Incisor / Jaw (LI x, y)
    """
    T = ema_12.shape[0]
    tt_x, tt_y = ema_12[:, 0], ema_12[:, 1]
    td_x, td_y = ema_12[:, 4], ema_12[:, 5]
    ul_x, ul_y = ema_12[:, 6], ema_12[:, 7]
    ll_x, ll_y = ema_12[:, 8], ema_12[:, 9]
    li_y = ema_12[:, 11]

    # Convert z-scored EMA coordinates to physiological ArticuLab [0..1] parameters
    jaw_open = 1.0 - zscore_to_unit(li_y, -2.0, 2.0)
    lip_gap = zscore_to_unit(ul_y - ll_y, -1.5, 2.5)
    lip_closure = np.clip(1.0 - lip_gap * 1.4, 0.0, 1.0)
    lip_protrusion = zscore_to_unit((ul_x + ll_x) * 0.5, -1.5, 2.2)
    lip_rounding = np.clip(lip_protrusion * 0.85 + (1.0 - lip_gap) * 0.25, 0.0, 1.0)

    # Tongue Tip place along passive wall P(s): anterior (+x) -> dental (0.06), posterior (-x) -> postalveolar (0.20)
    tip_place = 0.055 + (1.0 - zscore_to_unit(tt_x, -2.0, 2.0)) * 0.145
    tip_constr = zscore_to_unit(tt_y, -1.8, 2.0)

    # Tongue Dorsum place along P(s): anterior (+x) -> palatal (0.30), posterior (-x) -> velar/uvular (0.54)
    dorsum_place = 0.28 + (1.0 - zscore_to_unit(td_x, -2.0, 2.0)) * 0.26
    dorsum_constr = zscore_to_unit(td_y, -1.8, 2.0)

    NASAL_PHONES = {"n", "nʲ", "m", "ŋ", "ɳ"}
    FRICATIVE_PHONES = {"ɧ", "ɕ", "ʂ", "s", "ʃ", "x", "f", "v", "ɦ"}
    PLOSIVE_PHONES = {"t", "tʲ", "ʈ", "d", "ɖ", "k", "ɡ", "p", "b"}

    frames = []
    for i in range(T):
        t_sec = round(i / fps, 3)
        velum_open = 0.0
        manner = "vowel"
        active_ipa = ""
        if phoneme_intervals:
            for iv in phoneme_intervals:
                if iv["startSec"] <= t_sec <= iv["endSec"]:
                    active_ipa = iv["ipa"]
                    if active_ipa in NASAL_PHONES:
                        velum_open = 1.0
                        manner = "nasal"
                    elif active_ipa in FRICATIVE_PHONES:
                        manner = "fricative"
                    elif active_ipa in PLOSIVE_PHONES:
                        mid = 0.5 * (iv["startSec"] + iv["endSec"])
                        manner = "plosive_hold" if t_sec < mid else "plosive_release"
                    elif active_ipa == "t͡ʃ":
                        mid = 0.45 * iv["endSec"] + 0.55 * iv["startSec"]
                        manner = "plosive_hold" if t_sec < mid else "affricate"
                    break

        is_voiced = float(periodicity[i]) > 0.35
        glottal = "breathy_fricative" if active_ipa == "ɦ" else ("voiced" if is_voiced else "voiceless")

        frames.append({
            "tSec": t_sec,
            "ipa": active_ipa,
            "state": {
                "jawOpen": round(float(jaw_open[i]), 3),
                "lipClosure": round(float(lip_closure[i]), 3),
                "lipLabiodental": 0.0,
                "lipRounding": round(float(lip_rounding[i]), 3),
                "lipProtrusion": round(float(lip_protrusion[i]), 3),
                "tongueTipPlace": round(float(tip_place[i]), 3),
                "tongueTipConstriction": round(float(tip_constr[i]), 3),
                "retroflexCurl": 0.85 if active_ipa in {"ʂ", "ʈ", "ɖ", "ɳ"} else 0.0,
                "tongueDorsumPlace": round(float(dorsum_place[i]), 3),
                "tongueDorsumConstriction": round(float(dorsum_constr[i]), 3),
                "tongueRootAdvance": 0.25 if "ʲ" in active_ipa else 0.0,
                "velumOpen": velum_open,
                "glottalState": glottal,
                "airflowManner": manner,
            },
        })
    return frames


def main():
    parser = argparse.ArgumentParser(description="Run SPARC inversion and export ArticuLab 50Hz JSON.")
    parser.add_argument("--wav", required=True, help="Path to 16kHz mono WAV")
    parser.add_argument("--alignment", help="Optional path to alignments.json for velum/manner fusion")
    parser.add_argument("--id", help="Phoneme entry ID inside alignments.json")
    parser.add_argument("--out", required=True, help="Output JSON path")
    args = parser.parse_args()

    try:
        from sparc import load_model
    except ImportError as exc:
        raise SystemExit(
            "SPARC is not installed in this Python environment.\n"
            "Install on a PyTorch machine / Google Colab with:\n"
            "  pip install git+https://github.com/Berkeley-Speech-Group/Speech-Articulatory-Coding.git"
        ) from exc

    coder = load_model("multi", device="cuda")
    code = coder.encode(args.wav)

    intervals = None
    if args.alignment and args.id:
        align_data = json.loads(Path(args.alignment).read_text(encoding="utf-8"))
        intervals = align_data.get(args.id, {}).get("intervals")

    frames = convert_sparc_code_to_articulab_frames(
        ema_12=code["ema"],
        periodicity=code["periodicity"].reshape(-1),
        fps=50.0,
        phoneme_intervals=intervals,
    )
    Path(args.out).write_text(json.dumps({"fps": 50, "frames": frames}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exported {len(frames)} SPARC frames -> {args.out}")


if __name__ == "__main__":
    main()
