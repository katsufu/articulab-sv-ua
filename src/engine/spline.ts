export interface Vec2 {
  x: number;
  y: number;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function rotateAround(pt: Vec2, pivot: Vec2, angleRad: number): Vec2 {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = pt.x - pivot.x;
  const dy = pt.y - pivot.y;
  return {
    x: pivot.x + dx * cos - dy * sin,
    y: pivot.y + dx * sin + dy * cos,
  };
}

/**
 * Convert an open sequence of 2D points into a smooth SVG cubic Bezier path
 * using centripetal Catmull-Rom splines (alpha = 0.5).
 * Centripetal parameterization guarantees no cusps or self-intersections
 * even when control points are unevenly spaced.
 */
export function centripetalCatmullRomToCubicSegments(
  points: Vec2[],
  alpha = 0.5
): Array<{ cp1: Vec2; cp2: Vec2; end: Vec2 }> {
  if (points.length < 2) return [];
  if (points.length === 2) {
    const p0 = points[0];
    const p1 = points[1];
    return [
      {
        cp1: { x: lerp(p0.x, p1.x, 1 / 3), y: lerp(p0.y, p1.y, 1 / 3) },
        cp2: { x: lerp(p0.x, p1.x, 2 / 3), y: lerp(p0.y, p1.y, 2 / 3) },
        end: p1,
      },
    ];
  }

  // Extrapolate phantom start/end points for clean endpoint tangents
  const first: Vec2 = {
    x: 2 * points[0].x - points[1].x,
    y: 2 * points[0].y - points[1].y,
  };
  const lastIdx = points.length - 1;
  const last: Vec2 = {
    x: 2 * points[lastIdx].x - points[lastIdx - 1].x,
    y: 2 * points[lastIdx].y - points[lastIdx - 1].y,
  };
  const pts = [first, ...points, last];

  const segs: Array<{ cp1: Vec2; cp2: Vec2; end: Vec2 }> = [];
  for (let i = 1; i < pts.length - 2; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2];

    const d01 = Math.max(dist(p0, p1), 1e-4);
    const d12 = Math.max(dist(p1, p2), 1e-4);
    const d23 = Math.max(dist(p2, p3), 1e-4);

    const t01 = Math.pow(d01, alpha);
    const t12 = Math.pow(d12, alpha);
    const t23 = Math.pow(d23, alpha);

    // Tangents at p1 and p2
    const m1x =
      (p2.x - p1.x + t12 * ((p1.x - p0.x) / t01 - (p2.x - p0.x) / (t01 + t12))) / 3;
    const m1y =
      (p2.y - p1.y + t12 * ((p1.y - p0.y) / t01 - (p2.y - p0.y) / (t01 + t12))) / 3;

    const m2x =
      (p2.x - p1.x + t12 * ((p3.x - p2.x) / t23 - (p3.x - p1.x) / (t12 + t23))) / 3;
    const m2y =
      (p2.y - p1.y + t12 * ((p3.y - p2.y) / t23 - (p3.y - p1.y) / (t12 + t23))) / 3;

    segs.push({
      cp1: { x: p1.x + m1x, y: p1.y + m1y },
      cp2: { x: p2.x - m2x, y: p2.y - m2y },
      end: p2,
    });
  }

  return segs;
}

export function pointsToSmoothSvgSubpath(points: Vec2[], includeMove = true): string {
  if (points.length === 0) return '';
  const segs = centripetalCatmullRomToCubicSegments(points, 0.5);
  const parts: string[] = [];
  if (includeMove) {
    parts.push(`M ${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`);
  }
  for (const s of segs) {
    parts.push(
      `C ${s.cp1.x.toFixed(2)},${s.cp1.y.toFixed(2)} ${s.cp2.x.toFixed(2)},${s.cp2.y.toFixed(2)} ${s.end.x.toFixed(2)},${s.end.y.toFixed(2)}`
    );
  }
  return parts.join(' ');
}
