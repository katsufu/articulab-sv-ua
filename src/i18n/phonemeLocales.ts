import { ComplexSequencePreset, FullPhonemeSpec } from '../data/phonemeInventory';
import { ArticulatoryState } from '../engine/vocalTractRig';
import { UiLang, UiStrings } from './translations';

interface LocalizedPhonemeText {
  letterTitle: string;
  graphemes: string;
  name: string;
  meaning: string;
  tongueHint: string;
  lipHint: string;
  tips: string[];
  contrastNote?: string;
}

const GRAPHEMES_EN: Record<string, string> = {
  sv_i: 'i (before 0–1 consonant)',
  sv_y: 'long y',
  sv_ubar: 'long u',
  sv_u: 'o (most words, "oo")',
  sv_e: 'long e',
  sv_oe_long: 'long ö',
  sv_o_long: 'å, some long o',
  sv_eh_long: 'long ä',
  sv_a_long: 'long a',
  sv_i_short: 'i (before 2+ consonants)',
  sv_y_short: 'short y',
  sv_obar_short: 'u (before 2+ consonants)',
  sv_u_short: 'short o ("oo")',
  sv_eh_short: 'short e, short ä',
  sv_oe_short: 'short ö, ö before r',
  sv_o_short: 'short å, most short o',
  sv_a_short: 'a (before 2+ consonants)',
  sv_ae_long: 'ä before r (här, stjärna)',
  sv_ng: 'ng, n before k / g',
  sv_retro_t: 'rt (r + t blend)',
  sv_retro_d: 'rd (r + d blend)',
  sv_retro_n: 'rn (r + n blend)',
  sv_retro_s: 'rs (r + s blend)',
  sv_retro_l: 'rl (r + l blend)',
  sv_k: 'k (before a, o, u, å)',
  sv_g: 'g (before a, o, u, å)',
  uk_e: 'е (after hard), є (after soft)',
  uk_a: 'а (after hard), я (after soft)',
  uk_u: 'у (after hard), ю (after soft)',
  uk_g: 'ґ (upturned-hook G)',
  uk_v: 'в (before vowel)',
  uk_w: 'в (word end / before consonant: вовк, вчитель)',
  uk_ch: 'ч (also 2nd half of щ)',
  uk_dzh: 'дж (2 letters = 1 sound)',
  uk_dz_hard: 'дз (2 letters = 1 sound)',
  uk_j: 'й, onset of я / ю / є / ї',
};

function cleanGraphemes(spec: FullPhonemeSpec): string {
  if (GRAPHEMES_EN[spec.id]) return GRAPHEMES_EN[spec.id];
  // Remove any Japanese-only parenthetical remark so EN/UK/SV stays clean
  return spec.graphemes
    .replace(/（[^）]*[\u3040-\u30ff\u4e00-\u9fff][^）]*）/g, '')
    .replace(/、/g, ', ')
    .trim();
}

const WORD_MEANINGS_EN: Record<string, string> = {
  // Swedish
  ni: 'you (pl.)',
  ny: 'new',
  nu: 'now',
  ko: 'cow',
  se: 'to see',
  söt: 'sweet / cute',
  gå: 'to walk / go',
  läsa: 'to read',
  mat: 'food',
  sitta: 'to sit',
  bygga: 'to build',
  hund: 'dog',
  ost: 'cheese',
  ett: 'one (neuter)',
  förr: 'before / formerly',
  komma: 'to come',
  katt: 'cat',
  här: 'here',
  sju: 'seven',
  tjugo: 'twenty',
  lång: 'long',
  röd: 'red',
  liv: 'life',
  karta: 'map',
  bord: 'table',
  stjärna: 'star',
  fors: 'rapids',
  karl: 'man / Karl',
  på: 'on / at',
  bo: 'to live',
  ta: 'to take',
  du: 'you (sg.)',
  fot: 'foot',
  vi: 'we',
  hus: 'house',
  ja: 'yes',
  // Ukrainian
  сік: 'juice',
  син: 'son',
  день: 'day',
  мама: 'mom',
  сон: 'dream / sleep',
  дуб: 'oak tree',
  гора: 'mountain',
  ґанок: 'porch',
  хата: 'cottage / house',
  вода: 'water',
  вовк: 'wolf',
  школа: 'school',
  життя: 'life',
  час: 'time',
  бджола: 'bee',
  дзвін: 'bell',
  тінь: 'shadow',
  дякую: 'thank you',
  ніч: 'night',
  сіль: 'salt',
  зірка: 'star',
  ціна: 'price',
  дзьоб: 'beak',
  літо: 'summer',
  річка: 'river',
  там: 'there',
  наш: 'our',
  зима: 'winter',
  цар: 'tsar',
  лампа: 'lamp',
  рука: 'hand / arm',
  папа: 'dad',
  батько: 'father',
  факт: 'fact',
  кава: 'coffee',
  яблуко: 'apple',
};

