"""
Step 5c (Network-only, stdlib-only):
Send 16kHz mono WAV native recordings + orthographic word text to
CLARIN/BAS WebServices runMAUSBasic (German Munich forced aligner)
for Swedish (swe-SE) and Ukrainian (ukr-UA), retrieve Praat .TextGrid files,
parse MAU phoneme intervals, map X-SAMPA -> IPA & ArticuLab phoneme keys,
and write public/audio/alignments.json.
"""
import json
import re
import urllib.request
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WAV16_DIR = ROOT / "assets" / "audio_16k"
TG_DIR = ROOT / "assets" / "alignments"
MANIFEST_PATH = ROOT / "public" / "audio" / "manifest.json"
ALIGN_OUT = ROOT / "public" / "audio" / "alignments.json"

TG_DIR.mkdir(parents=True, exist_ok=True)
MAUS_URL = "https://clarin.phonetik.uni-muenchen.de/BASWebServices/services/runMAUSBasic"

# X-SAMPA (BAS/MAUS standard) -> human-readable IPA + ArticuLab canonical phone class
XSAMPA_TO_IPA = {
    "<p:>": "sil",
    "": "sil",
    "x\\": "ɧ",
    "C": "ɕ",
    "s`": "ʂ",
    "t`": "ʈ",
    "d`": "ɖ",
    "n`": "ɳ",
    "l`": "ɭ",
    "y:": "yː",
    "y": "y",
    "}:": "ʉː",
    "}": "ʉ",
    "u0:": "ʉː",
    "u0": "ʉ",
    "i:": "iː",
    "i": "i",
    "I": "ɪ",
    "n": "n",
    "n'": "nʲ",
    "n_j": "nʲ",
    "t": "t",
    "t'": "tʲ",
    "t_j": "tʲ",
    "h\\": "ɦ",
    "g": "ɡ",
    "x": "x",
    "tS": "t͡ʃ",
    "t_S": "t͡ʃ",
    "S": "ʃ",
    "s": "s",
    "f": "f",
    "O": "ɔ",
    "o": "o",
    "o:": "oː",
    "A:": "ɑː",
    "A": "ɑ",
    "a": "a",
    "a:": "aː",
    "k": "k",
    "r": "r",
    "m": "m",
    "U": "ʊ",
    "u:": "uː",
    "u": "u",
    "e": "e",
    "E": "ɛ",
    "2:": "øː",
    "9": "œ",
}


