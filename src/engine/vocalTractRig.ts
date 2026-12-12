import {
  EPIGLOTTIS_TRACHEA_SEGMENTS,
  JAW_FRONT_SEGMENTS,
  JAW_PIVOT,
  LOWER_TEETH_PATH,
  NASAL_AIRWAY_POINTS,
  PALATE_SEGMENTS,
  PLACE_LANDMARKS,
  SegCmd,
  UPPER_WALL_CURVE,
  VELUM_HINGE,
  WallSample,
} from '../data/anatomyGeometry';
import {
  clamp,
  lerp,
  pointsToSmoothSvgSubpath,
  rotateAround,
  smoothstep,
  Vec2,
} from './spline';

export type GlottalState = 'voiced' | 'voiceless' | 'breathy_fricative';
export type AirflowManner =
  | 'vowel'
  | 'plosive_hold'
  | 'plosive_release'
  | 'fricative'
  | 'affricate'
  | 'nasal'
  | 'approximant'
  | 'lateral'
  | 'trill';

/**
 * Pure physiological & phonetic articulatory state.
 * Every visual organ derives smoothly from these continuous values
 * with hard geometric constraints against the passive vocal tract wall P(s).
 */
export interface ArticulatoryState {
  /** 0 = closed jaw, 1 = wide open [a] */
  jawOpen: number;
  /** 0 = follows jaw, 1 = bilabial full closure */
  lipClosure: number;
  /** 0 = normal, 1 = lower lip contacts upper teeth [f, v, ʋ] */
  lipLabiodental: number;
  /** 0 = spread/unrounded [i], 1 = tightly rounded [u, ʉ] */
  lipRounding: number;
  /** 0 = retracted / in-rounded, 1 = strongly protruded / out-rounded [y] */
  lipProtrusion: number;
  /** Target place along passive upper wall P(s): 0.04=dental, 0.095=alveolar, 0.145=postalveolar */
  tongueTipPlace: number;
  /** 0 = low relaxed tip, 0.88..0.94 = fricative narrow channel, 1.0 = full contact */
  tongueTipConstriction: number;
  /** 0 = flat/laminal, 1 = retroflex tip curled back [ʂ, ʈ] */
  retroflexCurl: number;
  /** Target place for dorsum along P(s): 0.25=palatal, 0.39=velar, 0.52=uvular */
  tongueDorsumPlace: number;
  /** 0 = low back/open, 0.85..0.93 = palatalization / velar fricative, 1.0 = velar stop */
  tongueDorsumConstriction: number;
  /** -1 = retracted tongue root (pharyngeal narrowing), +1 = advanced tongue root */
  tongueRootAdvance: number;
  /** 0 = raised (sealed against posterior pharyngeal wall), 1 = lowered (nasal port open) */
  velumOpen: number;
  glottalState: GlottalState;
  airflowManner: AirflowManner;
}

export const NEUTRAL_STATE: ArticulatoryState = {
  jawOpen: 0.32,
  lipClosure: 0.0,
  lipLabiodental: 0.0,
  lipRounding: 0.15,
  lipProtrusion: 0.1,
  tongueTipPlace: 0.095,
  tongueTipConstriction: 0.25,
  retroflexCurl: 0.0,
  tongueDorsumPlace: 0.34,
  tongueDorsumConstriction: 0.32,
  tongueRootAdvance: 0.0,
  velumOpen: 0.0,
  glottalState: 'voiced',
  airflowManner: 'vowel',
};

export interface ConstrictionMetrics {
  minGapPx: number;
  minGapPlaceS: number;
  minGapPlaceNameJa: string;
  minGapWallPoint: Vec2;
  minGapTonguePoint: Vec2;
  maxPenetrationPx: number;
  velopharyngealGapPx: number;
  isSealedOral: boolean;
  isNasalOpen: boolean;
}

export interface SolvedVocalTractGeometry {
  palateAndVelumPath: string;
  jawAndTongueBodyPath: string;
  tongueMuscleFillPath: string;
  tongueFiberPaths: string[];
  tongueOutlineOnlyPath: string;
  lowerTeethTransform: string;
  oralAirflowPath: string;
  nasalAirflowPath: string;
  turbulencePoints: Array<{ x: number; y: number; intensity: number }>;
  pressurePoint: Vec2 | null;
  tongueSurfacePoints: Vec2[];
  metrics: ConstrictionMetrics;
  jawAngleDeg: number;
  velumAngleDeg: number;
  velumTip: Vec2;
}

