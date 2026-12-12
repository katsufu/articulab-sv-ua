import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({
  root,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
});

try {
  const { evaluatePhonemeAtTime, PHONEMES } = await server.ssrLoadModule('/src/data/phonemes.ts');
  const { FULL_INVENTORY } = await server.ssrLoadModule('/src/data/phonemeInventory.ts');
  const { solveVocalTract } = await server.ssrLoadModule('/src/engine/vocalTractRig.ts');

  const specById = new Map(FULL_INVENTORY.map((s) => [s.id, s]));
  let failures = 0;
  let svCount = 0;
  let ukCount = 0;
  console.log(`=== ArticuLab Full Inventory Constraint Verification (${PHONEMES.length} phonemes) ===\n`);

  for (const p of PHONEMES) {
    if (p.lang === 'sv') svCount++;
    else ukCount++;

    let maxPen = 0;
    for (const t of [0.0, 0.25, p.inspectTime, 0.65, 0.9]) {
      const { state } = evaluatePhonemeAtTime(p, t);
      const solved = solveVocalTract(state);
      maxPen = Math.max(maxPen, solved.metrics.maxPenetrationPx);
    }
    const { state: peak } = evaluatePhonemeAtTime(p, p.inspectTime);
    const solvedPeak = solveVocalTract(peak);
    const m = solvedPeak.metrics;

    const spec = specById.get(p.id);
    const isNasalExpected = spec?.target.velumOpen > 0.5;
    const nasalOk = isNasalExpected ? m.isNasalOpen : !m.isNasalOpen;
    const penOk = maxPen === 0;
    const status = penOk && nasalOk ? 'PASS' : 'FAIL';
    if (status === 'FAIL') {
      failures++;
      console.log(
        `[FAIL] ${p.lang.toUpperCase()} /${p.ipa.padEnd(4)}/ (${p.exampleWord}) | ` +
          `place=${m.minGapPlaceNameJa} (s=${m.minGapPlaceS.toFixed(3)}) | ` +
          `gap=${m.minGapPx}px | pen=${maxPen.toFixed(2)}px | ` +
          `velum=${m.velopharyngealGapPx}px (${m.isNasalOpen ? 'NASAL' : 'ORAL'})`
      );
    }
  }

  console.log(`Swedish phonemes verified:   ${svCount}`);
  console.log(`Ukrainian phonemes verified: ${ukCount}`);
  console.log(`Total verified: ${PHONEMES.length}, Failures: ${failures}`);
  if (failures > 0) process.exitCode = 1;
} finally {
  await server.close();
}
