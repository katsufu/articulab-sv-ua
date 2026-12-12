import re
import xml.etree.ElementTree as ET
from pathlib import Path

REF_DIR = Path(__file__).resolve().parent.parent / "assets" / "reference"

def extract_cubic_segments(d: str):
    """Parse absolute/relative M, L, C, Z into list of subpaths of (cmd, args) in absolute coords."""
    tokens = re.findall(r"[MmLlCcHhVvZz]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?", d)
    i = 0
    cx, cy = 0.0, 0.0
    sx, sy = 0.0, 0.0
    cmd = None
    subpaths = []
    cur = []
    while i < len(tokens):
        if re.match(r"[A-Za-z]", tokens[i]):
            cmd = tokens[i]
            i += 1
            if cmd in ("Z", "z"):
                cur.append(("Z", ()))
                subpaths.append(cur)
                cur = []
                cx, cy = sx, sy
            continue
        if cmd == "M":
            cx, cy = float(tokens[i]), float(tokens[i+1])
            i += 2
            sx, sy = cx, cy
            if cur:
                subpaths.append(cur)
            cur = [("M", (cx, cy))]
            cmd = "L"
        elif cmd == "m":
            cx += float(tokens[i]); cy += float(tokens[i+1])
            i += 2
            sx, sy = cx, cy
            if cur:
                subpaths.append(cur)
            cur = [("M", (cx, cy))]
            cmd = "l"
        elif cmd == "L":
            cx, cy = float(tokens[i]), float(tokens[i+1])
            i += 2
            cur.append(("L", (cx, cy)))
        elif cmd == "l":
            cx += float(tokens[i]); cy += float(tokens[i+1])
            i += 2
            cur.append(("L", (cx, cy)))
        elif cmd == "C":
            vals = tuple(float(tokens[i+k]) for k in range(6))
            i += 6
            cx, cy = vals[4], vals[5]
            cur.append(("C", vals))
        elif cmd == "c":
            dx1, dy1, dx2, dy2, dx, dy = (float(tokens[i+k]) for k in range(6))
            i += 6
            vals = (cx+dx1, cy+dy1, cx+dx2, cy+dy2, cx+dx, cy+dy)
            cx += dx; cy += dy
            cur.append(("C", vals))
        else:
            i += 1
    if cur:
        subpaths.append(cur)
    return subpaths

tree = ET.parse(REF_DIR / "Places_of_articulation.svg")
root = tree.getroot()
for pid in ["path3143", "path2170", "path3179", "path3181", "path3183"]:
    el = next(e for e in root.iter() if e.attrib.get("id") == pid)
    subs = extract_cubic_segments(el.attrib["d"])
    print(f"\n*** {pid} ({len(subs)} subpaths) ***")
    for sidx, sp in enumerate(subs):
        print(f"  -- Subpath {sidx} ({len(sp)} segs) --")
        for idx, (c, args) in enumerate(sp):
            if c == "M":
                print(f"    [{idx:02d}] M ({args[0]:.1f}, {args[1]:.1f})")
            elif c == "L":
                print(f"    [{idx:02d}] L ({args[0]:.1f}, {args[1]:.1f})")
            elif c == "C":
                print(f"    [{idx:02d}] C ... -> ({args[4]:.1f}, {args[5]:.1f})")
            elif c == "Z":
                print(f"    [{idx:02d}] Z")