export function lerpArticulatoryState(
  a: ArticulatoryState,
  b: ArticulatoryState,
  t: number
): ArticulatoryState {
  const k = clamp(t, 0, 1);
  return {
    jawOpen: lerp(a.jawOpen, b.jawOpen, k),
    lipClosure: lerp(a.lipClosure, b.lipClosure, k),
    lipLabiodental: lerp(a.lipLabiodental, b.lipLabiodental, k),
    lipRounding: lerp(a.lipRounding, b.lipRounding, k),
    lipProtrusion: lerp(a.lipProtrusion, b.lipProtrusion, k),
    tongueTipPlace: lerp(a.tongueTipPlace, b.tongueTipPlace, k),
    tongueTipConstriction: lerp(a.tongueTipConstriction, b.tongueTipConstriction, k),
    retroflexCurl: lerp(a.retroflexCurl, b.retroflexCurl, k),
    tongueDorsumPlace: lerp(a.tongueDorsumPlace, b.tongueDorsumPlace, k),
    tongueDorsumConstriction: lerp(a.tongueDorsumConstriction, b.tongueDorsumConstriction, k),
    tongueRootAdvance: lerp(a.tongueRootAdvance, b.tongueRootAdvance, k),
    velumOpen: lerp(a.velumOpen, b.velumOpen, k),
    glottalState: k < 0.5 ? a.glottalState : b.glottalState,
    airflowManner: k < 0.5 ? a.airflowManner : b.airflowManner,
  };
}

/** Sample a point + inward normal on the anatomical upper wall curve P(s) */
export function sampleUpperWall(s: number): WallSample {
  const sc = clamp(s, 0, 1);
  const n = UPPER_WALL_CURVE.length;
  const idxF = sc * (n - 1);
  const i0 = Math.floor(idxF);
  const i1 = Math.min(n - 1, i0 + 1);
  const f = idxF - i0;
  const a = UPPER_WALL_CURVE[i0];
  const b = UPPER_WALL_CURVE[i1];
  const nx = lerp(a.nx, b.nx, f);
  const ny = lerp(a.ny, b.ny, f);
  const len = Math.hypot(nx, ny) || 1;
  return {
    s: sc,
    x: lerp(a.x, b.x, f),
    y: lerp(a.y, b.y, f),
    nx: nx / len,
    ny: ny / len,
  };
}

/** Find nearest passive wall sample and signed inward distance (positive = inside oral lumen, negative = penetrated wall) */
function projectOntoWall(pt: Vec2, sMin = 0.02, sMax = 0.85): { sample: WallSample; signedDist: number; euclid: number } {
  let bestSample = UPPER_WALL_CURVE[0];
  let bestEuclid = Infinity;
  for (let i = 0; i < UPPER_WALL_CURVE.length; i++) {
    const w = UPPER_WALL_CURVE[i];
    if (w.s < sMin || w.s > sMax) continue;
    const d = Math.hypot(pt.x - w.x, pt.y - w.y);
    if (d < bestEuclid) {
      bestEuclid = d;
      bestSample = w;
    }
  }
  const dx = pt.x - bestSample.x;
  const dy = pt.y - bestSample.y;
  const signedDist = dx * bestSample.nx + dy * bestSample.ny;
  return { sample: bestSample, signedDist, euclid: bestEuclid };
}

function nearestLandmarkLabel(s: number): string {
  let best = '口腔';
  let bestDiff = Infinity;
  for (const lm of Object.values(PLACE_LANDMARKS)) {
    const diff = Math.abs(lm.s - s);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = lm.labelJa;
    }
  }
  return best;
}

function segsToPath(segs: SegCmd[]): string {
  return segs
    .map((seg) => {
      if (seg.cmd === 'M' || seg.cmd === 'L') {
        return `${seg.cmd} ${seg.args[0].toFixed(2)},${seg.args[1].toFixed(2)}`;
      }
      if (seg.cmd === 'C') {
        return `C ${seg.args[0].toFixed(2)},${seg.args[1].toFixed(2)} ${seg.args[2].toFixed(2)},${seg.args[3].toFixed(2)} ${seg.args[4].toFixed(2)},${seg.args[5].toFixed(2)}`;
      }
      return 'Z';
    })
    .join(' ');
}

/**
 * Articulate the reference palate/velum/upper-lip path (from path3143)
 * so the velum cleanly seals against the posterior pharyngeal wall when velumOpen=0
 * and lowers smoothly when velumOpen=1, while the upper lip protrudes/closes smoothly.
 */
