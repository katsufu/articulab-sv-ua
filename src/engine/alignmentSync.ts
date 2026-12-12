import { getSpecByIpa } from '../data/phonemeInventory';
import { LanguageId } from '../data/phonemes';
import {
  ArticulatoryState,
  lerpArticulatoryState,
  NEUTRAL_STATE,
} from './vocalTractRig';

export interface AudioAssetMeta {
  word?: string;
  lang?: string;
  url: string;
  durationSec: number;
  envelope: number[];
  sourceTitle: string;
  sourcePage: string;
  artist: string;
  license: string;
  licenseUrl: string;
}

export interface AudioManifest {
  words: Record<string, AudioAssetMeta>;
  phonemes: Record<string, AudioAssetMeta>;
}

export interface AlignedInterval {
  startSec: number;
  endSec: number;
  xsampa: string;
  ipa: string;
}

export interface WordAlignment {
  engine: string;
  word: string;
  lang: string;
  intervals: AlignedInterval[];
}

export type AlignmentMap = Record<string, WordAlignment>;

export interface SparcFrame {
  tSec: number;
  ipa: string;
  state: ArticulatoryState;
}

export interface SparcTrack {
  engine: string;
  fps: number;
  word: string;
  frames: SparcFrame[];
}

export type SparcTrackMap = Record<string, SparcTrack>;

export interface SequenceItem {
  ipa: string;
  letter?: string;
  durationMs: number;
  noteJa?: string;
}

const SIL_STATE: ArticulatoryState = {
  ...NEUTRAL_STATE,
  glottalState: 'voiceless',
  jawOpen: 0.16,
};

export function lookupIpaState(ipa: string, lang?: LanguageId): ArticulatoryState {
  if (!ipa || ipa === 'sil') return SIL_STATE;
  const spec = getSpecByIpa(ipa, lang);
  if (spec) return spec.target;
  // Normalize common length / stress variants
  const stripped = ipa.replace(/[ˈˌ]/g, '');
  const spec2 = getSpecByIpa(stripped, lang) ?? getSpecByIpa(stripped.replace(/ː/g, ''), lang);
  if (spec2) return spec2.target;
  // Special fallback for Ukrainian unstressed [o] -> [ɔ]
  if (stripped === 'o') {
    return getSpecByIpa('ɔ', lang)?.target ?? getSpecByIpa('oː', 'sv')?.target ?? NEUTRAL_STATE;
  }
  return NEUTRAL_STATE;
}

function applyInternalSegmentDynamics(
  ipa: string,
  base: ArticulatoryState,
  localU: number,
  lang?: LanguageId
): ArticulatoryState {
  const spec = getSpecByIpa(ipa, lang);
  if (spec?.mannerKind === 'affricate' && spec.release) {
    return localU < 0.42 ? spec.target : spec.release;
  }
  if (base.airflowManner === 'plosive_hold' && localU > 0.68) {
    return (
      spec?.release ?? {
        ...base,
        jawOpen: Math.min(1, base.jawOpen + 0.14),
        lipClosure: base.lipClosure > 0.8 ? 0.14 : base.lipClosure,
        tongueTipConstriction: base.tongueTipConstriction > 0.9 ? 0.5 : base.tongueTipConstriction,
        tongueDorsumConstriction:
          base.tongueDorsumConstriction > 0.95 ? 0.52 : base.tongueDorsumConstriction,
        airflowManner: 'plosive_release',
      }
    );
  }
  if (base.airflowManner === 'trill' && spec?.release) {
    // 2.5-beat tongue-tip trill oscillation
    const wave = 0.5 - 0.5 * Math.cos(localU * Math.PI * 5);
    return lerpArticulatoryState(spec.target, spec.release, wave);
  }
  return base;
}

/**
 * Evaluate smooth coarticulated ArticulatoryState at exact audio timestamp `timeSec`
 * using BAS WebMAUS / MFA / Viterbi phoneme boundaries.
 */
export function evaluateAlignmentAtTime(
  alignment: WordAlignment,
  timeSec: number,
  lang?: LanguageId
): { state: ArticulatoryState; activeIpa: string; intervalIndex: number } {
  const ivs = alignment.intervals;
  if (!ivs.length) {
    return { state: NEUTRAL_STATE, activeIpa: 'sil', intervalIndex: -1 };
  }

  let idx = ivs.findIndex((iv) => timeSec >= iv.startSec && timeSec <= iv.endSec);
  if (idx === -1) {
    idx = timeSec < ivs[0].startSec ? 0 : ivs.length - 1;
  }

  const cur = ivs[idx];
  const dur = Math.max(cur.endSec - cur.startSec, 0.02);
  const localU = Math.max(0, Math.min(1, (timeSec - cur.startSec) / dur));

  let curState = applyInternalSegmentDynamics(
    cur.ipa,
    lookupIpaState(cur.ipa, lang),
    localU,
    lang
  );

  // Coarticulation boundary blend (32ms smooth transition + anticipatory lip rounding)
  const blendWindow = Math.min(0.035, dur * 0.35);
  if (timeSec - cur.startSec < blendWindow && idx > 0) {
    const prevState = lookupIpaState(ivs[idx - 1].ipa, lang);
    const alpha = 0.5 + 0.5 * ((timeSec - cur.startSec) / blendWindow);
    curState = lerpArticulatoryState(prevState, curState, alpha);
  } else if (cur.endSec - timeSec < blendWindow && idx < ivs.length - 1) {
    const nextState = lookupIpaState(ivs[idx + 1].ipa, lang);
    const alpha = 0.5 * ((blendWindow - (cur.endSec - timeSec)) / blendWindow);
    curState = lerpArticulatoryState(curState, nextState, alpha);
  }

  return { state: curState, activeIpa: cur.ipa, intervalIndex: idx };
}

