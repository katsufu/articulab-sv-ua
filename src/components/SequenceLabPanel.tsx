import React from 'react';
import {
  COMPLEX_SEQUENCES,
  ComplexSequencePreset,
  FULL_INVENTORY,
  PhonemeGroup,
} from '../data/phonemeInventory';
import { LanguageId } from '../data/phonemes';
import { SequenceItem } from '../engine/alignmentSync';
import { getLocalizedPhoneme, getLocalizedSequence } from '../i18n/phonemeLocales';
import { UiLang, UiStrings } from '../i18n/translations';

interface Props {
  lang: LanguageId;
  uiLang: UiLang;
  ui: UiStrings;
  activePresetId: string | null;
  sequence: SequenceItem[];
  seqTimeMs: number;
  isSeqPlaying: boolean;
  seqSlowMode: boolean;
  activeIndex: number;
  activeNoteJa?: string;
  onSelectPreset: (preset: ComplexSequencePreset) => void;
  onAddPhoneme: (ipa: string, letter: string) => void;
  onRemoveAt: (idx: number) => void;
  onClearSequence: () => void;
  onPlaySequence: (slow: boolean) => void;
  onStopSequence: () => void;
  onScrubSequenceMs: (ms: number) => void;
  hasPresetAudio?: boolean;
  onPlayPresetAudio?: () => void;
}

const SV_GROUPS: PhonemeGroup[] = [
  'tricky_consonant',
  'retroflex',
  'long_vowel',
  'short_vowel',
  'basic_consonant',
];

const UK_GROUPS: PhonemeGroup[] = [
  'tricky_consonant',
  'palatalized',
  'vowel',
  'basic_consonant',
];