function buildPalateAndVelumPath(state: ArticulatoryState): {
  path: string;
  velumAngleDeg: number;
  velumTip: Vec2;
  velopharyngealGapPx: number;
} {
  // Original path3143 has the velum hanging partway open (~velumOpen = 0.72).
  // Rotating indices [7..14] counter-clockwise (negative angle in SVG y-down) lifts the velum
  // backward/upward to seal tightly against the posterior pharynx at ~(667, 415).
  const velumAngleDeg = lerp(-17.5, 11.0, state.velumOpen);
  const velumAngleRad = (velumAngleDeg * Math.PI) / 180;
  // Gentle posterior contact push, strictly clamped to posterior pharyngeal wall (x <= 665.5)
  const sealPushX = lerp(9, -3, state.velumOpen);
  const sealPushY = lerp(-8, 4, state.velumOpen);

  // Upper lip protrusion (-x is forward/left in SVG) and downward closure (+y)
  const lipDx = -state.lipProtrusion * 15 - state.lipRounding * 5;
  const lipDy = state.lipClosure * 24 + state.lipRounding * 4;

  const transformPoint = (x: number, y: number, segIdx: number): Vec2 => {
    // Velum & uvula region: seg indices 7..14 (and transition at 6 & 15)
    if (segIdx >= 7 && segIdx <= 14) {
      const w = smoothstep(525, 610, x);
      const rot = rotateAround({ x, y }, VELUM_HINGE, velumAngleRad * w);
      const dorsalW = segIdx >= 7 && segIdx <= 10 ? smoothstep(565, 635, x) : smoothstep(565, 635, x) * 0.5;
      // Hard clamp against posterior pharyngeal wall (~x=666 around y=340..470) so it kisses without overlapping
      const clampedX = Math.min(665.5, rot.x + sealPushX * dorsalW);
      return {
        x: clampedX,
        y: rot.y + sealPushY * dorsalW,
      };
    }
    if (segIdx === 6 || segIdx === 15) {
      const w = smoothstep(520, 610, x) * 0.35;
      return rotateAround({ x, y }, VELUM_HINGE, velumAngleRad * w);
    }
    // Upper lip region: seg indices 24..30
    if (segIdx >= 25 && segIdx <= 29) {
      const lipW = segIdx === 26 || segIdx === 27 ? 1.0 : segIdx === 25 || segIdx === 28 ? 0.6 : 0.22;
      return {
        x: x + lipDx * lipW,
        y: y + lipDy * lipW,
      };
    }
    return { x, y };
  };

  let velumTip: Vec2 = { x: 614.2, y: 535.9 };
  let dorsalVelumPt: Vec2 = { x: 644.6, y: 423.7 };

  const outSegs: SegCmd[] = PALATE_SEGMENTS.map((seg, idx) => {
    if (seg.cmd === 'M' || seg.cmd === 'L') {
      const p = transformPoint(seg.args[0], seg.args[1], idx);
      return { cmd: seg.cmd, args: [p.x, p.y] };
    }
    if (seg.cmd === 'C') {
      const p1 = transformPoint(seg.args[0], seg.args[1], idx);
      const p2 = transformPoint(seg.args[2], seg.args[3], idx);
      const p3 = transformPoint(seg.args[4], seg.args[5], idx);
      if (idx === 11) velumTip = p3;
      if (idx === 8) dorsalVelumPt = p3;
      return { cmd: 'C', args: [p1.x, p1.y, p2.x, p2.y, p3.x, p3.y] };
    }
    return seg;
  });

  // Approximate horizontal clearance from dorsal velum knee to posterior pharyngeal wall (x ~ 666)
  const pharynxWallX = 666.0;
  const velopharyngealGapPx = Math.max(0, pharynxWallX - dorsalVelumPt.x);

  return {
    path: segsToPath(outSegs),
    velumAngleDeg,
    velumTip,
    velopharyngealGapPx,
  };
}

/**
 * Solve the constrained tongue contour (10 organic control points) + hierarchical jaw/lower-lip rig.
 * Guarantees:
 *   1. Smooth C1 centripetal Catmull-Rom spline (never jagged)
 *   2. Zero penetration into upper teeth / alveolar ridge / palate / velum / pharynx
 *   3. Exact target contact when constriction = 1.0, exact narrow channel when fricative (~0.90)
 */