const LETTER_TITLE_EN: Record<string, string> = {
  sv_i: 'i (long)',
  sv_y: 'y (long)',
  sv_ubar: 'u (long)',
  sv_u: 'o (long, "oo")',
  sv_e: 'e (long)',
  sv_oe_long: 'ö (long)',
  sv_o_long: 'å (long)',
  sv_eh_long: 'ä (long)',
  sv_a_long: 'a (long)',
  sv_i_short: 'i (short)',
  sv_y_short: 'y (short)',
  sv_obar_short: 'u (short)',
  sv_u_short: 'o (short, "oo")',
  sv_eh_short: 'e / ä (short)',
  sv_oe_short: 'ö (short / +r)',
  sv_o_short: 'å / o (short)',
  sv_a_short: 'a (short)',
  sv_ae_long: 'ä (+r)',
  sv_j: 'j / soft g',
  uk_v: 'в (before vowel)',
  uk_w: 'в (end / +cons)',
  uk_j: 'й / я, ю, є',
};

/** Hand-crafted learner-friendly English overrides for distinctive & core sounds */
const CUSTOM_EN: Record<
  string,
  Partial<Omit<LocalizedPhonemeText, 'letterTitle' | 'meaning'>>
> = {
  sv_sj: {
    name: 'The sj-sound (back breath + rounded lips)',
    tongueHint: 'Raise the back of your tongue near the soft roof to create a narrow airway',
    lipHint: 'Round and pucker lips inward',
    tips: [
      'A signature Swedish sound: instead of using the tongue tip like English "sh", raise the back of your tongue near the back roof.',
      'Round your lips at the same time to get a warm, airy hush.',
      'No voice in the throat—breath only.',
    ],
    contrastNote: 'Compared to tj (blue dashed), the tongue bulge shifts far back and the lips round.',
  },
  sv_tj: {
    name: 'The tj-sound (sharp front hiss, unrounded)',
    tongueHint: 'Lift the front-middle tongue wide toward the hard roof',
    lipHint: 'Keep lips relaxed and unrounded',
    tips: [
      'Sounds between English "sh" and the "h" in "huge"—bright, sharp, and airy.',
      'Do not stop the air like English "ch"; keep air flowing smoothly from the start.',
    ],
    contrastNote: 'Unlike sj (blue dashed), the front-middle tongue rises high and lips stay flat.',
  },
  sv_y: {
    name: 'Long y (say "ee" with pushed-out lips)',
    tongueHint: 'Keep tongue high and forward, exactly like "ee"',
    lipHint: 'Round and push lips firmly forward',
    tips: [
      'Hold your tongue in the exact "ee" position while pushing your lips forward into a round shape.',
      'Pushing lips outward distinguishes Swedish y from the inward-puckered u.',
    ],
    contrastNote: 'Compare the front lip view: y pushes lips outward while u puckers tightly inward.',
  },
  sv_ubar: {
    name: 'Long u (tightly puckered inward)',
    tongueHint: 'Keep tongue high near the center of the mouth',
    lipHint: 'Pucker lips tightly inward—do not push out',
    tips: [
      'Distinctively Swedish: close the lips into a tiny inward opening rather than sticking them out.',
      'Keep your tongue more central than English "oo".',
    ],
    contrastNote: 'Compared to y (blue dashed), your tongue pulls slightly back and lips close tighter inward.',
  },
  sv_u: {
    name: 'Long o (deep back "oo")',
    tongueHint: 'Lift the back of your tongue high toward the back roof',
    lipHint: 'Pucker lips narrowly',
    tips: [
      'Though spelled "o", in most Swedish words this is a deep "oo" sound—not "oh".',
    ],
    contrastNote: 'Similar lip shape to u, but the tongue pulls much further back.',
  },
  sv_oe_long: {
    name: 'Long ö (tongue says "eh", lips round)',
    tongueHint: 'Keep tongue in the forward "e" position',
    lipHint: 'Round your lips comfortably',
    tips: ['Shape your tongue for a clean "e" while rounding your lips.'],
  },
  sv_obar_short: {
    name: 'Short u (midway between "u" and "o")',
    tongueHint: 'Drop the tongue slightly toward the center',
    lipHint: 'Lightly round your lips',
    tips: ['Sounds quite different from long u—more open and relaxed, between "uh" and "oo".'],
  },
  sv_retro_t: {
    name: 'rt blend (curled-back "t")',
    tongueHint: 'Curl the tongue tip backward to touch behind the gum ridge',
    lipHint: 'Relaxed, slightly open',
    tips: ['Do not pronounce r and t separately—merge them into one single tap with the tongue tip curled back.'],
    contrastNote: 'Unlike plain t (blue dashed), the tongue tip curls backward.',
  },
  sv_retro_s: {
    name: 'rs blend (curled-back "sh")',
    tongueHint: 'Curl the tongue tip backward and push air through the narrow gap',
    lipHint: 'Slightly rounded',
    tips: ['Merges r + s into one smooth sound with the tongue tip curled slightly back.'],
    contrastNote: 'Unlike tj (which lifts the tongue middle), rs curls the tip itself backward.',
  },
  sv_retro_n: {
    name: 'rn blend (curled-back "n" through nose)',
    tongueHint: 'Curl the tongue tip back while opening the nose flap',
    lipHint: 'Relaxed, slightly open',
    tips: ['Touch behind the gum ridge with a curled tongue tip while letting voice flow out the nose.'],
  },
  sv_ng: {
    name: 'ng (back closure + nose airflow)',
    tongueHint: 'Seal the back of your tongue against the soft roof; let air exit the nose',
    lipHint: 'Relaxed',
    tips: ['Do not add a hard "g" release at the end—resonate cleanly through your nose.'],
  },
  uk_h: {
    name: 'Ukrainian г (warm voiced breath in throat)',
    tongueHint: 'Keep your mouth wide open—do not block the back!',
    lipHint: 'Relaxed and open',
    tips: [
      'The hallmark sound of Ukrainian. Unlike Russian "g", your tongue stays low and open.',
      'Let a gentle sigh flow while vibrating your vocal cords softly.',
    ],
    contrastNote: 'Unlike ґ (blue dashed), your tongue never touches the back roof of your mouth.',
  },
  uk_g: {
    name: 'Ukrainian ґ (crisp hard "g")',
    tongueHint: 'Press the back of your tongue firmly against the back roof, then release',
    lipHint: 'Relaxed',
    tips: ['A true hard "g" as in "go"—distinct from the breathy Ukrainian г.'],
    contrastNote: 'Unlike г, ґ briefly seals the back of the mouth completely before releasing.',
  },
  uk_x: {
    name: 'Ukrainian х (strong breath at the back)',
    tongueHint: 'Raise the back of your tongue very close to the back roof without sealing it',
    lipHint: 'Relaxed',
    tips: ['Same back spot as ґ, but keep a narrow gap and push unvoiced breath through (like "ch" in "Bach").'],
  },
  uk_t_soft: {
    name: 'Soft ть / ті (tongue middle lifts high)',
    tongueHint: 'Tip touches upper teeth while the middle of your tongue lifts high to the roof',
    lipHint: 'Slightly spread',
    tips: [
      'Do not split it into "t + y": lift the middle of your tongue toward "ee" at the exact moment your tip touches the teeth.',
    ],
    contrastNote: 'Compare with hard т (blue dashed): the tip stays on the teeth, while the tongue middle rises dramatically.',
  },
  uk_t_hard: {
    name: 'Hard т (dental "t", tongue middle stays low)',
    tongueHint: 'Touch the back of your upper front teeth; keep the middle of your tongue flat and low',
    lipHint: 'Relaxed',
    tips: ['Touch the back of the upper teeth rather than far back on the gum ridge, with minimal puff of air.'],
    contrastNote: 'Compare with soft ть (blue dashed) to see how low and flat the tongue body stays.',
  },
  uk_n_soft: {
    name: 'Soft нь / ні (high tongue middle + nose)',
    tongueHint: 'Press the tongue middle high toward the roof while opening the nose passage',
    lipHint: 'Slightly spread',
    tips: ['Combines a lifted "ee"-like tongue body with nasal resonance (similar to Spanish ñ).'],
  },
  uk_y_vowel: {
    name: 'Ukrainian и (relaxed sound between "i" and "e")',
    tongueHint: 'Lower and pull your tongue slightly back compared to і ("ee")',
    lipHint: 'Relaxed and unrounded',
    tips: [
      'Not as far back as Russian ы, yet clearly lower and deeper than Ukrainian і ("ee").',
      'Keeps the consonant before it hard.',
    ],
    contrastNote: 'Compared to і (blue dashed), the tongue drops lower and pulls slightly toward center.',
  },
  uk_i: {
    name: 'Ukrainian і (bright high "ee")',
    tongueHint: 'Lift the front of your tongue high and forward',
    lipHint: 'Lightly spread',
    tips: ['A crisp, bright "ee" that softens the consonant right before it.'],
  },
  uk_v: {
    name: 'Ukrainian в (soft light "v" before vowels)',
    tongueHint: 'Keep tongue relaxed',
    lipHint: 'Bring lower lip gently near upper teeth',
    tips: ['Lighter and softer than English "v"—barely brush the lower lip near the upper teeth.'],
    contrastNote: 'At the end of a syllable or before consonants, в turns into a rounded "w" sound.',
  },
  uk_w: {
    name: 'Ukrainian в (becomes "w" at word end / before consonants)',
    tongueHint: 'Lift the back of your tongue gently',
    lipHint: 'Round your lips (do not bite the lip)',
    tips: ['Never turns into "f" at the end of a word—round your lips into a quick "w" (like English "wow").'],
  },
  uk_ch: {
    name: 'Ukrainian ч (firm, harder "ch")',
    tongueHint: 'Seal briefly behind the gum ridge, then release into narrow friction',
    lipHint: 'Slightly rounded',
    tips: ['Firmer and lower-pitched than Russian ч—do not push the tongue middle too high.'],
  },
  uk_l_hard: {
    name: 'Hard л (dark, back-pulled "L")',
    tongueHint: 'Tip touches upper teeth while the back of the tongue pulls slightly up; air exits sides',
    lipHint: 'Relaxed',
    tips: ['Keep the tongue tip against the upper teeth and pull the back slightly for a rich, dark L.'],
    contrastNote: 'Unlike soft ль (blue dashed), the front-middle tongue stays low.',
  },
  uk_l_soft: {
    name: 'Soft ль / лі (bright clear "L")',
    tongueHint: 'Tip on gum ridge while tongue middle rises high; air flows around the sides',
    lipHint: 'Lightly spread',
    tips: ['Lift the middle of your tongue toward "ee" while letting voice flow smoothly around the sides.'],
  },
};