def post_multipart(url: str, fields: dict[str, str], files: dict[str, tuple[str, bytes, str]]) -> bytes:
    boundary = f"----ArticuLabBoundary{uuid.uuid4().hex}"
    body = bytearray()
    for name, val in fields.items():
        body.extend(f"--{boundary}\r\n".encode())
        body.extend(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode())
        body.extend(val.encode("utf-8"))
        body.extend(b"\r\n")
    for name, (filename, data, mime) in files.items():
        body.extend(f"--{boundary}\r\n".encode())
        body.extend(
            f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'.encode()
        )
        body.extend(f"Content-Type: {mime}\r\n\r\n".encode())
        body.extend(data)
        body.extend(b"\r\n")
    body.extend(f"--{boundary}--\r\n".encode())

    req = urllib.request.Request(
        url,
        data=bytes(body),
        headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "User-Agent": "ArticuLabResearch/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=40) as resp:
        return resp.read()


def parse_textgrid_tier(tg_text: str, tier_name: str = "MAU") -> list[dict]:
    """Parse Praat long-format TextGrid and extract intervals for the given tier name."""
    # Split into item blocks
    items = re.split(r"item \[\d+\]:", tg_text)
    target_block = None
    for blk in items[1:]:
        m = re.search(r'name\s*=\s*"([^"]+)"', blk)
        if m and m.group(1).strip() == tier_name:
            target_block = blk
            break
    if not target_block:
        # Fallback: pick last interval tier
        target_block = items[-1]

    intervals = []
    pattern = re.compile(
        r"xmin\s*=\s*([0-9.eE+-]+)\s+xmax\s*=\s*([0-9.eE+-]+)\s+text\s*=\s*\"([^\"]*)\"",
        re.MULTILINE,
    )
    for m in pattern.finditer(target_block):
        xmin = round(float(m.group(1)), 4)
        xmax = round(float(m.group(2)), 4)
        raw_sym = m.group(3).strip()
        ipa = XSAMPA_TO_IPA.get(raw_sym, raw_sym if raw_sym else "sil")
        intervals.append({
            "startSec": xmin,
            "endSec": xmax,
            "xsampa": raw_sym,
            "ipa": ipa,
        })
    return intervals


def align_one(pid: str, word: str, lang_code: str, wav_path: Path) -> dict | None:
    xml_bytes = post_multipart(
        MAUS_URL,
        fields={"LANGUAGE": lang_code, "OUTFORMAT": "TextGrid"},
        files={
            "SIGNAL": (wav_path.name, wav_path.read_bytes(), "audio/wav"),
            "TEXT": (f"{pid}.txt", word.encode("utf-8"), "text/plain; charset=utf-8"),
        },
    )
    root = ET.fromstring(xml_bytes)
    success = (root.findtext("success") or "").strip().lower() == "true"
    if not success:
        err = root.findtext("output") or ""
        warn = root.findtext("warnings") or ""
        print(f"  [MAUS-FAIL] {pid} ({word}, {lang_code}): {err[:180]} {warn[:120]}")
        return None
    dl_link = (root.findtext("downloadLink") or "").strip()
    if not dl_link:
        print(f"  [MAUS-NOLINK] {pid}")
        return None
    req = urllib.request.Request(dl_link, headers={"User-Agent": "ArticuLabResearch/1.0"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        tg_text = resp.read().decode("utf-8", errors="replace")

    (TG_DIR / f"{pid}.TextGrid").write_text(tg_text, encoding="utf-8")
    intervals = parse_textgrid_tier(tg_text, "MAU")
    # Filter out tiny empty silence labels only at metadata display, keep exact times
    return {
        "engine": f"BAS WebMAUS ({lang_code})",
        "word": word,
        "lang": lang_code,
        "intervals": intervals,
    }


def main():
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    results = {}

    lang_map = {"sv": "swe-SE", "uk": "ukr-UA"}

    print("=== Running BAS WebMAUS Forced Alignment on Swedish Native Recordings (cached reuse) ===")
    for pid, meta in manifest["words"].items():
        if pid == "sv_n" or meta.get("lang") != "sv":
            continue
        wav_path = WAV16_DIR / f"{pid}.wav"
        if not wav_path.exists():
            continue
        cached_tg = TG_DIR / f"{pid}.TextGrid"
        if cached_tg.exists() and cached_tg.stat().st_size > 200:
            tg_text = cached_tg.read_text(encoding="utf-8", errors="replace")
            intervals = parse_textgrid_tier(tg_text, "MAU")
            res = {
                "engine": "BAS WebMAUS (swe-SE)",
                "word": meta["word"],
                "lang": "swe-SE",
                "intervals": intervals,
            }
            tag = "CACHE  "
        else:
            try:
                res = align_one(pid, meta["word"], "swe-SE", wav_path)
            except Exception as exc:
                print(f"  [ERR] {pid} ({meta['word']}): {exc}")
                res = None
            tag = "ALIGNED"

        if res is not None:
            results[pid] = res
            seq = " ".join(
                f"{iv['ipa']}({iv['startSec']:.2f}-{iv['endSec']:.2f}s)"
                for iv in res["intervals"]
                if iv["ipa"] != "sil"
            )
            print(f"  [{tag}] {pid:16s} ({meta['word']:8s}) -> {seq}")

    if "sv_ubar" in results:
        results["sv_n"] = results["sv_ubar"]

    ALIGN_OUT.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSaved alignments: {ALIGN_OUT} ({len(results)} entries)")


if __name__ == "__main__":
    main()