function buildJawAndConstrainedTongue(state: ArticulatoryState): {
  jawAndTongueBodyPath: string;
  tongueMuscleFillPath: string;
  tongueFiberPaths: string[];
  tongueOutlineOnlyPath: string;
  lowerTeethTransform: string;
  tongueSurfacePoints: Vec2[];
  jawAngleDeg: number;
  metrics: Omit<ConstrictionMetrics, 'velopharyngealGapPx' | 'isNasalOpen'>;
} {
  // Reference SVG (Places_of_articulation.svg) is drawn with a fairly wide-open neutral mouth (~jawOpen 0.55).
  // Rotating counter-clockwise (+deg? No, in SVG y-down, pivoting at (545, 495) on the right,
  // rotating CLOCKWISE (+angle) lifts the left side (chin/lower lip) UPWARD (closing jaw)!
  // Verify: dx = 100 - 545 = -445, dy = 700 - 495 = +205.
  // new_y = pivot.y + dx*sin(a) + dy*cos(a). For a > 0, dx*sin(a) is NEGATIVE -> y DECREASES -> moves UP!
  // So positive angle = CLOSE jaw, negative angle = OPEN jaw further!
  const restJawOpen = 0.58;
  const jawAngleDeg = (restJawOpen - state.jawOpen) * 16.5; // +9.6 deg at closed, -6.9 deg at wide open
  const jawAngleRad = (jawAngleDeg * Math.PI) / 180;

  // Lower lip adjustments on top of jaw rotation:
  // For bilabial closure, lift lower lip up to meet upper lip (~y=445)
  const lipClosureLift = state.lipClosure * 155;
  const lipLabiodentalLift = state.lipLabiodental * 145;
  const lipLabiodentalRetract = state.lipLabiodental * 48;
  const lowerLipDx = -state.lipProtrusion * 15 - state.lipRounding * 5 + lipLabiodentalRetract;
  const lowerLipDy = -lipClosureLift - lipLabiodentalLift - state.lipRounding * 22;

  const transformJawPoint = (x: number, y: number, segIdx: number): Vec2 => {
    // Neck base (seg 0..1) stays fixed; chin/jaw/lower-lip (seg 2..13) rotates smoothly with jaw
    const jawWeight =
      segIdx <= 1 ? 0.0 : segIdx === 2 ? 0.45 : segIdx === 3 ? 0.85 : 1.0;
    let pt = rotateAround({ x, y }, JAW_PIVOT, jawAngleRad * jawWeight);

    // Lower lip vertices in JAW_FRONT_SEGMENTS are indices 6..9 (and blend at 5, 10)
    if (segIdx >= 5 && segIdx <= 10) {
      const lipW =
        segIdx === 7 || segIdx === 8
          ? 1.0
          : segIdx === 6 || segIdx === 9
            ? 0.65
            : 0.25;
      pt = {
        x: pt.x + lowerLipDx * lipW,
        y: pt.y + lowerLipDy * lipW,
      };
    }
    return pt;
  };

  const transformedJawFront: SegCmd[] = JAW_FRONT_SEGMENTS.map((seg, idx) => {
    if (seg.cmd === 'M' || seg.cmd === 'L') {
      const p = transformJawPoint(seg.args[0], seg.args[1], idx);
      return { cmd: seg.cmd, args: [p.x, p.y] };
    }
    if (seg.cmd === 'C') {
      const p1 = transformJawPoint(seg.args[0], seg.args[1], idx);
      const p2 = transformJawPoint(seg.args[2], seg.args[3], idx);
      const p3 = transformJawPoint(seg.args[4], seg.args[5], idx);
      return { cmd: 'C', args: [p1.x, p1.y, p2.x, p2.y, p3.x, p3.y] };
    }
    return seg;
  });

  // Sublingual floor anchor (end of jaw front segment 13)
  const lastJawSeg = transformedJawFront[transformedJawFront.length - 1];
  const sublingualAnchor: Vec2 = {
    x: lastJawSeg.args[lastJawSeg.args.length - 2],
    y: lastJawSeg.args[lastJawSeg.args.length - 1],
  };

  // Vallecula anchor MUST remain locked to the exact start of EPIGLOTTIS_TRACHEA_SEGMENTS
  // (path2170 sub2 seg 20 end = (539.5, 793.4)) to guarantee zero self-intersection/loop at the epiglottis!
  const valleculaAnchor: Vec2 = { x: 539.5, y: 793.4 };

  // --- GENERATE CONSTRAINED TONGUE SURFACE CONTROL POINTS ---
  // Map constriction [0..1] to target normal gap from passive upper wall P(s).
  // constriction = 1.0 -> gap = 2px (firm anatomical contact, zero penetration)
  // constriction = 0.90 -> gap = 14px (fricative narrow turbulent channel)
  // constriction = 0.50 -> gap = 92px (mid vowel)
  // constriction = 0.00 -> gap = 225px (low open floor)
  const constrictionToGap = (c: number, maxGap = 225): number => {
    const cc = clamp(c, 0, 1);
    if (cc >= 0.96) return lerp(8, 2, (cc - 0.96) / 0.04);
    if (cc >= 0.85) return lerp(22, 8, (cc - 0.85) / 0.11);
    return lerp(maxGap, 22, Math.pow(cc / 0.85, 1.35));
  };

  // Tip target along P(s) — keep tip strictly locked to normal gap even under retroflex curl!
  const tipWall = sampleUpperWall(state.tongueTipPlace);
  const tipGap = constrictionToGap(state.tongueTipConstriction, 205 + state.jawOpen * 35);
  const tipTarget: Vec2 = {
    x: tipWall.x + tipWall.nx * tipGap,
    y: tipWall.y + tipWall.ny * tipGap,
  };

  // Dorsum target along P(s)
  const dorsumWall = sampleUpperWall(state.tongueDorsumPlace);
  const dorsumGap = constrictionToGap(state.tongueDorsumConstriction, 215 + state.jawOpen * 25);
  const dorsumTarget: Vec2 = {
    x: dorsumWall.x + dorsumWall.nx * dorsumGap,
    y: dorsumWall.y + dorsumWall.ny * dorsumGap,
  };

  // Construct 9 smoothly ordered surface points from under-blade -> tip -> blade -> predorsum -> mediodorsum -> postdorsum -> root -> vallecula
  // Base relaxed tongue skeleton (in jaw-coupled coordinates) blended cleanly with active targets
  const jawLiftOffset = (restJawOpen - state.jawOpen) * 48;

  // Under-tip (sublingual curve): curls forward-up when retroflex!
  const underTip: Vec2 = {
    x: lerp(sublingualAnchor.x - 16, tipTarget.x - 14, 0.55) - state.retroflexCurl * 24,
    y: lerp(sublingualAnchor.y - 28, tipTarget.y + 38, 0.55) - state.retroflexCurl * 10,
  };

  // Blade sits just behind tip along wall parameter
  const bladeS = clamp(state.tongueTipPlace + 0.075 + state.retroflexCurl * 0.025, 0.12, 0.34);
  const bladeWall = sampleUpperWall(bladeS);
  const bladeConstr = Math.max(
    state.tongueTipConstriction * (1 - state.retroflexCurl * 0.42),
    state.tongueDorsumConstriction * smoothstep(0.52, 0.28, state.tongueDorsumPlace) * 0.85
  );
  const bladeGap = constrictionToGap(bladeConstr, 195 + state.jawOpen * 25);
  const bladePt: Vec2 = {
    x: bladeWall.x + bladeWall.nx * bladeGap,
    y: bladeWall.y + bladeWall.ny * bladeGap + state.retroflexCurl * 34,
  };

  // Predorsum (palatal region)
  const preS = clamp(lerp(bladeS, state.tongueDorsumPlace, 0.52), 0.22, 0.44);
  const preWall = sampleUpperWall(preS);
  const preInfluence = Math.exp(-Math.pow((preS - state.tongueDorsumPlace) / 0.15, 2));
  const preConstr = clamp(
    state.tongueDorsumConstriction * (0.55 + 0.45 * preInfluence) +
      state.tongueTipConstriction * 0.16 * (1 - state.retroflexCurl),
    0,
    0.98
  );
  const preGap = constrictionToGap(preConstr, 185 + state.jawOpen * 22);
  const preDorsumPt: Vec2 = {
    x: preWall.x + preWall.nx * preGap,
    y: preWall.y + preWall.ny * preGap,
  };

  // Mediodorsum (peak of tongue body = dorsumTarget)
  const medioDorsumPt: Vec2 = { ...dorsumTarget };

  // Postdorsum (velar/uvular slope)
  const postS = clamp(state.tongueDorsumPlace + 0.14, 0.46, 0.68);
  const postWall = sampleUpperWall(postS);
  const postConstr = clamp(
    state.tongueDorsumConstriction * 0.7 + (state.tongueDorsumPlace > 0.46 ? 0.16 : 0.0) - state.tongueRootAdvance * 0.12,
    0.15,
    0.95
  );
  const postGap = constrictionToGap(postConstr, 175);
  const postDorsumPt: Vec2 = {
    x: postWall.x + postWall.nx * postGap - state.tongueRootAdvance * 18,
    y: postWall.y + postWall.ny * postGap,
  };

  // Upper & lower tongue root facing pharynx — monotonically descending into valleculaAnchor (539.5, 793.4)
  // without looping behind x=536 so the epiglottis junction stays completely clean!
  const root1Wall = sampleUpperWall(0.75);
  const root1Gap = clamp(
    165 - state.tongueDorsumConstriction * (state.tongueDorsumPlace > 0.46 ? 26 : 0) + state.tongueRootAdvance * 32,
    85,
    210
  );
  const tongueRootUpper: Vec2 = {
    x: Math.min(542, root1Wall.x + root1Wall.nx * root1Gap),
    y: clamp(root1Wall.y + root1Wall.ny * root1Gap - jawLiftOffset * 0.15, 575, 650),
  };

  const tongueRootLower: Vec2 = {
    x: clamp(lerp(tongueRootUpper.x, valleculaAnchor.x, 0.72), 495, 535),
    y: clamp(lerp(tongueRootUpper.y, valleculaAnchor.y, 0.62), 685, 750),
  };

  let rawPoints: Vec2[] = [
    sublingualAnchor,
    underTip,
    tipTarget,
    bladePt,
    preDorsumPt,
    medioDorsumPt,
    postDorsumPt,
    tongueRootUpper,
    tongueRootLower,
    valleculaAnchor,
  ];

  // --- HARD NON-PENETRATION CONSTRAINT SOLVER ---
  // Enforce that neither control points nor chord midpoints cross the passive upper wall P(s).
  const minClearancePx = 2.0;
  const clampToSafeLumen = (pts: Vec2[]) => {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < pts.length - 1; i++) {
        const proj = projectOntoWall(pts[i], 0.04, 0.96);
        if (proj.signedDist < minClearancePx) {
          const push = minClearancePx - proj.signedDist;
          pts[i] = {
            x: pts[i].x + proj.sample.nx * push,
            y: pts[i].y + proj.sample.ny * push,
          };
        }
        if (i >= 2 && i <= 6 && pts[i].x < 138) {
          pts[i].x = 138;
        }
      }
      // Also guard chords between adjacent surface control points against concave wall clipping
      for (let i = 2; i <= 6; i++) {
        for (const u of [0.25, 0.5, 0.75]) {
          const mid = {
            x: lerp(pts[i].x, pts[i + 1].x, u),
            y: lerp(pts[i].y, pts[i + 1].y, u),
          };
          const proj = projectOntoWall(mid, 0.04, 0.94);
          if (proj.signedDist < 1.2) {
            const push = 1.6 - proj.signedDist;
            pts[i] = {
              x: pts[i].x + proj.sample.nx * push * (1 - u),
              y: pts[i].y + proj.sample.ny * push * (1 - u),
            };
            pts[i + 1] = {
              x: pts[i + 1].x + proj.sample.nx * push * u,
              y: pts[i + 1].y + proj.sample.ny * push * u,
            };
          }
        }
      }
    }
  };

  clampToSafeLumen(rawPoints);

  // Gentle single-pass Laplacian relaxation on intermediate non-target points
  // so curvature stays muscular and organic without losing target accuracy
  const relaxed = rawPoints.map((p) => ({ ...p }));
  for (const idx of [3, 4, 6, 7]) {
    relaxed[idx] = {
      x: lerp(rawPoints[idx].x, (rawPoints[idx - 1].x + rawPoints[idx + 1].x) * 0.5, 0.22),
      y: lerp(rawPoints[idx].y, (rawPoints[idx - 1].y + rawPoints[idx + 1].y) * 0.5, 0.22),
    };
  }
  clampToSafeLumen(relaxed);
  rawPoints = relaxed;

  // Measure actual geometric constriction & penetration across densely sampled tongue surface
  let minGapPx = Infinity;
  let minGapPlaceS = 0.25;
  let minGapWallPoint: Vec2 = { x: 380, y: 345 };
  let minGapTonguePoint: Vec2 = rawPoints[5];
  let maxPenetrationPx = 0;

  // Dense check on surface points [tip .. tongueRootUpper] (indices 2..7)
  for (let i = 2; i <= 7; i++) {
    const pA = rawPoints[i];
    const pB = rawPoints[Math.min(i + 1, 7)];
    const steps = i === 7 ? 1 : 6;
    for (let k = 0; k < steps; k++) {
      const pt = {
        x: lerp(pA.x, pB.x, k / steps),
        y: lerp(pA.y, pB.y, k / steps),
      };
      const proj = projectOntoWall(pt, 0.04, 0.94);
      if (proj.signedDist < 0) {
        maxPenetrationPx = Math.max(maxPenetrationPx, -proj.signedDist);
      }
      const gap = Math.max(0, proj.signedDist);
      if (gap < minGapPx) {
        minGapPx = gap;
        minGapPlaceS = proj.sample.s;
        minGapWallPoint = { x: proj.sample.x, y: proj.sample.y };
        minGapTonguePoint = pt;
      }
    }
  }

  // Also include bilabial closure in oral seal check
  const isLipSealed = state.lipClosure > 0.92;
  const isSealedOral =
    state.airflowManner !== 'lateral' &&
    state.airflowManner !== 'trill' &&
    (isLipSealed || minGapPx <= 5.5);
  if (isLipSealed) {
    minGapPx = 0;
    minGapPlaceS = PLACE_LANDMARKS.labial.s;
    const lw = sampleUpperWall(0.0);
    minGapWallPoint = { x: lw.x, y: lw.y };
    minGapTonguePoint = { x: lw.x, y: lw.y + 4 };
  }

  // Assemble the seamless closed SVG path:
  // transformedJawFront (neck -> chin -> lower lip -> lower gum -> sublingualAnchor)
  // + smooth centripetal Catmull-Rom tongue spline (sublingualAnchor -> ... -> valleculaAnchor)
  // + epiglottis & anterior larynx & trachea front -> Z
  const jawPrefixD = segsToPath(transformedJawFront);
  const tongueSubpathD = pointsToSmoothSvgSubpath(rawPoints, false);
  const epiglottisSuffixD = segsToPath(EPIGLOTTIS_TRACHEA_SEGMENTS);

  const jawAndTongueBodyPath = `${jawPrefixD} ${tongueSubpathD} ${epiglottisSuffixD} Z`;
  const tongueOutlineOnlyPath = pointsToSmoothSvgSubpath(rawPoints.slice(1, 9), true);

  // Separate closed muscular tongue silhouette (clipped inside jawAndTongueBodyPath)
  // so skin/chin/neck reads as warm human skin while the tongue stands out as a distinct muscle.
  const floorBack: Vec2 = { x: 468, y: 816 };
  const floorMid = rotateAround({ x: 332, y: 818 }, JAW_PIVOT, jawAngleRad * 0.65);
  const floorFront = rotateAround({ x: 228, y: 746 }, JAW_PIVOT, jawAngleRad * 0.95);
  const tongueFullTop = pointsToSmoothSvgSubpath(rawPoints, true);
  const tongueMuscleFillPath =
    `${tongueFullTop} C ${floorBack.x.toFixed(1)},${floorBack.y.toFixed(1)} ` +
    `${floorMid.x.toFixed(1)},${floorMid.y.toFixed(1)} ` +
    `${floorFront.x.toFixed(1)},${floorFront.y.toFixed(1)} ` +
    `Q ${(floorFront.x - 10).toFixed(1)},${((floorFront.y + sublingualAnchor.y) * 0.5).toFixed(1)} ` +
    `${sublingualAnchor.x.toFixed(1)},${sublingualAnchor.y.toFixed(1)} Z`;

  // Subtle fanning genioglossus muscle-fiber guide curves inside the tongue body
  const fiberOrigin = rotateAround({ x: 245, y: 745 }, JAW_PIVOT, jawAngleRad * 0.85);
  const makeFiber = (target: Vec2, pullX: number, pullY: number) => {
    const endX = lerp(fiberOrigin.x, target.x, 0.72);
    const endY = lerp(fiberOrigin.y, target.y, 0.72);
    const ctrlX = lerp(fiberOrigin.x, endX, 0.52) + pullX;
    const ctrlY = lerp(fiberOrigin.y, endY, 0.52) + pullY;
    return `M ${fiberOrigin.x.toFixed(1)},${fiberOrigin.y.toFixed(1)} Q ${ctrlX.toFixed(1)},${ctrlY.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}`;
  };
  const tongueFiberPaths = [
    makeFiber(rawPoints[3], -14, -10),
    makeFiber(rawPoints[5], -6, -24),
    makeFiber(rawPoints[6], 18, -14),
  ];

  const lowerTeethTransform = `rotate(${jawAngleDeg.toFixed(2)} ${JAW_PIVOT.x} ${JAW_PIVOT.y})`;

  return {
    jawAndTongueBodyPath,
    tongueMuscleFillPath,
    tongueFiberPaths,
    tongueOutlineOnlyPath,
    lowerTeethTransform,
    tongueSurfacePoints: rawPoints,
    jawAngleDeg,
    metrics: {
      minGapPx: Number(minGapPx.toFixed(1)),
      minGapPlaceS: Number(minGapPlaceS.toFixed(3)),
      minGapPlaceNameJa: nearestLandmarkLabel(minGapPlaceS),
      minGapWallPoint,
      minGapTonguePoint,
      maxPenetrationPx: Number(maxPenetrationPx.toFixed(2)),
      isSealedOral,
    },
  };
}

