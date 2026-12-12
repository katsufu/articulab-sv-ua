import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FULL_INVENTORY, FullPhonemeSpec } from '../data/phonemeInventory';
import { LanguageId } from '../data/phonemes';
import { AudioManifest } from '../engine/alignmentSync';
import { getLocalizedPhoneme } from '../i18n/phonemeLocales';
import { UiLang, UiStrings } from '../i18n/translations';

export interface QuizRevealState {
  masked: boolean;
  targetId: string;
  contrastId: string | null;
}

interface QuizRoundDef {
  id: string;
  lang: LanguageId;
  optionIds: string[];
  why: Record<UiLang, string>;
}

const QUIZ_ROUNDS: QuizRoundDef[] = [
  // --- Swedish (6 pairs) ---
  {
    id: 'sv_q_sj_tj',
    lang: 'sv',
    optionIds: ['sv_sj', 'sv_tj'],
    why: {
      en: 'For sj, the back of the tongue rises toward the soft roof and the lips round. For tj, the front/middle rises toward the hard roof and the lips stay spread.',
      ja: 'sj は舌の奥を上げて唇を丸めます。tj は舌の前〜真ん中を天井に近づけ、唇は横に引きます。',
      uk: 'Для sj піднімається задня частина язика й губи округляються; для tj піднімається середина язика, а губи не округляються.',
      sv: 'Vid sj höjs tungryggen mot mjuka gommen med rundade läppar. Vid tj höjs mitten fram mot hårda gommen utan läpprundning.',
    },
  },
  {
    id: 'sv_q_y_u',
    lang: 'sv',
    optionIds: ['sv_y', 'sv_ubar'],
    why: {
      en: 'Both are rounded, but y pushes the lips forward like a spout, whereas long u puckers tightly inward without sticking out.',
      ja: 'どちらも唇を丸めますが、y は唇を前へ突き出し、長い u は突き出さず小さく内側にすぼめます。',
      uk: 'В обох губи округлені, але для y губи витягуються вперед, а для довгого u вузько збираються всередину.',
      sv: 'Båda är rundade, men y skjuter fram läpparna (utrundat) medan långt u snörps ihop smalt inåt (inrundat).',
    },
  },
  {
    id: 'sv_q_u_o',
    lang: 'sv',
    optionIds: ['sv_ubar', 'sv_u'],
    why: {
      en: 'Swedish long u keeps the tongue near the middle of the mouth, while long o ("ko") pulls the back of the tongue much deeper toward the throat.',
      ja: '長い u は舌が口の真ん中寄りですが、長い o（ko）は舌の奥をずっと後ろへ引いて深い「ウー」にします。',
      uk: 'Довге u тримає язик ближче до середини, тоді як довге o («ko») відтягує задню частину язика глибоко назад.',
      sv: 'Långt u ligger mitt i munnen, medan långt o (”ko”) drar tungryggen långt bak mot mjuka gommen.',
    },
  },
  {
    id: 'sv_q_s_rs',
    lang: 'sv',
    optionIds: ['sv_s', 'sv_retro_s'],
    why: {
      en: 'Regular s keeps the tongue tip straight near the gum ridge. In rs, the tip curls backward behind the ridge for a deeper sh-like sound.',
      ja: 'ふつうの s は舌先を真っ直ぐ歯ぐきへ向けますが、rs は舌先を後ろへ反り返らせて太めの音にします。',
      uk: 'Звичайне s тримає кінчик язика прямо біля ясен, а в rs кінчик загинається назад за ясна.',
      sv: 'Vanligt s har rak tungspets vid tandvallen; i rs böjs tungspetsen bakåt till ett mörkare sje-likt ljud.',
    },
  },
  {
    id: 'sv_q_t_rt',
    lang: 'sv',
    optionIds: ['sv_t', 'sv_retro_t'],
    why: {
      en: 'Regular t taps the front gum ridge straight on. In rt, the tongue tip curls back slightly behind the ridge so r and t merge into one consonant.',
      ja: 'ふつうの t は歯ぐきに真っ直ぐ当てますが、rt は舌先を後ろへ反らせて r と t を 1 音にまとめます。',
      uk: 'Для t кінчик торкається ясен прямо, а для rt загинається назад, зливаючи r і t в один приголосний.',
      sv: 'Vanligt t slår rakt mot tandvallen, medan rt böjer tungspetsen bakåt så att r och t smälter samman.',
    },
  },
  {
    id: 'sv_q_e_oe',
    lang: 'sv',
    optionIds: ['sv_e', 'sv_oe_long'],
    why: {
      en: 'The tongue stays in almost the exact same position for long e and long ö—only the lips switch from spread (e) to rounded (ö).',
      ja: '長い e と長い ö は舌の位置がほぼ同じです。唇を横に引く（e）か丸くすぼめる（ö）かで響きが変わります。',
      uk: 'Положення язика для довгого e і довгого ö майже однакове — змінюється лише форма губ (розтягнуті проти округлених).',
      sv: 'Tungan ligger nästan exakt likadant för långt e och långt ö — skillnaden är enbart rundade läppar för ö.',
    },
  },

  // --- Ukrainian (6 pairs/triples) ---
  {
    id: 'uk_q_h_g_x',
    lang: 'uk',
    optionIds: ['uk_h', 'uk_g', 'uk_x'],
    why: {
      en: 'г leaves the mouth open and adds gentle voice in the throat; ґ closes the back of the mouth completely for a hard "g"; х narrows the back with voiceless breath.',
      ja: 'г は口を開けたままのどで鳴らし、ґ は舌の奥を完全に閉じて「グ」、х は奥を狭めて息だけを強くすり出します。',
      uk: 'г утворюється в горлі з відкритим ротом; ґ повністю змикає задню частину язика; х створює глухе тертя без голосу.',
      sv: 'г lämnar munnen öppen med tonande luft i halsen; ґ stänger helt baktill (”g”); х ger tonlös friktion baktill.',
    },
  },
  {
    id: 'uk_q_t_soft',
    lang: 'uk',
    optionIds: ['uk_t_hard', 'uk_t_soft'],
    why: {
      en: 'The tongue tip touches the upper teeth in both, but for soft ть the middle of the tongue arches high toward the hard roof at the same instant.',
      ja: 'どちらも舌先は上の歯裏ですが、やわらかい ть は同時に舌の真ん中がかたい天井へ高く盛り上がります。',
      uk: 'В обох кінчик язика біля верхніх зубів, але для м’якого ть середина язика водночас високо піднімається до твердого піднебіння.',
      sv: 'Tungspetsen möter övertänderna i båda, men för mjukt ть lyfts tungans mitt samtidigt högt mot hårda gommen.',
    },
  },
  {
    id: 'uk_q_i_y',
    lang: 'uk',
    optionIds: ['uk_i', 'uk_y_vowel'],
    why: {
      en: 'Ukrainian і pushes the tongue high and forward (softening the consonant before it), while и lowers and relaxes the tongue toward the middle.',
      ja: 'і は舌を高く前へ寄せて明るい「イ」になりますが、и は舌の力を抜いて少し下げ、中央寄りの落ち着いた響きにします。',
      uk: 'Українське і піднімає язик високо вперед і пом’якшує попередній приголосний, а и опускає й розслабляє язик ближче до середини.',
      sv: 'Ukrainskt і håller tungan högt och långt fram, medan и sänker och slappnar av tungan mot mitten av munnen.',
    },
  },
  {
    id: 'uk_q_n_soft',
    lang: 'uk',
    optionIds: ['uk_n_hard', 'uk_n_soft'],
    why: {
      en: 'Both open the nose flap, but soft нь arches the whole middle of the tongue up against the hard roof while hard н keeps the middle flat.',
      ja: 'どちらも鼻へ声が抜けますが、やわらかい нь は舌の真ん中が大きく天井へ盛り上がるのに対し、かたい н は平らなままです。',
      uk: 'В обох відкрита носова заслінка, але для нь середина язика високо піднімається до піднебіння, тоді як для н лишається низькою.',
      sv: 'Båda öppnar näsluckan, men mjukt нь lyfter tungans mitt högt mot gommen medan hårt н håller mitten låg.',
    },
  },
  {
    id: 'uk_q_l_soft',
    lang: 'uk',
    optionIds: ['uk_l_hard', 'uk_l_soft'],
    why: {
      en: 'Hard л pulls the back of the tongue slightly back for a dark tone; soft ль lifts the middle toward the hard roof for a clear, bright L.',
      ja: 'かたい л は舌の奥を少し引いて暗く響かせますが、やわらかい ль は舌の真ん中を高く上げて明るく澄んだ L にします。',
      uk: 'Тверде л відтягує задню частину язика назад, даючи темніше звучання, а м’яке ль піднімає середину язика для світлого звуку.',
      sv: 'Hårt л drar tungryggen något bakåt för mörkare klang; mjukt ль lyfter mitten framåt mot hårda gommen för ett ljust L.',
    },
  },
  {
    id: 'uk_q_s_soft_sh',
    lang: 'uk',
    optionIds: ['uk_s_hard', 'uk_s_soft', 'uk_sh'],
    why: {
      en: 'с is crisp at the front teeth with a low middle; сь raises the middle high toward the hard roof; ш pulls the tip farther back and rounds the lips slightly.',
      ja: 'с は歯裏でするどく、сь は舌の中央を高く上げ、ш は舌先を少し奥へ引いて唇を軽く丸めます。',
      uk: 'с вимовляється біля зубів із низькою серединою, сь високо піднімає середину язика, а ш відводить кінчик назад і злегка округлює губи.',
      sv: 'с är skarpt vid framtänderna, сь höjer tungans mitt mot hårda gommen, och ш drar bak tungspetsen med lätt rundade läppar.',
    },
  },
];