export const SequenceLabPanel: React.FC<Props> = ({
  lang,
  uiLang,
  ui,
  activePresetId,
  sequence,
  seqTimeMs,
  isSeqPlaying,
  seqSlowMode,
  activeIndex,
  activeNoteJa,
  onSelectPreset,
  onAddPhoneme,
  onRemoveAt,
  onClearSequence,
  onPlaySequence,
  onStopSequence,
  onScrubSequenceMs,
  hasPresetAudio,
  onPlayPresetAudio,
}) => {
  const presets = COMPLEX_SEQUENCES.filter((p) => p.lang === lang);
  const activePreset = presets.find((p) => p.id === activePresetId) ?? null;
  const activePresetLoc = activePreset ? getLocalizedSequence(activePreset, uiLang) : null;
  const totalMs = sequence.reduce((s, it) => s + it.durationMs, 0) || 1;
  const groups = lang === 'sv' ? SV_GROUPS : UK_GROUPS;
  const langSpecs = FULL_INVENTORY.filter((s) => s.lang === lang);

  let accMs = 0;
  const timelineBlocks = sequence.map((it, idx) => {
    const startMs = accMs;
    accMs += it.durationMs;
    return { ...it, idx, startMs, endMs: accMs };
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 1. Complex Word Presets */}
      <div className="card">
        <h2 className="section-heading">
          <span>{lang === 'sv' ? ui.seqPresetsTitleSv : ui.seqPresetsTitleUk}</span>
          <span style={{ fontSize: '0.73rem', color: '#94a3b8' }}>{ui.seqPresetsSub}</span>
        </h2>
        <div className="preset-grid">
          {presets.map((pr) => {
            const loc = getLocalizedSequence(pr, uiLang);
            return (
              <button
                key={pr.id}
                type="button"
                className={`preset-card-btn ${pr.id === activePresetId ? 'selected' : ''}`}
                onClick={() => onSelectPreset(pr)}
              >
                <div className="preset-word-row">
                  <strong>{pr.word}</strong>
                  <span className="preset-ipa">{pr.ipaLabel}</span>
                </div>
                <div className="preset-meaning">{loc.meaning}</div>
              </button>
            );
          })}
        </div>
        {activePresetLoc && (
          <div className="contrast-box" style={{ marginTop: 10 }}>
            <div>
              <strong>{ui.seqTipLead}</strong> {activePresetLoc.highlight}
            </div>
          </div>
        )}
      </div>

      {/* 2. Interactive Sequence Track */}
      <div className="card">
        <h2 className="section-heading">
          <span>{ui.seqTrackTitle}</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '3px 9px', fontSize: '0.73rem' }}
            onClick={onClearSequence}
          >
            {ui.seqClearBtn}
          </button>
        </h2>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10, alignItems: 'center' }}>
          <button
            type="button"
            className="btn-primary"
            disabled={sequence.length === 0}
            onClick={() => (isSeqPlaying && !seqSlowMode ? onStopSequence() : onPlaySequence(false))}
          >
            {isSeqPlaying && !seqSlowMode ? `⏹ ${ui.seqStopBtn}` : `▶ ${ui.seqPlayBtn}`}
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={sequence.length === 0}
            onClick={() => (isSeqPlaying && seqSlowMode ? onStopSequence() : onPlaySequence(true))}
          >
            {isSeqPlaying && seqSlowMode ? `⏹ ${ui.seqStopBtn}` : `🐢 ${ui.seqPlaySlowBtn}`}
          </button>
          {hasPresetAudio && onPlayPresetAudio && (
            <button
              type="button"
              className="btn-secondary"
              style={{ borderColor: '#34d399', color: '#6ee7b7' }}
              onClick={onPlayPresetAudio}
            >
              🔊 {ui.seqPlayRealAudio}
            </button>
          )}
        </div>

        <div className="seq-track">
          {timelineBlocks.length === 0 ? (
            <div className="seq-empty">{ui.seqEmptyTrack}</div>
          ) : (
            timelineBlocks.map((blk) => (
              <div
                key={`${blk.ipa}-${blk.idx}`}
                className={`seq-chip ${blk.idx === activeIndex ? 'active' : ''}`}
                style={{ flex: blk.durationMs }}
                onClick={() => onScrubSequenceMs((blk.startMs + blk.endMs) * 0.5)}
                title={`${blk.letter || blk.ipa} [${blk.ipa}]`}
              >
                <span className="seq-chip-letter">{blk.letter || blk.ipa}</span>
                <span className="seq-chip-ipa-sub">[{blk.ipa}]</span>
                <button
                  type="button"
                  className="seq-chip-del"
                  aria-label="Remove"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveAt(blk.idx);
                  }}
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>

        <div className="timeline-slider-row" style={{ marginTop: 8 }}>
          <input
            type="range"
            min={0}
            max={totalMs}
            step={5}
            value={Math.min(totalMs, seqTimeMs)}
            className="timeline-slider"
            disabled={sequence.length === 0}
            aria-label={ui.scrubLabel}
            onChange={(e) => onScrubSequenceMs(parseFloat(e.target.value))}
          />
        </div>
        {uiLang === 'ja' && activeNoteJa && (
          <div style={{ marginTop: 6, fontSize: '0.82rem', color: '#fde68a' }}>
            {ui.seqNowTip} {activeNoteJa}
          </div>
        )}
      </div>

      {/* 3. Letter Builder Palette */}
      <div className="card">
        <h2 className="section-heading">
          <span>{ui.seqBuilderTitle}</span>
        </h2>
        <div className="builder-groups">
          {groups.map((grp) => {
            const items = langSpecs.filter((s) => s.group === grp);
            if (!items.length) return null;
            return (
              <div key={grp} className="builder-group-row">
                <div className="builder-group-label">{ui.groups[grp]}</div>
                <div className="builder-chip-list">
                  {items.map((sp) => {
                    const loc = getLocalizedPhoneme(sp, uiLang);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        className="builder-add-btn"
                        onClick={() => onAddPhoneme(sp.ipa, loc.letterTitle)}
                        title={`${loc.name} (${sp.exampleWord})`}
                      >
                        +{loc.letterTitle}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
