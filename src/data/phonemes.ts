import {
  ArticulatoryState,
  lerpArticulatoryState,
} from '../engine/vocalTractRig';
import { ALL_PHONEME_ENTRIES } from './phonemeInventory';

export type LanguageId = 'sv' | 'uk';

export interface ArticulatoryKeyframe {
  t: number;
  phaseLabelJa: string;
  state: ArticulatoryState;
}

export interface PhonemeEntry {
  id: string;
  lang: LanguageId;
  /** Primary display for L2 learners: alphabet / Cyrillic spelling */
  letterTitle: string;
  /** Supporting IPA notation */
  ipa: string;
  graphemes: string;
  nameJa: string;
  tongueHintJa: string;
  lipHintJa: string;
  category: 'consonant' | 'vowel';
  exampleWord: string;
  exampleIpa: string;
  exampleMeaningJa: string;
  inspectTime: number;
  contrastWithId?: string;
  contrastNoteJa?: string;
  tipsJa: string[];
  keyframes: ArticulatoryKeyframe[];
}

export const PHONEMES: PhonemeEntry[] = ALL_PHONEME_ENTRIES;

export function getPhonemeById(id: string): PhonemeEntry | undefined {
  return PHONEMES.find((p) => p.id === id);
}

export function evaluatePhonemeAtTime(
  phoneme: PhonemeEntry,
  t: number
): { state: ArticulatoryState; phaseLabelJa: string } {
  const kfs = phoneme.keyframes;
  if (t <= kfs[0].t) {
    return { state: kfs[0].state, phaseLabelJa: kfs[0].phaseLabelJa };
  }
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = Math.max(b.t - a.t, 1e-5);
      const u = (t - a.t) / span;
      const eased = u * u * (3 - 2 * u);
      return {
        state: lerpArticulatoryState(a.state, b.state, eased),
        phaseLabelJa: u < 0.5 ? a.phaseLabelJa : b.phaseLabelJa,
      };
    }
  }
  const last = kfs[kfs.length - 1];
  return { state: last.state, phaseLabelJa: last.phaseLabelJa };
}