function describeFromPhysiology(
  spec: FullPhonemeSpec,
  uiLang: UiLang
): { name: string; tongueHint: string; lipHint: string; tips: string[] } {
  const s: ArticulatoryState = spec.target;
  const isNasal = s.velumOpen > 0.4;
  const isRetro = s.retroflexCurl > 0.5;
  const isPalatalized = spec.group === 'palatalized';
  const isStop = s.airflowManner === 'plosive_hold';
  const isAffr = spec.mannerKind === 'affricate';
  const isTrill = s.airflowManner === 'trill';
  const isLat = s.airflowManner === 'lateral';
  const isFric = s.airflowManner === 'fricative';
  const isLabiodental = s.lipLabiodental > 0.5;
  const isBilabial = s.lipClosure > 0.8;
  const isVoiced = s.glottalState === 'voiced';
  const isVowel = spec.group === 'vowel' || spec.group === 'long_vowel' || spec.group === 'short_vowel';

  if (uiLang === 'en') {
    const lipHint = isBilabial
      ? 'Close both lips together'
      : isLabiodental
        ? 'Rest upper teeth lightly on lower lip'
        : s.lipRounding < 0.25
          ? 'Keep lips relaxed / slightly spread'
          : s.lipProtrusion > 0.62
            ? 'Round and push lips forward'
            : 'Round lips tightly inward';

    const tongueHint = isBilabial || isLabiodental
      ? 'Keep tongue relaxed in the middle'
      : isRetro
        ? 'Curl the tongue tip back behind the gum ridge'
        : isPalatalized
          ? 'Touch teeth/ridge with tip while lifting the middle of the tongue high'
          : isTrill
            ? 'Let your tongue tip flutter lightly against the gum ridge'
            : isLat
              ? 'Touch the gum ridge with the tip and let air flow around both sides'
              : isVowel
                ? s.jawOpen > 0.6
                  ? 'Drop your jaw wide and keep tongue low'
                  : s.tongueDorsumPlace < 0.38
                    ? 'Raise the front of your tongue toward the hard roof'
                    : 'Pull the back of your tongue toward the back roof'
                : s.tongueDorsumConstriction > 0.85
                  ? 'Bring the back of your tongue up to the back roof'
                  : 'Bring the tongue tip up to the teeth / gum ridge';

    const name = isVowel
      ? `${LETTER_TITLE_EN[spec.id] ?? spec.letterTitle} vowel`
      : `${LETTER_TITLE_EN[spec.id] ?? spec.letterTitle} (${
          isNasal
            ? 'nasal sound'
            : isAffr
              ? 'stop + hiss'
              : isStop
                ? isVoiced
                  ? 'voiced stop'
                  : 'crisp unvoiced stop'
                : isTrill
                  ? 'rolled r'
                  : isLat
                    ? 'side-airflow L'
                    : isFric
                      ? isVoiced
                        ? 'voiced friction'
                        : 'airy friction'
                      : 'smooth glide'
        })`;

    const tips = [
      tongueHint + '.',
      isNasal
        ? 'Notice the nose flap at the back opens so sound resonates through your nose.'
        : isVoiced
          ? 'Keep your vocal cords vibrating (feel a gentle buzz on your throat).'
          : 'Breath only—your throat stays still without buzzing.',
    ];
    return { name, tongueHint, lipHint, tips };
  }

  if (uiLang === 'uk') {
    const lipHint = isBilabial
      ? 'Зімкніть обидві губи'
      : isLabiodental
        ? 'Верхні зуби легко торкаються нижньої губи'
        : s.lipRounding < 0.25
          ? 'Губи розслаблені або злегка розтягнуті'
          : s.lipProtrusion > 0.62
            ? 'Округліть і витягніть губи вперед'
            : 'Вузько зберіть губи всередину';

    const tongueHint = isBilabial || isLabiodental
      ? 'Язик залишається розслабленим'
      : isRetro
        ? 'Загніть кінчик язика назад за ясна'
        : isPalatalized
          ? 'Середина язика високо піднімається до твердого піднебіння'
          : isTrill
            ? 'Кінчик язика легко вібрує біля ясен'
            : isLat
              ? 'Кінчик торкається ясен, повітря виходить по боках'
              : isVowel
                ? s.jawOpen > 0.6
                  ? 'Широко відкрийте рот, язик лежить низько'
                  : s.tongueDorsumPlace < 0.38
                    ? 'Передня частина язика піднята вперед і вгору'
                    : 'Задня частина язика відтягнута назад'
                : s.tongueDorsumConstriction > 0.85
                  ? 'Задня спинка язика піднімається до м’якого піднебіння'
                  : 'Кінчик язика торкається або наближається до зубів і ясен';

    const name = `${spec.letterTitle} — ${
      isVowel
        ? 'голосний звук'
        : isPalatalized
          ? 'м’який приголосний'
          : isRetro
            ? 'злиття з r (загнутий кінчик)'
            : isNasal
              ? 'носовий звук'
              : isVoiced
                ? 'дзвінкий приголосний'
                : 'глухий приголосний'
    }`;

    const tips = [
      tongueHint + '.',
      isNasal
        ? 'Заслінка ззаду опускається, і звук вільно проходить крізь ніс.'
        : s.glottalState === 'breathy_fricative'
          ? 'Рот лишається відкритим: м’який дзвінкий видих народжується в горлі.'
          : isVoiced
            ? 'Голосові зв’язки вібрують (можна відчути рукою на горлі).'
            : 'Лише видих без голосу — зв’язки не вібрують.',
    ];
    return { name, tongueHint, lipHint, tips };
  }

  // Swedish ('sv')
  const lipHint = isBilabial
    ? 'Stäng båda läpparna helt'
    : isLabiodental
      ? 'Övertänderna vilar lätt mot underläppen'
      : s.lipRounding < 0.25
        ? 'Avslappnade eller lätt dragna läppar'
        : s.lipProtrusion > 0.62
          ? 'Runda och skjut fram läpparna'
          : 'Snörp ihop läpparna smalt inåt';

  const tongueHint = isBilabial || isLabiodental
    ? 'Håll tungan avslappnad i mitten'
    : isRetro
      ? 'Böj tungspetsen bakåt strax bakom tandvallen'
      : isPalatalized
        ? 'Lyft tungans mitt högt mot hårda gommen samtidigt'
        : isTrill
          ? 'Låt tungspetsen slå lätt mot tandvallen'
          : isLat
            ? 'Tungspetsen mot tandvallen, luften passerar på sidorna'
            : isVowel
              ? s.jawOpen > 0.6
                ? 'Öppna käken rejält och håll tungan låg'
                : s.tongueDorsumPlace < 0.38
                  ? 'Håll tungans främre del högt och långt fram'
                  : 'Dra tungans bakre del bakåt mot mjuka gommen'
              : s.tongueDorsumConstriction > 0.85
                ? 'Höj tungans bakre del mot mjuka gommen'
                : 'Placera tungspetsen vid övertänderna / tandvallen';

  const name = `${LETTER_TITLE_EN[spec.id] ?? spec.letterTitle} — ${
    isVowel
      ? 'vokalljud'
      : isRetro
        ? 'bakåtböjt r-ljud'
        : isPalatalized
          ? 'mjuk konsonant'
          : isNasal
            ? 'näsljud'
            : isVoiced
              ? 'tonande konsonant'
              : 'tonlös konsonant'
  }`;

  const tips = [
    tongueHint + '.',
    isNasal
      ? 'Näsluckan längst bak öppnas så ljudet klingar genom näsan.'
      : s.glottalState === 'breathy_fricative'
        ? 'Munnen hålls öppen medan en mjuk tonande utandning formas i halsen.'
        : isVoiced
          ? 'Stämbanden vibrerar — känn gärna lätt på halsen.'
          : 'Bara luftflöde utan röst i halsen.',
  ];
  return { name, tongueHint, lipHint, tips };
}

