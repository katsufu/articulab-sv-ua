import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioTimelinePlayer } from './components/AudioTimelinePlayer';
import { EarQuizPanel, QuizRevealState } from './components/EarQuizPanel';
import { FrontalLipsSVG } from './components/FrontalLipsSVG';
import { SequenceLabPanel } from './components/SequenceLabPanel';
import { ORGAN_IDS, VocalTractSVG } from './components/VocalTractSVG';
import { VoiceRecorderCard } from './components/VoiceRecorderCard';
import {
  COMPLEX_SEQUENCES,
  ComplexSequencePreset,
  FULL_INVENTORY,
  PhonemeGroup,
} from './data/phonemeInventory';
import {
  evaluatePhonemeAtTime,
  getPhonemeById,
  LanguageId,
  PHONEMES,
} from './data/phonemes';
import {
  AlignmentMap,
  AudioManifest,
  evaluateAlignmentAtTime,
  evaluateCustomSequenceAtTime,
  evaluateSparcTrackAtTime,
  SequenceItem,
  SparcTrackMap,
} from './engine/alignmentSync';
import {
  ArticulatoryState,
  lerpArticulatoryState,
  solveVocalTract,
} from './engine/vocalTractRig';
import { getLocalizedPhoneme, localizePhaseLabel } from './i18n/phonemeLocales';
import { UI_LANG_OPTIONS, UI_STRINGS, UiLang } from './i18n/translations';

type AppMode = 'letters' | 'sequence' | 'quiz';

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

function getInitialUiLang(): UiLang {
  if (typeof window === 'undefined') return 'en';
  const param = new URLSearchParams(window.location.search).get('ui');
  if (param === 'ja' || param === 'uk' || param === 'sv' || param === 'en') {
    return param;
  }
  return 'en';
}

