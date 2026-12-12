import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'qa_snapshots');
fs.mkdirSync(outDir, { recursive: true });

const server = await createServer({
  root,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
});

try {
  const { VocalTractSVG } = await server.ssrLoadModule('/src/components/VocalTractSVG.tsx');
  const { FrontalLipsSVG } = await server.ssrLoadModule('/src/components/FrontalLipsSVG.tsx');
  const { evaluatePhonemeAtTime, getPhonemeById } = await server.ssrLoadModule('/src/data/phonemes.ts');
  const { solveVocalTract } = await server.ssrLoadModule('/src/engine/vocalTractRig.ts');

  const cases = [
    { id: 'sv_sj', debug: false, ghost: true, name: '01_sv_sj_vs_tj' },
    { id: 'sv_retro_s', debug: false, ghost: true, name: '02_sv_retroflex_s' },
    { id: 'sv_y', debug: false, ghost: true, name: '03_sv_vowel_y_vs_ubar' },
    { id: 'uk_t_soft', debug: false, ghost: true, name: '04_uk_t_soft_vs_hard' },
    { id: 'uk_n_soft', debug: false, ghost: true, name: '05_uk_n_soft_nasal' },
    { id: 'uk_h', debug: true, ghost: true, name: '06_uk_glottal_h_debug' },
  ];

  // Build a single 3x2 contact sheet HTML page for easy single-image inspection!
  const cardsHtml = [];
  for (const c of cases) {
    const p = getPhonemeById(c.id);
    const ev = evaluatePhonemeAtTime(p, p.inspectTime);
    const solved = solveVocalTract(ev.state);
    const gp = c.ghost && p.contrastWithId ? getPhonemeById(p.contrastWithId) : null;
    const gev = gp ? evaluatePhonemeAtTime(gp, gp.inspectTime) : null;
    const gSolved = gev ? solveVocalTract(gev.state) : null;

    const vtMarkup = renderToStaticMarkup(
      React.createElement(VocalTractSVG, {
        state: ev.state,
        solved,
        ghostSolved: gSolved,
        ghostLabel: gp ? `[${gp.ipa}] ${gp.exampleWord}` : undefined,
        showAirflow: true,
        showLabels: true,
        showConstraintDebug: c.debug,
        isPlaying: false,
        selectedOrgan: null,
        onSelectOrgan: () => {},
      })
    );
    const lipsMarkup = renderToStaticMarkup(
      React.createElement(FrontalLipsSVG, {
        state: ev.state,
        ghostState: gev?.state ?? null,
      })
    );
    cardsHtml.push(`
      <div class="qa-card">
        <div class="qa-title">${p.lang.toUpperCase()} [${p.ipa}] ${p.exampleWord} — ${p.nameJa} (gap=${solved.metrics.minGapPx}px, pen=${solved.metrics.maxPenetrationPx}px, velum=${solved.metrics.velopharyngealGapPx}px)</div>
        <div class="qa-row">
          <div class="qa-vt">${vtMarkup}</div>
          <div class="qa-lips">${lipsMarkup}</div>
        </div>
      </div>
    `);
  }

  const html = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; padding: 16px; background: #070b14; color: #f1f5f9; font-family: "Segoe UI", "Yu Gothic UI", sans-serif; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; width: 1760px; }
  .qa-card { background: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 10px; }
  .qa-title { font-size: 13px; font-weight: 700; margin-bottom: 8px; color: #7dd3fc; }
  .qa-row { display: grid; grid-template-columns: 1fr 145px; gap: 8px; align-items: start; }
  .vt-svg { width: 100%; height: auto; display: block; border-radius: 10px; }
  .frontal-lips-card { background: #0b1222; border: 1px solid #1e293b; border-radius: 10px; padding: 6px; }
  .frontal-lips-header { display: flex; flex-direction: column; gap: 2px; margin-bottom: 4px; }
  .frontal-lips-title { font-size: 10px; color: #94a3b8; font-weight: 700; }
  .frontal-lips-badge { font-size: 10px; color: #7dd3fc; }
  .frontal-lips-svg { width: 100%; height: auto; display: block; }
  .frontal-lips-bars { margin-top: 4px; font-size: 9px; color: #94a3b8; }
  .mini-bar-row { display: grid; grid-template-columns: 24px 1fr 24px; gap: 4px; align-items: center; }
  .mini-bar-track { height: 4px; background: #1e293b; border-radius: 4px; overflow: hidden; }
  .mini-bar-fill.cyan { height: 100%; background: #38bdf8; }
  .mini-bar-fill.amber { height: 100%; background: #fb923c; }
</style>
</head>
<body>
  <div class="grid">${cardsHtml.join('\n')}</div>
</body>
</html>`;

  const htmlPath = path.join(outDir, 'contact_sheet.html');
  fs.writeFileSync(htmlPath, html, 'utf-8');
  console.log('Generated QA contact sheet:', htmlPath);
} finally {
  await server.close();
}