export function getLocalizedPhoneme(
  spec: FullPhonemeSpec,
  uiLang: UiLang
): LocalizedPhonemeText {
  if (uiLang === 'ja') {
    return {
      letterTitle: spec.letterTitle,
      graphemes: spec.graphemes,
      name: spec.nameJa,
      meaning: spec.exampleMeaningJa,
      tongueHint: spec.tongueHintJa,
      lipHint: spec.lipHintJa,
      tips: spec.tipsJa,
      contrastNote: spec.contrastNoteJa,
    };
  }

  const auto = describeFromPhysiology(spec, uiLang);
  const customEn = uiLang === 'en' ? CUSTOM_EN[spec.id] : undefined;
  const letterTitle =
    uiLang === 'uk'
      ? (LETTER_TITLE_EN[spec.id] ?? spec.letterTitle)
          .replace('(long)', '(довг.)')
          .replace('(short)', '(кор.)')
          .replace('(long, "oo")', '(довг. «у»)')
          .replace('(short, "oo")', '(кор. «у»)')
          .replace('(before vowel)', '(перед голосн.)')
          .replace('(end / +cons)', '(кінець / +приг.)')
      : LETTER_TITLE_EN[spec.id] ?? spec.letterTitle;

  const meaning = WORD_MEANINGS_EN[spec.exampleWord] ?? spec.exampleMeaningJa;

  return {
    letterTitle,
    graphemes: cleanGraphemes(spec),
    name: customEn?.name ?? auto.name,
    meaning,
    tongueHint: customEn?.tongueHint ?? auto.tongueHint,
    lipHint: customEn?.lipHint ?? auto.lipHint,
    tips: customEn?.tips ?? auto.tips,
    contrastNote:
      customEn?.contrastNote ??
      (spec.contrastWithId
        ? uiLang === 'en'
          ? 'Watch the blue dashed outline to see exactly how tongue height or lip shape shifts between these two sounds.'
          : uiLang === 'uk'
            ? 'Порівняйте основний контур із синім пунктиром, щоб побачити різницю в положенні язика та губ.'
            : 'Jämför konturen med den blå streckade linjen för att se exakt hur tunga eller läppar ändras.'
        : undefined),
  };
}

