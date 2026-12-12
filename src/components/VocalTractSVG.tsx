import React, { useState } from 'react';
import {
  ANATOMY_VIEWBOX,
  GLOTTIS_CENTER,
  LOWER_TEETH_PATH,
  POSTERIOR_LARYNX_PATH,
  SKULL_AND_PHARYNX_PATH,
  UPPER_TEETH_PATH,
  VOCAL_FOLDS_PATH,
} from '../data/anatomyGeometry';
import { ArticulatoryState, SolvedVocalTractGeometry } from '../engine/vocalTractRig';
import { UiStrings } from '../i18n/translations';

export const ORGAN_IDS = [
  'tongue',
  'lips',
  'alveolar',
  'hard_palate',
  'velum',
  'nasal_cavity',
  'glottis',
] as const;

export type OrganId = (typeof ORGAN_IDS)[number];

interface Props {
  state: ArticulatoryState;
  solved: SolvedVocalTractGeometry;
  ghostSolved?: SolvedVocalTractGeometry | null;
  ghostLabel?: string;
  showAirflow: boolean;
  showLabels: boolean;
  isPlaying: boolean;
  selectedOrgan: string | null;
  onSelectOrgan: (organId: string) => void;
  ui: UiStrings;
  masked?: boolean;
}

/** Estimate pill width safely across Latin, Cyrillic, and Japanese characters */
function estimatePillWidth(text: string, fontSize = 15): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    // CJK / Hiragana / Katakana / Fullwidth punctuation
    if (code >= 0x3000) {
      units += 1.04;
    } else if (ch === ' ' || ch === 'i' || ch === 'l' || ch === 'і' || ch === 'ї' || ch === '(' || ch === ')') {
      units += 0.42;
    } else if (ch === 'W' || ch === 'M' || ch === 'Ж' || ch === 'Ш' || ch === 'Щ' || ch === 'Ю') {
      units += 0.82;
    } else {
      units += 0.58;
    }
  }
  return Math.max(54, Math.ceil(units * fontSize + 24));
}

// Fixed ivory Hard Palate + Maxilla bone inlay strictly inside the stationary portion of PALATE_SEGMENTS
const HARD_PALATE_BONE_PATH =
  'M 200,356 C 198,324 203,294 220,289 C 244,286 270,299 309,309 C 368,321 432,326 502,335 C 512,337 513,347 501,348 C 436,342 368,337 308,331 C 278,329 260,344 240,362 C 225,373 204,373 200,356 Z';

// Mandible bone cross-section strictly inside the chin below LOWER_TEETH_PATH (rotates with jaw)
const MANDIBLE_BONE_PATH =
  'M 164,758 C 185,765 194,807 180,846 C 170,872 146,876 135,853 C 123,827 131,781 147,762 C 153,755 159,756 164,758 Z';

// Subtle nasal conchae (turbinate ridges) inside the dark nasal chamber
const NASAL_CONCHAE_PATHS = [
  'M 205,118 C 268,84 378,74 468,118 C 492,130 492,150 462,148 C 390,142 292,132 214,142 C 196,144 192,126 205,118 Z',
  'M 176,174 C 248,148 378,154 474,186 C 496,194 494,214 466,214 C 384,210 264,200 184,200 C 166,200 162,180 176,174 Z',
];

// Subtle cervical vertebrae blocks along the posterior neck (clipped inside SKULL_AND_PHARYNX_PATH)
const CERVICAL_VERTEBRAE = [
  { x: 718, y: 458, w: 68, h: 48, rot: 4 },
  { x: 726, y: 522, w: 70, h: 50, rot: 8 },
  { x: 738, y: 588, w: 72, h: 52, rot: 12 },
  { x: 754, y: 654, w: 74, h: 52, rot: 16 },
  { x: 774, y: 720, w: 74, h: 52, rot: 19 },
];

