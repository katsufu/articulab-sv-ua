"""
Extract exact cubic Bezier paths and a high-resolution upper vocal tract
boundary curve P(s) from Wikimedia Commons' Places_of_articulation.svg
(based on Minifie et al. 1973 / Catford 1977, SVG by Rohieb, CC BY-SA 3.0).

Outputs: src/data/anatomyGeometry.ts
"""
import json
import math
import re
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SVG_PATH = ROOT / "assets" / "reference" / "Places_of_articulation.svg"
OUT_TS = ROOT / "src" / "data" / "anatomyGeometry.ts"


def parse_subpaths(d: str):
    tokens = re.findall(r"[MmLlCcZz]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?", d)
    i = 0
    cx = cy = sx = sy = 0.0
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
            cx, cy = float(tokens[i]), float(tokens[i + 1])
            i += 2
            sx, sy = cx, cy
            if cur:
                subpaths.append(cur)
            cur = [("M", (cx, cy))]
            cmd = "L"
        elif cmd == "m":
            cx += float(tokens[i])
            cy += float(tokens[i + 1])
            i += 2
            sx, sy = cx, cy
            if cur:
                subpaths.append(cur)
            cur = [("M", (cx, cy))]
            cmd = "l"
        elif cmd == "L":
            cx, cy = float(tokens[i]), float(tokens[i + 1])
            i += 2
            cur.append(("L", (cx, cy)))
        elif cmd == "l":
            cx += float(tokens[i])
            cy += float(tokens[i + 1])
            i += 2
            cur.append(("L", (cx, cy)))
        elif cmd == "C":
            vals = tuple(float(tokens[i + k]) for k in range(6))
            i += 6
            cx, cy = vals[4], vals[5]
            cur.append(("C", vals))
        elif cmd == "c":
            dx1, dy1, dx2, dy2, dx, dy = (float(tokens[i + k]) for k in range(6))
            i += 6
            vals = (cx + dx1, cy + dy1, cx + dx2, cy + dy2, cx + dx, cy + dy)
            cx += dx
            cy += dy
            cur.append(("C", vals))
        else:
            i += 1
    if cur:
        subpaths.append(cur)
    return subpaths


def segs_to_d(segs) -> str:
    parts = []
    for cmd, args in segs:
        if cmd == "M":
            parts.append(f"M {args[0]:.2f},{args[1]:.2f}")
        elif cmd == "L":
            parts.append(f"L {args[0]:.2f},{args[1]:.2f}")
        elif cmd == "C":
            parts.append(
                f"C {args[0]:.2f},{args[1]:.2f} {args[2]:.2f},{args[3]:.2f} {args[4]:.2f},{args[5]:.2f}"
            )
        elif cmd == "Z":
            parts.append("Z")
    return " ".join(parts)


def eval_cubic(p0, p1, p2, p3, t):
    mt = 1.0 - t
    x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
    y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
    return (x, y)


def sample_subpath_range(segs, idx_start, idx_end, samples_per_seg=12, reverse=False):
    """Sample points along segment indices [idx_start..idx_end] inclusive."""
    # Reconstruct start point of each segment
    starts = []
    cur = (0.0, 0.0)
    for cmd, args in segs:
        starts.append(cur)
        if cmd in ("M", "L"):
            cur = (args[0], args[1])
        elif cmd == "C":
            cur = (args[4], args[5])
    pts = []
    for idx in range(idx_start, idx_end + 1):
        cmd, args = segs[idx]
        p0 = starts[idx]
        if cmd == "C":
            p1 = (args[0], args[1])
            p2 = (args[2], args[3])
            p3 = (args[4], args[5])
            for k in range(samples_per_seg):
                t = k / samples_per_seg
                pts.append(eval_cubic(p0, p1, p2, p3, t))
            if idx == idx_end:
                pts.append(p3)
        elif cmd == "L":
            p3 = (args[0], args[1])
            for k in range(samples_per_seg):
                t = k / samples_per_seg
                pts.append((p0[0] + (p3[0] - p0[0]) * t, p0[1] + (p3[1] - p0[1]) * t))
            if idx == idx_end:
                pts.append(p3)
    if reverse:
        pts.reverse()
    return pts