/**
 * Compute smooth oral and nasal airflow streamlines routed cleanly through the ACTUAL open channel
 * between the passive upper wall and the solved tongue surface.
 */
function buildAirflowPaths(
  state: ArticulatoryState,
  tonguePts: Vec2[],
  metrics: ConstrictionMetrics
): {
  oralAirflowPath: string;
  nasalAirflowPath: string;
  turbulencePoints: Array<{ x: number; y: number; intensity: number }>;
  pressurePoint: Vec2 | null;
} {
  // Start in trachea below glottis -> through glottis -> mid-pharynx -> behind velum -> over tongue -> out lips
  const baseSamples: Vec2[] = [
    { x: 706, y: 995 },
    { x: 696, y: 942 }, // glottis
    { x: 658, y: 840 },
    { x: 630, y: 720 },
  ];

  // Midpoints routed strictly inside the open lumen between upper wall and tongue surface (indices 7 -> 2)
  const oralMidpoints: Vec2[] = [];
  for (let i = 7; i >= 2; i--) {
    const tp = tonguePts[i];
    const proj = projectOntoWall(tp, 0.04, 0.94);
    const isBlockedHere =
      (state.airflowManner === 'plosive_hold' || state.airflowManner === 'nasal') &&
      proj.signedDist <= 8.5;
    // Place streamline closer to the open upper channel when clearance is wide so it never grazes the tongue
    const gap = Math.max(4, proj.signedDist);
    const offsetFromWall = Math.min(gap * 0.5, 42);
    const mid: Vec2 = {
      x: proj.sample.x + proj.sample.nx * offsetFromWall,
      y: proj.sample.y + proj.sample.ny * offsetFromWall,
    };
    oralMidpoints.push(mid);
    if (isBlockedHere) {
      break;
    }
  }

  const exitPts: Vec2[] =
    (state.airflowManner === 'plosive_hold' || state.airflowManner === 'nasal') && metrics.isSealedOral
      ? []
      : [
          { x: 118 - state.lipProtrusion * 14, y: lerp(492, 462, state.lipRounding * 0.45 + state.lipClosure * 0.35) },
          { x: 24, y: lerp(496, 468, state.lipRounding * 0.4) },
        ];

  const oralPts = [...baseSamples, ...oralMidpoints, ...exitPts];
  const oralAirflowPath = pointsToSmoothSvgSubpath(oralPts, true);

  // Nasal airflow path (only rendered when velumOpen > 0.25)
  const nasalPts: Vec2[] = [
    { x: 706, y: 995 },
    { x: 696, y: 942 },
    { x: 658, y: 840 },
    { x: 642, y: 675 },
    { x: 642, y: 525 },
    ...NASAL_AIRWAY_POINTS.map(([x, y]) => ({ x, y })),
  ];
  const nasalAirflowPath = pointsToSmoothSvgSubpath(nasalPts, true);

  const turbulencePoints: Array<{ x: number; y: number; intensity: number }> = [];
  if (
    state.airflowManner === 'fricative' ||
    state.airflowManner === 'affricate' ||
    state.airflowManner === 'plosive_release' ||
    state.airflowManner === 'trill'
  ) {
    if (state.glottalState === 'breathy_fricative') {
      // Glottal friction (Ukrainian г [ɦ] or Swedish h [h])
      turbulencePoints.push({ x: 695, y: 940, intensity: 1.0 });
    } else if (state.lipLabiodental > 0.7) {
      turbulencePoints.push({ x: 145, y: 432, intensity: 0.9 });
    } else {
      turbulencePoints.push({
        x: lerp(metrics.minGapWallPoint.x, metrics.minGapTonguePoint.x, 0.5),
        y: lerp(metrics.minGapWallPoint.y, metrics.minGapTonguePoint.y, 0.5),
        intensity: state.airflowManner === 'plosive_release' ? 1.0 : 0.85,
      });
    }
  }

  let pressurePoint: Vec2 | null = null;
  if (state.airflowManner === 'plosive_hold' && metrics.isSealedOral) {
    pressurePoint = {
      x: metrics.minGapWallPoint.x + 28,
      y: metrics.minGapWallPoint.y + 24,
    };
  }

  return { oralAirflowPath, nasalAirflowPath, turbulencePoints, pressurePoint };
}

