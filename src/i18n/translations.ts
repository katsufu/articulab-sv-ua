import { PhonemeGroup } from '../data/phonemeInventory';

export type UiLang = 'en' | 'ja' | 'uk' | 'sv';

export const UI_LANG_OPTIONS: Array<{ id: UiLang; label: string }> = [
  { id: 'en', label: 'EN' },
  { id: 'ja', label: '日本語' },
  { id: 'uk', label: 'Українська' },
  { id: 'sv', label: 'Svenska' },
];

export interface OrganTranslation {
  name: string;
  desc: string;
}

export interface UiStrings {
  tagline: string;
  targetSv: string;
  targetUk: string;
  tabLetters: string;
  tabSequence: string;
  tabQuiz: string;

  // Viewer toolbar
  toggleAirflow: string;
  toggleLabels: string;
  toggleGhost: string;
  nowPlayingChip: (letter: string) => string;

  // SVG diagram labels
  svgNasal: string;
  svgRoofFront: string;
  svgVelumFlap: string;
  svgGumRidge: string;
  svgTongue: string;
  svgThroatVoiced: string;
  svgThroatBreath: string;
  svgThroatBoth: string;
  svgHoldAir: string;
  svgLateralSides: string;
  svgTipFlutter: string;
  svgGhostPrefix: (label: string) => string;

  // Frontal lips
  frontalLipsTitle: string;
  lipClosed: string;
  lipTeethTouch: string;
  lipSpread: string;
  lipOutRound: string;
  lipInRound: string;

  // 3-point learner check
  checkTitle: string;
  checkThroatLabel: string;
  checkAirLabel: string;
  checkTongueLabel: string;
  voiceVoiced: string;
  voiceBreathy: string;
  voiceVoiceless: string;
  airOral: string;
  airNasal: string;

  // Audio player
  playModel: (word: string) => string;
  playingAudio: string;
  playSlow: string;
  playIsolated: (letter: string) => string;
  sparcToggleOn: string;
  sparcToggleOff: string;
  waveHintSync: string;
  waveHintBasic: string;
  wavePlayingSound: (sym: string) => string;
  audioMissing: string;
  audioCreditLabel: string;

  // Motion bar
  playMotion: string;
  playMotionSlow: string;
  scrubLabel: string;
  phasePrepare: string;
  phaseHoldAir: string;
  phaseRelease: string;
  phaseFriction: string;
  phaseFlutter: string;
  phaseSteady: string;
  phaseRelax: string;

  // Recorder
  recTitle: string;
  recStart: string;
  recStop: string;
  recPlayMine: string;
  recCompare: string;
  recComparing: string;
  recClear: string;
  recEmptyHint: string;
  recPrivacyNote: string;
  recDeniedErr: string;
  recYourWave: string;

  // Letter directory
  dirTitleSv: string;
  dirTitleUk: string;
  searchPlaceholderSv: string;
  searchPlaceholderUk: string;
  noSearchMatches: string;
  addToSequenceBtn: string;
  ipaBadgePrefix: string;
  spellingsLabel: string;
  exampleWordLabel: string;
  contrastLead: (otherLetter: string, otherWord: string) => string;
  contrastSwitchBtn: (otherLetter: string) => string;

  // Sequence lab
  seqPresetsTitleSv: string;
  seqPresetsTitleUk: string;
  seqPresetsSub: string;
  seqTipLead: string;
  seqTrackTitle: string;
  seqClearBtn: string;
  seqPlayBtn: string;
  seqPlaySlowBtn: string;
  seqStopBtn: string;
  seqPlayRealAudio: string;
  seqEmptyTrack: string;
  seqNowTip: string;
  seqBuilderTitle: string;

  // Ear quiz
  quizTitleSv: string;
  quizTitleUk: string;
  quizSubtitle: string;
  quizScoreLabel: (correct: number, total: number) => string;
  quizListenBtn: string;
  quizListenSlowBtn: string;
  quizHiddenOverlay: string;
  quizPrompt: string;
  quizCorrectBanner: string;
  quizWrongBanner: (answerLetter: string, answerWord: string) => string;
  quizWhyHeading: string;
  quizNextBtn: string;
  quizResetBtn: string;

  // Organ guide
  organGuideTitle: string;
  organs: Record<string, OrganTranslation>;
  groups: Record<PhonemeGroup, string>;
  footerAnatomy: string;
  footerAudio: string;
}

