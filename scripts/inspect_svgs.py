import re
import xml.etree.ElementTree as ET
from pathlib import Path

REF_DIR = Path(__file__).resolve().parent.parent / "assets" / "reference"

def parse_path_points(d: str):
    """Extract rough vertices and bounding box from an SVG path string (supports M/m/L/l/C/c/z/Z)."""
    tokens = re.findall(r"[MmLlCcHhVvZz]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?", d)
    pts = []
    i = 0
    cx, cy = 0.0, 0.0
    sx, sy = 0.0, 0.0
    cmd = None
    subpaths = []
    cur_sub = []
    while i < len(tokens):
        if re.match(r"[A-Za-z]", tokens[i]):
            cmd = tokens[i]
            i += 1
            if cmd in ("Z", "z"):
                if cur_sub:
                    subpaths.append(cur_sub)
                    cur_sub = []
                cx, cy = sx, sy
            continue
        if cmd == "M":
            cx, cy = float(tokens[i]), float(tokens[i+1])
            i += 2
            sx, sy = cx, cy
            if cur_sub:
                subpaths.append(cur_sub)
            cur_sub = [(cx, cy)]
            cmd = "L"
        elif cmd == "m":
            cx += float(tokens[i])
            cy += float(tokens[i+1])
            i += 2
            sx, sy = cx, cy
            if cur_sub:
                subpaths.append(cur_sub)
            cur_sub = [(cx, cy)]
            cmd = "l"
        elif cmd == "L":
            cx, cy = float(tokens[i]), float(tokens[i+1])
            i += 2
            cur_sub.append((cx, cy))
        elif cmd == "l":
            cx += float(tokens[i])
            cy += float(tokens[i+1])
            i += 2
            cur_sub.append((cx, cy))
        elif cmd == "C":
            x1, y1 = float(tokens[i]), float(tokens[i+1])
            x2, y2 = float(tokens[i+2]), float(tokens[i+3])
            cx, cy = float(tokens[i+4]), float(tokens[i+5])
            i += 6
            cur_sub.append((cx, cy))
        elif cmd == "c":
            dx1, dy1 = float(tokens[i]), float(tokens[i+1])
            dx2, dy2 = float(tokens[i+2]), float(tokens[i+3])
            dx, dy = float(tokens[i+4]), float(tokens[i+5])
            i += 6
            cx += dx
            cy += dy
            cur_sub.append((cx, cy))
        else:
            i += 1
    if cur_sub:
        subpaths.append(cur_sub)
    return subpaths

for fname in ["VocalTract.svg", "Midsagittal_diagram_unlabeled.svg", "Places_of_articulation.svg"]:
    tree = ET.parse(REF_DIR / fname)
    root = tree.getroot()
    print(f"\n=== {fname} ===")
    for el in root.iter():
        if el.tag.endswith("path"):
            pid = el.attrib.get("id", "")
            if pid.startswith("flowRoot") or (fname == "Places_of_articulation.svg" and pid.startswith("path41")):
                continue
            d = el.attrib.get("d", "")
            subs = parse_path_points(d)
            for idx, sp in enumerate(subs):
                xs = [p[0] for p in sp]
                ys = [p[1] for p in sp]
                print(f"  {pid}[sub {idx}]: {len(sp)} pts, x=[{min(xs):.1f}, {max(xs):.1f}], y=[{min(ys):.1f}, {max(ys):.1f}]")