const SEQUENCE_LOCALE_EN: Record<string, { meaning: string; highlight: string }> = {
  seq_sv_stjarna: {
    meaning: 'star',
    highlight: 'Flows from back-rounded stj -> wide open ä -> curled-back nasal rn in one smooth motion.',
  },
  seq_sv_tjugosju: {
    meaning: '27 (tj vs. sj in one word)',
    highlight: 'Starts with front unrounded tj, then swings all the way back to rounded sj inside the same word.',
  },
  seq_sv_vastkustskt: {
    meaning: 'west-coast (famous 6-consonant cluster)',
    highlight: 'Ends in -stskt with six voiceless consonants in a row—watch the tongue tip and back alternate rapidly.',
  },
  seq_sv_sjukskoterska: {
    meaning: 'nurse (all signature Swedish sounds)',
    highlight: 'Packs two sj-sounds (sj and sk before ö), rounded ö, and retroflex rs into one everyday word.',
  },
  seq_sv_skjuta: {
    meaning: 'to push / shoot',
    highlight: 'Three letters "skj" merge into one sj-sound and glide straight into the inward-puckered long u.',
  },
  seq_sv_ny_nu_ko: {
    meaning: '3 rounded high vowels side by side',
    highlight: 'Watch the lip and tongue shift across out-rounded front y -> inward central u -> inward back o.',
  },
  seq_uk_shchastya: {
    meaning: 'happiness',
    highlight: 'щ splits into ш + ч, then с softens automatically before тя as the tongue middle lifts high.',
  },
  seq_uk_bdzhola: {
    meaning: 'bee',
    highlight: 'Starts with voiced б + дж directly without a vowel between them, flowing into dark hard л.',
  },
  seq_uk_dzvinok: {
    meaning: 'bell / phone call',
    highlight: 'Moves smoothly from soft voiced дз -> light в -> bright і -> nasal н -> crisp к.',
  },
  seq_uk_vchytel: {
    meaning: 'teacher',
    highlight: 'Initial в rounds into a quick "w" before ч, passes through Ukrainian и, and ends on a bright soft ль.',
  },
  seq_uk_zdorovya: {
    meaning: 'health',
    highlight: 'Combines voiced зд, rolled р, and an apostrophe separating hard в from the glide in я.',
  },
  seq_uk_hard_vs_soft_word: {
    meaning: 'fence (all hard) vs. shadow (all soft)',
    highlight: 'Watch the whole tongue body stay low through тин, then surge upward through тінь.',
  },
};

