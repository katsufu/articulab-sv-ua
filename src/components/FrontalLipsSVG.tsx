import React from 'react';
import { ArticulatoryState } from '../engine/vocalTractRig';
import { clamp, lerp } from '../engine/spline';
import { UiStrings } from '../i18n/translations';

interface Props {
  state: ArticulatoryState;
  ghostState?: ArticulatoryState | null;
  lipHint?: string;
  ui: UiStrings;
  masked?: boolean;
}

function buildLipShape(s: ArticulatoryState) {
  const apertureHalfW = lerp(52, 13, clamp(s.lipRounding, 0, 1));
  const openBase = clamp(s.jawOpen * 0.85 + 0.25, 0.14, 1);
  const closureFactor = 1 - Math.max(s.lipClosure, s.lipLabiodental * 0.88);
  const apertureHalfH =
    lerp(18, 12, s.lipRounding * (1 - s.lipProtrusion * 0.45)) * openBase * closureFactor;

  const outerPadX = lerp(12, 22, s.lipRounding);
  const upperLipThickness = lerp(13, 21, s.lipProtrusion * 0.7 + s.lipRounding * 0.3);
  const lowerLipThickness = lerp(15, 24, s.lipProtrusion * 0.75 + s.lipRounding * 0.25);

  const cx = 110;
  const cy = 66;
  const left = cx - apertureHalfW;
  const right = cx + apertureHalfW;
  const topIn = cy - apertureHalfH;
  const botIn = cy + apertureHalfH;

  const outerL = cx - (apertureHalfW + outerPadX);
  const outerR = cx + (apertureHalfW + outerPadX);
  const cupidDip = topIn - upperLipThickness * 0.72;
  const cupidPeak = topIn - upperLipThickness;
  const botOuter = botIn + lowerLipThickness;

  const outerPath = [
    `M ${outerL.toFixed(1)},${cy.toFixed(1)}`,
    `C ${(outerL + 12).toFixed(1)},${(cupidPeak - 2).toFixed(1)} ${(cx - 18).toFixed(1)},${cupidPeak.toFixed(1)} ${(cx - 9).toFixed(1)},${cupidPeak.toFixed(1)}`,
    `Q ${cx.toFixed(1)},${(cupidDip + 4).toFixed(1)} ${(cx + 9).toFixed(1)},${cupidPeak.toFixed(1)}`,
    `C ${(cx + 18).toFixed(1)},${cupidPeak.toFixed(1)} ${(outerR - 12).toFixed(1)},${(cupidPeak - 2).toFixed(1)} ${outerR.toFixed(1)},${cy.toFixed(1)}`,
    `C ${(outerR - 10).toFixed(1)},${(botOuter - 2).toFixed(1)} ${(cx + 22).toFixed(1)},${botOuter.toFixed(1)} ${cx.toFixed(1)},${botOuter.toFixed(1)}`,
    `C ${(cx - 22).toFixed(1)},${botOuter.toFixed(1)} ${(outerL + 10).toFixed(1)},${(botOuter - 2).toFixed(1)} ${outerL.toFixed(1)},${cy.toFixed(1)}`,
    'Z',
  ].join(' ');

  const innerPath =
    apertureHalfH < 1.2
      ? `M ${left.toFixed(1)},${cy.toFixed(1)} Q ${cx.toFixed(1)},${(cy + 1).toFixed(1)} ${right.toFixed(1)},${cy.toFixed(1)}`
      : [
          `M ${left.toFixed(1)},${cy.toFixed(1)}`,
          `C ${(left + apertureHalfW * 0.35).toFixed(1)},${topIn.toFixed(1)} ${(right - apertureHalfW * 0.35).toFixed(1)},${topIn.toFixed(1)} ${right.toFixed(1)},${cy.toFixed(1)}`,
          `C ${(right - apertureHalfW * 0.35).toFixed(1)},${botIn.toFixed(1)} ${(left + apertureHalfW * 0.35).toFixed(1)},${botIn.toFixed(1)} ${left.toFixed(1)},${cy.toFixed(1)}`,
          'Z',
        ].join(' ');

  return { outerPath, innerPath, apertureHalfH, topIn, cx, cy };
}

export const FrontalLipsSVG: React.FC<Props> = ({
  state,
  ghostState,
  lipHint,
  ui,
  masked = false,
}) => {
  const main = buildLipShape(state);
  const ghost = ghostState && !masked ? buildLipShape(ghostState) : null;

  const autoHint =
    state.lipClosure > 0.85
      ? ui.lipClosed
      : state.lipLabiodental > 0.65
        ? ui.lipTeethTouch
        : state.lipRounding < 0.25
          ? ui.lipSpread
          : state.lipProtrusion > 0.65
            ? ui.lipOutRound
            : ui.lipInRound;

  return (
    <div className="frontal-lips-card">
      <div className="frontal-lips-header">
        <span className="frontal-lips-title">{ui.frontalLipsTitle}</span>
      </div>
      <svg
        viewBox="0 0 220 132"
        className="frontal-lips-svg"
        role="img"
        aria-label={ui.frontalLipsTitle}
      >
        <defs>
          <radialGradient id="lipFill" cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#e5868b" />
            <stop offset="70%" stopColor="#c45c66" />
            <stop offset="100%" stopColor="#943c47" />
          </radialGradient>
          <filter id="lipMaskBlur" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="8" />
          </filter>
        </defs>
        <rect x="0" y="0" width="220" height="132" rx="12" fill="#0d1526" />

        <g filter={masked ? 'url(#lipMaskBlur)' : undefined} opacity={masked ? 0.28 : 1}>
          {state.lipProtrusion > 0.35 && (
            <ellipse
              cx={main.cx}
              cy={main.cy}
              rx={48 - state.lipRounding * 14}
              ry={32 + state.lipProtrusion * 6}
              fill="none"
              stroke="#fb923c"
              strokeWidth="2"
              strokeDasharray="4 4"
              opacity={state.lipProtrusion * 0.65}
            />
          )}

          <path d={main.outerPath} fill="url(#lipFill)" stroke="#4c1d24" strokeWidth="2.5" />

          <path
            d={main.innerPath}
            fill={main.apertureHalfH < 1.2 ? 'none' : '#1e0b12'}
            stroke="#3b0f18"
            strokeWidth="2"
          />

          {((main.apertureHalfH > 8 && state.lipRounding < 0.35) || state.lipLabiodental > 0.5) && (
            <rect
              x={main.cx - 18}
              y={main.topIn + 1}
              width="36"
              height={Math.min(6, Math.max(3, main.apertureHalfH * 0.4))}
              rx="2"
              fill="#e2e8f0"
              opacity="0.72"
            />
          )}

          {ghost && (
            <path
              d={ghost.innerPath}
              fill="none"
              stroke="#22d3ee"
              strokeWidth="2.5"
              strokeDasharray="5 4"
              opacity="0.9"
            />
          )}
        </g>

        {masked && (
          <text x="110" y="74" textAnchor="middle" fill="#7dd3fc" fontSize="22" fontWeight="700">
            ?
          </text>
        )}
      </svg>
      <div className="lip-plain-hint">{masked ? '—' : lipHint || autoHint}</div>
    </div>
  );
};
