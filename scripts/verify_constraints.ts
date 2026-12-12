import { evaluatePhonemeAtTime, PHONEMES } from '../src/data/phonemes.ts';
import { solveVocalTract } from '../src/engine/vocalTractRig.ts';

let failures = 0;
console.log('=== ArticuLab Constraint Rig Verification ===\n');

for (const p of PHONEMES) {
  let maxPen = 0;
  for (const t of [0.0, 0.25, p.inspectTime, 0.65, 0.9]) {
    const { state } = evaluatePhonemeAtTime(p, t);
    const solved = solveVocalTract(state);
    maxPen = Math.max(maxPen, solved.metrics.maxPenetrationPx);
  }
  const { state: peak } = evaluatePhonemeAtTime(p, p.inspectTime);
  const solvedPeak = solveVocalTract(peak);
  const m = solvedPeak.metrics;

  const isNasalExpected = p.id === 'sv_n' || p.id === 'uk_n_soft';
  const nasalOk = isNasalExpected ? m.isNasalOpen : !m.isNasalOpen;
  const penOk = maxPen === 0;
  const status = penOk && nasalOk ? 'PASS' : 'FAIL';
  if (status === 'FAIL') failures++;

  console.log(
    `[${status}] ${p.lang.toUpperCase()} /${p.ipa.padEnd(4)}/ (${p.exampleWord.padEnd(6)}) | ` +
      `place=${m.minGapPlaceNameJa.padEnd(5)} (s=${m.minGapPlaceS.toFixed(3)}) | ` +
      `gap=${String(m.minGapPx).padStart(5)}px | pen=${maxPen.toFixed(2)}px | ` +
      `velumGap=${String(m.velopharyngealGapPx).padStart(4)}px (${m.isNasalOpen ? 'NASAL' : 'ORAL '})`
  );
}

console.log(`\nTotal phonemes verified: ${PHONEMES.length}, Failures: ${failures}`);
if (failures > 0) process.exit(1);