/**
 * Evaluate 50Hz SPARC (UC Berkeley Speech Articulatory Coding) EMA-inverted track
 * at exact audio timestamp `timeSec`.
 */
export function evaluateSparcTrackAtTime(
  track: SparcTrack,
  timeSec: number
): { state: ArticulatoryState; activeIpa: string } {
  const frames = track.frames;
  if (!frames.length) return { state: NEUTRAL_STATE, activeIpa: 'sil' };
  if (timeSec <= frames[0].tSec) return { state: frames[0].state, activeIpa: frames[0].ipa };
  const last = frames[frames.length - 1];
  if (timeSec >= last.tSec) return { state: last.state, activeIpa: last.ipa };

  const idxF = timeSec * track.fps;
  const i0 = Math.max(0, Math.min(frames.length - 2, Math.floor(idxF)));
  const a = frames[i0];
  const b = frames[i0 + 1];
  const span = Math.max(b.tSec - a.tSec, 1e-4);
  const u = Math.max(0, Math.min(1, (timeSec - a.tSec) / span));
  return {
    state: lerpArticulatoryState(a.state, b.state, u),
    activeIpa: u < 0.5 ? a.ipa : b.ipa,
  };
}

/**
 * Evaluate any arbitrary user-composed sequence of consonants & vowels
 * with realistic anticipatory lip rounding and smooth inter-phoneme coarticulation.
 */
export function evaluateCustomSequenceAtTime(
  items: SequenceItem[],
  timeMs: number,
  lang: LanguageId
): { state: ArticulatoryState; activeIndex: number; activeIpa: string; activeLetter: string; noteJa?: string } {
  if (!items.length) {
    return { state: NEUTRAL_STATE, activeIndex: -1, activeIpa: '', activeLetter: '' };
  }

  let acc = 0;
  const spans = items.map((it) => {
    const start = acc;
    acc += Math.max(50, it.durationMs);
    return { ...it, start, end: acc };
  });

  const clampedMs = Math.max(0, Math.min(acc, timeMs));
  let idx = spans.findIndex((sp) => clampedMs >= sp.start && clampedMs <= sp.end);
  if (idx === -1) idx = spans.length - 1;

  const cur = spans[idx];
  const dur = Math.max(cur.end - cur.start, 40);
  const localU = Math.max(0, Math.min(1, (clampedMs - cur.start) / dur));

  let state = applyInternalSegmentDynamics(
    cur.ipa,
    lookupIpaState(cur.ipa, lang),
    localU,
    lang
  );

  // Anticipatory coarticulation: if next segment is a rounded vowel, begin subtle lip rounding late in consonant
  if (idx < spans.length - 1 && localU > 0.55) {
    const nextBase = lookupIpaState(spans[idx + 1].ipa, lang);
    if (nextBase.lipRounding > 0.6 && state.lipClosure < 0.5 && state.lipLabiodental < 0.5) {
      const ant = ((localU - 0.55) / 0.45) * 0.45;
      state = {
        ...state,
        lipRounding: Math.max(state.lipRounding, nextBase.lipRounding * ant),
        lipProtrusion: Math.max(state.lipProtrusion, nextBase.lipProtrusion * ant),
      };
    }
  }

  // Smooth cross-boundary muscular blend (38ms window)
  const blendMs = Math.min(42, dur * 0.3);
  if (clampedMs - cur.start < blendMs && idx > 0) {
    const prevBase = lookupIpaState(spans[idx - 1].ipa, lang);
    const alpha = 0.5 + 0.5 * ((clampedMs - cur.start) / blendMs);
    state = lerpArticulatoryState(prevBase, state, alpha);
  } else if (cur.end - clampedMs < blendMs && idx < spans.length - 1) {
    const nextBase = lookupIpaState(spans[idx + 1].ipa, lang);
    const alpha = 0.5 * ((blendMs - (cur.end - clampedMs)) / blendMs);
    state = lerpArticulatoryState(state, nextBase, alpha);
  }

  return {
    state,
    activeIndex: idx,
    activeIpa: cur.ipa,
    activeLetter: cur.letter || cur.ipa,
    noteJa: cur.noteJa,
  };
}
