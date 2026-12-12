import React, { useEffect, useRef, useState } from 'react';
import { UiStrings } from '../i18n/translations';

interface Props {
  wordUrl?: string | null;
  resetKey: string;
  ui: UiStrings;
}

function computeEnvelope(buf: AudioBuffer, bins = 64): number[] {
  const data = buf.getChannelData(0);
  if (!data.length) return Array.from({ length: bins }, () => 0.1);
  const step = Math.max(1, Math.floor(data.length / bins));
  const rms: number[] = [];
  let maxVal = 1e-6;
  for (let b = 0; b < bins; b++) {
    const start = b * step;
    const end = Math.min(data.length, start + step);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      sumSq += data[i] * data[i];
    }
    const v = Math.sqrt(sumSq / Math.max(1, end - start));
    rms.push(v);
    if (v > maxVal) maxVal = v;
  }
  return rms.map((v) => Math.max(0.08, Math.min(1, v / maxVal)));
}

export const VoiceRecorderCard: React.FC<Props> = ({ wordUrl, resetKey, ui }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [userEnvelope, setUserEnvelope] = useState<number[] | null>(null);
  const [hasRecording, setHasRecording] = useState(false);
  const [playStage, setPlayStage] = useState<'idle' | 'mine' | 'model' | 'compare_mine'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const compareTimeoutRef = useRef<number | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const userBufferRef = useRef<AudioBuffer | null>(null);
  const userUrlRef = useRef<string | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);

  const stopPlayback = () => {
    if (compareTimeoutRef.current !== null) {
      window.clearTimeout(compareTimeoutRef.current);
      compareTimeoutRef.current = null;
    }
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
      } catch {
        // ignore
      }
      activeSourceRef.current.disconnect();
      activeSourceRef.current = null;
    }
    if (fallbackAudioRef.current) {
      fallbackAudioRef.current.pause();
      fallbackAudioRef.current = null;
    }
    setPlayStage('idle');
  };

  const stopMicStream = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  };

  const clearRecording = () => {
    stopPlayback();
    userBufferRef.current = null;
    if (userUrlRef.current) {
      URL.revokeObjectURL(userUrlRef.current);
      userUrlRef.current = null;
    }
    setUserEnvelope(null);
    setHasRecording(false);
    setRecSec(0);
    setErrorMsg(null);
  };

  useEffect(() => {
    stopMicStream();
    clearRecording();
    return () => {
      stopMicStream();
      stopPlayback();
      if (userUrlRef.current) {
        URL.revokeObjectURL(userUrlRef.current);
        userUrlRef.current = null;
      }
    };
  }, [resetKey]);

  const getContext = async () => {
    if (!audioCtxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AC();
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const startRecording = async () => {
    stopPlayback();
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg(ui.recDeniedErr);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsRecording(false);

        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;

        if (userUrlRef.current) URL.revokeObjectURL(userUrlRef.current);
        userUrlRef.current = URL.createObjectURL(blob);
        setHasRecording(true);

        try {
          const ctx = await getContext();
          const arr = await blob.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          userBufferRef.current = decoded;
          setUserEnvelope(computeEnvelope(decoded, 64));
        } catch {
          userBufferRef.current = null;
          setUserEnvelope(Array.from({ length: 64 }, (_, i) => 0.25 + 0.35 * Math.sin(i * 0.45) ** 2));
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecSec(0);
      const startedAt = performance.now();
      timerRef.current = window.setInterval(() => {
        const sec = (performance.now() - startedAt) / 1000;
        setRecSec(sec);
        if (sec >= 6.0) {
          stopMicStream();
        }
      }, 100);
    } catch {
      setErrorMsg(ui.recDeniedErr);
      setIsRecording(false);
    }
  };

  const playUserRecording = async (onDone?: () => void) => {
    if (!hasRecording) {
      onDone?.();
      return;
    }
    try {
      if (userBufferRef.current) {
        const ctx = await getContext();
        const src = ctx.createBufferSource();
        src.buffer = userBufferRef.current;
        src.connect(ctx.destination);
        activeSourceRef.current = src;
        src.onended = () => {
          activeSourceRef.current = null;
          onDone?.();
        };
        src.start();
        return;
      }
      if (userUrlRef.current) {
        const el = new Audio(userUrlRef.current);
        fallbackAudioRef.current = el;
        el.onended = () => {
          fallbackAudioRef.current = null;
          onDone?.();
        };
        await el.play();
        return;
      }
    } catch {
      onDone?.();
    }
  };

  const handlePlayMine = () => {
    stopPlayback();
    setPlayStage('mine');
    playUserRecording(() => setPlayStage('idle'));
  };

  const handleCompareModelToMine = async () => {
    if (!hasRecording) return;
    stopPlayback();

    if (!wordUrl) {
      handlePlayMine();
      return;
    }

    try {
      setPlayStage('model');
      const ctx = await getContext();
      const res = await fetch(wordUrl);
      if (!res.ok) throw new Error('Audio fetch failed');
      const arr = await res.arrayBuffer();
      const modelBuf = await ctx.decodeAudioData(arr);

      const modelSrc = ctx.createBufferSource();
      modelSrc.buffer = modelBuf;
      modelSrc.connect(ctx.destination);
      activeSourceRef.current = modelSrc;

      modelSrc.onended = () => {
        activeSourceRef.current = null;
        compareTimeoutRef.current = window.setTimeout(() => {
          setPlayStage('compare_mine');
          playUserRecording(() => setPlayStage('idle'));
        }, 320);
      };
      modelSrc.start();
    } catch {
      setPlayStage('mine');
      playUserRecording(() => setPlayStage('idle'));
    }
  };

  return (
    <div className="recorder-card">
      <div className="recorder-header">
        <span className="recorder-title">🎙️ {ui.recTitle}</span>
        <span className="recorder-privacy">{ui.recPrivacyNote}</span>
      </div>

      <div className="recorder-controls">
        {!isRecording ? (
          <button type="button" className="btn-rec" onClick={startRecording}>
            <span className="rec-dot" />
            {ui.recStart}
          </button>
        ) : (
          <button type="button" className="btn-rec recording" onClick={stopMicStream}>
            <span className="rec-dot active" />
            {ui.recStop} ({recSec.toFixed(1)}s)
          </button>
        )}

        <button
          type="button"
          className="btn-secondary"
          disabled={!hasRecording || isRecording}
          onClick={handlePlayMine}
          style={{ borderColor: playStage === 'mine' ? '#34d399' : undefined }}
        >
          ▶ {ui.recPlayMine}
        </button>

        <button
          type="button"
          className="btn-secondary"
          disabled={!hasRecording || isRecording || !wordUrl}
          onClick={handleCompareModelToMine}
          style={{
            borderColor:
              playStage === 'model' || playStage === 'compare_mine' ? '#38bdf8' : undefined,
            color:
              playStage === 'model' || playStage === 'compare_mine' ? '#7dd3fc' : undefined,
          }}
        >
          {playStage === 'model' || playStage === 'compare_mine'
            ? `🔊 ${ui.recComparing}`
            : `⇄ ${ui.recCompare}`}
        </button>

        {hasRecording && !isRecording && (
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '5px 9px', fontSize: '0.75rem' }}
            onClick={clearRecording}
          >
            {ui.recClear}
          </button>
        )}
      </div>

      {errorMsg && <div className="recorder-error">{errorMsg}</div>}

      {userEnvelope ? (
        <div className="recorder-wave-box">
          <span className="recorder-wave-label">{ui.recYourWave}</span>
          <div className="recorder-wave-bars">
            {userEnvelope.map((v, i) => (
              <div
                key={i}
                className={`rec-wf-bar ${playStage === 'mine' || playStage === 'compare_mine' ? 'active' : ''}`}
                style={{ height: `${Math.max(10, Math.round(v * 100))}%` }}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="recorder-hint">{ui.recEmptyHint}</div>
      )}
    </div>
  );
};