/** Master solver: ArticulatoryState -> complete anatomically constrained SVG geometry */
export function solveVocalTract(state: ArticulatoryState): SolvedVocalTractGeometry {
  const palate = buildPalateAndVelumPath(state);
  const jawTongue = buildJawAndConstrainedTongue(state);
  const isNasalOpen = state.velumOpen > 0.3 && palate.velopharyngealGapPx > 6;

  const metrics: ConstrictionMetrics = {
    ...jawTongue.metrics,
    velopharyngealGapPx: Number(palate.velopharyngealGapPx.toFixed(1)),
    isNasalOpen,
  };

  const airflow = buildAirflowPaths(state, jawTongue.tongueSurfacePoints, metrics);

  return {
    palateAndVelumPath: palate.path,
    jawAndTongueBodyPath: jawTongue.jawAndTongueBodyPath,
    tongueMuscleFillPath: jawTongue.tongueMuscleFillPath,
    tongueFiberPaths: jawTongue.tongueFiberPaths,
    tongueOutlineOnlyPath: jawTongue.tongueOutlineOnlyPath,
    lowerTeethTransform: jawTongue.lowerTeethTransform,
    oralAirflowPath: airflow.oralAirflowPath,
    nasalAirflowPath: airflow.nasalAirflowPath,
    turbulencePoints: airflow.turbulencePoints,
    pressurePoint: airflow.pressurePoint,
    tongueSurfacePoints: jawTongue.tongueSurfacePoints,
    metrics,
    jawAngleDeg: Number(jawTongue.jawAngleDeg.toFixed(1)),
    velumAngleDeg: Number(palate.velumAngleDeg.toFixed(1)),
    velumTip: palate.velumTip,
  };
}

export { LOWER_TEETH_PATH };