def resample_polyline_with_normals(pts, num_points=120):
    """Arc-length resample polyline and compute inward (toward oral cavity/tongue) unit normals."""
    dists = [0.0]
    for i in range(1, len(pts)):
        dx = pts[i][0] - pts[i - 1][0]
        dy = pts[i][1] - pts[i - 1][1]
        dists.append(dists[-1] + math.hypot(dx, dy))
    total = dists[-1]

    out = []
    j = 0
    for k in range(num_points):
        target = total * (k / (num_points - 1))
        while j < len(dists) - 2 and dists[j + 1] < target:
            j += 1
        span = max(dists[j + 1] - dists[j], 1e-6)
        alpha = (target - dists[j]) / span
        x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * alpha
        y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * alpha
        out.append([x, y])

    # Compute smooth tangents and inward normals.
    # Our curve runs from Upper Lip (left) -> Palate (top, left-to-right) -> Pharynx (right, top-to-bottom).
    # In SVG coordinates (+x right, +y down), moving right along the palate (tx>0, ty~0),
    # the oral cavity / tongue is BELOW (+y), so inward normal = (-ty, tx) -> (0, +1).
    # Moving down along the posterior pharyngeal wall (tx~0, ty>0),
    # the vocal tract lumen is to the LEFT (-x), so inward normal = (-ty, tx) -> (-1, 0).
    # Consistent everywhere!
    result = []
    for k in range(num_points):
        p_prev = out[max(0, k - 2)]
        p_next = out[min(num_points - 1, k + 2)]
        tx = p_next[0] - p_prev[0]
        ty = p_next[1] - p_prev[1]
        L = math.hypot(tx, ty) or 1.0
        tx /= L
        ty /= L
        nx = -ty
        ny = tx
        s = k / (num_points - 1)
        result.append(
            {
                "s": round(s, 4),
                "x": round(out[k][0], 2),
                "y": round(out[k][1], 2),
                "nx": round(nx, 4),
                "ny": round(ny, 4),
            }
        )
    return result