export function localizePhaseLabel(phaseLabelJa: string, ui: UiStrings): string {
  if (phaseLabelJa.includes('準備')) return ui.phasePrepare;
  if (phaseLabelJa.includes('息を止め') || phaseLabelJa.includes('閉鎖')) return ui.phaseHoldAir;
  if (phaseLabelJa.includes('すり出') || phaseLabelJa.includes('摩擦')) return ui.phaseFriction;
  if (phaseLabelJa.includes('離して') || phaseLabelJa.includes('破裂') || phaseLabelJa.includes('開放')) return ui.phaseRelease;
  if (phaseLabelJa.includes('ふるわ') || phaseLabelJa.includes('震') || phaseLabelJa.includes('叩')) return ui.phaseFlutter;
  if (phaseLabelJa.includes('力を抜') || phaseLabelJa.includes('緩和') || phaseLabelJa.includes('終了')) return ui.phaseRelax;
  return ui.phaseSteady;
}

export function getLocalizedSequence(preset: ComplexSequencePreset, uiLang: UiLang) {
  if (uiLang === 'ja') {
    return { meaning: preset.meaningJa, highlight: preset.highlightJa };
  }
  const en = SEQUENCE_LOCALE_EN[preset.id];
  return {
    meaning: en?.meaning ?? preset.meaningJa,
    highlight: en?.highlight ?? preset.highlightJa,
  };
}