export const App: React.FC = () => {
  // Default UI language is English for portfolio presentation; switchable to ja / uk / sv
  const [uiLang, setUiLang] = useState<UiLang>(getInitialUiLang);
  const ui = UI_STRINGS[uiLang];

  const [lang, setLang] = useState<LanguageId>('sv');
  const [mode, setMode] = useState<AppMode>('letters');
  const [selectedId, setSelectedId] = useState<string>('sv_sj');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [timelineT, setTimelineT] = useState<number>(0.5);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [slowMode, setSlowMode] = useState<boolean>(false);

  const [showAirflow, setShowAirflow] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showGhost, setShowGhost] = useState<boolean>(true);
  const [selectedOrgan, setSelectedOrgan] = useState<string>('tongue');

  // Sequence mode
  const initialSvPreset = COMPLEX_SEQUENCES.find((s) => s.lang === 'sv')!;
  const [activePresetId, setActivePresetId] = useState<string | null>(initialSvPreset.id);
  const [sequence, setSequence] = useState<SequenceItem[]>(initialSvPreset.sequence);
  const [seqTimeMs, setSeqTimeMs] = useState<number>(100);
  const [isSeqPlaying, setIsSeqPlaying] = useState<boolean>(false);
  const [seqSlowMode, setSeqSlowMode] = useState<boolean>(false);

  // Ear Quiz reveal state
  const [quizReveal, setQuizReveal] = useState<QuizRevealState | null>(null);

  // Audio manifest + forced alignments + optional SPARC 50Hz tracks
  const [audioManifest, setAudioManifest] = useState<AudioManifest | null>(null);
  const [alignments, setAlignments] = useState<AlignmentMap>({});
  const [sparcTracks, setSparcTracks] = useState<SparcTrackMap>({});
  const [useSparcTrack, setUseSparcTrack] = useState<boolean>(false);
  const [wordSyncTimeSec, setWordSyncTimeSec] = useState<number | null>(null);
  const [isWordAudioPlaying, setIsWordAudioPlaying] = useState<boolean>(false);

  const presetAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    document.documentElement.lang = uiLang;
  }, [uiLang]);

  useEffect(() => {
    fetch('./audio/manifest.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setAudioManifest(data))
      .catch(() => {});
    fetch('./audio/alignments.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setAlignments(data))
      .catch(() => {});
    fetch('./audio/sparc_tracks.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Object.keys(data).length > 0) setSparcTracks(data);
      })
      .catch(() => {});
  }, []);

  const specById = useMemo(() => new Map(FULL_INVENTORY.map((s) => [s.id, s])), []);

  const activePhoneme = useMemo(
    () => getPhonemeById(selectedId) ?? PHONEMES[0],
    [selectedId]
  );
  const activeSpec = specById.get(activePhoneme.id) ?? FULL_INVENTORY[0];
  const activeLoc = useMemo(
    () => getLocalizedPhoneme(activeSpec, uiLang),
    [activeSpec, uiLang]
  );

  const quizTargetPhoneme = useMemo(() => {
    if (mode !== 'quiz' || !quizReveal) return null;
    return getPhonemeById(quizReveal.targetId) ?? null;
  }, [mode, quizReveal]);

  const quizTargetSpec = quizTargetPhoneme ? specById.get(quizTargetPhoneme.id) ?? null : null;
  const quizTargetLoc = useMemo(
    () => (quizTargetSpec ? getLocalizedPhoneme(quizTargetSpec, uiLang) : null),
    [quizTargetSpec, uiLang]
  );

  const isViewerMasked = mode === 'quiz' && Boolean(quizReveal?.masked);

  const activeWordMeta = audioManifest?.words?.[activePhoneme.id] ?? null;
  const activePhonemeAudio = audioManifest?.phonemes?.[activePhoneme.id] ?? null;
  const activeAlignment = alignments[activePhoneme.id] ?? null;
  const activeSparcTrack = sparcTracks[activePhoneme.id] ?? null;

  const evaluated = useMemo(
    () => evaluatePhonemeAtTime(activePhoneme, timelineT),
    [activePhoneme, timelineT]
  );

  const quizEval = useMemo(() => {
    if (!quizTargetPhoneme) return null;
    return evaluatePhonemeAtTime(quizTargetPhoneme, quizTargetPhoneme.inspectTime);
  }, [quizTargetPhoneme]);

  const syncedEval = useMemo(() => {
    if (wordSyncTimeSec === null) return null;
    if (useSparcTrack && activeSparcTrack) {
      return evaluateSparcTrackAtTime(activeSparcTrack, wordSyncTimeSec);
    }
    if (activeAlignment) {
      return evaluateAlignmentAtTime(activeAlignment, wordSyncTimeSec, activePhoneme.lang);
    }
    return null;
  }, [wordSyncTimeSec, activeAlignment, activeSparcTrack, useSparcTrack, activePhoneme.lang]);

  const seqEval = useMemo(
    () => evaluateCustomSequenceAtTime(sequence, seqTimeMs, lang),
    [sequence, seqTimeMs, lang]
  );

  const [displayState, setDisplayState] = useState<ArticulatoryState>(evaluated.state);
  const displayStateRef = useRef<ArticulatoryState>(evaluated.state);

  const targetState =
    mode === 'quiz' && quizEval
      ? quizEval.state
      : mode === 'sequence'
        ? seqEval.state
        : syncedEval
          ? syncedEval.state
          : evaluated.state;

  useEffect(() => {
    if (mode === 'sequence' || isPlaying || wordSyncTimeSec !== null) {
      displayStateRef.current = targetState;
      setDisplayState(targetState);
      return;
    }
    let rafId = 0;
    const startState = displayStateRef.current;
    const startTime = performance.now();
    const durationMs = 220;

    const tick = (now: number) => {
      const u = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - u, 3);
      const next = lerpArticulatoryState(startState, targetState, eased);
      displayStateRef.current = next;
      setDisplayState(next);
      if (u < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetState, mode, isPlaying, wordSyncTimeSec]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const cycleDurationMs = slowMode ? 2500 : 1200;

    const step = (now: number) => {
      const dt = now - last;
      last = now;
      setTimelineT((prev) => {
        const next = prev + dt / cycleDurationMs;
        if (next >= 1) {
          setIsPlaying(false);
          return activePhoneme.inspectTime;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, slowMode, activePhoneme.inspectTime]);

  const totalSeqMs = useMemo(
    () => sequence.reduce((sum, it) => sum + it.durationMs, 0) || 1,
    [sequence]
  );

  useEffect(() => {
    if (!isSeqPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const speed = seqSlowMode ? 0.42 : 1.0;

    const step = (now: number) => {
      const dt = (now - last) * speed;
      last = now;
      setSeqTimeMs((prev) => {
        const next = prev + dt;
        if (next >= totalSeqMs) {
          setIsSeqPlaying(false);
          return totalSeqMs;
        }
        return next;
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isSeqPlaying, seqSlowMode, totalSeqMs]);

  const handleSelectLanguage = (nextLang: LanguageId) => {
    setLang(nextLang);
    setSearchQuery('');
    setIsPlaying(false);
    setIsSeqPlaying(false);
    setWordSyncTimeSec(null);
    setIsWordAudioPlaying(false);
    const defaultId = nextLang === 'sv' ? 'sv_sj' : 'uk_t_soft';
    const first = getPhonemeById(defaultId) ?? PHONEMES.find((p) => p.lang === nextLang);
    if (first) {
      setSelectedId(first.id);
      setTimelineT(first.inspectTime);
    }
    const firstPreset = COMPLEX_SEQUENCES.find((s) => s.lang === nextLang);
    if (firstPreset) {
      setActivePresetId(firstPreset.id);
      setSequence(firstPreset.sequence);
      setSeqTimeMs(firstPreset.sequence[0]?.durationMs * 0.5 || 0);
    }
  };

  const handleSelectPhoneme = (id: string) => {
    const p = getPhonemeById(id);
    if (!p) return;
    setIsPlaying(false);
    setIsSeqPlaying(false);
    setWordSyncTimeSec(null);
    setIsWordAudioPlaying(false);
    setSelectedId(id);
    setTimelineT(p.inspectTime);
    setMode('letters');
  };

  const handlePlayMotion = (slow: boolean) => {
    setMode('letters');
    setWordSyncTimeSec(null);
    setIsWordAudioPlaying(false);
    setSlowMode(slow);
    setTimelineT(0);
    setIsPlaying(true);
  };

  const handleSelectPreset = (preset: ComplexSequencePreset) => {
    setIsSeqPlaying(false);
    setActivePresetId(preset.id);
    setSequence(preset.sequence);
    setSeqTimeMs(0);
    setSeqSlowMode(false);
    setIsSeqPlaying(true);
  };

  const handleQuizRevealChange = useCallback((next: QuizRevealState) => {
    setQuizReveal(next);
  }, []);

  const activePresetObj = useMemo(
    () => COMPLEX_SEQUENCES.find((s) => s.id === activePresetId) ?? null,
    [activePresetId]
  );

  const presetAudioMeta = activePresetObj?.audioId
    ? audioManifest?.words?.[activePresetObj.audioId] ?? null
    : null;

  const handlePlayPresetAudio = () => {
    if (!presetAudioMeta) return;
    if (presetAudioRef.current) presetAudioRef.current.pause();
    const audio = new Audio(presetAudioMeta.url);
    presetAudioRef.current = audio;
    audio.play().catch(() => {});
  };

  const solved = useMemo(() => solveVocalTract(displayState), [displayState]);

  const ghostPhoneme = useMemo(() => {
    if (mode === 'quiz') {
      if (!quizReveal || quizReveal.masked || !quizReveal.contrastId) return null;
      return getPhonemeById(quizReveal.contrastId) ?? null;
    }
    if (!showGhost || mode !== 'letters' || !activePhoneme.contrastWithId) return null;
    return getPhonemeById(activePhoneme.contrastWithId) ?? null;
  }, [showGhost, mode, activePhoneme, quizReveal]);

  const ghostSpec = ghostPhoneme ? specById.get(ghostPhoneme.id) ?? null : null;
  const ghostLoc = useMemo(
    () => (ghostSpec ? getLocalizedPhoneme(ghostSpec, uiLang) : null),
    [ghostSpec, uiLang]
  );

  const ghostEval = useMemo(() => {
    if (!ghostPhoneme) return null;
    return evaluatePhonemeAtTime(ghostPhoneme, ghostPhoneme.inspectTime);
  }, [ghostPhoneme]);

  const ghostSolved = useMemo(() => {
    if (!ghostEval) return null;
    return solveVocalTract(ghostEval.state);
  }, [ghostEval]);

  const groups = lang === 'sv' ? SV_GROUPS : UK_GROUPS;
  const filteredSpecs = useMemo(() => {
    const base = FULL_INVENTORY.filter((s) => s.lang === lang);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((s) => {
      const loc = getLocalizedPhoneme(s, uiLang);
      return (
        loc.letterTitle.toLowerCase().includes(q) ||
        loc.graphemes.toLowerCase().includes(q) ||
        s.exampleWord.toLowerCase().includes(q) ||
        loc.name.toLowerCase().includes(q) ||
        loc.meaning.toLowerCase().includes(q) ||
        s.ipa.toLowerCase().includes(q)
      );
    });
  }, [lang, searchQuery, uiLang]);

  const organInfo = ui.organs[selectedOrgan] ?? ui.organs.tongue;

  const voiceBadge =
    displayState.glottalState === 'voiced'
      ? { text: ui.voiceVoiced, cls: 'voice-on' }
      : displayState.glottalState === 'breathy_fricative'
        ? { text: ui.voiceBreathy, cls: 'voice-breathy' }
        : { text: ui.voiceVoiceless, cls: 'voice-off' };

  const currentTongueHint = isViewerMasked
    ? '—'
    : mode === 'quiz' && quizTargetLoc
      ? quizTargetLoc.tongueHint
      : mode === 'sequence'
        ? (uiLang === 'ja' && seqEval.noteJa) || ui.nowPlayingChip(seqEval.activeLetter)
        : activeLoc.tongueHint;

  const currentLipHint =
    mode === 'quiz'
      ? quizTargetLoc?.lipHint
      : mode === 'letters'
        ? activeLoc.lipHint
        : undefined;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <h1 className="brand-title">ArticuLab</h1>
          <span className="brand-sub">{ui.tagline}</span>
        </div>

        <div className="header-controls">
          {/* Target Language to Learn */}
          <div className="segmented" role="tablist" aria-label="Target language">
            <button
              type="button"
              className={`seg-btn ${lang === 'sv' ? 'active sv' : ''}`}
              onClick={() => handleSelectLanguage('sv')}
            >
              🇸🇪 {ui.targetSv}
            </button>
            <button
              type="button"
              className={`seg-btn ${lang === 'uk' ? 'active uk' : ''}`}
              onClick={() => handleSelectLanguage('uk')}
            >
              🇺🇦 {ui.targetUk}
            </button>
          </div>

          {/* Learning Mode Tabs */}
          <div className="segmented" role="tablist" aria-label="Mode">
            <button
              type="button"
              className={`seg-btn ${mode === 'letters' ? 'active' : ''}`}
              onClick={() => {
                setIsSeqPlaying(false);
                setMode('letters');
              }}
            >
              {ui.tabLetters}
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'sequence' ? 'active' : ''}`}
              onClick={() => {
                setIsPlaying(false);
                setWordSyncTimeSec(null);
                setMode('sequence');
              }}
            >
              {ui.tabSequence}
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'quiz' ? 'active' : ''}`}
              onClick={() => {
                setIsPlaying(false);
                setIsSeqPlaying(false);
                setWordSyncTimeSec(null);
                setMode('quiz');
              }}
            >
              👂 {ui.tabQuiz}
            </button>
          </div>

          {/* 4-Language UI Switcher (EN default) */}
          <div className="ui-lang-switcher" role="group" aria-label="Interface language">
            {UI_LANG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`ui-lang-btn ${uiLang === opt.id ? 'active' : ''}`}
                onClick={() => setUiLang(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="main-grid">
        {/* LEFT COLUMN: Mouth & Throat Visualizer */}
        <section className="card viewer-card">
          <div className="viewer-toolbar">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                className={`pill-toggle ${showAirflow ? 'on' : ''}`}
                onClick={() => setShowAirflow((v) => !v)}
              >
                {ui.toggleAirflow}
              </button>
              <button
                type="button"
                className={`pill-toggle ${showLabels ? 'on' : ''}`}
                onClick={() => setShowLabels((v) => !v)}
              >
                {ui.toggleLabels}
              </button>
              {mode === 'letters' && (
                <button
                  type="button"
                  className={`pill-toggle ${showGhost ? 'on-cyan' : ''}`}
                  onClick={() => setShowGhost((v) => !v)}
                >
                  {ui.toggleGhost}
                </button>
              )}
            </div>
            {mode === 'sequence' && seqEval.activeLetter && (
              <span className="phase-badge">{ui.nowPlayingChip(seqEval.activeLetter)}</span>
            )}
          </div>

          <div className="viewer-stage">
            <VocalTractSVG
              state={displayState}
              solved={solved}
              ghostSolved={ghostSolved}
              ghostLabel={
                ghostPhoneme && ghostLoc
                  ? `${ghostLoc.letterTitle} (${ghostPhoneme.exampleWord})`
                  : undefined
              }
              showAirflow={showAirflow}
              showLabels={showLabels}
              isPlaying={isPlaying || isWordAudioPlaying || isSeqPlaying}
              selectedOrgan={selectedOrgan}
              onSelectOrgan={setSelectedOrgan}
              ui={ui}
              masked={isViewerMasked}
            />

            <div className="side-subpanels">
              <FrontalLipsSVG
                state={displayState}
                ghostState={ghostEval?.state ?? null}
                lipHint={currentLipHint}
                ui={ui}
                masked={isViewerMasked}
              />

              {/* Plain L2 Learner 3-Point Check Card */}
              <div className="learner-check-card">
                <div className="learner-check-title">{ui.checkTitle}</div>

                <div className="check-item">
                  <span className="check-label">{ui.checkThroatLabel}</span>
                  {isViewerMasked ? (
                    <span className="check-pill air-oral">?</span>
                  ) : (
                    <span className={`check-pill ${voiceBadge.cls}`}>{voiceBadge.text}</span>
                  )}
                </div>

                <div className="check-item">
                  <span className="check-label">{ui.checkAirLabel}</span>
                  {isViewerMasked ? (
                    <span className="check-pill air-oral">?</span>
                  ) : (
                    <span
                      className={`check-pill ${
                        solved.metrics.isNasalOpen ? 'air-nasal' : 'air-oral'
                      }`}
                    >
                      {solved.metrics.isNasalOpen ? ui.airNasal : ui.airOral}
                    </span>
                  )}
                </div>

                <div className="check-item">
                  <span className="check-label">{ui.checkTongueLabel}</span>
                  <span className="check-tongue-text">{currentTongueHint}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Native Real Audio Player */}
          {mode === 'letters' && (
            <AudioTimelinePlayer
              wordMeta={activeWordMeta}
              phonemeMeta={activePhonemeAudio}
              alignment={activeAlignment}
              hasSparcTrack={Boolean(activeSparcTrack)}
              useSparcTrack={useSparcTrack}
              onToggleSparcTrack={setUseSparcTrack}
              activeIpaSymbol={syncedEval?.activeIpa ?? null}
              isWordSyncActive={wordSyncTimeSec !== null}
              wordTimeSec={wordSyncTimeSec ?? 0}
              onWordTimeUpdate={(sec, playing) => {
                setIsPlaying(false);
                setIsWordAudioPlaying(playing);
                setWordSyncTimeSec(playing ? sec : null);
              }}
              onScrubWordTime={(sec) => {
                setIsPlaying(false);
                setIsWordAudioPlaying(false);
                setWordSyncTimeSec(sec);
              }}
              fallbackWord={activePhoneme.exampleWord}
              letterTitle={activeLoc.letterTitle}
              ui={ui}
            />
          )}

          {/* Browser-Local Voice Recorder & Model -> Mine A/B Comparison */}
          {mode === 'letters' && (
            <VoiceRecorderCard
              wordUrl={activeWordMeta?.url ?? null}
              resetKey={activePhoneme.id}
              ui={ui}
            />
          )}

          {/* Simple Mouth-Motion Scrub Bar */}
          {mode === 'letters' && (
            <div className="timeline-bar">
              <div className="timeline-top">
                <div className="play-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handlePlayMotion(false)}
                  >
                    ▶ {ui.playMotion}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handlePlayMotion(true)}
                  >
                    🐢 {ui.playMotionSlow}
                  </button>
                </div>
                <span className="phase-badge">
                  {syncedEval
                    ? ui.wavePlayingSound(syncedEval.activeIpa)
                    : localizePhaseLabel(evaluated.phaseLabelJa, ui)}
                </span>
              </div>

              <div className="timeline-slider-row">
                <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{ui.scrubLabel}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={timelineT}
                  className="timeline-slider"
                  aria-label={ui.scrubLabel}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setWordSyncTimeSec(null);
                    setTimelineT(parseFloat(e.target.value));
                  }}
                />
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN */}
        <section className="right-column">
          {mode === 'letters' ? (
            <>
              {/* Letter-First Full Sound Directory with Search */}
              <div className="card">
                <div className="inventory-header-row">
                  <h2 className="section-heading" style={{ margin: 0 }}>
                    <span>{lang === 'sv' ? ui.dirTitleSv : ui.dirTitleUk}</span>
                  </h2>
                  <input
                    type="search"
                    className="letter-search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'sv' ? ui.searchPlaceholderSv : ui.searchPlaceholderUk}
                    aria-label={lang === 'sv' ? ui.searchPlaceholderSv : ui.searchPlaceholderUk}
                  />
                </div>

                <div className="inventory-groups">
                  {groups.map((grp) => {
                    const items = filteredSpecs.filter((s) => s.group === grp);
                    if (!items.length) return null;
                    return (
                      <div key={grp} className="inv-group-block">
                        <div className="inv-group-title">{ui.groups[grp]}</div>
                        <div className="inv-chip-grid">
                          {items.map((sp) => {
                            const loc = getLocalizedPhoneme(sp, uiLang);
                            const hasAudio = Boolean(audioManifest?.words?.[sp.id]);
                            return (
                              <button
                                key={sp.id}
                                type="button"
                                className={`inv-phoneme-chip ${sp.id === selectedId ? 'selected' : ''}`}
                                onClick={() => handleSelectPhoneme(sp.id)}
                                title={`${loc.name} — ${sp.exampleWord} (${loc.meaning})`}
                              >
                                {hasAudio && <span className="inv-audio-dot" />}
                                <span className="inv-chip-letter">{loc.letterTitle}</span>
                                <span className="inv-chip-word">{sp.exampleWord}</span>
                                <span className="inv-chip-ipa-sub">[{sp.ipa}]</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  {filteredSpecs.length === 0 && (
                    <div style={{ fontSize: '0.82rem', color: '#94a3b8', padding: '12px 4px' }}>
                      {ui.noSearchMatches}
                    </div>
                  )}
                </div>
              </div>

              {/* Active Sound Plain Explanation Card */}
              <div className="card">
                <div className="detail-header">
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                    <span className="detail-letter-big">{activeLoc.letterTitle}</span>
                    <span className="detail-ipa-sub mono">
                      {ui.ipaBadgePrefix} [{activePhoneme.ipa}]
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                    onClick={() => {
                      setActivePresetId(null);
                      setSequence((prev) => [
                        ...prev,
                        {
                          ipa: activePhoneme.ipa,
                          letter: activeLoc.letterTitle,
                          durationMs: 200,
                        },
                      ]);
                      setMode('sequence');
                    }}
                  >
                    {ui.addToSequenceBtn}
                  </button>
                </div>

                <div className="detail-name" style={{ marginBottom: 6 }}>
                  {activeLoc.name}
                </div>
                <div className="detail-meta">
                  {ui.spellingsLabel} <strong>{activeLoc.graphemes}</strong>
                </div>

                <div className="word-pill">
                  <span>{ui.exampleWordLabel}</span>
                  <strong style={{ fontSize: '1.02rem' }}>{activePhoneme.exampleWord}</strong>
                  <span style={{ color: '#94a3b8' }}>({activeLoc.meaning})</span>
                  <span className="mono" style={{ color: '#64748b', fontSize: '0.78rem' }}>
                    {activePhoneme.exampleIpa}
                  </span>
                </div>

                <ul className="tips-list">
                  {activeLoc.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>

                {ghostPhoneme && ghostLoc && activeLoc.contrastNote && (
                  <div className="contrast-box">
                    <div>
                      <strong>
                        {ui.contrastLead(ghostLoc.letterTitle, ghostPhoneme.exampleWord)}
                      </strong>{' '}
                      {activeLoc.contrastNote}
                    </div>
                    <div>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                        onClick={() => handleSelectPhoneme(ghostPhoneme.id)}
                      >
                        ↔ {ui.contrastSwitchBtn(ghostLoc.letterTitle)}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : mode === 'sequence' ? (
            <SequenceLabPanel
              lang={lang}
              uiLang={uiLang}
              ui={ui}
              activePresetId={activePresetId}
              sequence={sequence}
              seqTimeMs={seqTimeMs}
              isSeqPlaying={isSeqPlaying}
              seqSlowMode={seqSlowMode}
              activeIndex={seqEval.activeIndex}
              activeNoteJa={seqEval.noteJa}
              onSelectPreset={handleSelectPreset}
              onAddPhoneme={(ipa, letter) => {
                setActivePresetId(null);
                setSequence((prev) => [...prev, { ipa, letter, durationMs: 190 }]);
              }}
              onRemoveAt={(idx) => {
                setActivePresetId(null);
                setIsSeqPlaying(false);
                setSequence((prev) => prev.filter((_, i) => i !== idx));
              }}
              onClearSequence={() => {
                setActivePresetId(null);
                setIsSeqPlaying(false);
                setSequence([]);
                setSeqTimeMs(0);
              }}
              onPlaySequence={(slow) => {
                setSeqSlowMode(slow);
                setSeqTimeMs(0);
                setIsSeqPlaying(true);
              }}
              onStopSequence={() => setIsSeqPlaying(false)}
              onScrubSequenceMs={(ms) => {
                setIsSeqPlaying(false);
                setSeqTimeMs(ms);
              }}
              hasPresetAudio={Boolean(presetAudioMeta)}
              onPlayPresetAudio={handlePlayPresetAudio}
            />
          ) : (
            <EarQuizPanel
              lang={lang}
              uiLang={uiLang}
              ui={ui}
              audioManifest={audioManifest}
              onRevealChange={handleQuizRevealChange}
            />
          )}

          {/* Friendly Organ Guide */}
          <div className="card">
            <h2 className="section-heading">
              <span>{ui.organGuideTitle}</span>
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {ORGAN_IDS.map((oid) => (
                <button
                  key={oid}
                  type="button"
                  className={`pill-toggle ${selectedOrgan === oid ? 'on' : ''}`}
                  onClick={() => setSelectedOrgan(oid)}
                >
                  {ui.organs[oid].name.split(' (')[0].split('（')[0]}
                </button>
              ))}
            </div>
            <div className="organ-card">
              <div className="organ-card-title">{organInfo.name}</div>
              <p className="organ-card-desc">{organInfo.desc}</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="app-footer">
        {ui.footerAnatomy}{' '}
        <a
          href="https://commons.wikimedia.org/wiki/File:Places_of_articulation.svg"
          target="_blank"
          rel="noreferrer"
        >
          Places_of_articulation.svg
        </a>{' '}
        (Wikimedia Commons, CC BY-SA 3.0) · {ui.footerAudio}
      </footer>
    </div>
  );
};
