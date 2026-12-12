import React, { useEffect, useRef, useState } from 'react';
import { AudioAssetMeta, WordAlignment } from '../engine/alignmentSync';
import { UiStrings } from '../i18n/translations';

interface Props {
  wordMeta?: AudioAssetMeta | null;
  phonemeMeta?: AudioAssetMeta | null;
  alignment?: WordAlignment | null;
  hasSparcTrack?: boolean;
  useSparcTrack?: boolean;
  onToggleSparcTrack?: (useSparc: boolean) => void;
  activeIpaSymbol?: string | null;
  isWordSyncActive: boolean;
  wordTimeSec: number;
  onWordTimeUpdate: (sec: number, playing: boolean) => void;
  onScrubWordTime: (sec: number) => void;
  fallbackWord: string;
  letterTitle: string;
  ui: UiStrings;
}

export const AudioTimelinePlayer: React.FC<Props> = ({
  wordMeta,
  phonemeMeta,
  alignment,
  hasSparcTrack,
  useSparcTrack,
  onToggleSparcTrack,
  activeIpaSymbol,
  isWordSyncActive,
  wordTimeSec,
  onWordTimeUpdate,
  onScrubWordTime,
  fallbackWord,
  letterTitle,
  ui,
}) => {
  const [isPlayingWord, setIsPlayingWord] = useState(false);
  const [isPlayingIpa, setIsPlayingIpa] = useState(false);
  const [audioErr, setAudioErr] = useState<string | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const bufferCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number>(0);

  const stopPlayback = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
      } catch {
        // ignore
      }
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    setIsPlayingWord(false);
    setIsPlayingIpa(false);
  };

  useEffect(() => {
    stopPlayback();
    setAudioErr(null);
    return () => stopPlayback();
  }, [wordMeta?.url, phonemeMeta?.url]);

  const getContext = async () => {
    if (!ctxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AC();
    }
    if (ctxRef.current.state === 'suspended') {
      await ctxRef.current.resume();
    }
    return ctxRef.current;
  };

  const loadBuffer = async (url: string): Promise<AudioBuffer> => {
    const cached = bufferCacheRef.current.get(url);
    if (cached) return cached;
    const ctx = await getContext();
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const arr = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    bufferCacheRef.current.set(url, decoded);
    return decoded;
  };

  const playWord = async (rate: number) => {
    if (!wordMeta) return;
    stopPlayback();
    setAudioErr(null);
    try {
      const ctx = await getContext();
      const buf = await loadBuffer(wordMeta.url);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      src.connect(ctx.destination);
      sourceRef.current = src;

      const startCtxTime = ctx.currentTime;
      const totalDur = buf.duration;
      setIsPlayingWord(true);
      onWordTimeUpdate(0, true);

      src.start(startCtxTime);

      const tick = () => {
        const elapsedAudioSec = (ctx.currentTime - startCtxTime) * rate;
        if (elapsedAudioSec >= totalDur) {
          setIsPlayingWord(false);
          onWordTimeUpdate(totalDur, false);
          return;
        }
        onWordTimeUpdate(elapsedAudioSec, true);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);

      src.onended = () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        setIsPlayingWord(false);
      };
    } catch (e) {
      setAudioErr(`${ui.audioMissing}: ${e instanceof Error ? e.message : String(e)}`);
      setIsPlayingWord(false);
    }
  };

  const playPhoneme = async () => {
    if (!phonemeMeta) return;
    stopPlayback();
    setAudioErr(null);
    try {
      const ctx = await getContext();
      const buf = await loadBuffer(phonemeMeta.url);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      sourceRef.current = src;
      setIsPlayingIpa(true);
      src.start();
      src.onended = () => setIsPlayingIpa(false);
    } catch (e) {
      setAudioErr(`${ui.audioMissing}: ${e instanceof Error ? e.message : String(e)}`);
      setIsPlayingIpa(false);
    }
  };

  const duration = wordMeta?.durationSec ?? 0.8;
  const playheadPct = duration > 0 ? Math.min(100, Math.max(0, (wordTimeSec / duration) * 100)) : 0;

  return (
    <div className="audio-sync-card">
      <div className="audio-sync-top">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className="btn-primary"
            disabled={!wordMeta}
            onClick={() => playWord(1.0)}
          >
            {isPlayingWord ? `🔊 ${ui.playingAudio}` : `▶ ${ui.playModel(fallbackWord)}`}
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={!wordMeta}
            onClick={() => playWord(0.55)}
          >
            🐢 {ui.playSlow}
          </button>
          {phonemeMeta && (
            <button
              type="button"
              className="btn-secondary"
              onClick={playPhoneme}
              style={{ borderColor: isPlayingIpa ? '#38bdf8' : undefined }}
            >
              {isPlayingIpa ? `🔊 ${ui.playingAudio}` : ui.playIsolated(letterTitle)}
            </button>
          )}
        </div>

        {hasSparcTrack && onToggleSparcTrack && (
          <button
            type="button"
            className={`pill-toggle ${useSparcTrack ? 'on-cyan' : ''}`}
            onClick={() => onToggleSparcTrack(!useSparcTrack)}
          >
            {useSparcTrack ? ui.sparcToggleOn : ui.sparcToggleOff}
          </button>
        )}
      </div>

      {audioErr && <div style={{ color: '#fda4af', fontSize: '0.76rem' }}>{audioErr}</div>}

      {wordMeta && (
        <div
          className="waveform-stage"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
            stopPlayback();
            onScrubWordTime(frac * duration);
          }}
          title={ui.waveHintSync}
        >
          {alignment && (
            <div className="align-bands">
              {alignment.intervals.map((iv, idx) => {
                const leftPct = (iv.startSec / duration) * 100;
                const widthPct = Math.max(1, ((iv.endSec - iv.startSec) / duration) * 100);
                const isSil = iv.ipa === 'sil';
                const isCurrent =
                  isWordSyncActive &&
                  wordTimeSec >= iv.startSec &&
                  wordTimeSec <= iv.endSec;
                return (
                  <div
                    key={`${iv.ipa}-${idx}`}
                    className={`align-band ${isSil ? 'sil' : ''} ${isCurrent ? 'active' : ''}`}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  >
                    {!isSil && <span className="align-ipa">{iv.ipa}</span>}
                  </div>
                );
              })}
            </div>
          )}

          <div className="waveform-bars">
            {wordMeta.envelope.map((val, i) => (
              <div
                key={i}
                className="wf-bar"
                style={{ height: `${Math.max(8, Math.round(val * 100))}%` }}
              />
            ))}
          </div>

          {isWordSyncActive && (
            <div className="wf-playhead" style={{ left: `${playheadPct}%` }} />
          )}
        </div>
      )}

      <div className="audio-meta-footer">
        <span>
          {isWordSyncActive && activeIpaSymbol && activeIpaSymbol !== 'sil'
            ? ui.wavePlayingSound(activeIpaSymbol)
            : wordMeta
              ? alignment
                ? ui.waveHintSync
                : ui.waveHintBasic
              : ui.audioMissing}
        </span>
        {wordMeta && (
          <span>
            {ui.audioCreditLabel}{' '}
            <a href={wordMeta.sourcePage} target="_blank" rel="noreferrer">
              {wordMeta.artist || 'Wikimedia'}
            </a>{' '}
            ({wordMeta.license})
          </span>
        )}
      </div>
    </div>
  );
};