interface Props {
  lang: LanguageId;
  uiLang: UiLang;
  ui: UiStrings;
  audioManifest: AudioManifest | null;
  onRevealChange: (reveal: QuizRevealState) => void;
}

export const EarQuizPanel: React.FC<Props> = ({
  lang,
  uiLang,
  ui,
  audioManifest,
  onRevealChange,
}) => {
  const rounds = useMemo(() => QUIZ_ROUNDS.filter((r) => r.lang === lang), [lang]);
  const specById = useMemo(() => new Map(FULL_INVENTORY.map((s) => [s.id, s])), []);

  const [roundIdx, setRoundIdx] = useState(0);
  const [targetPickIdx, setTargetPickIdx] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSrcRef = useRef<AudioBufferSourceNode | null>(null);

  const currentRound = rounds[roundIdx % rounds.length];
  const targetId = currentRound.optionIds[targetPickIdx % currentRound.optionIds.length];

  const stopAudio = () => {
    if (activeSrcRef.current) {
      try {
        activeSrcRef.current.stop();
      } catch {
        // ignore
      }
      activeSrcRef.current.disconnect();
      activeSrcRef.current = null;
    }
    setIsPlayingAudio(false);
  };

  // Reset quiz whenever target language changes
  useEffect(() => {
    stopAudio();
    const firstRound = QUIZ_ROUNDS.find((r) => r.lang === lang);
    const randPick = firstRound ? Math.floor(Math.random() * firstRound.optionIds.length) : 0;
    setRoundIdx(0);
    setTargetPickIdx(randPick);
    setPickedId(null);
    setScore(0);
    setAnsweredCount(0);
    return () => stopAudio();
  }, [lang]);

  // Notify parent App.tsx so the left cross-section masks during guessing and overlays the contrast upon reveal
  useEffect(() => {
    const contrastId =
      pickedId && pickedId !== targetId
        ? pickedId
        : currentRound.optionIds.find((id) => id !== targetId) ?? null;

    onRevealChange({
      masked: pickedId === null,
      targetId,
      contrastId,
    });
  }, [pickedId, targetId, currentRound, onRevealChange]);

  const playWordById = async (phonemeId: string, rate = 1.0) => {
    const meta = audioManifest?.words?.[phonemeId];
    if (!meta) return;
    stopAudio();
    try {
      if (!audioCtxRef.current) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtxRef.current = new AC();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') await ctx.resume();
      const res = await fetch(meta.url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      src.connect(ctx.destination);
      activeSrcRef.current = src;
      setIsPlayingAudio(true);
      src.onended = () => {
        activeSrcRef.current = null;
        setIsPlayingAudio(false);
      };
      src.start();
    } catch {
      setIsPlayingAudio(false);
    }
  };

  const handleChoose = (optId: string) => {
    if (pickedId !== null) return;
    setPickedId(optId);
    setAnsweredCount((c) => c + 1);
    if (optId === targetId) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    stopAudio();
    const nextIdx = (roundIdx + 1) % rounds.length;
    const nextRound = rounds[nextIdx];
    setRoundIdx(nextIdx);
    setTargetPickIdx(Math.floor(Math.random() * nextRound.optionIds.length));
    setPickedId(null);
  };

  const handleReset = () => {
    stopAudio();
    const firstRound = rounds[0];
    setRoundIdx(0);
    setTargetPickIdx(Math.floor(Math.random() * firstRound.optionIds.length));
    setPickedId(null);
    setScore(0);
    setAnsweredCount(0);
  };

  const options: FullPhonemeSpec[] = currentRound.optionIds
    .map((id) => specById.get(id))
    .filter((x): x is FullPhonemeSpec => Boolean(x));

  const targetSpec = specById.get(targetId);
  const targetLoc = targetSpec ? getLocalizedPhoneme(targetSpec, uiLang) : null;
  const isCorrect = pickedId === targetId;

  return (
    <div className="card quiz-card">
      <div className="quiz-header-row">
        <div>
          <h2 className="section-heading" style={{ marginBottom: 4 }}>
            <span>👂 {lang === 'sv' ? ui.quizTitleSv : ui.quizTitleUk}</span>
          </h2>
          <p className="quiz-subtitle">{ui.quizSubtitle}</p>
        </div>
        <div className="quiz-score-pill">
          {ui.quizScoreLabel(score, answeredCount)}
        </div>
      </div>

      {/* Step 1: Listen */}
      <div className="quiz-listen-bar">
        <button
          type="button"
          className="btn-primary"
          onClick={() => playWordById(targetId, 1.0)}
        >
          {isPlayingAudio ? `🔊 ${ui.playingAudio}` : `▶ ${ui.quizListenBtn}`}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => playWordById(targetId, 0.58)}
        >
          🐢 {ui.quizListenSlowBtn}
        </button>
        <span className="quiz-round-badge">
          {(roundIdx % rounds.length) + 1} / {rounds.length}
        </span>
      </div>

      {/* Step 2: Guess */}
      <div className="quiz-prompt-label">{ui.quizPrompt}</div>
      <div className="quiz-options-grid">
        {options.map((sp) => {
          const loc = getLocalizedPhoneme(sp, uiLang);
          const isTarget = sp.id === targetId;
          const isPicked = sp.id === pickedId;
          const stateCls =
            pickedId === null
              ? ''
              : isTarget
                ? 'correct'
                : isPicked
                  ? 'wrong'
                  : 'dimmed';

          return (
            <div key={sp.id} className={`quiz-option-card ${stateCls}`}>
              <button
                type="button"
                className="quiz-option-main"
                disabled={pickedId !== null}
                onClick={() => handleChoose(sp.id)}
              >
                <span className="quiz-opt-letter">{loc.letterTitle}</span>
                <span className="quiz-opt-word">
                  {sp.exampleWord} <span className="quiz-opt-meaning">({loc.meaning})</span>
                </span>
                <span className="quiz-opt-ipa mono">[{sp.ipa}]</span>
              </button>

              {pickedId !== null && (
                <button
                  type="button"
                  className="quiz-opt-replay"
                  title={ui.playModel(sp.exampleWord)}
                  onClick={() => playWordById(sp.id, 1.0)}
                >
                  🔊
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Step 3: Reveal & Anatomical Contrast */}
      {pickedId !== null && targetSpec && targetLoc && (
        <div className={`quiz-feedback-box ${isCorrect ? 'ok' : 'miss'}`}>
          <div className="quiz-feedback-banner">
            {isCorrect
              ? `✓ ${ui.quizCorrectBanner}`
              : `× ${ui.quizWrongBanner(targetLoc.letterTitle, targetSpec.exampleWord)}`}
          </div>
          <div className="quiz-why-block">
            <strong>{ui.quizWhyHeading}</strong> {currentRound.why[uiLang]}
          </div>
          <div className="quiz-next-row">
            <button type="button" className="btn-primary" onClick={handleNext}>
              {ui.quizNextBtn} →
            </button>
            <button type="button" className="btn-secondary" onClick={handleReset}>
              {ui.quizResetBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