export const UI_STRINGS: Record<UiLang, UiStrings> = {
  en: {
    tagline: 'See how your mouth shapes Swedish & Ukrainian sounds',
    targetSv: 'Swedish',
    targetUk: 'Ukrainian',
    tabLetters: 'Letters & Sounds',
    tabSequence: 'Words & Flow',
    tabQuiz: 'Ear Quiz',

    toggleAirflow: 'Airflow',
    toggleLabels: 'Labels',
    toggleGhost: 'Overlay similar sound',
    nowPlayingChip: (l) => `Now: "${l}"`,

    svgNasal: 'Nose passage',
    svgRoofFront: 'Hard roof',
    svgVelumFlap: 'Nose flap',
    svgGumRidge: 'Gum ridge',
    svgTongue: 'Tongue',
    svgThroatVoiced: 'Throat (voice on)',
    svgThroatBreath: 'Throat (breath)',
    svgThroatBoth: 'Throat (voice + breath)',
    svgHoldAir: 'Hold air',
    svgLateralSides: 'Air escapes sides',
    svgTipFlutter: 'Tip flutters',
    svgGhostPrefix: (label) => `Blue dashed: ${label}`,

    frontalLipsTitle: 'Front lip shape',
    lipClosed: 'Close both lips together',
    lipTeethTouch: 'Top teeth rest lightly on lower lip',
    lipSpread: 'Keep lips relaxed / slightly spread',
    lipOutRound: 'Round and push lips forward',
    lipInRound: 'Pucker tightly inward (do not push out)',

    checkTitle: '3 cues to copy',
    checkThroatLabel: '1. Throat (voice)',
    checkAirLabel: '2. Where air exits',
    checkTongueLabel: '3. Tongue cue',
    voiceVoiced: 'Voice ON (throat vibrates)',
    voiceBreathy: 'Soft voiced breath in throat',
    voiceVoiceless: 'Breath only (no voice)',
    airOral: 'Through mouth',
    airNasal: 'Through nose too',

    playModel: (w) => `Listen "${w}"`,
    playingAudio: 'Playing…',
    playSlow: 'Slow',
    playIsolated: (l) => `Sound "${l}"`,
    sparcToggleOn: 'Real-motion 50Hz ON',
    sparcToggleOff: 'Real-motion 50Hz',
    waveHintSync: 'Click anywhere on the waveform to freeze the mouth at that moment',
    waveHintBasic: 'Play native speaker recording',
    wavePlayingSound: (s) => `Sound now: [${s}]`,
    audioMissing: 'Audio unavailable',
    audioCreditLabel: 'Audio:',

    playMotion: 'Play mouth motion',
    playMotionSlow: 'Slow motion',
    scrubLabel: 'Step through',
    phasePrepare: 'Get ready',
    phaseHoldAir: '1. Stop the air briefly',
    phaseRelease: '2. Release cleanly',
    phaseFriction: '2. Narrow gap for friction',
    phaseFlutter: 'Flutter tongue tip',
    phaseSteady: 'Mouth shape for this sound',
    phaseRelax: 'Relax',

    recTitle: 'Record & compare your own voice',
    recStart: 'Record',
    recStop: 'Stop',
    recPlayMine: 'Play mine',
    recCompare: 'Model -> Mine',
    recComparing: 'Comparing…',
    recClear: 'Clear',
    recEmptyHint: 'Record yourself saying the word, then play Model -> Mine back-to-back.',
    recPrivacyNote: 'Stays in your browser only (never uploaded).',
    recDeniedErr: 'Microphone access was blocked by your browser.',
    recYourWave: 'Your recording',

    dirTitleSv: 'Swedish letters & sounds',
    dirTitleUk: 'Ukrainian letters & sounds',
    searchPlaceholderSv: 'Search letter or word (e.g. sj, y, rs, sju)',
    searchPlaceholderUk: 'Search letter or word (e.g. г, ть, щ, гора)',
    noSearchMatches: 'No matching letters found.',
    addToSequenceBtn: '+ Chain in Words & Flow',
    ipaBadgePrefix: 'IPA',
    spellingsLabel: 'Common spellings:',
    exampleWordLabel: 'Example:',
    contrastLead: (ol, ow) => `Compare with blue dashed line (${ol} in "${ow}"):`,
    contrastSwitchBtn: (ol) => `Switch to "${ol}" to compare`,

    seqPresetsTitleSv: 'Tricky Swedish words & clusters',
    seqPresetsTitleUk: 'Tricky Ukrainian words & clusters',
    seqPresetsSub: 'Watch sounds flow together',
    seqTipLead: 'What to watch:',
    seqTrackTitle: 'Sound chain (click a tile to freeze, x to remove)',
    seqClearBtn: 'Clear',
    seqPlayBtn: 'Play mouth flow',
    seqPlaySlowBtn: 'Slow flow',
    seqStopBtn: 'Stop',
    seqPlayRealAudio: 'Hear native word',
    seqEmptyTrack: 'Pick any letters below to build your own word or cluster',
    seqNowTip: 'Focus here:',
    seqBuilderTitle: 'Build your own combination (click to add)',

    quizTitleSv: 'Swedish minimal-pair ear quiz',
    quizTitleUk: 'Ukrainian minimal-pair ear quiz',
    quizSubtitle: 'Listen first, guess the spelling, then see why the two sounds differ inside the mouth.',
    quizScoreLabel: (c, t) => `Score: ${c} / ${t}`,
    quizListenBtn: 'Play mystery word',
    quizListenSlowBtn: 'Play slowly',
    quizHiddenOverlay: 'Mouth hidden until you answer — trust your ears first!',
    quizPrompt: 'Which sound / word did you hear?',
    quizCorrectBanner: 'Spot on! Check the mouth shape on the left.',
    quizWrongBanner: (al, aw) => `Close — that was ${al} ("${aw}"). Look at the blue dashed comparison on the left!`,
    quizWhyHeading: 'Why they sound different:',
    quizNextBtn: 'Next pair',
    quizResetBtn: 'Restart quiz',

    organGuideTitle: 'Tap any mouth part to learn its role',
    organs: {
      nasal_cavity: {
        name: 'Nose passage',
        desc: 'When the soft flap at the back drops open, sound resonates through the nose—used for m, n, ng, rn (Swedish) and м, н, нь (Ukrainian).',
      },
      hard_palate: {
        name: 'Hard roof of mouth',
        desc: 'The bony front roof behind your gum ridge. For Ukrainian soft consonants (ть, нь, ль) and Swedish tj, the middle of your tongue lifts high toward it.',
      },
      velum: {
        name: 'Nose flap (soft back roof)',
        desc: 'A movable valve at the back. It seals against the throat for normal mouth sounds and lowers to open the nose for n and m. Also the target for k, g, sj, and х.',
      },
      alveolar: {
        name: 'Upper teeth & gum ridge',
        desc: 'Where the tongue tip meets for t, d, n, s, l, r. In Swedish rt/rd/rn/rs/rl, the tongue tip curls back slightly behind this ridge.',
      },
      tongue: {
        name: 'Tongue (tip, middle & back)',
        desc: 'The main shaper of speech. Watching both the tip and whether the middle or back rises makes hard sounds like Swedish sj and Ukrainian soft letters click immediately.',
      },
      lips: {
        name: 'Lips',
        desc: 'Lip shape separates Swedish y (pushed forward) from u (puckered tightly inward), and shapes f, v, and Ukrainian в.',
      },
      glottis: {
        name: 'Throat (vocal cords)',
        desc: 'Glowing orange means your vocal cords vibrate (voice on—feel it on your neck). Blue means breath only. Pink marks Ukrainian г, a gentle voiced breath.',
      },
    },
    groups: {
      tricky_consonant: 'Distinctive consonants to master first',
      retroflex: 'r + consonant blends (curled tongue tip: rt, rd, rn, rs, rl)',
      palatalized: 'Soft consonants (with ь or і, я, ю, є)',
      long_vowel: 'Long vowels (a, e, i, o, u, y, å, ä, ö)',
      short_vowel: 'Short vowels',
      vowel: 'Vowels (і, и, е, а, о, у)',
      basic_consonant: 'Everyday consonants',
    },
    footerAnatomy: 'Cross-section base:',
    footerAudio: 'Native audio: Wikimedia Commons & Lingua Libre (CC BY / CC BY-SA / CC0)',
  },

  ja: {
    tagline: '口の中の動きでわかる スウェーデン語・ウクライナ語 発音ガイド',
    targetSv: 'スウェーデン語',
    targetUk: 'ウクライナ語',
    tabLetters: '文字と発音',
    tabSequence: '単語・つながる音',
    tabQuiz: '聞き分けクイズ',

    toggleAirflow: '息の流れ',
    toggleLabels: 'パーツ名',
    toggleGhost: '似ている音と重ねて比べる',
    nowPlayingChip: (l) => `いまの音：「${l}」`,

    svgNasal: '鼻の通り道',
    svgRoofFront: '口の天井（前）',
    svgVelumFlap: '鼻へのふた',
    svgGumRidge: '歯ぐき',
    svgTongue: '舌',
    svgThroatVoiced: 'のど（声あり）',
    svgThroatBreath: 'のど（息だけ）',
    svgThroatBoth: 'のど（声＋息）',
    svgHoldAir: '息をためる',
    svgLateralSides: '舌の両わきから息',
    svgTipFlutter: '舌先をふるわせる',
    svgGhostPrefix: (label) => `青い破線: ${label}`,

    frontalLipsTitle: '正面から見た唇',
    lipClosed: '上下の唇をピタッと閉じる',
    lipTeethTouch: '上の歯を下唇に軽く当てる',
    lipSpread: '唇を丸めず横に軽く引く',
    lipOutRound: '唇を前に丸く突き出す',
    lipInRound: '突き出さず小さくすぼめる',

    checkTitle: 'マネする 3 つのポイント',
    checkThroatLabel: '① のど（声）',
    checkAirLabel: '② 息の抜け道',
    checkTongueLabel: '③ 舌のコツ',
    voiceVoiced: '声あり（のどが震える）',
    voiceBreathy: '声＋息（のどを鳴らす）',
    voiceVoiceless: '息だけ（声なし）',
    airOral: '口から出る',
    airNasal: '鼻にも抜ける',

    playModel: (w) => `お手本を聞く「${w}」`,
    playingAudio: '再生中…',
    playSlow: 'ゆっくり',
    playIsolated: (l) => `「${l}」だけ聞く`,
    sparcToggleOn: '実軌跡 50Hz ON',
    sparcToggleOff: '実軌跡 50Hz',
    waveHintSync: '音の波をクリックすると、その瞬間の口の形を止めて確認できます',
    waveHintBasic: 'ネイティブ発音を再生できます',
    wavePlayingSound: (s) => `いま鳴っている音：[${s}]`,
    audioMissing: '音声準備中',
    audioCreditLabel: '音声:',

    playMotion: '口の動きを見る',
    playMotionSlow: 'ゆっくり見る',
    scrubLabel: '止めて見る',
    phasePrepare: '準備',
    phaseHoldAir: '① 一度息を止める',
    phaseRelease: '② 一気に離して出す',
    phaseFriction: '② 細いすき間からすり出す',
    phaseFlutter: '舌先をふるわせる',
    phaseSteady: '音を出すときの口の形',
    phaseRelax: '力を抜く',

    recTitle: '自分の声を録音して聞き比べ',
    recStart: '録音する',
    recStop: '録音停止',
    recPlayMine: '自分の声を聞く',
    recCompare: 'お手本 → 自分',
    recComparing: '聞き比べ中…',
    recClear: '消去',
    recEmptyHint: '録音すると、お手本と自分の発音を連続で聞き比べできます。',
    recPrivacyNote: '録音はブラウザ内だけで処理され、外部へ送信されません。',
    recDeniedErr: 'マイクの使用がブラウザで許可されませんでした。',
    recYourWave: 'あなたの録音',

    dirTitleSv: 'スウェーデン語の文字と発音',
    dirTitleUk: 'ウクライナ語の文字と発音',
    searchPlaceholderSv: '文字や単語で探す（例: sj, y, rs, sju）',
    searchPlaceholderUk: '文字や単語で探す（例: г, ть, щ, гора）',
    noSearchMatches: '該当する文字が見つかりませんでした。',
    addToSequenceBtn: '+ つなげて試す',
    ipaBadgePrefix: '発音記号',
    spellingsLabel: 'よく使われるつづり：',
    exampleWordLabel: '単語の例：',
    contrastLead: (ol, ow) => `似ている音との違い（青い破線：${ol}「${ow}」）：`,
    contrastSwitchBtn: (ol) => `「${ol}」に切り替えて見比べる`,

    seqPresetsTitleSv: 'スウェーデン語 むずかしい単語の練習',
    seqPresetsTitleUk: 'ウクライナ語 むずかしい単語の練習',
    seqPresetsSub: 'つづけて読むときの口の動き',
    seqTipLead: 'この単語のコツ：',
    seqTrackTitle: 'つながる音の流れ（クリックで止めて確認）',
    seqClearBtn: 'クリア',
    seqPlayBtn: '口の動きを再生',
    seqPlaySlowBtn: 'ゆっくり再生',
    seqStopBtn: '停止',
    seqPlayRealAudio: 'お手本音声を聞く',
    seqEmptyTrack: '下の文字ボタンから好きな音を選んでつなげてみてください',
    seqNowTip: 'いまのポイント：',
    seqBuilderTitle: '自分で文字をつなげて試す（クリックで追加）',

    quizTitleSv: 'スウェーデン語 聞き分けミニクイズ',
    quizTitleUk: 'ウクライナ語 聞き分けミニクイズ',
    quizSubtitle: 'まずは音だけで聞き分けてみましょう。答え合わせで口の中の決定的な違いを青い破線で重ねて表示します。',
    quizScoreLabel: (c, t) => `正解数：${c} / ${t}`,
    quizListenBtn: '問題を聞く',
    quizListenSlowBtn: 'ゆっくり聞く',
    quizHiddenOverlay: '回答するまで口の中は隠しています。耳を澄ませて聞いてみてください。',
    quizPrompt: '聞こえたのはどちらの音・単語ですか？',
    quizCorrectBanner: '正解！左の断面図で口の形を確かめてみてください。',
    quizWrongBanner: (al, aw) => `惜しい！正解は ${al}「${aw}」でした。左の図の青い破線と違いを見比べてみましょう。`,
    quizWhyHeading: 'なぜ音が違うのか：',
    quizNextBtn: '次の問題へ',
    quizResetBtn: '最初からやり直す',

    organGuideTitle: '口の中のパーツを見る（図をクリックしても選べます）',
    organs: {
      nasal_cavity: {
        name: '鼻の通り道',
        desc: '口の奥のふた（鼻へのふた）が下がると、声や息が鼻へ流れ込みます。m・n・ng・rn や м・н・нь のときに使います。',
      },
      hard_palate: {
        name: '口の天井（前・かたい部分）',
        desc: '歯ぐきの後ろにある骨で支えられたかたい天井です。ウクライナ語のやわらかい音（ть, нь, ль）やスウェーデン語の tj では舌の中央をここへ高く持ち上げます。',
      },
      velum: {
        name: '鼻へのふた（口の奥の天井）',
        desc: '口の奥にある動くふたです。ふつうの音では後ろの壁に閉じて鼻へ息が漏れないようにし、n や m のときだけ下がって鼻を開きます。k・g・sj・х の場所でもあります。',
      },
      alveolar: {
        name: '上の前歯・歯ぐき',
        desc: 't・d・n・s・l・r で舌先を当てる場所です。スウェーデン語の rt・rs などは、歯ぐきより少し奥に向かって舌先を後ろへ反らします。',
      },
      tongue: {
        name: '舌（舌先・真ん中・奥）',
        desc: '音を作るいちばん大事なパーツです。「舌先をどこに当てるか」だけでなく「真ん中や奥が上がっているか」を見ると発音のコツが掴めます。',
      },
      lips: {
        name: '上下の唇',
        desc: 'スウェーデン語の y（前に突き出す）と u（小さくすぼめる）の違いや、f・v・в で上の歯を下唇に軽く当てる動きを作ります。',
      },
      glottis: {
        name: 'のど（声帯）',
        desc: 'オレンジ色に光るときは「声あり（のどが震える）」、青いときは「息だけ（声なし）」です。首に手を当てると振動を確かめられます。',
      },
    },
    groups: {
      tricky_consonant: 'まず押さえたい特徴的な子音',
      retroflex: 'r と合体して舌先を反らす音（rt, rd, rn, rs, rl）',
      palatalized: 'やわらかい音（ь や і・я・ю・є がつく子音）',
      long_vowel: '長い母音（a, e, i, o, u, y, å, ä, ö）',
      short_vowel: '短い母音',
      vowel: '母音（і, и, е, а, о, у）',
      basic_consonant: '基本の子音',
    },
    footerAnatomy: '断面図ベース:',
    footerAudio: 'ネイティブ音声: Wikimedia Commons・Lingua Libre (CC BY / CC BY-SA / CC0)',
  },

  uk: {
    tagline: 'Наочний гід з вимови шведської та української мов',
    targetSv: 'Шведська',
    targetUk: 'Українська',
    tabLetters: 'Літери й звуки',
    tabSequence: 'Слова і злиття',
    tabQuiz: 'Аудіотест',

    toggleAirflow: 'Потік повітря',
    toggleLabels: 'Підписи',
    toggleGhost: 'Порівняти зі схожим звуком',
    nowPlayingChip: (l) => `Зараз: «${l}»`,

    svgNasal: 'Носовий хід',
    svgRoofFront: 'Тверде піднебіння',
    svgVelumFlap: 'Заслінка в ніс',
    svgGumRidge: 'Ясна',
    svgTongue: 'Язик',
    svgThroatVoiced: 'Горло (з голосом)',
    svgThroatBreath: 'Горло (лише видих)',
    svgThroatBoth: 'Горло (голос + видих)',
    svgHoldAir: 'Затримка повітря',
    svgLateralSides: 'Повітря з боків язика',
    svgTipFlutter: 'Вібрація кінчика',
    svgGhostPrefix: (label) => `Синій пунктир: ${label}`,

    frontalLipsTitle: 'Форма губ спереду',
    lipClosed: 'Щільно зімкніть обидві губи',
    lipTeethTouch: 'Верхні зуби легко торкаються нижньої губи',
    lipSpread: 'Губи розслаблені або злегка розтягнуті',
    lipOutRound: 'Округліть губи й витягніть уперед',
    lipInRound: 'Зберіть губи у вузький отвір усередину',

    checkTitle: '3 підказки для вимови',
    checkThroatLabel: '1. Горло (голос)',
    checkAirLabel: '2. Куди йде повітря',
    checkTongueLabel: '3. Положення язика',
    voiceVoiced: 'З голосом (горло вібрує)',
    voiceBreathy: 'М’який дзвінкий видих у горлі',
    voiceVoiceless: 'Лише видих (без голосу)',
    airOral: 'Через рот',
    airNasal: 'Також через ніс',

    playModel: (w) => `Слухати «${w}»`,
    playingAudio: 'Відтворення…',
    playSlow: 'Повільно',
    playIsolated: (l) => `Звук «${l}»`,
    sparcToggleOn: 'Рух 50Hz УВІМК',
    sparcToggleOff: 'Рух 50Hz',
    waveHintSync: 'Натисніть на хвилю, щоб зупинити рух рота в потрібну мить',
    waveHintBasic: 'Прослухайте запис носія мови',
    wavePlayingSound: (s) => `Зараз звучить: [${s}]`,
    audioMissing: 'Аудіо недоступне',
    audioCreditLabel: 'Запис:',

    playMotion: 'Показати рух',
    playMotionSlow: 'Повільно',
    scrubLabel: 'Покроково',
    phasePrepare: 'Підготовка',
    phaseHoldAir: '1. Коротко перекрийте повітря',
    phaseRelease: '2. Чітко розімкніть',
    phaseFriction: '2. Вузька щілина для тертя',
    phaseFlutter: 'Вібрація кінчика язика',
    phaseSteady: 'Положення рота для цього звука',
    phaseRelax: 'Розслаблення',

    recTitle: 'Запишіть свій голос і порівняйте',
    recStart: 'Записати',
    recStop: 'Зупинити',
    recPlayMine: 'Мій запис',
    recCompare: 'Зразок -> Мій',
    recComparing: 'Порівняння…',
    recClear: 'Очистити',
    recEmptyHint: 'Запишіть слово та прослухайте зразок і свій голос по черзі.',
    recPrivacyNote: 'Запис лишається лише у вашому браузері.',
    recDeniedErr: 'Браузер заблокував доступ до мікрофона.',
    recYourWave: 'Ваш запис',

    dirTitleSv: 'Шведські літери й звуки',
    dirTitleUk: 'Українські літери й звуки',
    searchPlaceholderSv: 'Пошук літери чи слова (sj, y, rs, sju)',
    searchPlaceholderUk: 'Пошук літери чи слова (г, ть, щ, гора)',
    noSearchMatches: 'Збігів не знайдено.',
    addToSequenceBtn: '+ Додати до ланцюжка',
    ipaBadgePrefix: 'МФА',
    spellingsLabel: 'Поширені написання:',
    exampleWordLabel: 'Приклад:',
    contrastLead: (ol, ow) => `Порівняння із синім пунктиром (${ol} у «${ow}»):`,
    contrastSwitchBtn: (ol) => `Перемкнутися на «${ol}»`,

    seqPresetsTitleSv: 'Складні шведські слова та збіги',
    seqPresetsTitleUk: 'Складні українські слова та збіги',
    seqPresetsSub: 'Як звуки перетікають один в одний',
    seqTipLead: 'На що звернути увагу:',
    seqTrackTitle: 'Послідовність звуків (натисніть, щоб зупинити)',
    seqClearBtn: 'Очистити',
    seqPlayBtn: 'Відтворити рух',
    seqPlaySlowBtn: 'Повільно',
    seqStopBtn: 'Стоп',
    seqPlayRealAudio: 'Слухати слово',
    seqEmptyTrack: 'Оберіть літери нижче, щоб скласти власне поєднання',
    seqNowTip: 'Ключовий момент:',
    seqBuilderTitle: 'Складіть власну комбінацію (натисніть, щоб додати)',

    quizTitleSv: 'Шведський аудіотест на розрізнення',
    quizTitleUk: 'Український аудіотест на розрізнення',
    quizSubtitle: 'Спершу послухайте слово, вгадайте літеру, а потім порівняйте положення язика на схемі.',
    quizScoreLabel: (c, t) => `Рахунок: ${c} / ${t}`,
    quizListenBtn: 'Прослухати слово',
    quizListenSlowBtn: 'Повільно',
    quizHiddenOverlay: 'Схему приховано до відповіді — покладіться на слух!',
    quizPrompt: 'Який звук і слово ви почули?',
    quizCorrectBanner: 'Точно! Погляньте на положення язика й губ ліворуч.',
    quizWrongBanner: (al, aw) => `Майже! Це було ${al} («${aw}»). Порівняйте із синім пунктиром ліворуч.`,
    quizWhyHeading: 'Чому вони звучать по-різному:',
    quizNextBtn: 'Наступна пара',
    quizResetBtn: 'Почати знову',

    organGuideTitle: 'Натисніть на частину рота, щоб дізнатися її роль',
    organs: {
      nasal_cavity: {
        name: 'Носовий хід',
        desc: 'Коли м’яка заслінка ззаду опускається, звук резонує в носі — так вимовляються м, н, нь та шведські m, n, ng, rn.',
      },
      hard_palate: {
        name: 'Тверде піднебіння',
        desc: 'Кісткове склепіння за яснами. Для українських м’яких приголосних (ть, нь, ль) і шведського tj середина язика високо піднімається саме сюди.',
      },
      velum: {
        name: 'М’яка заслінка в ніс',
        desc: 'Рухомий клапан ззаду: перекриває носовий хід для звичайних звуків і відкривається для н та м. Тут також утворюються к, ґ, х та шведське sj.',
      },
      alveolar: {
        name: 'Верхні зуби та ясна',
        desc: 'Місце контакту кінчика язика для т, д, н, с, л, р. У шведських rt/rd/rn/rs/rl кінчик язика загинається трохи далі назад.',
      },
      tongue: {
        name: 'Язик (кінчик, середина й корінь)',
        desc: 'Головний інструмент вимови. Слідкуйте не лише за кінчиком, а й за тим, чи піднімається середина або задня частина язика.',
      },
      lips: {
        name: 'Губи',
        desc: 'Форма губ відрізняє шведське y (витягнуті вперед) від u (вузько зібрані всередину) і формує звуки ф, в.',
      },
      glottis: {
        name: 'Горло (голосові зв’язки)',
        desc: 'Помаранчевий колір — голос увімкнено (зв’язки вібрують). Синій — лише видих. Рожевий — українське г (м’який дзвінкий видих).',
      },
    },
    groups: {
      tricky_consonant: 'Характерні приголосні, на які варто звернути увагу',
      retroflex: 'Злиття r + приголосний (загнутий кінчик: rt, rd, rn, rs, rl)',
      palatalized: 'М’які приголосні (з ь або і, я, ю, є)',
      long_vowel: 'Довгі голосні (a, e, i, o, u, y, å, ä, ö)',
      short_vowel: 'Короткі голосні',
      vowel: 'Голосні (і, и, е, а, о, у)',
      basic_consonant: 'Базові приголосні',
    },
    footerAnatomy: 'Основа схеми:',
    footerAudio: 'Записи носіїв: Wikimedia Commons та Lingua Libre (CC BY / CC BY-SA / CC0)',
  },

  sv: {
    tagline: 'Se hur munnen formar svenska och ukrainska ljud',
    targetSv: 'Svenska',
    targetUk: 'Ukrainska',
    tabLetters: 'Bokstäver & ljud',
    tabSequence: 'Ord & flöde',
    tabQuiz: 'Hörtest',

    toggleAirflow: 'Luftflöde',
    toggleLabels: 'Etiketter',
    toggleGhost: 'Jämför med liknande ljud',
    nowPlayingChip: (l) => `Nu: ”${l}”`,

    svgNasal: 'Näsgång',
    svgRoofFront: 'Hårda gommen',
    svgVelumFlap: 'Näslucka',
    svgGumRidge: 'Tandvall',
    svgTongue: 'Tunga',
    svgThroatVoiced: 'Hals (med röst)',
    svgThroatBreath: 'Hals (bara luft)',
    svgThroatBoth: 'Hals (röst + luft)',
    svgHoldAir: 'Stoppa luften',
    svgLateralSides: 'Luft längs sidorna',
    svgTipFlutter: 'Tungspets vibrerar',
    svgGhostPrefix: (label) => `Blå streckad: ${label}`,

    frontalLipsTitle: 'Läppform framifrån',
    lipClosed: 'Stäng båda läpparna helt',
    lipTeethTouch: 'Övertänderna vilar lätt mot underläppen',
    lipSpread: 'Avslappnade / lätt dragna läppar',
    lipOutRound: 'Runda och skjut fram läpparna',
    lipInRound: 'Snörp ihop smalt inåt (skjut inte fram)',

    checkTitle: '3 saker att härma',
    checkThroatLabel: '1. Hals (röst)',
    checkAirLabel: '2. Var luften går ut',
    checkTongueLabel: '3. Tungtips',
    voiceVoiced: 'Med röst (halsen vibrerar)',
    voiceBreathy: 'Mjuk tonande utandning i halsen',
    voiceVoiceless: 'Bara luft (ingen röst)',
    airOral: 'Genom munnen',
    airNasal: 'Även genom näsan',

    playModel: (w) => `Lyssna ”${w}”`,
    playingAudio: 'Spelar…',
    playSlow: 'Långsamt',
    playIsolated: (l) => `Bara ”${l}”`,
    sparcToggleOn: 'Verklig 50Hz PÅ',
    sparcToggleOff: 'Verklig 50Hz',
    waveHintSync: 'Klicka på ljudvågen för att frysa munnen i just det ögonblicket',
    waveHintBasic: 'Spela upp modersmålstalare',
    wavePlayingSound: (s) => `Ljud just nu: [${s}]`,
    audioMissing: 'Ljud saknas',
    audioCreditLabel: 'Ljud:',

    playMotion: 'Spela munrörelse',
    playMotionSlow: 'Långsam rörelse',
    scrubLabel: 'Stega manuellt',
    phasePrepare: 'Förbered',
    phaseHoldAir: '1. Stäng och samla luft',
    phaseRelease: '2. Släpp loss',
    phaseFriction: '2. Smal öppning med friktion',
    phaseFlutter: 'Vibrera tungspetsen',
    phaseSteady: 'Munform för detta ljud',
    phaseRelax: 'Slappna av',

    recTitle: 'Spela in din röst och jämför',
    recStart: 'Spela in',
    recStop: 'Stoppa',
    recPlayMine: 'Spela mitt',
    recCompare: 'Förebild -> Mitt',
    recComparing: 'Jämför…',
    recClear: 'Rensa',
    recEmptyHint: 'Spela in ordet och lyssna på förebilden och din egen röst direkt efter varandra.',
    recPrivacyNote: 'Stannar i din webbläsare (laddas aldrig upp).',
    recDeniedErr: 'Mikrofonåtkomst nekades av webbläsaren.',
    recYourWave: 'Din inspelning',

    dirTitleSv: 'Svenska bokstäver & ljud',
    dirTitleUk: 'Ukrainska bokstäver & ljud',
    searchPlaceholderSv: 'Sök bokstav eller ord (t.ex. sj, y, rs, sju)',
    searchPlaceholderUk: 'Sök bokstav eller ord (t.ex. г, ть, щ, гора)',
    noSearchMatches: 'Inga träffar hittades.',
    addToSequenceBtn: '+ Lägg till i Ord & flöde',
    ipaBadgePrefix: 'IPA',
    spellingsLabel: 'Vanliga stavningar:',
    exampleWordLabel: 'Exempel:',
    contrastLead: (ol, ow) => `Jämför med blå streckad linje (${ol} i ”${ow}”):`,
    contrastSwitchBtn: (ol) => `Byt till ”${ol}” för att jämföra`,

    seqPresetsTitleSv: 'Kluriga svenska ord & konsonantgrupper',
    seqPresetsTitleUk: 'Kluriga ukrainska ord & konsonantgrupper',
    seqPresetsSub: 'Se hur ljuden flyter ihop',
    seqTipLead: 'Håll utkik efter:',
    seqTrackTitle: 'Ljudkedja (klicka för att pausa på ett ljud)',
    seqClearBtn: 'Rensa',
    seqPlayBtn: 'Spela flöde',
    seqPlaySlowBtn: 'Långsamt',
    seqStopBtn: 'Stopp',
    seqPlayRealAudio: 'Hör riktigt ord',
    seqEmptyTrack: 'Välj bokstäver nedan för att bygga en egen ordkedja',
    seqNowTip: 'Just nu:',
    seqBuilderTitle: 'Bygg din egen kombination (klicka för att lägga till)',

    quizTitleSv: 'Svenskt hörtest — ljud som lätt förväxlas',
    quizTitleUk: 'Ukrainskt hörtest — ljud som lätt förväxlas',
    quizSubtitle: 'Lyssna först, gissa stavningen och se sedan skillnaden inuti munnen med blå streckad jämförelse.',
    quizScoreLabel: (c, t) => `Poäng: ${c} / ${t}`,
    quizListenBtn: 'Spela upp ordet',
    quizListenSlowBtn: 'Spela långsamt',
    quizHiddenOverlay: 'Munnen är dold tills du svarar — lyssna noga först!',
    quizPrompt: 'Vilket ljud / ord hörde du?',
    quizCorrectBanner: 'Helt rätt! Jämför munformen till vänster.',
    quizWrongBanner: (al, aw) => `Nära — det var ${al} (”${aw}”). Se skillnaden mot den blå linjen till vänster!`,
    quizWhyHeading: 'Därför låter de olika:',
    quizNextBtn: 'Nästa par',
    quizResetBtn: 'Börja om',

    organGuideTitle: 'Klicka på en del i munnen för att se dess roll',
    organs: {
      nasal_cavity: {
        name: 'Näsgång',
        desc: 'När näsluckan längst bak sänks går ljudet ut genom näsan — som i m, n, ng, rn (svenska) och м, н, нь (ukrainska).',
      },
      hard_palate: {
        name: 'Hårda gommen',
        desc: 'Det fasta taket bakom tandvallen. Vid ukrainska mjuka konsonanter (ть, нь, ль) och svenskt tj lyfts tungans mitt högt mot denna del.',
      },
      velum: {
        name: 'Näslucka (mjuka gommen)',
        desc: 'En rörlig flik längst bak. Den stänger mot svalget vid vanliga munljud och öppnar mot näsan vid n och m. Även platsen för k, g, sj och х.',
      },
      alveolar: {
        name: 'Övertänder & tandvall',
        desc: 'Där tungspetsen möter vid t, d, n, s, l, r. I svenska rt, rd, rn, rs, rl böjs tungspetsen bakåt strax bakom tandvallen.',
      },
      tongue: {
        name: 'Tunga (spets, mitt & rygg)',
        desc: 'Den viktigaste formaren av ljud. Genom att både se tungspetsen och om mitten eller bakdelen lyfts blir sj-ljudet och ukrainsk mjukhet tydliga direkt.',
      },
      lips: {
        name: 'Läppar',
        desc: 'Läppformen skiljer svenskt y (utskjutna) från u (snörpta inåt), och formar f, v och ukrainskt в.',
      },
      glottis: {
        name: 'Hals (stämband)',
        desc: 'Orange sken betyder att stämbanden vibrerar (känn på halsen). Blått betyder bara luft. Rosa visar ukrainskt г — en mjuk tonande utandning.',
      },
    },
    groups: {
      tricky_consonant: 'Utmärkande konsonanter att börja med',
      retroflex: 'r + konsonant (bakåtböjd tungspets: rt, rd, rn, rs, rl)',
      palatalized: 'Mjuka konsonanter (med ь eller і, я, ю, є)',
      long_vowel: 'Långa vokaler (a, e, i, o, u, y, å, ä, ö)',
      short_vowel: 'Korta vokaler',
      vowel: 'Vokaler (і, и, е, а, о, у)',
      basic_consonant: 'Grundläggande konsonanter',
    },
    footerAnatomy: 'Tvärsnittsbas:',
    footerAudio: 'Modersmålsinspelningar: Wikimedia Commons & Lingua Libre (CC BY / CC BY-SA / CC0)',
  },
};