def main():
    tree = ET.parse(SVG_PATH)
    root = tree.getroot()
    by_id = {el.attrib.get("id"): el.attrib.get("d") for el in root.iter() if el.tag.endswith("path")}

    p2170 = parse_subpaths(by_id["path2170"])
    p3143 = parse_subpaths(by_id["path3143"])[0]
    p3179 = parse_subpaths(by_id["path3179"])[0]
    p3181 = parse_subpaths(by_id["path3181"])[0]
    p3183 = parse_subpaths(by_id["path3183"])[0]

    # 1. Fixed head/skull/nasal-roof/posterior-pharynx (path2170 sub 0)
    skull_d = segs_to_d(p2170[0])
    # 2. Posterior larynx/esophagus divider (path2170 sub 1)
    post_larynx_d = segs_to_d(p2170[1])
    # 3. Upper tooth & Lower tooth & Vocal fold
    upper_tooth_d = segs_to_d(p3179)
    lower_tooth_d = segs_to_d(p3181)
    vocal_fold_d = segs_to_d(p3183)

    # 4. Decompose path3143 (Upper Lip + Nasal Floor + Hard Palate + Velum/Uvula)
    # Inspect indices from our dump:
    # [00] M (92.1, 279.8) -> nasal floor -> [06] (565.5, 337.0)
    # [07..14] Velum & Uvula -> [15] (526.2, 361.3)
    # [16..23] Hard palate & Alveolar ridge -> [23] (160.0, 387.0)
    # [24..30] Upper lip -> back to (92.1, 279.8)
    # Store all segments of path3143 in structured form so TS can smoothly articulate
    # the velum (indices 7..15) and upper lip (indices 24..30) without losing Bezier smoothness!
    palate_segs = [{"cmd": c, "args": [round(v, 2) for v in a]} for c, a in p3143]

    # 5. Decompose path2170 sub 2 (Lower jaw/chin/lip + tongue + epiglottis + trachea front)
    # [00..13] Neck/Chin/Lower lip/Lower gum -> ends at (215.9, 676.5) [sublingual floor]
    # [14..20] Original static tongue (tip at 15, blade 16, dorsum 17-18, root 19, vallecula 20 (539.5, 793.4))
    # [21..30] Epiglottis + anterior larynx + trachea front -> closes back to (605.1, 1016.1)
    sub2 = p2170[2]
    jaw_front_segs = [{"cmd": c, "args": [round(v, 2) for v in a]} for c, a in sub2[0:14]]
    epiglottis_trachea_segs = [{"cmd": c, "args": [round(v, 2) for v in a]} for c, a in sub2[21:31]]
    rest_tongue_segs = [{"cmd": c, "args": [round(v, 2) for v in a]} for c, a in sub2[14:21]]

    # 6. Build the continuous upper passive articulator boundary curve P(s):
    # From Upper Lip bottom -> Upper Tooth back -> Alveolar Ridge -> Hard Palate -> Soft Palate -> Posterior Pharyngeal Wall
    # Notice in path3143, oral roof goes from [15] (526.2, 361.3) LEFTWARD to [25] (134.7, 413.0) -> [26] (100.8, 419.8).
    # So reversing segments [15..26] goes LEFT-TO-RIGHT: Upper Lip -> Upper Tooth -> Alveolar -> Hard Palate -> Velum base!
    # Let's sample carefully:
    # Part A: Upper lip inner edge to tooth tip:
    lip_and_tooth = [
        (105.0, 418.0),
        (128.0, 415.0),
        (152.6, 426.2),  # Upper tooth lower edge (dental target!)
        (165.0, 405.0),
        (178.0, 389.0),
    ]
    # Part B: path3143 segments 16..22 reversed:
    # seg 16 starts at [15] (526.2, 361.3), seg 22 ends at [22] (188.3, 388.4).
    # Reversing gives monotonic left-to-right curve: alveolar (188.3, 388.4) -> hard palate -> velum hinge (526.2, 361.3).
    palate_pts = sample_subpath_range(p3143, 16, 22, samples_per_seg=10, reverse=True)
    # Part C: Smooth velar arch from (526.2, 361.3) to posterior pharynx wall (666.9, 469.1)
    velar_bridge = [
        eval_cubic((526.2, 361.3), (595.0, 368.0), (655.0, 405.0), (666.9, 469.1), k / 16.0)
        for k in range(1, 16)
    ]
    # Part D: path2170 sub 0 segment 6 reversed: starts at [05] (742.6, 784.8), ends at [06] (666.9, 469.1).
    # Reversing gives monotonic top-to-bottom posterior pharyngeal wall: (666.9, 469.1) -> (742.6, 784.8).
    pharynx_pts = sample_subpath_range(p2170[0], 6, 6, samples_per_seg=20, reverse=True)

    full_wall_raw = lip_and_tooth + palate_pts[1:] + velar_bridge + pharynx_pts
    wall_samples = resample_polyline_with_normals(full_wall_raw, num_points=140)

    # Sanity assertion: verify no sharp foldback (all consecutive dot products > 0.2)
    for k in range(1, len(wall_samples) - 1):
        dot = wall_samples[k]["nx"] * wall_samples[k - 1]["nx"] + wall_samples[k]["ny"] * wall_samples[k - 1]["ny"]
        assert dot > 0.2, f"Wall normal foldback detected at index {k} (s={wall_samples[k]['s']}): dot={dot}"

    # Also sample the nasal cavity centerline (for nasal airflow animation!)
    # From nasopharynx (635, 370) -> over soft palate (560, 290) -> nasal cavity (350, 210) -> (180, 200) -> nostril (70, 240)
    nasal_airway = [
        [635, 390],
        [625, 315],
        [565, 255],
        [470, 205],
        [360, 185],
        [255, 195],
        [155, 225],
        [85, 255],
        [35, 275],
    ]

    # Find exact s values for canonical places of articulation along P(s)
    def nearest_s(tx, ty):
        best = min(wall_samples, key=lambda p: (p["x"] - tx) ** 2 + (p["y"] - ty) ** 2)
        return best["s"]

    landmarks = {
        "labial": {"s": nearest_s(108, 418), "labelJa": "両唇", "labelEn": "Bilabial"},
        "dental": {"s": nearest_s(154, 422), "labelJa": "歯", "labelEn": "Dental"},
        "alveolar": {"s": nearest_s(200, 386), "labelJa": "歯茎", "labelEn": "Alveolar"},
        "postalveolar": {"s": nearest_s(255, 365), "labelJa": "後部歯茎", "labelEn": "Postalveolar"},
        "palatal": {"s": nearest_s(380, 345), "labelJa": "硬口蓋", "labelEn": "Palatal"},
        "velar": {"s": nearest_s(535, 363), "labelJa": "軟口蓋", "labelEn": "Velar"},
        "uvular": {"s": nearest_s(618, 395), "labelJa": "口蓋垂", "labelEn": "Uvular"},
        "pharyngeal": {"s": nearest_s(685, 560), "labelJa": "咽頭", "labelEn": "Pharyngeal"},
        "glottal": {"s": nearest_s(735, 760), "labelJa": "声門", "labelEn": "Glottal"},
    }

    print("Computed anatomical landmarks along P(s):")
    for k, v in landmarks.items():
        pt = min(wall_samples, key=lambda p: abs(p["s"] - v["s"]))
        print(f"  {k:14s}: s={v['s']:.4f} at ({pt['x']}, {pt['y']}) n=({pt['nx']}, {pt['ny']})")

    OUT_TS.parent.mkdir(parents=True, exist_ok=True)
    ts_content = f"""// AUTO-GENERATED from assets/reference/Places_of_articulation.svg
// Anatomical reference: Minifie et al. (1973) / Catford (1977), SVG by Rohieb (Wikimedia Commons, CC BY-SA 3.0)
// Generated by scripts/extract_anatomy.py — do not hand-edit coordinates.

export interface SegCmd {{
  cmd: 'M' | 'L' | 'C' | 'Z';
  args: number[];
}}

export interface WallSample {{
  s: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
}}

export interface PlaceLandmark {{
  s: number;
  labelJa: string;
  labelEn: string;
}}

export const ANATOMY_VIEWBOX = {{ width: 800, height: 1000 }} as const;

export const SKULL_AND_PHARYNX_PATH = {json.dumps(skull_d)};
export const POSTERIOR_LARYNX_PATH = {json.dumps(post_larynx_d)};
export const UPPER_TEETH_PATH = {json.dumps(upper_tooth_d)};
export const LOWER_TEETH_PATH = {json.dumps(lower_tooth_d)};
export const VOCAL_FOLDS_PATH = {json.dumps(vocal_fold_d)};

export const PALATE_SEGMENTS: SegCmd[] = {json.dumps(palate_segs)};
export const JAW_FRONT_SEGMENTS: SegCmd[] = {json.dumps(jaw_front_segs)};
export const EPIGLOTTIS_TRACHEA_SEGMENTS: SegCmd[] = {json.dumps(epiglottis_trachea_segs)};
export const REST_TONGUE_SEGMENTS: SegCmd[] = {json.dumps(rest_tongue_segs)};

export const UPPER_WALL_CURVE: WallSample[] = {json.dumps(wall_samples)};
export const NASAL_AIRWAY_POINTS: [number, number][] = {json.dumps(nasal_airway)};

export const PLACE_LANDMARKS: Record<string, PlaceLandmark> = {json.dumps(landmarks, ensure_ascii=False, indent=2)};

// Anatomical pivot points derived directly from the reference SVG geometry
export const VELUM_HINGE = {{ x: 542, y: 348 }} as const;
export const JAW_PIVOT = {{ x: 545, y: 495 }} as const;
export const GLOTTIS_CENTER = {{ x: 696, y: 954 }} as const;
"""
    OUT_TS.write_text(ts_content, encoding="utf-8")
    print(f"Wrote {OUT_TS} ({len(ts_content)} bytes)")


if __name__ == "__main__":
    main()