export const VocalTractSVG: React.FC<Props> = ({
  state,
  solved,
  ghostSolved,
  ghostLabel,
  showAirflow,
  showLabels,
  isPlaying,
  selectedOrgan,
  onSelectOrgan,
  ui,
  masked = false,
}) => {
  const [hoveredOrgan, setHoveredOrgan] = useState<string | null>(null);
  const activeOrgan = hoveredOrgan ?? selectedOrgan;

  const isVoiced = state.glottalState === 'voiced';
  const isBreathy = state.glottalState === 'breathy_fricative';
  const airflowColor = isVoiced ? '#fb923c' : isBreathy ? '#f472b6' : '#38bdf8';

  const organHighlight = (id: string) =>
    activeOrgan === id ? 'drop-shadow(0 0 10px rgba(56, 189, 248, 0.72))' : undefined;

  // Determine the single clearest active articulation focus point for a subtle target glow
  const focusPoint = (() => {
    if (masked) return null;
    if (isBreathy) return { x: GLOTTIS_CENTER.x, y: GLOTTIS_CENTER.y, color: '#f472b6' };
    if (state.lipClosure > 0.82) return { x: 102, y: 446, color: '#fbbf24' };
    if (state.lipLabiodental > 0.65) return { x: 146, y: 432, color: '#38bdf8' };
    if (solved.metrics.minGapPx < 36) {
      return {
        x: (solved.metrics.minGapWallPoint.x + solved.metrics.minGapTonguePoint.x) * 0.5,
        y: (solved.metrics.minGapWallPoint.y + solved.metrics.minGapTonguePoint.y) * 0.5,
        color: solved.metrics.minGapPx <= 8 ? '#fbbf24' : '#38bdf8',
      };
    }
    return null;
  })();

  const throatLabelText = isVoiced
    ? ui.svgThroatVoiced
    : isBreathy
      ? ui.svgThroatBoth
      : ui.svgThroatBreath;

  const ghostBannerText = ghostLabel ? ui.svgGhostPrefix(ghostLabel) : '';
  const ghostBannerW = Math.min(540, estimatePillWidth(ghostBannerText, 16) + 12);

  // Reusable clean SVG pill badge with optional leader line
  const renderLabelPill = (opts: {
    cx: number;
    cy: number;
    text: string;
    color: string;
    organId: OrganId;
    leaderTo?: { x: number; y: number };
    alignRightAt?: number;
  }) => {
    const w = estimatePillWidth(opts.text, 15);
    const h = 28;
    const x = opts.alignRightAt !== undefined ? opts.alignRightAt - w : opts.cx - w * 0.5;
    const y = opts.cy - h * 0.5;
    const anchorX = opts.alignRightAt !== undefined ? opts.alignRightAt : opts.cx;
    const isSel = activeOrgan === opts.organId;

    return (
      <g
        className="vt-clickable"
        onMouseEnter={() => setHoveredOrgan(opts.organId)}
        onMouseLeave={() => setHoveredOrgan(null)}
        onClick={() => onSelectOrgan(opts.organId)}
      >
        {opts.leaderTo && (
          <>
            <line
              x1={anchorX}
              y1={opts.alignRightAt !== undefined ? opts.cy : y + h}
              x2={opts.leaderTo.x}
              y2={opts.leaderTo.y}
              stroke={isSel ? '#38bdf8' : 'rgba(226, 232, 240, 0.55)'}
              strokeWidth={isSel ? '2.2' : '1.6'}
              strokeDasharray="3 3"
            />
            <circle
              cx={opts.leaderTo.x}
              cy={opts.leaderTo.y}
              r={isSel ? '4.5' : '3.5'}
              fill={isSel ? '#38bdf8' : opts.color}
              stroke="#0f172a"
              strokeWidth="1.5"
            />
          </>
        )}
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx="8"
          fill={isSel ? 'rgba(14, 116, 144, 0.88)' : 'rgba(11, 18, 32, 0.82)'}
          stroke={isSel ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)'}
          strokeWidth={isSel ? '1.8' : '1.2'}
        />
        <text
          x={x + w * 0.5}
          y={opts.cy + 5.5}
          textAnchor="middle"
          fill={opts.color}
          fontSize="15"
          fontWeight="600"
        >
          {opts.text}
        </text>
      </g>
    );
  };

  return (
    <div className="vt-svg-wrap">
      <svg
        viewBox={`0 0 ${ANATOMY_VIEWBOX.width} ${ANATOMY_VIEWBOX.height}`}
        className="vt-svg"
        role="img"
        aria-label={ui.tagline}
      >
        <defs>
          <radialGradient id="lumenBg" cx="44%" cy="46%" r="64%">
            <stop offset="0%" stopColor="#17243b" />
            <stop offset="68%" stopColor="#0e1729" />
            <stop offset="100%" stopColor="#070c17" />
          </radialGradient>

          {/* Warm skin & head exterior tissue */}
          <linearGradient id="skinTissue" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e5b8a7" />
            <stop offset="48%" stopColor="#cc9284" />
            <stop offset="100%" stopColor="#9f685f" />
          </linearGradient>

          {/* Horizontal palate gradient: warm mucosal front -> distinct rosy flexible soft palate flap */}
          <linearGradient id="palateTissue" x1="0%" y1="0%" x2="100%" y2="12%">
            <stop offset="0%" stopColor="#e3b1a1" />
            <stop offset="68%" stopColor="#d49689" />
            <stop offset="79%" stopColor="#d47d86" />
            <stop offset="100%" stopColor="#bb5b6b" />
          </linearGradient>

          {/* Distinct lively coral muscular tongue */}
          <linearGradient id="tongueMuscle" x1="15%" y1="15%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#ef838d" />
            <stop offset="50%" stopColor="#d35b69" />
            <stop offset="100%" stopColor="#9d3c4a" />
          </linearGradient>

          {/* Ivory skeletal bone (hard palate maxilla + lower mandible) */}
          <linearGradient id="boneIvory" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fbf4e6" />
            <stop offset="62%" stopColor="#ebdcc3" />
            <stop offset="100%" stopColor="#d1bc9d" />
          </linearGradient>

          {/* Crisp tooth enamel */}
          <linearGradient id="enamelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="75%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>

          {/* Active contact radial glow */}
          <radialGradient id="focusHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde68a" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#fbbf24" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </radialGradient>

          <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="quizBlur" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="16" />
          </filter>

          <clipPath id="anatomyClip">
            <rect x="0" y="0" width={ANATOMY_VIEWBOX.width} height={ANATOMY_VIEWBOX.height} rx="18" />
          </clipPath>

          <clipPath id="skullClip">
            <path d={SKULL_AND_PHARYNX_PATH} />
          </clipPath>

          <clipPath id="jawBodyClip">
            <path d={solved.jawAndTongueBodyPath} />
          </clipPath>
        </defs>

        <g clipPath="url(#anatomyClip)">
          <rect
            x="0"
            y="0"
            width={ANATOMY_VIEWBOX.width}
            height={ANATOMY_VIEWBOX.height}
            fill="url(#lumenBg)"
          />

          {/* Subtle Nasal Conchae (turbinate folds) so upper dark cavity reads instantly as the nose */}
          <g pointerEvents="none" opacity={solved.metrics.isNasalOpen && !masked ? 0.55 : 0.34}>
            {NASAL_CONCHAE_PATHS.map((d, i) => (
              <path
                key={i}
                d={d}
                fill={solved.metrics.isNasalOpen && !masked ? 'rgba(52, 211, 153, 0.16)' : 'rgba(148, 163, 184, 0.12)'}
                stroke={solved.metrics.isNasalOpen && !masked ? 'rgba(110, 231, 183, 0.35)' : 'rgba(148, 163, 184, 0.2)'}
                strokeWidth="2"
              />
            ))}
          </g>

          {/* Clickable Nasal Cavity Hit Area */}
          <path
            d="M 110,250 Q 320,80 570,220 Q 645,280 655,380 Q 520,310 140,260 Z"
            fill={activeOrgan === 'nasal_cavity' ? 'rgba(52, 211, 153, 0.14)' : 'transparent'}
            className="vt-clickable"
            onMouseEnter={() => setHoveredOrgan('nasal_cavity')}
            onMouseLeave={() => setHoveredOrgan(null)}
            onClick={() => onSelectOrgan('nasal_cavity')}
          />

          {/* Fixed Skull, Nose, Forehead & Posterior Neck/Throat */}
          <path
            d={SKULL_AND_PHARYNX_PATH}
            fill="url(#skinTissue)"
            stroke="#442523"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Subtle cervical spine vertebrae inside the back of the neck */}
          <g clipPath="url(#skullClip)" pointerEvents="none" opacity="0.34">
            {CERVICAL_VERTEBRAE.map((v, i) => (
              <rect
                key={i}
                x={v.x}
                y={v.y}
                width={v.w}
                height={v.h}
                rx="13"
                transform={`rotate(${v.rot} ${v.x} ${v.y})`}
                fill="url(#boneIvory)"
                stroke="#7c6854"
                strokeWidth="2"
              />
            ))}
          </g>

          {/* Subtle nose-bridge skin rim + nostril wing crease for immediate human face recognition */}
          <g pointerEvents="none">
            <path
              d="M 185,4 C 132,36 86,126 37,190 C 19,213 17,232 23,241"
              fill="none"
              stroke="rgba(255, 237, 224, 0.45)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M 46,236 C 58,218 76,220 88,236"
              fill="none"
              stroke="#6b3b36"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.55"
            />
          </g>

          <path
            d={POSTERIOR_LARYNX_PATH}
            fill="url(#skinTissue)"
            stroke="#442523"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Interior Dynamic Anatomy (blurred when Ear Quiz is in hidden guessing phase) */}
          <g filter={masked ? 'url(#quizBlur)' : undefined} opacity={masked ? 0.32 : 1}>
            {/* Lower Jaw/Chin/Neck Skin + Separate Coral Muscular Tongue */}
            <g
              style={{ filter: organHighlight('tongue') }}
              className="vt-clickable"
              onMouseEnter={() => setHoveredOrgan('tongue')}
              onMouseLeave={() => setHoveredOrgan(null)}
              onClick={() => onSelectOrgan('tongue')}
            >
              {/* Warm skin outer chin, lower lip & anterior neck */}
              <path
                d={solved.jawAndTongueBodyPath}
                fill="url(#skinTissue)"
                stroke="#442523"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />

              {/* Distinct coral muscular tongue body clipped strictly inside jaw contour */}
              <g clipPath="url(#jawBodyClip)">
                <path
                  d={solved.tongueMuscleFillPath}
                  fill="url(#tongueMuscle)"
                  stroke="rgba(124, 45, 59, 0.32)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Soft fanning muscle-fiber curves inside tongue body */}
                {solved.tongueFiberPaths.map((fp, i) => (
                  <path
                    key={i}
                    d={fp}
                    fill="none"
                    stroke="#fda4af"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    opacity="0.24"
                  />
                ))}
              </g>

              {/* Bright dorsal highlight tracing the active tongue surface */}
              <path
                d={solved.tongueOutlineOnlyPath}
                fill="none"
                stroke="#fecdd3"
                strokeWidth="4.2"
                strokeLinecap="round"
                opacity="0.72"
              />
            </g>

            {/* Lower Jawbone (Mandible) Cross-Section + Lower Tooth rotating rigidly with jaw */}
            <g transform={solved.lowerTeethTransform}>
              <path
                d={MANDIBLE_BONE_PATH}
                fill="url(#boneIvory)"
                stroke="#85705a"
                strokeWidth="2.5"
                opacity="0.88"
                pointerEvents="none"
              />
              <path
                d={LOWER_TEETH_PATH}
                fill="url(#enamelGrad)"
                stroke="#334155"
                strokeWidth="3"
              />
            </g>

            {/* Upper Lip, Hard Palate & Moving Soft Palate Flap */}
            <g
              style={{ filter: organHighlight('velum') ?? organHighlight('hard_palate') }}
              className="vt-clickable"
              onMouseEnter={() => setHoveredOrgan('velum')}
              onMouseLeave={() => setHoveredOrgan(null)}
              onClick={() => onSelectOrgan('velum')}
            >
              <path
                d={solved.palateAndVelumPath}
                fill="url(#palateTissue)"
                stroke="#442523"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              {/* Fixed Ivory Hard Palate Bone Inlay (shows clearly where solid bone ends and moving flap starts) */}
              <path
                d={HARD_PALATE_BONE_PATH}
                fill="url(#boneIvory)"
                stroke="#85705a"
                strokeWidth="2.4"
                opacity="0.9"
                onMouseEnter={(e) => {
                  e.stopPropagation();
                  setHoveredOrgan('hard_palate');
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectOrgan('hard_palate');
                }}
              />
            </g>

            {/* Upper Tooth */}
            <path
              d={UPPER_TEETH_PATH}
              fill="url(#enamelGrad)"
              stroke="#334155"
              strokeWidth="3"
              className="vt-clickable"
              onMouseEnter={() => setHoveredOrgan('alveolar')}
              onMouseLeave={() => setHoveredOrgan(null)}
              onClick={() => onSelectOrgan('alveolar')}
            />

            {/* Vocal Folds */}
            <g
              className={`vt-clickable ${isVoiced || isBreathy ? 'vt-vocal-vibrate' : ''}`}
              style={{
                transformOrigin: `${GLOTTIS_CENTER.x}px ${GLOTTIS_CENTER.y}px`,
                filter: organHighlight('glottis'),
              }}
              onMouseEnter={() => setHoveredOrgan('glottis')}
              onMouseLeave={() => setHoveredOrgan(null)}
              onClick={() => onSelectOrgan('glottis')}
            >
              {(isVoiced || isBreathy) && (
                <ellipse
                  cx={GLOTTIS_CENTER.x}
                  cy={GLOTTIS_CENTER.y}
                  rx="66"
                  ry="26"
                  transform={`rotate(-18 ${GLOTTIS_CENTER.x} ${GLOTTIS_CENTER.y})`}
                  fill={isBreathy ? 'rgba(244, 114, 182, 0.25)' : 'rgba(251, 146, 60, 0.28)'}
                  filter="url(#softGlow)"
                />
              )}
              <path
                d={VOCAL_FOLDS_PATH}
                fill={isVoiced ? '#fde68a' : isBreathy ? '#fbcfe8' : '#e2e8f0'}
                stroke={isVoiced ? '#ea580c' : isBreathy ? '#db2777' : '#334155'}
                strokeWidth="3.5"
              />
              <line
                x1="654"
                y1="965"
                x2="740"
                y2="940"
                stroke={isVoiced ? '#dc2626' : isBreathy ? '#be185d' : '#0f172a'}
                strokeWidth={state.glottalState === 'voiceless' ? '7' : isBreathy ? '5' : '3'}
                strokeLinecap="round"
              />
            </g>

            {/* Active Contact / Focus Glow */}
            {focusPoint && (
              <g pointerEvents="none" transform={`translate(${focusPoint.x}, ${focusPoint.y})`}>
                <circle r="38" fill="url(#focusHalo)" />
                <circle
                  r="19"
                  fill="none"
                  stroke={focusPoint.color}
                  strokeWidth="2.8"
                  strokeDasharray="6 5"
                  opacity="0.88"
                />
              </g>
            )}

            {/* Open Nasal Port Glow when Velum Lowers */}
            {solved.metrics.isNasalOpen && !masked && (
              <circle
                cx="646"
                cy="412"
                r="26"
                fill="rgba(52, 211, 153, 0.22)"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeDasharray="5 5"
                pointerEvents="none"
              />
            )}

            {/* Ghost Comparison Overlay */}
            {ghostSolved && !masked && (
              <g className="vt-ghost-layer" pointerEvents="none">
                <path
                  d={ghostSolved.tongueOutlineOnlyPath}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="6"
                  strokeDasharray="14 10"
                  strokeLinecap="round"
                  opacity="0.92"
                  filter="url(#softGlow)"
                />
                <path
                  d={ghostSolved.palateAndVelumPath}
                  fill="rgba(34, 211, 238, 0.08)"
                  stroke="#22d3ee"
                  strokeWidth="3"
                  strokeDasharray="8 8"
                  opacity="0.62"
                />
                {ghostLabel && (
                  <g transform="translate(18, 22)">
                    <rect
                      x="0"
                      y="0"
                      width={ghostBannerW}
                      height="36"
                      rx="10"
                      fill="rgba(8, 51, 68, 0.9)"
                      stroke="#22d3ee"
                      strokeWidth="1.5"
                    />
                    <text x="14" y="23.5" fill="#67e8f9" fontSize="16" fontWeight="600">
                      {ghostBannerText}
                    </text>
                  </g>
                )}
              </g>
            )}

            {/* Animated Airflow Streamlines */}
            {showAirflow && !masked && (
              <g className="vt-airflow-layer" pointerEvents="none">
                <path
                  d={solved.oralAirflowPath}
                  fill="none"
                  stroke={airflowColor}
                  strokeWidth="12"
                  strokeLinecap="round"
                  opacity="0.18"
                  filter="url(#softGlow)"
                />
                <path
                  d={solved.oralAirflowPath}
                  fill="none"
                  stroke={airflowColor}
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeDasharray={isVoiced ? '18 14' : '10 14'}
                  className={isPlaying ? 'vt-flow-fast' : 'vt-flow-normal'}
                  opacity="0.92"
                />

                {solved.metrics.isNasalOpen && (
                  <g>
                    <path
                      d={solved.nasalAirflowPath}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="12"
                      strokeLinecap="round"
                      opacity="0.2"
                      filter="url(#softGlow)"
                    />
                    <path
                      d={solved.nasalAirflowPath}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeDasharray="16 14"
                      className={isPlaying ? 'vt-flow-fast' : 'vt-flow-normal'}
                      opacity="0.95"
                    />
                  </g>
                )}

                {solved.pressurePoint && (
                  <g transform={`translate(${solved.pressurePoint.x}, ${solved.pressurePoint.y})`}>
                    <circle
                      r="24"
                      fill="rgba(251, 191, 36, 0.22)"
                      stroke="#fbbf24"
                      strokeWidth="3"
                      className="vt-pulse-ring"
                    />
                    <circle r="9" fill="#fbbf24" opacity="0.9" />
                    <g transform="translate(24, -14)">
                      <rect
                        x="0"
                        y="0"
                        width={estimatePillWidth(ui.svgHoldAir, 15)}
                        height="28"
                        rx="7"
                        fill="rgba(15, 23, 42, 0.85)"
                        stroke="#fbbf24"
                        strokeWidth="1.4"
                      />
                      <text x="12" y="19" fill="#fde68a" fontSize="15" fontWeight="700">
                        {ui.svgHoldAir}
                      </text>
                    </g>
                  </g>
                )}

                {state.airflowManner === 'lateral' && (
                  <g transform="translate(200, 412)">
                    <rect
                      x="0"
                      y="0"
                      width={estimatePillWidth(ui.svgLateralSides, 15)}
                      height="30"
                      rx="8"
                      fill="rgba(16, 185, 129, 0.24)"
                      stroke="#34d399"
                      strokeWidth="2"
                    />
                    <text x="12" y="20" fill="#6ee7b7" fontSize="15" fontWeight="700">
                      {ui.svgLateralSides}
                    </text>
                  </g>
                )}

                {state.airflowManner === 'trill' && (
                  <g transform="translate(205, 412)">
                    <rect
                      x="0"
                      y="0"
                      width={estimatePillWidth(ui.svgTipFlutter, 15)}
                      height="30"
                      rx="8"
                      fill="rgba(251, 146, 60, 0.24)"
                      stroke="#fb923c"
                      strokeWidth="2"
                    />
                    <text x="12" y="20" fill="#fed7aa" fontSize="15" fontWeight="700">
                      {ui.svgTipFlutter}
                    </text>
                  </g>
                )}

                {solved.turbulencePoints.map((tp, idx) => (
                  <g key={idx} transform={`translate(${tp.x}, ${tp.y})`}>
                    <circle
                      r="25"
                      fill="none"
                      stroke={isBreathy ? '#f472b6' : '#38bdf8'}
                      strokeWidth="3.5"
                      strokeDasharray="8 7"
                      className="vt-turbulence-spin"
                      opacity="0.95"
                    />
                    <circle
                      r="13"
                      fill="none"
                      stroke="#e0f2fe"
                      strokeWidth="2.4"
                      strokeDasharray="5 5"
                      className="vt-turbulence-spin-rev"
                      opacity="0.9"
                    />
                    <circle r="4.5" fill="#ffffff" opacity="0.92" />
                  </g>
                ))}
              </g>
            )}

            {/* Clean Auto-Sized Labels with Leader Lines */}
            {showLabels && !masked && (
              <g className="vt-labels">
                {renderLabelPill({
                  cx: 325,
                  cy: 112,
                  text: ui.svgNasal,
                  color: solved.metrics.isNasalOpen ? '#6ee7b7' : '#cbd5e1',
                  organId: 'nasal_cavity',
                })}
                {renderLabelPill({
                  cx: 174,
                  cy: 244,
                  text: ui.svgGumRidge,
                  color: '#f8fafc',
                  organId: 'alveolar',
                  leaderTo: { x: 202, y: 374 },
                })}
                {renderLabelPill({
                  cx: 382,
                  cy: 244,
                  text: ui.svgRoofFront,
                  color: '#fef3c7',
                  organId: 'hard_palate',
                  leaderTo: { x: 376, y: 326 },
                })}
                {renderLabelPill({
                  cx: 668,
                  cy: 204,
                  text: ui.svgVelumFlap,
                  color: solved.metrics.isNasalOpen ? '#6ee7b7' : '#fbcfe8',
                  organId: 'velum',
                  leaderTo: { x: 616, y: 382 },
                })}
                {renderLabelPill({
                  cx: 356,
                  cy: 716,
                  text: ui.svgTongue,
                  color: '#ffe4e6',
                  organId: 'tongue',
                })}
                {renderLabelPill({
                  cx: 500,
                  cy: 954,
                  alignRightAt: 616,
                  text: throatLabelText,
                  color: isVoiced ? '#fdba74' : isBreathy ? '#f9a8d4' : '#cbd5e1',
                  organId: 'glottis',
                  leaderTo: { x: 644, y: 954 },
                })}
              </g>
            )}
          </g>

          {/* Quiz Masked Overlay (before learner answers) */}
          {masked && (
            <g pointerEvents="none">
              <rect
                x="0"
                y="0"
                width={ANATOMY_VIEWBOX.width}
                height={ANATOMY_VIEWBOX.height}
                fill="rgba(7, 12, 23, 0.54)"
              />
              <g transform="translate(400, 495)">
                <rect
                  x="-265"
                  y="-92"
                  width="530"
                  height="184"
                  rx="24"
                  fill="rgba(15, 23, 42, 0.92)"
                  stroke="rgba(56, 189, 248, 0.45)"
                  strokeWidth="2"
                />
                <circle cx="0" cy="-32" r="28" fill="rgba(56, 189, 248, 0.16)" stroke="#38bdf8" strokeWidth="2" />
                <text x="0" y="-22" textAnchor="middle" fontSize="28">
                  👂
                </text>
                <foreignObject x="-235" y="10" width="470" height="72">
                  <div
                    style={{
                      color: '#e2e8f0',
                      fontSize: '19px',
                      fontWeight: 600,
                      textAlign: 'center',
                      lineHeight: 1.45,
                      fontFamily: 'system-ui, sans-serif',
                    }}
                  >
                    {ui.quizHiddenOverlay}
                  </div>
                </foreignObject>
              </g>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};
