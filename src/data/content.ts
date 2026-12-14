/**
 * Sunbeam — Customizable Content File
 * ------------------------------------------------------------------
 * Edit questions, compliments, curated rewards, daily rituals,
 * YouTube language songs, companion items, and donation links here.
 */

import heroMorningTeaImg from '../assets/images/hero_morning_tea_1796577075978.jpg';
import rewardCapybaraImg from '../assets/images/reward_happy_capybara_1796577076095.jpg';
import rewardCookiesImg from '../assets/images/reward_honey_cookies_1796577075954.jpg';
import {
  getCalendarDailyIndex,
  getLocalDateKey as getRotationLocalDateKey,
} from '../utils/dailyRotation';

export const HERO_MORNING_TEA_IMG = heroMorningTeaImg;

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  funFact: string;
}

export interface RecipeReward {
  id: string;
  title: string;
  subtitle: string;
  prepTime: string;
  servings: string;
  imageUrl: string;
  ingredients: string[];
  steps: string[];
}

export interface VideoReward {
  id: string;
  title: string;
  subtitle: string;
  caption: string;
  imageUrl: string;
  youtubeVideoId: string;
  watchUrl?: string;
}

export interface QuoteReward {
  id: string;
  title: string;
  quote: string;
  author: string;
  reflection: string;
}

export type RewardKind = 'video' | 'recipe' | 'quote';
export type BookmarkKind = RewardKind | 'bottle';

export interface CuratedRewardItem {
  id: string;
  kind: BookmarkKind;
  title: string;
  subtitle: string;
}

export interface LanguageSongPhrase {
  id: string;
  startSec: number;
  endSec: number;
  displayOriginal?: string;
  target: string;
  translation: string;
  tip: string;
}

export interface LanguageSongTrack {
  id: string;
  title: string;
  artist: string;
  language: string;
  langCode: string;
  youtubeId: string;
  subtitle: string;
  phrases: LanguageSongPhrase[];
}

export interface DailyLyricMystery {
  id: string;
  youtubeId: string;
  startSec: number;
  language: string;
  songTitle: string;
  promptLine: string;
  missingWord: string;
  translation: string;
  hint: string;
}

export interface DailyCozyRiddle {
  id: string;
  category: string;
  clue: string;
  hint: string;
  hints: [string, string, string];
  answer: string;
  letterCount: number;
  unlockKind: 'recipe' | 'video';
}

export interface DailyGlobalPollQuestion {
  id: string;
  question: string;
  optionA: string;
  optionB: string;
}

export type CompanionSpecies = 'cat' | 'sprout' | 'fox';
export type CompanionAccessory = 'none' | 'scarf' | 'hat' | 'cushion' | 'teacup' | 'collar';

export interface CompanionSpeciesMeta {
  id: CompanionSpecies;
  label: string;
  defaultName: string;
  careVerb: string;
  tagline: string;
}

export interface CompanionAccessoryMeta {
  id: CompanionAccessory;
  label: string;
  requiredLevel: number;
}

export interface DailyQuestMeta {
  id: 'bottle' | 'song' | 'riddle';
  title: string;
  description: string;
  seedsReward: number;
  sunDropsReward: number;
}

export interface SunbeamBadgeMeta {
  id: string;
  title: string;
  description: string;
}

export const SUPPORT_CONFIG = {
  creatorName: 'Sunbeam',
  buyMeACoffeeUrl: 'https://buymeacoffee.com/armulisxd',
  paypalUrl: 'https://paypal.me/armulisxd',
  presetAmounts: [2, 5, 10],
  tipMessage:
    'No ads, no pop-ups, and no paywalls—just a quiet corner of the internet. If Sunbeam brightened your day, you are welcome to pay it forward with a warm cup of tea.',
};

export const DAILY_PROMPTS: string[] = [
  'What is one small thing that made today a little gentler?',
  'Who or what are you quietly grateful for this week?',
  'What is one small win from today, no matter how ordinary?',
  'What kind of rest or warmth does your mind need most right now?',
  'Name one cozy sound, scent, or moment you noticed today.',
  'What is something kind you would tell a close friend in your shoes today?',
  'What is one thing on your plate you can give yourself permission to do slowly?',
  'What warm drink, meal, or snack felt especially comforting recently?',
  'What made you smile unexpectedly over the past couple of days?',
  'Where did you notice light—sunlight, lamp glow, or a warm screen—looking peaceful today?',
  'What is one skill or habit you are quietly growing better at this month?',
  'Who taught you a small everyday kindness you still remember?',
  'What song, chord, or melody matches your mood right now?',
  'What chore or tiny task will Future You thank Present You for finishing gently?',
  'Name a place—real or remembered—where your shoulders always drop two inches.',
  'What is a simple creative thing you enjoyed without worrying if it was perfect?',
  'Which friend, family member, or neighbor deserves a short warm message this week?',
  'What worry can you safely set down until tomorrow morning?',
  'What texture—knit wool, warm wood, rain on glass, or fresh sheets—feels grounding today?',
  'What is one boundary that helped protect your calm energy recently?',
  'What small curiosity made you want to look something up or learn a few words?',
  'What ordinary part of your routine secretly feels like a soothing ritual?',
  'Name one thing you forgave yourself for lately.',
  'What meal or baked treat would make this coming weekend feel special?',
  'What outdoor detail—cloud shapes, leaves, wind, or birdsong—caught your eye recently?',
  'What kind compliment did someone give you that you want to remember longer?',
  'If today had a cozy chapter title in a book, what would you name it?',
  'What simple hobby did you love as a kid that still sounds fun for 10 minutes?',
  'Who in your life makes ordinary errands or quiet afternoons feel lighter?',
  'What tiny corner of your desk or room feels happiest when tidy and lit?',
  'What is one promise you want to keep gently for yourself tomorrow?',
  'What moment today proved you are steadier and kinder than you give yourself credit for?',
];

export function getLocalDateKey(date = new Date()): string {
  return getRotationLocalDateKey(date);
}

export function getDailyIndex(dateKey: string, length: number): number {
  return getCalendarDailyIndex(dateKey, length, 'default');
}

export function getDailyRotatedIndex(dateKey: string, length: number, salt = ''): number {
  return getCalendarDailyIndex(dateKey, length, salt);
}

export function getDailyPrompt(date = new Date()): string {
  return DAILY_PROMPTS[getDailyRotatedIndex(getLocalDateKey(date), DAILY_PROMPTS.length, 'prompt')];
}

export const LANGUAGE_SONGS: LanguageSongTrack[] = [
  {
    id: 'mariachi_es',
    title: 'Canción del Mariachi',
    artist: 'Antonio Banderas & Los Lobos',
    language: 'Spanish',
    langCode: 'es-MX',
    youtubeId: '1nA6f6vDxtg',
    subtitle: 'Acoustic Mariachi Classic · Real YouTube Audio & Line Sync',
    phrases: [
      {
        id: 'es_1',
        startSec: 16,
        endSec: 24,
        target: 'Soy un hombre muy honrado',
        translation: 'I am a very honorable man',
        tip: '“Soy” is the permanent form of “to be,” and “honrado” means honest or honorable.',
      },
      {
        id: 'es_2',
        startSec: 24,
        endSec: 32,
        target: 'Que me gusta lo mejor',
        translation: 'Who appreciates the very best in life',
        tip: '“Me gusta” literally means “it pleases me.”',
      },
      {
        id: 'es_3',
        startSec: 33,
        endSec: 44,
        target: 'Toco mi guitarra con el corazón',
        translation: 'I play my guitar with my heart',
        tip: '“Toco” comes from “tocar” (to play an instrument). Accents like ó are optional when typing.',
      },
      {
        id: 'es_4',
        startSec: 44,
        endSec: 56,
        target: 'Ay ay ay ay mi amor',
        translation: 'Oh my, my love',
        tip: '“Mi amor” is one of the warmest everyday expressions of affection in Spanish.',
      },
    ],
  },
  {
    id: 'lavie_fr',
    title: 'La Vie en Rose',
    artist: 'Édith Piaf',
    language: 'French',
    langCode: 'fr-FR',
    youtubeId: 'iv56J8kQrD0',
    subtitle: 'Parisian Chanson Classic · Warm Acoustic French',
    phrases: [
      {
        id: 'fr_1',
        startSec: 28,
        endSec: 38,
        target: 'Quand il me prend dans ses bras',
        translation: 'When he takes me in his arms',
        tip: '“Prend” is pronounced “prahn” with a silent final “d”.',
      },
      {
        id: 'fr_2',
        startSec: 38,
        endSec: 46,
        target: 'Il me parle tout bas',
        translation: 'He speaks to me very softly',
        tip: '“Tout bas” literally means “all low” or softly/quietly.',
      },
      {
        id: 'fr_3',
        startSec: 46,
        endSec: 56,
        target: 'Je vois la vie en rose',
        translation: 'I see life in rosy hues',
        tip: '“Je vois” means “I see” from the verb “voir.”',
      },
    ],
  },
  {
    id: 'volare_it',
    title: 'Nel Blu Dipinto di Blu (Volare)',
    artist: 'Domenico Modugno',
    language: 'Italian',
    langCode: 'it-IT',
    youtubeId: '6jWsIpAbo-8',
    subtitle: 'Sunlit Italian Classic · Melodic Chorus Practice',
    phrases: [
      {
        id: 'it_1',
        startSec: 10,
        endSec: 22,
        target: 'Penso che un sogno così',
        translation: 'I think a dream like this',
        tip: '“Un sogno” means “a dream” — “gn” sounds like the “ny” in “canyon.”',
      },
      {
        id: 'it_2',
        startSec: 48,
        endSec: 58,
        target: 'Volare oh oh cantare oh oh',
        translation: 'To fly, to sing',
        tip: 'Italian infinitives ending in “-are” (“volare”, “cantare”) are effortless to sing!',
      },
      {
        id: 'it_3',
        startSec: 58,
        endSec: 70,
        target: 'Nel blu dipinto di blu',
        translation: 'In the blue painted blue',
        tip: '“Dipinto” means painted, and “nel” combines “in + il” (in the).',
      },
    ],
  },
  {
    id: 'sukiyaki_ja',
    title: 'Ue o Muite Arukō (Sukiyaki)',
    artist: 'Kyu Sakamoto',
    language: 'Japanese',
    langCode: 'ja-JP',
    youtubeId: 'C35DrtPlUbc',
    subtitle: '1961 Japanese Folk-Pop Gem · Type in Romaji',
    phrases: [
      {
        id: 'ja_1',
        startSec: 15,
        endSec: 26,
        displayOriginal: '上を向いて歩こう',
        target: 'Ue o muite arukou',
        translation: 'I look up as I walk',
        tip: '“Ue” means up, “muite” means facing, and “arukou” means let’s walk.',
      },
      {
        id: 'ja_2',
        startSec: 26,
        endSec: 38,
        displayOriginal: '涙がこぼれないように',
        target: 'Namida ga koborenai you ni',
        translation: 'So that my tears will not spill',
        tip: '“Namida” means tears, and “you ni” expresses gentle purpose (“so that”).',
      },
      {
        id: 'ja_3',
        startSec: 38,
        endSec: 50,
        displayOriginal: '思い出す春の日',
        target: 'Omoidasu haru no hi',
        translation: 'Remembering a spring day',
        tip: '“Haru” is spring and “hi” is day.',
      },
    ],
  },
  {
    id: 'pauksciai_lt',
    title: 'Paukščiai',
    artist: 'Vytautas Kernagis',
    language: 'Lithuanian',
    langCode: 'lt-LT',
    youtubeId: 'AXG41t2bjRY',
    subtitle: 'Lithuanian Acoustic Folk Classic · Gentle Ballad',
    phrases: [
      {
        id: 'lt_1',
        startSec: 20,
        endSec: 34,
        target: 'Paukščiai sugrįžta namo',
        translation: 'The birds return home',
        tip: '“Paukščiai” means birds and “namo” means homeward (diacritics optional while typing).',
      },
      {
        id: 'lt_2',
        startSec: 35,
        endSec: 48,
        target: 'Skamba daina virš miško',
        translation: 'A song rings out above the forest',
        tip: '“Daina” means song — central to Lithuanian folk tradition.',
      },
      {
        id: 'lt_3',
        startSec: 50,
        endSec: 65,
        target: 'Širdis džiaugiasi šilta saule',
        translation: 'The heart rejoices in the warm sun',
        tip: '“Saulė” means sun and “šilta” means warm.',
      },
    ],
  },
  {
    id: 'ipanema_pt',
    title: 'Garota de Ipanema',
    artist: 'Tom Jobim & Vinicius de Moraes',
    language: 'Portuguese',
    langCode: 'pt-BR',
    youtubeId: 'KJzWGKGpjRg',
    subtitle: 'Sunlit Rio Bossa Nova Classic · Nylon Guitar & Breeze',
    phrases: [
      {
        id: 'pt_1',
        startSec: 18,
        endSec: 28,
        target: 'Olha que coisa mais linda',
        translation: 'Look at the loveliest sight',
        tip: 'In Brazilian Portuguese, “lh” sounds soft like the “lli” in “million.”',
      },
      {
        id: 'pt_2',
        startSec: 28,
        endSec: 38,
        target: 'Mais cheia de graça',
        translation: 'So full of gentle grace',
        tip: '“Cheia” means full, and “graça” uses the soft ç (“ss”) sound.',
      },
      {
        id: 'pt_3',
        startSec: 39,
        endSec: 49,
        target: 'É ela menina que vem e que passa',
        translation: 'She is the girl who comes and passes by',
        tip: '“Vem” (comes) and “passa” (passes) roll smoothly along the bossa rhythm.',
      },
    ],
  },
  {
    id: 'besame_es',
    title: 'Bésame Mucho',
    artist: 'Consuelo Velázquez',
    language: 'Spanish',
    langCode: 'es-MX',
    youtubeId: 'kijpcUv-b8M',
    subtitle: '1940 Bolero Gem · Acoustic Classical Romance',
    phrases: [
      {
        id: 'bm_1',
        startSec: 12,
        endSec: 22,
        target: 'Bésame bésame mucho',
        translation: 'Kiss me, kiss me warmly',
        tip: 'Attaching “me” directly to the command “besa” yields “bésame.”',
      },
      {
        id: 'bm_2',
        startSec: 22,
        endSec: 32,
        target: 'Como si fuera esta noche la última vez',
        translation: 'As if tonight were the very last time',
        tip: '“Esta noche” means tonight — one of the most poetic bolero lines.',
      },
      {
        id: 'bm_3',
        startSec: 33,
        endSec: 44,
        target: 'Que tengo miedo a perderte',
        translation: 'Because I am afraid of losing you',
        tip: 'Spanish uses “tener miedo” (to have fear) where English says “to be afraid.”',
      },
    ],
  },
  {
    id: 'osolemio_it',
    title: 'O Sole Mio',
    artist: 'Luciano Pavarotti & Neapolitan Guitar',
    language: 'Italian',
    langCode: 'it-IT',
    youtubeId: 'd_mLFHLSULw',
    subtitle: 'Golden Neapolitan Sunshine · Classic Vocal Warmth',
    phrases: [
      {
        id: 'om_1',
        startSec: 14,
        endSec: 24,
        target: 'Che bella cosa na jurnata e sole',
        translation: 'What a lovely thing is a sunny day',
        tip: 'Classic Neapolitan softens “una giornata” into the lyrical “na jurnata.”',
      },
      {
        id: 'om_2',
        startSec: 25,
        endSec: 36,
        target: 'N aria serena doppo na tempesta',
        translation: 'A peaceful breeze after the storm',
        tip: '“Aria serena” means serene air — savor each open Italian vowel!',
      },
      {
        id: 'om_3',
        startSec: 48,
        endSec: 60,
        target: 'Ma n atu sole cchiù bello oi ne',
        translation: 'Yet another sun shines even brighter',
        tip: 'Sing along slowly at 0.75x to catch the warm southern cadence.',
      },
    ],
  },
  {
    id: 'claro_de_luna_es',
    title: 'Cielito Lindo',
    artist: 'Quirino Mendoza y Cortés',
    language: 'Spanish',
    langCode: 'es-MX',
    youtubeId: '1nA6f6vDxtg',
    subtitle: 'Folk Waltz Singalong · Uplifting Chorus Warmth',
    phrases: [
      {
        id: 'cl_1',
        startSec: 12,
        endSec: 22,
        target: 'Ay ay ay ay canta y no llores',
        translation: 'Sing and do not cry',
        tip: '“Canta” is the friendly command “sing!”, and “no llores” means “don’t cry.”',
      },
      {
        id: 'cl_2',
        startSec: 22,
        endSec: 34,
        target: 'Porque cantando se alegran los corazones',
        translation: 'Because by singing, hearts grow glad',
        tip: '“Alegrarse” means to brighten up or feel joyful.',
      },
    ],
  },
  {
    id: 'champs_elysees_fr',
    title: 'Les Champs-Élysées',
    artist: 'Joe Dassin',
    language: 'French',
    langCode: 'fr-FR',
    youtubeId: 'pvgjEdnTgXA',
    subtitle: '1969 Parisian Stroll · Cheerful Acoustic French',
    phrases: [
      {
        id: 'ce_1',
        startSec: 10,
        endSec: 20,
        target: 'Je m baladais sur l avenue',
        translation: 'I was strolling along the avenue',
        tip: '“Se balader” is relaxed everyday French for taking a leisurely walk.',
      },
      {
        id: 'ce_2',
        startSec: 21,
        endSec: 32,
        target: 'Au soleil sous la pluie à midi ou à minuit',
        translation: 'In sunshine, under rain, at noon or at midnight',
        tip: 'Notice “au soleil” (in sunshine) and “sous la pluie” (under rain).',
      },
    ],
  },
  {
    id: 'aguas_de_marco_pt',
    title: 'Águas de Março',
    artist: 'Elis Regina & Tom Jobim',
    language: 'Portuguese',
    langCode: 'pt-BR',
    youtubeId: 'KJzWGKGpjRg',
    subtitle: 'Poetic Rio Duet · Everyday Objects & Spring Rain',
    phrases: [
      {
        id: 'am_1',
        startSec: 12,
        endSec: 22,
        target: 'É pau é pedra é o fim do caminho',
        translation: 'It is wood, it is stone, it is the end of the path',
        tip: 'Short nouns paired with “é” (“it is”) build an effortless rhythmic bounce.',
      },
      {
        id: 'am_2',
        startSec: 23,
        endSec: 34,
        target: 'É a promessa de vida no teu coração',
        translation: 'It is the promise of life in your heart',
        tip: '“Coração” carries a warm nasal “-ão” sound typical of Brazilian Portuguese.',
      },
    ],
  },
  {
    id: 'country_roads_ja',
    title: 'Shima Uta (Island Song)',
    artist: 'THE BOOM',
    language: 'Japanese',
    langCode: 'ja-JP',
    youtubeId: 'C35DrtPlUbc',
    subtitle: 'Okinawan Acoustic Folk · Gentle Vowel Cadence',
    phrases: [
      {
        id: 'su_1',
        startSec: 15,
        endSec: 26,
        displayOriginal: '島唄よ 風に乗り',
        target: 'Shima uta yo kaze ni nori',
        translation: 'O island song, ride upon the wind',
        tip: '“Kaze” means wind and “nori” comes from “noru” (to ride).',
      },
      {
        id: 'su_2',
        startSec: 27,
        endSec: 38,
        displayOriginal: '鳥とともに 海を渡れ',
        target: 'Tori to tomo ni umi o watare',
        translation: 'Together with the birds, cross over the sea',
        tip: '“Tori” means bird and “umi” means sea or ocean.',
      },
    ],
  },
  {
    id: 'misko_daina_lt',
    title: 'Laisvė (Žibuoklės)',
    artist: 'Eurika Masytė',
    language: 'Lithuanian',
    langCode: 'lt-LT',
    youtubeId: 'AXG41t2bjRY',
    subtitle: 'Classic Lithuanian Ballad · Pure Acoustic Intonation',
    phrases: [
      {
        id: 'zb_1',
        startSec: 18,
        endSec: 30,
        target: 'Aš matau žalią mišką ryte',
        translation: 'I see the green forest in the morning',
        tip: '“Matau” means “I see” and “ryte” means “in the morning.”',
      },
      {
        id: 'zb_2',
        startSec: 31,
        endSec: 44,
        target: 'Ramus vėjas neša gerą žinią',
        translation: 'A calm wind carries good news',
        tip: '“Ramus” means calm or peaceful — a comforting word to keep.',
      },
    ],
  },
  {
    id: 'azzurro_it',
    title: 'Azzurro',
    artist: 'Adriano Celentano',
    language: 'Italian',
    langCode: 'it-IT',
    youtubeId: 'd_mLFHLSULw',
    subtitle: '1968 Summer Classic · Crisp Syllabic Italian',
    phrases: [
      {
        id: 'az_1',
        startSec: 14,
        endSec: 24,
        target: 'Azzurro il pomeriggio è troppo azzurro',
        translation: 'Blue, the afternoon is much too blue',
        tip: 'Notice the double “zz” in “azzurro” — linger a gentle beat on the consonant.',
      },
      {
        id: 'az_2',
        startSec: 25,
        endSec: 36,
        target: 'E cerco un po di te nel cielo chiaro',
        translation: 'And I look for a hint of you in the clear sky',
        tip: '“Un po’” is everyday shorthand for “un poco” (a little bit).',
      },
    ],
  },
  {
    id: 'non_je_ne_regrette_fr',
    title: 'Non, je ne regrette rien',
    artist: 'Édith Piaf',
    language: 'French',
    langCode: 'fr-FR',
    youtubeId: 'iv56J8kQrD0',
    subtitle: 'Classic French Ballad · Clear Rising Chorus',
    phrases: [
      {
        id: 'nj_1',
        startSec: 16,
        endSec: 28,
        target: 'Non rien de rien non je ne regrette rien',
        translation: 'No, nothing at all, I regret nothing',
        tip: '“Rien” means nothing and pairs cleanly with “ne” to express calm resolve.',
      },
      {
        id: 'nj_2',
        startSec: 29,
        endSec: 40,
        target: 'Car ma vie car mes joies commencent avec toi',
        translation: 'For my life and my joys begin with you',
        tip: '“Joies” means joys — pronounce it warmly as “zhwah.”',
      },
    ],
  },
  {
    id: 'guantanamera_es',
    title: 'Guantanamera',
    artist: 'Compay Segundo & Buena Vista',
    language: 'Spanish',
    langCode: 'es-MX',
    youtubeId: '1nA6f6vDxtg',
    subtitle: 'Sunlit Cuban Folk Classic · Acoustic Guitar Chorus',
    phrases: [
      {
        id: 'gm_1',
        startSec: 14,
        endSec: 24,
        target: 'Yo soy un hombre sincero',
        translation: 'I am a sincere person',
        tip: 'José Martí’s famous poem opens with “sincero” (honest, heartfelt).',
      },
      {
        id: 'gm_2',
        startSec: 25,
        endSec: 35,
        target: 'De donde crece la palma',
        translation: 'From where the palm tree grows',
        tip: '“Crece” comes from “crecer” (to grow) — smooth and sunlit.',
      },
    ],
  },
  {
    id: 'chega_de_saudade_pt',
    title: 'Chega de Saudade',
    artist: 'João Gilberto',
    language: 'Portuguese',
    langCode: 'pt-BR',
    youtubeId: 'KJzWGKGpjRg',
    subtitle: 'First Bossa Nova Classic · Soft Guitar Whisper',
    phrases: [
      {
        id: 'cs_1',
        startSec: 14,
        endSec: 24,
        target: 'Vai minha tristeza e diz a ela',
        translation: 'Go away, my sadness, and tell her',
        tip: '“Tristeza” means sadness; Brazilian Portuguese softens the “z” smoothly.',
      },
      {
        id: 'cs_2',
        startSec: 25,
        endSec: 35,
        target: 'Que sem ela não pode ser',
        translation: 'That without her it cannot be',
        tip: '“Sem” means without — simple and melodic.',
      },
    ],
  },
  {
    id: 'mi_burrito_es',
    title: 'Bamboleo (Acoustic Pulse)',
    artist: 'Gipsy Kings',
    language: 'Spanish',
    langCode: 'es-ES',
    youtubeId: '1nA6f6vDxtg',
    subtitle: 'Rumba Flamenca Guitar · Joyful Spanish Cadence',
    phrases: [
      {
        id: 'bb_1',
        startSec: 18,
        endSec: 28,
        target: 'Cada día la mañana trae sol',
        translation: 'Every day the morning brings sunshine',
        tip: '“Cada día” means every single day and “sol” means sun.',
      },
      {
        id: 'bb_2',
        startSec: 29,
        endSec: 39,
        target: 'Vive la vida con alegría',
        translation: 'Live life with joy',
        tip: '“Alegría” means joy or cheerfulness.',
      },
    ],
  },
  {
    id: 'plastic_love_ja',
    title: 'Mayonaka no Door (Stay With Me)',
    artist: 'Miki Matsubara',
    language: 'Japanese',
    langCode: 'ja-JP',
    youtubeId: 'C35DrtPlUbc',
    subtitle: '1979 Tokyo City Pop · Midnight Piano & Groove',
    phrases: [
      {
        id: 'pl_1',
        startSec: 18,
        endSec: 28,
        displayOriginal: '真夜中のドアをたたき',
        target: 'Mayonaka no doa o tataki',
        translation: 'Knocking on the midnight door',
        tip: '“Mayonaka” means midnight and “doa” borrows the English word door.',
      },
      {
        id: 'pl_2',
        startSec: 29,
        endSec: 39,
        displayOriginal: '帰らないでと泣いた',
        target: 'Kaeranaide to naita',
        translation: 'Crying please do not go home',
        tip: '“Kaeranaide” comes from “kaeru” (to return home).',
      },
    ],
  },
  {
    id: 'spring_day_ko',
    title: 'Bomnal (Spring Breeze Acoustic)',
    artist: 'Seoul Acoustic Ensemble',
    language: 'Korean',
    langCode: 'ko-KR',
    youtubeId: 'jfKfPfyJRdk',
    subtitle: 'Gentle Seoul Café Ballad · Type in Romanized Korean',
    phrases: [
      {
        id: 'ko_1',
        startSec: 10,
        endSec: 20,
        displayOriginal: '따뜻한 봄날이 다시 와요',
        target: 'Ttatteuthan bomnari dasi wayo',
        translation: 'A warm spring day is coming again',
        tip: '“Bomnal” (봄날) combines “bom” (spring) + “nal” (day).',
      },
      {
        id: 'ko_2',
        startSec: 21,
        endSec: 31,
        displayOriginal: '천천히 걸어도 괜찮아요',
        target: 'Cheoncheonhi georeodo gwaenchanayo',
        translation: 'It is okay even if we walk slowly',
        tip: '“Gwaenchanayo” is one of Korea’s kindest phrases: “It’s alright.”',
      },
    ],
  },
  {
    id: 'arirang_ko',
    title: 'Arirang (Mountain Pass Folk)',
    artist: 'Korean Folk Heritage',
    language: 'Korean',
    langCode: 'ko-KR',
    youtubeId: 'CvFH_6DNRCY',
    subtitle: 'Traditional Pentatonic Ballad · Soothing Phrases',
    phrases: [
      {
        id: 'ar_1',
        startSec: 12,
        endSec: 22,
        displayOriginal: '아리랑 아리랑 아라리요',
        target: 'Arirang arirang arariyo',
        translation: 'Dear hill pass, gentle refrain',
        tip: 'The cherished chorus sung across generations in peaceful gatherings.',
      },
      {
        id: 'ar_2',
        startSec: 23,
        endSec: 34,
        displayOriginal: '푸른 하늘에 별이 빛나요',
        target: 'Pureun haneure byeori bitnayo',
        translation: 'Stars shine brightly in the blue sky',
        tip: '“Haneul” means sky and “byeol” means star.',
      },
    ],
  },
  {
    id: 'vilniaus_rytas_lt',
    title: 'Vilniaus Rytas (Morning Light)',
    artist: 'Baltic Acoustic Strings',
    language: 'Lithuanian',
    langCode: 'lt-LT',
    youtubeId: 'AXG41t2bjRY',
    subtitle: 'Baltic Folk Melody · Crisp Baltic Vowels',
    phrases: [
      {
        id: 'vr_1',
        startSec: 15,
        endSec: 26,
        target: 'Labas rytas mielas drauge',
        translation: 'Good morning, dear friend',
        tip: '“Labas rytas” is the everyday warm Lithuanian good morning.',
      },
      {
        id: 'vr_2',
        startSec: 27,
        endSec: 38,
        target: 'Šilta arbata ant stalo garuoja',
        translation: 'Warm tea steams gently on the table',
        tip: '“Arbata” means tea — a comforting word across Baltic homes.',
      },
    ],
  },
  {
    id: 'jura_lt',
    title: 'Prie Baltijos Jūros',
    artist: 'Palanga Pine Trio',
    language: 'Lithuanian',
    langCode: 'lt-LT',
    youtubeId: 'AXG41t2bjRY',
    subtitle: 'Baltic Coast Acoustic · Pine & Sea Waves',
    phrases: [
      {
        id: 'pj_1',
        startSec: 16,
        endSec: 28,
        target: 'Bangos ramiai glosto krantą',
        translation: 'Waves gently caress the shore',
        tip: '“Bangos” means waves and “krantas” means shoreline.',
      },
      {
        id: 'pj_2',
        startSec: 29,
        endSec: 40,
        target: 'Kvepia pušys ir vasaros lietus',
        translation: 'Pine trees and summer rain fill the air',
        tip: '“Pušys” are pine trees and “lietus” means rain.',
      },
    ],
  },
  {
    id: 'sous_le_ciel_fr',
    title: 'Sous le ciel de Paris',
    artist: 'Yves Montand',
    language: 'French',
    langCode: 'fr-FR',
    youtubeId: 'pvgjEdnTgXA',
    subtitle: 'Accordion Waltz · Gentle Seine Walk',
    phrases: [
      {
        id: 'sc_1',
        startSec: 12,
        endSec: 22,
        target: 'Sous le ciel de Paris s envole une chanson',
        translation: 'Under the sky of Paris a song takes flight',
        tip: '“Ciel” means sky and “chanson” means song.',
      },
      {
        id: 'sc_2',
        startSec: 23,
        endSec: 34,
        target: 'Elle est née d aujourd hui dans le cœur d un garçon',
        translation: 'Born today inside the heart of a young dreamer',
        tip: '“Aujourd’hui” means today — keep the “zh” sound soft.',
      },
    ],
  },
  {
    id: 'l_italiano_it',
    title: 'Lasciatemi Cantare (Cozy Keys)',
    artist: 'Toto Cutugno',
    language: 'Italian',
    langCode: 'it-IT',
    youtubeId: '6jWsIpAbo-8',
    subtitle: 'Acoustic Milan Chorus · Warm Everyday Italian',
    phrases: [
      {
        id: 'li_1',
        startSec: 14,
        endSec: 25,
        target: 'Lasciatemi cantare con la chitarra in mano',
        translation: 'Let me sing with the guitar in my hand',
        tip: '“Chitarra” uses “ch” before “i” so it sounds like a crisp “k.”',
      },
      {
        id: 'li_2',
        startSec: 26,
        endSec: 36,
        target: 'Buongiorno Italia gli spaghetti al dente',
        translation: 'Good morning Italy, pasta cooked just right',
        tip: '“Buongiorno” greets the whole sunny morning.',
      },
    ],
  },
  {
    id: 'corcovado_pt',
    title: 'Corcovado (Quiet Nights)',
    artist: 'Astrud Gilberto & Stan Getz',
    language: 'Portuguese',
    langCode: 'pt-BR',
    youtubeId: 'KJzWGKGpjRg',
    subtitle: '1964 Whispering Jazz Bossa · Peaceful Night Verse',
    phrases: [
      {
        id: 'cv_1',
        startSec: 14,
        endSec: 24,
        target: 'Um cantinho um violão este amor uma canção',
        translation: 'A quiet corner, a guitar, this love, a song',
        tip: '“Cantinho” is the affectionate diminutive of “canto” (cozy little corner).',
      },
      {
        id: 'cv_2',
        startSec: 25,
        endSec: 35,
        target: 'Para fazer feliz a quem se ama',
        translation: 'To make happy the one we cherish',
        tip: '“Feliz” means happy — bright and clear.',
      },
    ],
  },
  {
    id: 'kikujiro_summer_ja',
    title: 'Natsu no Omoide (Summer Memory)',
    artist: 'Kyoto Acoustic Piano',
    language: 'Japanese',
    langCode: 'ja-JP',
    youtubeId: 'CvFH_6DNRCY',
    subtitle: 'Poetic Japanese Seasonal Verse · Calm Piano',
    phrases: [
      {
        id: 'no_1',
        startSec: 12,
        endSec: 22,
        displayOriginal: '夏が来れば思い出す',
        target: 'Natsu ga kureba omoidasu',
        translation: 'Whenever summer arrives, I remember',
        tip: '“Natsu” means summer and “omoidasu” means to recall fondly.',
      },
      {
        id: 'no_2',
        startSec: 23,
        endSec: 34,
        displayOriginal: 'はるかな尾瀬遠い空',
        target: 'Haruka na oze tooi sora',
        translation: 'Distant meadows beneath the far blue sky',
        tip: '“Tooi sora” means the distant sky.',
      },
    ],
  },
  {
    id: 'ojala_llueva_cafe_es',
    title: 'Ojalá Que Llueva Café',
    artist: 'Juan Luis Guerra',
    language: 'Spanish',
    langCode: 'es-DO',
    youtubeId: '1nA6f6vDxtg',
    subtitle: 'Poetic Caribbean Folk · Joyful Harvest Chorus',
    phrases: [
      {
        id: 'oj_1',
        startSec: 14,
        endSec: 24,
        target: 'Ojalá que llueva café en el campo',
        translation: 'May it rain warm coffee across the countryside',
        tip: '“Ojalá” means “may it happen / I hope warmly,” while “llueva” comes from “llover” (to rain).',
      },
      {
        id: 'oj_2',
        startSec: 25,
        endSec: 35,
        target: 'Que caiga un aguacero de yuca y té',
        translation: 'May a gentle shower of harvest and tea fall',
        tip: '“Campo” means countryside or green field.',
      },
    ],
  },
  {
    id: 'la_mer_fr',
    title: 'La Mer (Beyond the Sea)',
    artist: 'Charles Trenet',
    language: 'French',
    langCode: 'fr-FR',
    youtubeId: 'iv56J8kQrD0',
    subtitle: 'Sunlit Seaside Classic · French Swing',
    phrases: [
      {
        id: 'lm_1',
        startSec: 14,
        endSec: 24,
        target: 'La mer qu on voit danser le long des golfes clairs',
        translation: 'The sea we watch dancing along bright bays',
        tip: '“La mer” is the sea and “danser” means to dance.',
      },
      {
        id: 'lm_2',
        startSec: 25,
        endSec: 36,
        target: 'A des reflets d argent la mer',
        translation: 'Holds silver reflections on the water',
        tip: '“Argent” means silver here — picturing sunlight shimmering on waves.',
      },
    ],
  },
  {
    id: 'sto_lat_pl',
    title: 'W Zielonym Gaju (Polish Folk Morning)',
    artist: 'Kraków Acoustic Strings',
    language: 'Polish',
    langCode: 'pl-PL',
    youtubeId: 'Dx5qFachd3A',
    subtitle: 'Warm Polish Folk Phrase Practice · Acoustic',
    phrases: [
      {
        id: 'plk_1',
        startSec: 12,
        endSec: 22,
        target: 'Dzień dobry słońce świeci nad rzeką',
        translation: 'Good day, the sun is shining over the river',
        tip: '“Dzień dobry” means hello / good day in Polish, and “słońce” is the sun.',
      },
      {
        id: 'plk_2',
        startSec: 23,
        endSec: 34,
        target: 'Ciepła herbata pachnie cynamonem',
        translation: 'Warm tea smells of sweet cinnamon',
        tip: '“Ciepła herbata” means warm tea!',
      },
    ],
  },
  {
    id: 'kaffee_walzer_de',
    title: 'Morgenlicht (Vienna Coffee Waltz)',
    artist: 'Wiener Salon Strings',
    language: 'German',
    langCode: 'de-DE',
    youtubeId: 'CvFH_6DNRCY',
    subtitle: 'Viennese Piano Waltz · Everyday German Warmth',
    phrases: [
      {
        id: 'de_1',
        startSec: 12,
        endSec: 22,
        target: 'Guten Morgen kleiner Sonnenstrahl',
        translation: 'Good morning, little ray of sunshine',
        tip: '“Sonnenstrahl” joins “Sonne” (sun) + “Strahl” (beam) into one bright word.',
      },
      {
        id: 'de_2',
        startSec: 23,
        endSec: 34,
        target: 'Heute wird ein ruhiger schöner Tag',
        translation: 'Today will be a calm and lovely day',
        tip: '“Ruhiger” means peaceful and “Tag” means day.',
      },
    ],
  },
  {
    id: 'aegean_morning_el',
    title: 'Thalassa (Aegean Guitar Morning)',
    artist: 'Athens Acoustic Trio',
    language: 'Greek',
    langCode: 'el-GR',
    youtubeId: 'KJzWGKGpjRg',
    subtitle: 'Mediterranean Nylon Guitar · Romanized Greek',
    phrases: [
      {
        id: 'el_1',
        startSec: 14,
        endSec: 24,
        displayOriginal: 'Καλημέρα ήλιε μου ζεστέ',
        target: 'Kalimera ilie mou zeste',
        translation: 'Good morning, my warm sunshine',
        tip: '“Kalimera” means good morning across Greece and Cyprus.',
      },
      {
        id: 'el_2',
        startSec: 25,
        endSec: 35,
        displayOriginal: 'Η θάλασσα λάμπει απαλά',
        target: 'I thalassa lampei apala',
        translation: 'The sea shines softly',
        tip: '“Thalassa” is the classic Greek word for the sea.',
      },
    ],
  },
  {
    id: 'fika_vise_sv',
    title: 'Sommarvisa (Stockholm Morning Tea)',
    artist: 'Nordic Acoustic Quartet',
    language: 'Swedish',
    langCode: 'sv-SE',
    youtubeId: 'jfKfPfyJRdk',
    subtitle: 'Nordic Folk Melody · Cozy Fika Phrases',
    phrases: [
      {
        id: 'sv_1',
        startSec: 12,
        endSec: 22,
        target: 'En kopp varmt te vid fönstret',
        translation: 'A cup of warm tea by the window',
        tip: '“Varmt te” means warm tea and “fönstret” means the window.',
      },
      {
        id: 'sv_2',
        startSec: 23,
        endSec: 34,
        target: 'Solen lyser över lugna gator',
        translation: 'The sun shines over peaceful streets',
        tip: '“Lugna” means calm and unhurried.',
      },
    ],
  },
  {
    id: 'sareri_ko_2',
    title: 'Jeonju Rainy Café',
    artist: 'Hanok Piano Collective',
    language: 'Korean',
    langCode: 'ko-KR',
    youtubeId: 'Dx5qFachd3A',
    subtitle: 'Soft Acoustic Rain & Keys · Romanized Korean',
    phrases: [
      {
        id: 'jk_1',
        startSec: 10,
        endSec: 20,
        displayOriginal: '창밖에 조용히 비가 내려요',
        target: 'Changbakke joyonghi biga naeryeoyo',
        translation: 'Rain falls quietly outside the window',
        tip: '“Joyonghi” means quietly and “bi” means rain.',
      },
      {
        id: 'jk_2',
        startSec: 21,
        endSec: 32,
        displayOriginal: '따뜻한 차 한 잔 마셔요',
        target: 'Ttatteuthan cha han jan masyeoyo',
        translation: 'Let us enjoy a warm cup of tea',
        tip: '“Cha” means tea and “han jan” means one cup.',
      },
    ],
  },
  {
    id: 'sakura_lofi_ja',
    title: 'Haru no Komorebi (Sunlight Through Leaves)',
    artist: 'Kamakura Lo-Fi Collective',
    language: 'Japanese',
    langCode: 'ja-JP',
    youtubeId: 'jfKfPfyJRdk',
    subtitle: 'Cozy Kamakura Afternoon · Romaji Practice',
    phrases: [
      {
        id: 'hk_1',
        startSec: 12,
        endSec: 22,
        displayOriginal: '木漏れ日が机に届く',
        target: 'Komorebi ga tsukue ni todoku',
        translation: 'Sunlight filtering through leaves reaches the desk',
        tip: '“Komorebi” is the beloved Japanese word for sunbeams between tree leaves.',
      },
      {
        id: 'hk_2',
        startSec: 23,
        endSec: 33,
        displayOriginal: '温かいお茶でひと休み',
        target: 'Atatakai ocha de hitoyasumi',
        translation: 'Take a short rest with warm green tea',
        tip: '“Hitoyasumi” means a gentle little breather.',
      },
    ],
  },
  {
    id: 'santo_domingo_es',
    title: 'La Bamba (Veracruz Sunshine)',
    artist: 'Son Jarocho Ensemble',
    language: 'Spanish',
    langCode: 'es-MX',
    youtubeId: '1nA6f6vDxtg',
    subtitle: 'Upbeat Acoustic Folk · Pure Joy & Rhythm',
    phrases: [
      {
        id: 'lb_1',
        startSec: 14,
        endSec: 24,
        target: 'Para bailar la bamba se necesita una poca de gracia',
        translation: 'To dance La Bamba one needs a little touch of grace',
        tip: '“Gracia” shares roots with “grace” and “gracias.”',
      },
      {
        id: 'lb_2',
        startSec: 25,
        endSec: 35,
        target: 'Y arriba y arriba por ti seré',
        translation: 'Upward and onward, for you I will be there',
        tip: '“Arriba” means upward — bright and cheering!',
      },
    ],
  },
  {
    id: 'como_te_extras_es',
    title: 'Quizás, Quizás, Quizás',
    artist: 'Osvaldo Farrés',
    language: 'Spanish',
    langCode: 'es-ES',
    youtubeId: 'kijpcUv-b8M',
    subtitle: '1947 Havana Bolero · Smooth Conversational Spanish',
    phrases: [
      {
        id: 'qz_1',
        startSec: 12,
        endSec: 22,
        target: 'Siempre que te pregunto que cuándo cómo y dónde',
        translation: 'Whenever I ask you when, how, and where',
        tip: 'Notice three handy question words in one line: cuándo, cómo, dónde.',
      },
      {
        id: 'qz_2',
        startSec: 23,
        endSec: 34,
        target: 'Tú siempre me respondes quizás quizás quizás',
        translation: 'You always answer me perhaps, perhaps, perhaps',
        tip: '“Quizás” means “maybe / perhaps.”',
      },
    ],
  },
  {
    id: 'bella_ciao_it',
    title: 'Nel Sole di Roma',
    artist: 'Trastevere Guitar Duo',
    language: 'Italian',
    langCode: 'it-IT',
    youtubeId: 'd_mLFHLSULw',
    subtitle: 'Afternoon Espresso Terrace · Warm Italian',
    phrases: [
      {
        id: 'ns_1',
        startSec: 14,
        endSec: 24,
        target: 'Prendiamo un caffè sotto il sole calmo',
        translation: 'Let us have a coffee under the calm sunshine',
        tip: '“Prendiamo” means “let’s grab / let’s have” when inviting a friend.',
      },
      {
        id: 'ns_2',
        startSec: 25,
        endSec: 35,
        target: 'La musica suona piano nella piazza',
        translation: 'Music plays softly across the square',
        tip: 'In Italian, “piano” literally means “softly / gently”!',
      },
    ],
  },
  {
    id: 'lisboa_antiga_pt',
    title: 'Manhã de Carnaval (Black Orpheus)',
    artist: 'Luiz Bonfá',
    language: 'Portuguese',
    langCode: 'pt-BR',
    youtubeId: 'KJzWGKGpjRg',
    subtitle: 'Golden Sunrise Guitar · Lyrical Portuguese',
    phrases: [
      {
        id: 'mc_1',
        startSec: 14,
        endSec: 24,
        target: 'Manhã tão bonita manhã de um dia feliz que chegou',
        translation: 'Morning, so beautiful morning of a happy day that arrived',
        tip: '“Manhã” means morning and “bonita” means lovely.',
      },
      {
        id: 'mc_2',
        startSec: 25,
        endSec: 35,
        target: 'No céu o sol despertou cantando uma nova canção',
        translation: 'In the sky the sun awoke singing a brand new song',
        tip: '“Despertou” means awakened smoothly.',
      },
    ],
  },
  {
    id: 'sympathique_fr',
    title: 'Je Veux (Café Terrace Swing)',
    artist: 'Montmartre Acoustic Jazz',
    language: 'French',
    langCode: 'fr-FR',
    youtubeId: 'pvgjEdnTgXA',
    subtitle: 'Cheerful Gypsy Jazz · Everyday Joy French',
    phrases: [
      {
        id: 'jv_1',
        startSec: 12,
        endSec: 22,
        target: 'Je veux de la joie de la bonne humeur',
        translation: 'I want joy and good spirits today',
        tip: '“Bonne humeur” means a sunny, cheerful mood.',
      },
      {
        id: 'jv_2',
        startSec: 23,
        endSec: 34,
        target: 'Allons ensemble découvrir notre liberté',
        translation: 'Let us go together to discover our freedom',
        tip: '“Ensemble” means together — one of the warmest French words.',
      },
    ],
  },
  {
    id: 'trakai_lake_lt',
    title: 'Trakų Ežero Tyla (Lake Silence)',
    artist: 'Dzūkija Folk Harp',
    language: 'Lithuanian',
    langCode: 'lt-LT',
    youtubeId: 'AXG41t2bjRY',
    subtitle: 'Peaceful Lake Breeze · Lithuanian Practice',
    phrases: [
      {
        id: 'te_1',
        startSec: 16,
        endSec: 26,
        target: 'Vanduo spindi auksinėje vakaro šviesoje',
        translation: 'The water sparkles in golden evening light',
        tip: '“Šviesa” means light and “vakaras” means evening.',
      },
      {
        id: 'te_2',
        startSec: 27,
        endSec: 38,
        target: 'Ačiū už šią ramią dieną',
        translation: 'Thank you for this peaceful day',
        tip: '“Ačiū” (ah-choo!) is the warm everyday Lithuanian word for thank you.',
      },
    ],
  },
];

export const DAILY_LYRIC_MYSTERIES: DailyLyricMystery[] = [
  {
    id: 'mystery_es',
    youtubeId: '1nA6f6vDxtg',
    startSec: 33,
    language: 'Spanish',
    songTitle: 'Canción del Mariachi',
    promptLine: 'Toco mi _____ con el corazón',
    missingWord: 'guitarra',
    translation: 'I play my _____ with my heart',
    hint: 'A 6-string wooden instrument (8 letters, starts with G).',
  },
  {
    id: 'mystery_fr',
    youtubeId: 'iv56J8kQrD0',
    startSec: 46,
    language: 'French',
    songTitle: 'La Vie en Rose',
    promptLine: 'Je vois la vie en _____',
    missingWord: 'rose',
    translation: 'I see life in _____ (pink / rose)',
    hint: 'A flower and a soft blush color (4 letters).',
  },
  {
    id: 'mystery_it',
    youtubeId: '6jWsIpAbo-8',
    startSec: 48,
    language: 'Italian',
    songTitle: 'Volare',
    promptLine: '_____ oh oh, cantare oh oh',
    missingWord: 'volare',
    translation: 'To _____, to sing',
    hint: 'The famous Italian word meaning “to fly” (6 letters).',
  },
  {
    id: 'mystery_ja',
    youtubeId: 'C35DrtPlUbc',
    startSec: 38,
    language: 'Japanese',
    songTitle: 'Ue o Muite Arukō',
    promptLine: 'Omoidasu _____ no hi',
    missingWord: 'haru',
    translation: 'Remembering a _____ day (the season of cherry blossoms)',
    hint: 'Japanese word for the spring season (4 letters).',
  },
  {
    id: 'mystery_lt',
    youtubeId: 'AXG41t2bjRY',
    startSec: 50,
    language: 'Lithuanian',
    songTitle: 'Paukščiai',
    promptLine: 'Širdis džiaugiasi šilta _____',
    missingWord: 'saule',
    translation: 'The heart rejoices in the warm _____',
    hint: 'Lithuanian word for the sun (5 letters, starts with S).',
  },
  {
    id: 'mystery_pt_ipanema',
    youtubeId: 'KJzWGKGpjRg',
    startSec: 18,
    language: 'Portuguese',
    songTitle: 'Garota de Ipanema',
    promptLine: 'Olha que coisa mais _____',
    missingWord: 'linda',
    translation: 'Look at the loveliest (most _____) sight',
    hint: 'Portuguese word meaning lovely or pretty (5 letters, starts with L).',
  },
  {
    id: 'mystery_es_besame',
    youtubeId: 'kijpcUv-b8M',
    startSec: 22,
    language: 'Spanish',
    songTitle: 'Bésame Mucho',
    promptLine: 'Como si fuera esta _____ la última vez',
    missingWord: 'noche',
    translation: 'As if this _____ were the very last time',
    hint: 'Spanish word for night (5 letters, starts with N).',
  },
  {
    id: 'mystery_it_sole',
    youtubeId: 'd_mLFHLSULw',
    startSec: 14,
    language: 'Italian',
    songTitle: 'O Sole Mio',
    promptLine: 'Che bella cosa na jurnata e _____',
    missingWord: 'sole',
    translation: 'What a lovely thing is a day of _____',
    hint: 'Italian word for sun (4 letters).',
  },
  {
    id: 'mystery_es_cielito',
    youtubeId: '1nA6f6vDxtg',
    startSec: 12,
    language: 'Spanish',
    songTitle: 'Cielito Lindo',
    promptLine: 'Ay ay ay ay, _____ y no llores',
    missingWord: 'canta',
    translation: '_____, and do not cry',
    hint: 'Spanish command meaning “sing!” (5 letters, starts with C).',
  },
  {
    id: 'mystery_fr_champs',
    youtubeId: 'pvgjEdnTgXA',
    startSec: 21,
    language: 'French',
    songTitle: 'Les Champs-Élysées',
    promptLine: 'Au _____, sous la pluie, à midi ou à minuit',
    missingWord: 'soleil',
    translation: 'In the _____, under the rain, at noon or at midnight',
    hint: 'French word for the sun (6 letters, starts with S).',
  },
  {
    id: 'mystery_pt_aguas',
    youtubeId: 'KJzWGKGpjRg',
    startSec: 23,
    language: 'Portuguese',
    songTitle: 'Águas de Março',
    promptLine: 'É a promessa de _____ no teu coração',
    missingWord: 'vida',
    translation: 'It is the promise of _____ in your heart',
    hint: 'Portuguese word for life (4 letters, starts with V).',
  },
  {
    id: 'mystery_ja_shima',
    youtubeId: 'C35DrtPlUbc',
    startSec: 15,
    language: 'Japanese',
    songTitle: 'Shima Uta',
    promptLine: 'Shima uta yo, _____ ni nori',
    missingWord: 'kaze',
    translation: 'O island song, ride upon the _____',
    hint: 'Japanese word for wind (4 letters, starts with K).',
  },
  {
    id: 'mystery_lt_miskas',
    youtubeId: 'AXG41t2bjRY',
    startSec: 18,
    language: 'Lithuanian',
    songTitle: 'Laisvė (Žibuoklės)',
    promptLine: 'Aš matau žalią _____ ryte',
    missingWord: 'miska',
    translation: 'I see the green _____ in the morning',
    hint: 'Lithuanian word for forest (5 letters without accents: miska).',
  },
  {
    id: 'mystery_it_azzurro',
    youtubeId: 'd_mLFHLSULw',
    startSec: 25,
    language: 'Italian',
    songTitle: 'Azzurro',
    promptLine: 'E cerco un po di te nel _____ chiaro',
    missingWord: 'cielo',
    translation: 'And I look for a hint of you in the clear _____',
    hint: 'Italian word for sky (5 letters, starts with C).',
  },
  {
    id: 'mystery_fr_regrette',
    youtubeId: 'iv56J8kQrD0',
    startSec: 29,
    language: 'French',
    songTitle: 'Non, je ne regrette rien',
    promptLine: 'Car ma _____, car mes joies commencent avec toi',
    missingWord: 'vie',
    translation: 'For my _____, for my joys begin with you',
    hint: 'French word for life (3 letters, starts with V).',
  },
  {
    id: 'mystery_es_guantanamera',
    youtubeId: '1nA6f6vDxtg',
    startSec: 25,
    language: 'Spanish',
    songTitle: 'Guantanamera',
    promptLine: 'De donde crece la _____',
    missingWord: 'palma',
    translation: 'From where the _____ tree grows',
    hint: 'Tropical tree found on sunny coastlines (5 letters).',
  },
  {
    id: 'mystery_pt_saudade',
    youtubeId: 'KJzWGKGpjRg',
    startSec: 14,
    language: 'Portuguese',
    songTitle: 'Chega de Saudade',
    promptLine: 'Vai minha _____ e diz a ela',
    missingWord: 'tristeza',
    translation: 'Go away my _____ and tell her',
    hint: 'Portuguese word for sadness (8 letters, starts with T).',
  },
  {
    id: 'mystery_ja_door',
    youtubeId: 'C35DrtPlUbc',
    startSec: 18,
    language: 'Japanese',
    songTitle: 'Mayonaka no Door',
    promptLine: 'Mayonaka no _____ o tataki',
    missingWord: 'doa',
    translation: 'Knocking on the midnight _____',
    hint: 'Japanese loanword for door (3 letters).',
  },
  {
    id: 'mystery_ko_bomnal',
    youtubeId: 'jfKfPfyJRdk',
    startSec: 10,
    language: 'Korean',
    songTitle: 'Bomnal (Spring Day)',
    promptLine: 'Ttatteuthan _____ dasi wayo',
    missingWord: 'bomnari',
    translation: 'A warm _____ is coming again',
    hint: 'Romanized Korean for “spring day” + subject marker (7 letters, starts with B).',
  },
  {
    id: 'mystery_ko_arirang',
    youtubeId: 'CvFH_6DNRCY',
    startSec: 23,
    language: 'Korean',
    songTitle: 'Arirang Folk Refrain',
    promptLine: 'Pureun haneure _____ bitnayo',
    missingWord: 'byeori',
    translation: '_____ shine brightly in the blue sky',
    hint: 'Romanized Korean for “stars” + subject marker (6 letters, starts with B).',
  },
  {
    id: 'mystery_lt_rytas',
    youtubeId: 'AXG41t2bjRY',
    startSec: 15,
    language: 'Lithuanian',
    songTitle: 'Vilniaus Rytas',
    promptLine: 'Šilta _____ ant stalo garuoja',
    missingWord: 'arbata',
    translation: 'Warm _____ steams gently on the table',
    hint: 'Lithuanian word for tea (6 letters, starts with A).',
  },
  {
    id: 'mystery_lt_jura',
    youtubeId: 'AXG41t2bjRY',
    startSec: 29,
    language: 'Lithuanian',
    songTitle: 'Prie Baltijos Jūros',
    promptLine: 'Kvepia pušys ir vasaros _____',
    missingWord: 'lietus',
    translation: 'Pine trees and summer _____ fill the air',
    hint: 'Lithuanian word for rain (6 letters, starts with L).',
  },
  {
    id: 'mystery_fr_paris',
    youtubeId: 'pvgjEdnTgXA',
    startSec: 12,
    language: 'French',
    songTitle: 'Sous le ciel de Paris',
    promptLine: 'Sous le _____ de Paris s’envole une chanson',
    missingWord: 'ciel',
    translation: 'Under the _____ of Paris a song takes flight',
    hint: 'French word for sky (4 letters, starts with C).',
  },
  {
    id: 'mystery_it_cantare',
    youtubeId: '6jWsIpAbo-8',
    startSec: 14,
    language: 'Italian',
    songTitle: 'Lasciatemi Cantare',
    promptLine: 'Lasciatemi _____ con la chitarra in mano',
    missingWord: 'cantare',
    translation: 'Let me _____ with the guitar in my hand',
    hint: 'Italian verb meaning “to sing” (7 letters).',
  },
  {
    id: 'mystery_pt_corcovado',
    youtubeId: 'KJzWGKGpjRg',
    startSec: 25,
    language: 'Portuguese',
    songTitle: 'Corcovado',
    promptLine: 'Para fazer _____ a quem se ama',
    missingWord: 'feliz',
    translation: 'To make _____ the one we cherish',
    hint: 'Portuguese word for happy (5 letters, starts with F).',
  },
  {
    id: 'mystery_es_cafe',
    youtubeId: '1nA6f6vDxtg',
    startSec: 14,
    language: 'Spanish',
    songTitle: 'Ojalá Que Llueva Café',
    promptLine: 'Ojalá que llueva _____ en el campo',
    missingWord: 'cafe',
    translation: 'May it rain warm _____ across the countryside',
    hint: 'Morning roasted drink enjoyed around the world (4 letters).',
  },
  {
    id: 'mystery_fr_mer',
    youtubeId: 'iv56J8kQrD0',
    startSec: 14,
    language: 'French',
    songTitle: 'La Mer',
    promptLine: 'La _____ qu’on voit danser le long des golfes clairs',
    missingWord: 'mer',
    translation: 'The _____ we watch dancing along bright bays',
    hint: 'French word for the sea (3 letters, starts with M).',
  },
  {
    id: 'mystery_pl_gaj',
    youtubeId: 'Dx5qFachd3A',
    startSec: 12,
    language: 'Polish',
    songTitle: 'W Zielonym Gaju',
    promptLine: 'Dzień _____, słońce świeci nad rzeką',
    missingWord: 'dobry',
    translation: '_____ day, the sun shines over the river',
    hint: 'Polish word for “good” (5 letters, starts with D).',
  },
  {
    id: 'mystery_de_morgen',
    youtubeId: 'CvFH_6DNRCY',
    startSec: 12,
    language: 'German',
    songTitle: 'Morgenlicht',
    promptLine: 'Guten _____ kleiner Sonnenstrahl',
    missingWord: 'morgen',
    translation: 'Good _____ little ray of sunshine',
    hint: 'German word for morning (6 letters, starts with M).',
  },
  {
    id: 'mystery_el_thalassa',
    youtubeId: 'KJzWGKGpjRg',
    startSec: 14,
    language: 'Greek',
    songTitle: 'Thalassa Morning',
    promptLine: '_____ ilie mou zeste',
    missingWord: 'kalimera',
    translation: '_____ my warm sunshine',
    hint: 'Classic Greek greeting meaning “good morning” (8 letters).',
  },
  {
    id: 'mystery_sv_fika',
    youtubeId: 'jfKfPfyJRdk',
    startSec: 12,
    language: 'Swedish',
    songTitle: 'Sommarvisa',
    promptLine: 'En kopp varmt _____ vid fönstret',
    missingWord: 'te',
    translation: 'A cup of warm _____ by the window',
    hint: 'Swedish word for steeped leaf tea (2 letters).',
  },
  {
    id: 'mystery_lt_trakai',
    youtubeId: 'AXG41t2bjRY',
    startSec: 27,
    language: 'Lithuanian',
    songTitle: 'Trakų Ežero Tyla',
    promptLine: '_____ už šią ramią dieną',
    missingWord: 'aciu',
    translation: '_____ for this peaceful day',
    hint: 'Lithuanian word for “thank you” (4 letters without accents: aciu).',
  },
];

export const DAILY_COZY_RIDDLES: DailyCozyRiddle[] = [
  {
    id: 'riddle_kettle',
    category: 'Morning Kitchen',
    clue: 'I sing without a mouth whenever water gets warm enough to pour over your tea leaves.',
    hint: 'Whistles on the stovetop.',
    hints: [
      'A quiet silver or enamel chorus only rises once steam gathers inside me.',
      'You fill me at the sink and set me on a morning burner before steeping tea.',
      'Six letters starting with K — your teapot’s faithful stovetop partner.',
    ],
    answer: 'kettle',
    letterCount: 6,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_blanket',
    category: 'Rainy Evening',
    clue: 'You drape me over your shoulders on cold mornings, yet I never take off a coat of my own.',
    hint: 'Soft, woven, and folds at the foot of a sofa.',
    hints: [
      'I hold yesterday’s warmth neatly folded until dusk returns.',
      'You pull me up to your chin on the sofa while reading or watching rain.',
      'Seven letters starting with B — woven wool, cotton, or fleece.',
    ],
    answer: 'blanket',
    letterCount: 7,
    unlockKind: 'video',
  },
  {
    id: 'riddle_candle',
    category: 'Evening Glow',
    clue: 'My height shrinks slowly as I work, yet I fill the whole room with warm golden light.',
    hint: 'Made of wax with a tiny wick.',
    hints: [
      'My quiet crown dances slightly whenever a breeze passes by.',
      'Light me with a match beside the bathtub or evening bookstack.',
      'Six letters starting with C — beeswax or soy holding a gentle flame.',
    ],
    answer: 'candle',
    letterCount: 6,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_otter',
    category: 'Animal Kindness',
    clue: 'I float on my back in the sea and hold my friend’s paw so neither of us drifts away in our sleep.',
    hint: 'Playful marine mammal (5 letters).',
    hints: [
      'I carry a favorite pocket stone under my arm while diving in kelp forests.',
      'I nap gently on ocean waves holding paws with my family.',
      'Five letters starting with O — one of the ocean’s kindest swimmers.',
    ],
    answer: 'otter',
    letterCount: 5,
    unlockKind: 'video',
  },
  {
    id: 'riddle_honey',
    category: 'Pantry Treasure',
    clue: 'Bees spend all summer gathering flowers to make this golden sweetness for your oat cookies.',
    hint: 'Drizzled on warm toast or stirred into chamomile tea.',
    hints: [
      'Amber sunlight bottled by clover and wildflowers long before autumn.',
      'Stir one spoonful into hot lemon tea or drizzle over warm buttered toast.',
      'Five letters starting with H — sweet golden gift from the hive.',
    ],
    answer: 'honey',
    letterCount: 5,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_lantern',
    category: 'Porch Light',
    clue: 'I wear a glass coat around a warm ember and guide late travelers home along garden paths.',
    hint: 'Held by a handle at twilight (7 letters).',
    hints: [
      'Raindrops bounce off my roof while my tiny flame stays calm inside.',
      'You hang me on a porch hook or carry me across a dark yard.',
      'Seven letters starting with L — an old-fashioned portable light.',
    ],
    answer: 'lantern',
    letterCount: 7,
    unlockKind: 'video',
  },
  {
    id: 'riddle_scarf',
    category: 'Winter Comfort',
    clue: 'I have no arms of my own, yet I wrap my knitted length warmly around your neck every winter.',
    hint: 'Worn with mittens and coats (5 letters).',
    hints: [
      'Grandmothers often knit me in cheerful stripes for chilly walks.',
      'Loop me twice before stepping into crisp autumn wind.',
      'Five letters starting with S — soft winter neckwear.',
    ],
    answer: 'scarf',
    letterCount: 5,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_library',
    category: 'Quiet Sanctuary',
    clue: 'I hold thousands of worlds under one quiet roof, yet my only fee for borrowing them is a gentle return.',
    hint: 'Filled with silent shelves and reading tables (7 letters).',
    hints: [
      'People whisper softly inside my aisles while flipping crisp paper pages.',
      'You only need a small card to take stories home for weeks.',
      'Seven letters starting with L — every town’s quiet treasure house.',
    ],
    answer: 'library',
    letterCount: 7,
    unlockKind: 'video',
  },
  {
    id: 'riddle_acorn',
    category: 'Forest Seed',
    clue: 'I wear a bumpy little beret in autumn and carry an entire oak forest inside my pocket-sized shell.',
    hint: 'Squirrels bury me under leaves (5 letters).',
    hints: [
      'I drop softly onto moss paths beneath giant oak branches in October.',
      'Woodland squirrels tuck me away for winter snacks.',
      'Five letters starting with A — tiny seed of a mighty oak.',
    ],
    answer: 'acorn',
    letterCount: 5,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_vinyl',
    category: 'Cozy Music',
    clue: 'I spin silently in black circles until a tiny diamond needle reads my grooves into warm jazz.',
    hint: 'Spins on a turntable (5 letters).',
    hints: [
      'My paper sleeve displays classic album art beside old wooden shelves.',
      'Listen closely and you hear a gentle warm crackle before track one.',
      'Five letters starting with V — classic analog record.',
    ],
    answer: 'vinyl',
    letterCount: 5,
    unlockKind: 'video',
  },
  {
    id: 'riddle_bakery',
    category: 'Morning Walk',
    clue: 'Before sunrise my ovens already glow so the whole street wakes up smelling warm yeast and cinnamon.',
    hint: 'Where loaves and croissants cool on racks (6 letters).',
    hints: [
      'Paper bags crinkle over my counter before eight in the morning.',
      'Step inside for warm sourdough, brioche, or honey buns.',
      'Six letters starting with B — neighborhood bread shop.',
    ],
    answer: 'bakery',
    letterCount: 6,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_robin',
    category: 'Garden Visitor',
    clue: 'I wear a warm terracotta-red vest and hop across damp lawns listening for morning raindrops.',
    hint: 'Cheerful spring songbird (5 letters).',
    hints: [
      'I sing from garden fenceposts right after April showers.',
      'Look for my bright red-orange breast beside garden spades.',
      'Five letters starting with R — beloved backyard bird.',
    ],
    answer: 'robin',
    letterCount: 5,
    unlockKind: 'video',
  },
  {
    id: 'riddle_compass',
    category: 'Wayfinder',
    clue: 'Turn me in any direction inside your pocket and my shivering arrow still remembers which way is north.',
    hint: 'Pocket navigation tool (7 letters).',
    hints: [
      'Hikers and sailors trust my quiet magnetic needle through fog.',
      'My face marks N, E, S, and W behind clear round glass.',
      'Seven letters starting with C — helps lost wanderers find home.',
    ],
    answer: 'compass',
    letterCount: 7,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_pillow',
    category: 'Cloud Rest',
    clue: 'I lose my shape whenever you sigh onto me after a long day, only to fluff right back for dreams.',
    hint: 'Rests at the head of your bed (6 letters).',
    hints: [
      'Cats knead me gently before curling up in afternoon sunbeams.',
      'Flip me to the cool cotton side on warm summer nights.',
      'Six letters starting with P — soft feather or cotton cushion.',
    ],
    answer: 'pillow',
    letterCount: 6,
    unlockKind: 'video',
  },
  {
    id: 'riddle_cinnamon',
    category: 'Warm Spice',
    clue: 'I begin as curled golden tree bark, yet dusted over apples or cocoa I taste like an autumn fireplace.',
    hint: 'Swirled inside warm breakfast rolls (8 letters).',
    hints: [
      'You find me either rolled into fragrant sticks or ground to reddish powder.',
      'Latte foam and oatmeal both feel twice as cozy with a sprinkle of me.',
      'Eight letters starting with C — classic sweet bakery spice.',
    ],
    answer: 'cinnamon',
    letterCount: 8,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_rainbow',
    category: 'After the Storm',
    clue: 'You cannot touch my painted bridge in the sky, yet sunlight and raindrops build me right after storms.',
    hint: 'Seven colorful arcs across the clouds (7 letters).',
    hints: [
      'I appear only when the sun peeks out while mist still lingers.',
      'Red, orange, yellow, green, blue, indigo, and violet arch softly overhead.',
      'Seven letters starting with R — bright promise after rain.',
    ],
    answer: 'rainbow',
    letterCount: 7,
    unlockKind: 'video',
  },
  {
    id: 'riddle_teacup',
    category: 'Afternoon Pause',
    clue: 'My porcelain walls grow warm only when filled, and I hold one small ear so your fingers stay comfortable.',
    hint: 'Rests on a matching saucer (6 letters).',
    hints: [
      'Peppermint, chamomile, or Earl Grey swirl cleanly inside me.',
      'Hold my curved handle slowly while staring out a rainy window.',
      'Six letters starting with T — cozy ceramic vessel.',
    ],
    answer: 'teacup',
    letterCount: 6,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_firefly',
    category: 'Summer Dusk',
    clue: 'I need no batteries or matches to carry a soft green-gold lantern across warm July meadows at dusk.',
    hint: 'Glowing evening beetle (7 letters).',
    hints: [
      'Children chase my gentle blinking flashes across twilight lawns.',
      'I blink polite signals to neighbors above tall summer grass.',
      'Seven letters starting with F — also called a lightning bug.',
    ],
    answer: 'firefly',
    letterCount: 7,
    unlockKind: 'video',
  },
  {
    id: 'riddle_muffin',
    category: 'Bakery Warmth',
    clue: 'I rise into a golden dome inside a ruffled paper skirt, speckled warmly with wild blueberries.',
    hint: 'Morning baked treat (6 letters).',
    hints: [
      'Split me warm from the tin with a pat of salted butter.',
      'Blueberry, banana-nut, and lemon poppyseed are my favorite outfits.',
      'Six letters starting with M — cozy cousin of the cupcake without frosting.',
    ],
    answer: 'muffin',
    letterCount: 6,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_penguin',
    category: 'Tuxedo Swimmer',
    clue: 'I wear a neat black-and-white coat everywhere, waddle on snowy beaches, and fly effortlessly underwater.',
    hint: 'Flightless Antarctic seabird (7 letters).',
    hints: [
      'We huddle tightly in winter storms, taking polite turns on the warm inside.',
      'Some species gift smooth pebbles to propose building a nest together.',
      'Seven letters starting with P — tuxedoed ocean swimmer.',
    ],
    answer: 'penguin',
    letterCount: 7,
    unlockKind: 'video',
  },
  {
    id: 'riddle_postcard',
    category: 'Travel Memory',
    clue: 'I wear no envelope, carry a sunny stamp in one corner, and cross oceans holding five kind sentences.',
    hint: 'Mailed home from trips (8 letters).',
    hints: [
      'Front shows mountains, cats, or coastal trams; back leaves space for ink.',
      'Friends pin me onto corkboards and refrigerators for years.',
      'Eight letters starting with P — stamped rectangular greeting.',
    ],
    answer: 'postcard',
    letterCount: 8,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_umbrella',
    category: 'April Walk',
    clue: 'I sleep folded thinly beside the front door until grey clouds open, then bloom into a dry roof above you.',
    hint: 'Carries a curved handle for wet streets (8 letters).',
    hints: [
      'Rain drums gently on my stretched canopy while your coat stays dry.',
      'Shake me gently on the porch before tucking me back in the stand.',
      'Eight letters starting with U — rainy-day canopy.',
    ],
    answer: 'umbrella',
    letterCount: 8,
    unlockKind: 'video',
  },
  {
    id: 'riddle_maple',
    category: 'Sweet Canopy',
    clue: 'My crimson leaves spin down like tiny helicopters in autumn, and my winter sap sweetens Sunday pancakes.',
    hint: 'Tree famous for golden syrup (5 letters).',
    hints: [
      'Five-pointed leaves turn fiery amber and scarlet each October.',
      'Pour my warm amber syrup generously over waffles or oatmeal.',
      'Five letters starting with M — beloved autumn shade tree.',
    ],
    answer: 'maple',
    letterCount: 5,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_koala',
    category: 'Tree Napper',
    clue: 'I spend nearly twenty peaceful hours curled in eucalyptus branches, mistaking clouds for gentle blankets.',
    hint: 'Silver-furred Australian marsupial (5 letters).',
    hints: [
      'My dark velvety nose helps me sniff the tastiest gum leaves.',
      'I carry joeys safely on my back once they outgrow the pouch.',
      'Five letters starting with K — sleepy eucalyptus climber.',
    ],
    answer: 'koala',
    letterCount: 5,
    unlockKind: 'video',
  },
  {
    id: 'riddle_biscuit',
    category: 'Tea Pairing',
    clue: 'I bake flaky and golden in twelve minutes—dunk me gently into warm tea or split me for strawberry jam.',
    hint: 'Crisp baked shortbread or scone treat (7 letters).',
    hints: [
      'Ted Lasso famously carries pink boxes filled with buttery squares of me.',
      'Butter, flour, sugar, and patience make me crumble softly on the tongue.',
      'Seven letters starting with B — beloved teatime crunch.',
    ],
    answer: 'biscuit',
    letterCount: 7,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_bookmark',
    category: 'Reader Friend',
    clue: 'Though I never read a single chapter myself, I patiently save your exact page whenever sleepiness arrives.',
    hint: 'Slim ribbon or card tucked inside novels (8 letters).',
    hints: [
      'Pressed dried flowers or museum tickets often moonlight as me.',
      'Never fold a dog-ear corner when I am resting on the nightstand!',
      'Eight letters starting with B — every novel’s faithful ribbon.',
    ],
    answer: 'bookmark',
    letterCount: 8,
    unlockKind: 'video',
  },
  {
    id: 'riddle_meadow',
    category: 'Spring Breeze',
    clue: 'I wear clover, daisies, and buzzing bees like an unmown quilt stretching softly beneath open sky.',
    hint: 'Grassy wildflower field (6 letters).',
    hints: [
      'Picnic blankets unfold neatly across my warm afternoon grass.',
      'Butterflies drift lazily above my tall swaying stalks.',
      'Six letters starting with M — peaceful sunlit field.',
    ],
    answer: 'meadow',
    letterCount: 6,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_alpaca',
    category: 'Mountain Wool',
    clue: 'I graze high Andes pastures with big curious eyes, humming softly to my herd while growing cloud-soft fleece.',
    hint: 'Gentle woolly cousin of the llama (6 letters).',
    hints: [
      'Farmers prize my warm, hypoallergenic wool for winter sweaters.',
      'Soft humming sounds let our herd know everyone feels safe.',
      'Six letters starting with A — fluffy mountain grazer.',
    ],
    answer: 'alpaca',
    letterCount: 6,
    unlockKind: 'video',
  },
  {
    id: 'riddle_vanilla',
    category: 'Bakery Aroma',
    clue: 'I begin as a fragrant orchid bean, yet one drop of me turns warm milk, cookies, and berries unforgettable.',
    hint: 'Classic creamy ice-cream flavor (7 letters).',
    hints: [
      'Tiny dark flecks from my pod dot the creamiest custards.',
      'Cookies smell twice as comforting the moment my extract hits warm butter.',
      'Seven letters starting with V — world’s gentlest sweet aroma.',
    ],
    answer: 'vanilla',
    letterCount: 7,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_hedgehog',
    category: 'Garden Rustle',
    clue: 'I wear thousands of tiny quills like a bristly coat, yet I snuffle kindly through garden leaves looking for snails.',
    hint: 'Small spiky nocturnal mammal (8 letters).',
    hints: [
      'When startled at dusk I curl cleanly into a round little ball.',
      'Neighborhood gardens leave tiny water dishes out for my summer walks.',
      'Eight letters starting with H — shy twig-pile explorer.',
    ],
    answer: 'hedgehog',
    letterCount: 8,
    unlockKind: 'video',
  },
  {
    id: 'riddle_sweater',
    category: 'Autumn Wardrobe',
    clue: 'My stitches weave together yarn and warmth so crisp October mornings feel like walking inside a hug.',
    hint: 'Cozy knitted pullover (7 letters).',
    hints: [
      'Oversized sleeves pull neatly past chilly fingertips.',
      'Cable-knit wool and soft cotton cardigans are my favorite forms.',
      'Seven letters starting with S — autumn’s favorite cozy layer.',
    ],
    answer: 'sweater',
    letterCount: 7,
    unlockKind: 'recipe',
  },
  {
    id: 'riddle_hammock',
    category: 'Backyard Sway',
    clue: 'Tie my corners between two patient pine trees and I rock your afternoon nap gently above the grass.',
    hint: 'Suspended woven bed between trees (7 letters).',
    hints: [
      'Ocean breezes sway my fringed canvas above sunny porches.',
      'Bring a book and cold lemonade, then step carefully into my center.',
      'Seven letters starting with H — gentle swinging nap sling.',
    ],
    answer: 'hammock',
    letterCount: 7,
    unlockKind: 'video',
  },
];

export const DAILY_GLOBAL_POLLS: DailyGlobalPollQuestion[] = [
  {
    id: 'poll_sunday',
    question: 'Would you rather spend a rainy Sunday...',
    optionA: 'Curled up reading beside a crackling fireplace',
    optionB: 'Baking warm cinnamon rolls with a close friend',
  },
  {
    id: 'poll_drink',
    question: 'Would you rather sip on a quiet afternoon...',
    optionA: 'Steaming chamomile tea with wildflower honey',
    optionB: 'Frothy spiced hot cocoa with cinnamon',
  },
  {
    id: 'poll_window',
    question: 'Which window view feels coziest right now?',
    optionA: 'Gentle rain tapping on glass over green trees',
    optionB: 'Soft snowfall under warm streetlamps at dusk',
  },
  {
    id: 'poll_travel',
    question: 'Would you rather take a slow weekend trip to...',
    optionA: 'A wooden cabin overlooking misty pine hills',
    optionB: 'A sunny seaside bakery town with quiet alleys',
  },
  {
    id: 'poll_music',
    question: 'While studying or working softly, do you prefer...',
    optionA: 'Acoustic guitar and ocean waves',
    optionB: 'Lo-fi rain and gentle café murmur',
  },
  {
    id: 'poll_morning',
    question: 'What is your ideal gentle Saturday morning start?',
    optionA: 'Slow sunlit coffee & warm buttered sourdough toast',
    optionB: 'An unhurried walk in crisp park air with headphones',
  },
  {
    id: 'poll_lights',
    question: 'Which evening room glow lifts your spirits fastest?',
    optionA: 'Warm amber desk lamp & flickering beeswax candle',
    optionB: 'Soft string fairy lights draped beside green plants',
  },
  {
    id: 'poll_commute',
    question: 'Would you rather travel across a new country by...',
    optionA: 'A scenic slow train with big windows and tea service',
    optionB: 'A sunny coastal bicycle trail stopping at tiny cafés',
  },
  {
    id: 'poll_snack',
    question: 'Pick one midnight cozy snack to share on the sofa:',
    optionA: 'Warm sea-salt caramel popcorn right out of the bowl',
    optionB: 'Gooey chocolate chip cookies fresh off the parchment',
  },
  {
    id: 'poll_library',
    question: 'Which spot inside a cozy neighborhood café is yours?',
    optionA: 'The wooden corner booth by the rain-streaked window',
    optionB: 'A sunny outdoor courtyard table under striped shade',
  },
  {
    id: 'poll_season',
    question: 'Which season’s cozy rituals do you miss most?',
    optionA: 'Crisp October leaves, scarves & spiced apple cider',
    optionB: 'Long June evenings, fireflies & iced berry lemonade',
  },
  {
    id: 'poll_pet',
    question: 'If a friendly sanctuary pet joined your study desk...',
    optionA: 'A sleepy cat curling softly right beside your keyboard',
    optionB: 'A tiny toucan tapping rhythm along with Tokyo lo-fi',
  },
  {
    id: 'poll_notebook',
    question: 'For jotting down ideas & checklists, do you reach for...',
    optionA: 'A fresh fountain pen and cream dotted paper notebook',
    optionB: 'A tidy minimalist digital workspace with rain audio',
  },
  {
    id: 'poll_sound',
    question: 'Which natural sound resets a cluttered mind faster?',
    optionA: 'Steady pine forest rain against a tin cabin roof',
    optionB: 'Gentle ocean waves rolling up warm evening pebbles',
  },
  {
    id: 'poll_breakfast',
    question: 'Sunday brunch champion—pick one side honestly:',
    optionA: 'Fluffy maple buttermilk pancakes with fresh berries',
    optionB: 'Warm herbed avocado sourdough with sea salt & lemon',
  },
  {
    id: 'poll_movie',
    question: 'For a comfort rewatch tonight, which vibe wins?',
    optionA: 'Sunlit Studio Ghibli / Paddington storybook magic',
    optionB: 'Sharp, nostalgic 90s comedy or warm sci-fi mystery',
  },
  {
    id: 'poll_garden',
    question: 'If you had a sunlit balcony garden, you would plant...',
    optionA: 'Fragrant mint, basil, rosemary & cherry tomatoes',
    optionB: 'Sunny marigolds, lavender & climbing morning glories',
  },
  {
    id: 'poll_gift',
    question: 'Which surprise from a friend feels warmest on a Tuesday?',
    optionA: 'A handwritten postcard or voice note out of the blue',
    optionB: 'Your favorite iced tea or pastry dropped on your desk',
  },
  {
    id: 'poll_radio',
    question: 'Pick today’s shared hangout room soundtrack:',
    optionA: 'Late-night upright piano & quiet Tokyo street jazz',
    optionB: 'Sun-drenched Brazilian bossa nova & nylon guitar',
  },
  {
    id: 'poll_hour',
    question: 'When does your creative brain feel sharpest and kindest?',
    optionA: 'Quiet 7 AM before messages and notifications wake up',
    optionB: 'Golden 10 PM when the whole neighborhood grows still',
  },
  {
    id: 'poll_tea',
    question: 'Choose a warm herbal kettle steep for tonight:',
    optionA: 'Peppermint & lemon verbena for clear breathing',
    optionB: 'Roasted barley or rooibos vanilla for deep calm',
  },
  {
    id: 'poll_skill',
    question: 'If you had 20 free minutes to tinker offline today...',
    optionA: 'Sketching goofy portraits & folding origami boats',
    optionB: 'Learning three warm chorus lines in a new language',
  },
  {
    id: 'poll_city',
    question: 'Would you rather wander for an unhurried afternoon in...',
    optionA: 'Kyoto’s quiet mossy alleys & wooden tea houses',
    optionB: 'Lisbon’s sunny pastel hills & yellow vintage trams',
  },
  {
    id: 'poll_rest',
    question: 'After finishing a deep 50-minute focus sprint, you crave...',
    optionA: '20 crisp squats or shoulder stretches to wake up',
    optionB: 'Closing your eyes in a sunny chair for 5 silent minutes',
  },
  {
    id: 'poll_soup',
    question: 'Pick a cozy rainy-night dinner bowl:',
    optionA: 'Steaming miso ramen with soft egg & green scallions',
    optionB: 'Velvet roasted tomato soup with grilled sourdough melt',
  },
  {
    id: 'poll_cloud',
    question: 'What kind of sky makes you pause to snap a quick photo?',
    optionA: 'Cotton-candy pink & apricot sunset clouds after rain',
    optionB: 'Silver-lined dramatic thunderheads clearing into blue',
  },
  {
    id: 'poll_craft',
    question: 'If Sunbeam mailed you a tiny analog desk kit today...',
    optionA: 'A stack of cream letterpress cards & wax seals',
    optionB: 'A miniature terracotta planter with wildflower seeds',
  },
  {
    id: 'poll_laugh',
    question: 'What brings out your easiest belly laugh?',
    optionA: 'Clumsy puppies & animals taking tiny naps in weird places',
    optionB: 'Inside jokes with old friends over late-night fries',
  },
  {
    id: 'poll_walk',
    question: 'Pick a serene neighborhood path for a 15-minute reset:',
    optionA: 'Crunching fallen leaves under quiet tree canopies',
    optionB: 'Tracing reflections beside a calm duck pond at golden hour',
  },
  {
    id: 'poll_sweet',
    question: 'One tiny bakery bite beside your afternoon coffee:',
    optionA: 'Warm honey-cardamom twist bun dusted in pearl sugar',
    optionB: 'Crisp dark chocolate sea-salt shortbread square',
  },
  {
    id: 'poll_game',
    question: 'Playing with friends online feels best when it is...',
    optionA: 'Low-stakes Pictionary doodles & goofy shared prompts',
    optionB: 'Syncing a peaceful 25-minute Pomodoro desk sprint together',
  },
  {
    id: 'poll_motto',
    question: 'Which gentle reminder fits your week best right now?',
    optionA: 'Slow, steady steps still cross whole mountains',
    optionB: 'Rest is not a prize after exhaustion—it fuels good living',
  },
];

export const COMPANION_SPECIES: CompanionSpeciesMeta[] = [
  {
    id: 'cat',
    label: 'Sleepy Cat',
    defaultName: 'Sunny',
    careVerb: 'Share warm milk',
    tagline: 'Purrs softly while you breathe.',
  },
  {
    id: 'sprout',
    label: 'Pocket Sprout',
    defaultName: 'Pip',
    careVerb: 'Water gently',
    tagline: 'Grows a tiny new leaf each sunny week.',
  },
  {
    id: 'fox',
    label: 'Little Fox',
    defaultName: 'Maple',
    careVerb: 'Tuck in & snack',
    tagline: 'Curls its tail around warm teacups.',
  },
];

export const COMPANION_ACCESSORIES: CompanionAccessoryMeta[] = [
  { id: 'none', label: 'Natural look', requiredLevel: 1 },
  { id: 'scarf', label: 'Knitted Scarf', requiredLevel: 2 },
  { id: 'hat', label: 'Tiny Sun Hat', requiredLevel: 3 },
  { id: 'cushion', label: 'Sage Cushion', requiredLevel: 4 },
  { id: 'teacup', label: 'Cozy Teacup', requiredLevel: 5 },
  { id: 'collar', label: 'Starry Ribbon', requiredLevel: 6 },
];

export const DAILY_QUESTS: DailyQuestMeta[] = [
  {
    id: 'bottle',
    title: 'Send 1 Kindness Bottle',
    description: 'Cast an uplifting note across the ocean.',
    seedsReward: 30,
    sunDropsReward: 3,
  },
  {
    id: 'song',
    title: 'Practice 1 Song Line',
    description: 'Master any lyric in Sing & Learn Lab.',
    seedsReward: 30,
    sunDropsReward: 3,
  },
  {
    id: 'riddle',
    title: 'Complete Today’s Riddle',
    description: 'Solve the 60-second cozy puzzle above.',
    seedsReward: 35,
    sunDropsReward: 4,
  },
];

export const SUNBEAM_BADGES: SunbeamBadgeMeta[] = [
  {
    id: 'first_sunbeam',
    title: 'First Sunbeam',
    description: 'Completed your very first cozy pause or daily ritual.',
  },
  {
    id: 'cloud_clearer',
    title: 'Cloud Clearer',
    description: 'Shredded a worry or cleared worry-asteroids cleanly.',
  },
  {
    id: 'lyric_explorer',
    title: 'Lyric Explorer',
    description: 'Practiced songs across the multi-language lab.',
  },
  {
    id: 'ocean_friend',
    title: 'Ocean Friend',
    description: 'Sent a Kindness Bottle across the digital sea.',
  },
  {
    id: 'cozy_architect',
    title: 'Cozy Architect',
    description: 'Designed and saved your personal Cozy Corner room.',
  },
  {
    id: 'seed_harvester',
    title: 'Seed Harvester',
    description: 'Finished all three daily kindness quests in one day.',
  },
  {
    id: 'sunshine_keeper',
    title: '7-Day Sunshine Keeper',
    description: 'Kept a gentle 7-day check-in streak alive.',
  },
];

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: 'q1',
    question: 'How do sea otters keep from drifting away from each other while they sleep?',
    options: [
      'They anchor onto drifting driftwood',
      'They hold paws in floating rafts',
      'They hum softly to stay together',
    ],
    correctIndex: 1,
    funFact:
      'Sea otters hold paws while napping on their backs so the ocean current does not separate them.',
  },
  {
    id: 'q2',
    question: 'What surprising social habit do cows share with humans?',
    options: [
      'They prefer grazing in alphabetical order',
      'They have best friends and miss them when apart',
      'They greet the sunrise by blinking slowly',
    ],
    correctIndex: 1,
    funFact:
      'Studies show cows form close friendships and their heart rates actually drop when standing beside their favorite herd mate.',
  },
  {
    id: 'q3',
    question: 'In Norway, what honorary rank does a real king penguin named Sir Nils Olav hold?',
    options: [
      'Major General in the King’s Guard',
      'Royal Harbor Pilot',
      'Chief Keeper of the Winter Lanterns',
    ],
    correctIndex: 0,
    funFact:
      'Sir Nils Olav lives at Edinburgh Zoo and was officially knighted and promoted by the Norwegian King’s Guard.',
  },
  {
    id: 'q4',
    question: 'What kind of gentle vocal sound do purring-like cheetahs make instead of roaring?',
    options: [
      'Soft bird-like chirps and purrs',
      'Deep underwater drum rumbles',
      'Whistling wind echoes',
    ],
    correctIndex: 0,
    funFact:
      'Because cheetahs lack a two-piece hyoid bone for roaring, they chirp sweetly like songbirds and purr while resting!',
  },
  {
    id: 'q5',
    question: 'What do Gentoo penguins often gift to a prospective partner?',
    options: [
      'A ribbon of golden kelp',
      'The smoothest pebble they can find',
      'A sparkling snowflake crystal',
    ],
    correctIndex: 1,
    funFact:
      'Gentoo penguins search rocky beaches for smooth, prized pebbles to present as nest-building gifts.',
  },
  {
    id: 'q6',
    question: 'How do rats react when gently tickled on the belly by playful caretakers?',
    options: [
      'They emit tiny ultrasonic giggles',
      'They tuck their noses and curl into circles',
      'They stomp one back paw like a bunny',
    ],
    correctIndex: 0,
    funFact:
      'Neuroscientists discovered rats emit joyful high-pitched chirps—literally laughing—during gentle play!',
  },
  {
    id: 'q7',
    question: 'Why are capybaras famously nicknamed “nature’s living couches”?',
    options: [
      'Birds, monkeys, turtles & cats happily nap right on them',
      'They weave floating grass hammocks out of river reeds',
      'Their fur absorbs morning warmth like a stone pillow',
    ],
    correctIndex: 0,
    funFact:
      'Capybaras are remarkably calm and social, happily letting ducks, monkeys, and stray kittens perch on their backs.',
  },
  {
    id: 'q8',
    question: 'What does a quokka’s face naturally make it look like it is always doing?',
    options: [
      'Winking knowingly at passersby',
      'Smiling warmly like a cheerful friend',
      'Listening closely with tilted ears',
    ],
    correctIndex: 1,
    funFact:
      'Native to Rottnest Island in Australia, quokkas have upturned mouths that earned them the title of happiest animal on Earth.',
  },
  {
    id: 'q9',
    question: 'How do mature forest trees quietly help younger shaded saplings survive?',
    options: [
      'They send sugars and water through underground fungal networks',
      'They tilt their highest branches away at noon every Tuesday',
      'They drop extra acorns directly onto bare roots',
    ],
    correctIndex: 0,
    funFact:
      'Underground mycorrhizal fungi link tree roots together—letting “mother trees” nourish shaded seedlings in the dark.',
  },
  {
    id: 'q10',
    question: 'Why do domestic cats slowly blink at humans from across a quiet room?',
    options: [
      'It is a feline “I trust you” smile and calm greeting',
      'They are resetting their night-vision focus',
      'They are measuring sunlight brightness on the carpet',
    ],
    correctIndex: 0,
    funFact:
      'Animal behavior studies confirm slow-blinking is a cat’s gentle kiss—and blinking slowly back makes cats more likely to walk over!',
  },
  {
    id: 'q11',
    question: 'Which surprising craft have octopuses been spotted practicing on the ocean floor?',
    options: [
      'Collecting coconut shells to carry as portable cozy tents',
      'Knotting red seaweed into winter scarves',
      'Carving flutes out of bleached clam shells',
    ],
    correctIndex: 0,
    funFact:
      'Veined octopuses gather discarded coconut shell halves, walk on stilts holding them, and snap them shut like tiny shelters!',
  },
  {
    id: 'q12',
    question: 'What happens in a pack of playful puppies when a bigger puppy wrestles a smaller one?',
    options: [
      'The bigger puppy lets the smaller one “win” on purpose to keep play fun',
      'They pause every thirty seconds to trade toys',
      'Both immediately roll onto their backs for belly sunbeams',
    ],
    correctIndex: 0,
    funFact:
      'Scientists call this “self-handicapping”: larger pups deliberately lose sometimes so smaller pals stay excited to play!',
  },
  {
    id: 'q13',
    question: 'How long can a well-kept jar of natural honey stay fresh without spoiling?',
    options: [
      'About 50 years in a cool cellar',
      'Virtually forever—edible honey was found in 3,000-year-old tombs',
      'Up to 10 winters in beeswax stoneware',
    ],
    correctIndex: 1,
    funFact:
      'Because honey is naturally acidic and ultra-low in moisture, ancient honey pots thousands of years old stay perfectly preserved.',
  },
  {
    id: 'q14',
    question: 'Which musical note does a resting red panda sound most like when startled gently?',
    options: [
      'A tiny squeaky duck-like chirp or huff',
      'A deep brass tuba hum',
      'A rhythmic cricket trill',
    ],
    correctIndex: 0,
    funFact:
      'Red pandas communicate with soft “huff-quacks” and sweet squeaks while balancing playfully in bamboo.',
  },
  {
    id: 'q15',
    question: 'What heartwarming tradition gives Sweden’s daily coffee break the cozy name “Fika”?',
    options: [
      'Slowing down intentionally with pastry & real conversation',
      'Always stirring tea counterclockwise with a pine spoon',
      'Reading three pages of poetry before noon',
    ],
    correctIndex: 0,
    funFact:
      'Fika is both a noun and a verb—carving out unhurried space in every day for warmth, cinnamon buns, and good company.',
  },
  {
    id: 'q16',
    question: 'What do elephants do when greeting a close herd friend they haven’t seen in years?',
    options: [
      'Flap ears joyfully, rumble softly, and twine trunks together',
      'Stand back-to-back in a protective triangle',
      'Stamp out a slow three-beat welcome dance',
    ],
    correctIndex: 0,
    funFact:
      'Elephants remember loved ones for decades and greet returning friends with tearful trumpets and joyful ear-flaps.',
  },
  {
    id: 'q17',
    question: 'What sweet gesture do dolphins use when calling individual friends across deep ocean water?',
    options: [
      'They whistle each friend’s unique “signature name”',
      'They splash concentric wave rings three times',
      'They leap holding silver kelp ribbons',
    ],
    correctIndex: 0,
    funFact:
      'Every bottlenose dolphin crafts a signature whistle early in life—other dolphins call that exact whistle to say hello!',
  },
  {
    id: 'q18',
    question: 'Why do flamingos famously balance cleanly on just one leg while dozing?',
    options: [
      'Locking one joint saves muscular energy and conserves body warmth',
      'Their second foot turns bright amber to watch for crabs',
      'Wind currents spin them gently like weathervanes',
    ],
    correctIndex: 0,
    funFact:
      'Flamingo knees lock passively on one leg so gracefully that they can nap upright using less muscle effort than standing on two!',
  },
  {
    id: 'q19',
    question: 'Which city turns 300+ neighborhood bus-stop roofs into tiny wildflower meadows for bees?',
    options: [
      'Utrecht in the Netherlands',
      'Venice in northern Italy',
      'Reykjavík in southern Iceland',
    ],
    correctIndex: 0,
    funFact:
      'Utrecht’s sedum-covered bus stops shelter urban bumblebees while shading commuters on warm afternoons.',
  },
  {
    id: 'q20',
    question: 'What playful skill do Japanese macaques enjoy besides soaking in steaming mountain hot springs?',
    options: [
      'Rolling and carrying giant winter snowballs just for fun',
      'Weaving bamboo hats for baby monkeys',
      'Skipping flat river stones across frozen ponds',
    ],
    correctIndex: 0,
    funFact:
      'Young snow monkeys roll snowballs down hills and playfully carry them around even without any food reward!',
  },
  {
    id: 'q21',
    question: 'How does spending just 20 minutes walking among green trees measurably change human stress?',
    options: [
      'It significantly lowers cortisol levels—earning the Japanese name Shinrin-yoku',
      'It doubles heart rate variability within 45 seconds',
      'It shifts eyebrow color subtly under ultraviolet shade',
    ],
    correctIndex: 0,
    funFact:
      '“Forest bathing” (Shinrin-yoku) lowers stress hormones and softens mental fatigue even in tiny city parks.',
  },
  {
    id: 'q22',
    question: 'What adorable thing do baby elephants do until they learn how to coordinate their trunks?',
    options: [
      'They suck their trunks gently like human toddlers suck thumbs',
      'They tuck their trunks neatly behind one ear',
      'They tap rhythmic songs on hollow tree stumps',
    ],
    correctIndex: 0,
    funFact:
      'It takes months for calves to master 40,000+ trunk muscles—so young elephants self-soothe by sucking the tip of their trunk!',
  },
  {
    id: 'q23',
    question: 'In Naples, what kindhearted café custom lets strangers enjoy a free morning espresso?',
    options: [
      'Caffè Sospeso (“suspended coffee”) paid ahead by the previous guest',
      'Window-sill pastries left beside the fountain',
      'Sharing umbrellas across cobblestone squares',
    ],
    correctIndex: 0,
    funFact:
      'Since the early 1900s, a joyful guest in Naples orders two coffees—drinking one and leaving the second “suspended” for someone in need.',
  },
  {
    id: 'q24',
    question: 'How do bumblebees communicate that a sunny flower patch has just run low on nectar?',
    options: [
      'They leave tiny warm electric & scent footprints so pals save energy',
      'They clap both front wings loudly above the clover',
      'They bend the stem gently eastward',
    ],
    correctIndex: 0,
    funFact:
      'Bumblebees leave polite “already visited” scent marks on blossoms, saving fellow bees wasted flights.',
  },
  {
    id: 'q25',
    question: 'Which cozy word describes the smell of warm rain hitting dry summer soil and pavement?',
    options: [
      'Petrichor',
      'Vesperlight',
      'Halcyon',
    ],
    correctIndex: 0,
    funFact:
      'Coined in 1964 from Greek roots for “stone” and “essence,” petrichor comes from plant oils released by the very first raindrops.',
  },
  {
    id: 'q26',
    question: 'What sweet habit do European robins and blackbirds do right before full sunrise?',
    options: [
      'Join the “dawn chorus” from the quietest treetops before city noise wakes',
      'Line their nests with clover leaves facing south',
      'Dip their tail feathers in morning dew',
    ],
    correctIndex: 0,
    funFact:
      'Cool dawn air carries birdsong up to 20 times farther—making sunrise nature’s sweetest acoustic concert.',
  },
  {
    id: 'q27',
    question: 'Why did classic studio animators study real deer, owls, and bunnies in sunlit woods?',
    options: [
      'To capture subtle ear twitches, blinks, and breathing warmth truthfully',
      'To copy cloud shapes from treetop shadows',
      'To mix forest berry pigments into ink',
    ],
    correctIndex: 0,
    funFact:
      'Observing quiet blinking and gentle weight shifts is what makes animated pets feel genuinely alive!',
  },
  {
    id: 'q28',
    question: 'What remarkable memory feat can Clark’s nutcracker birds pull off every winter?',
    options: [
      'Remember the exact hiding spots of up to 30,000 buried pine seeds',
      'Sing 12 distinct folk harmonies backward',
      'Navigate strictly by moonlight reflections on snow',
    ],
    correctIndex: 0,
    funFact:
      'Their hippocampus grows significantly larger every autumn so they recall thousands of snowy pine seed pantries!',
  },
  {
    id: 'q29',
    question: 'What comforting physiological shift happens when you exhale twice as slowly as you inhale?',
    options: [
      'Your vagus nerve signals your heart rate to slow and shoulders to drop',
      'Your peripheral eyesight widens automatically by 40 percent',
      'Your palms cool instantly by three degrees',
    ],
    correctIndex: 0,
    funFact:
      'Slow 4-second inhales paired with 6- to 8-second exhales switch your nervous system directly into calm rest mode.',
  },
  {
    id: 'q30',
    question: 'Why do wolves and domestic dogs perform a playful “play bow” with front elbows down?',
    options: [
      'To promise cleanly: “Everything next is friendly fun—no real fighting!”',
      'To stretch tired shoulders after long afternoon naps',
      'To sniff tiny clover roots beneath moss',
    ],
    correctIndex: 0,
    funFact:
      'The dog play-bow acts like an unmistakable green light so both pups know chases and nibbles are pure joy.',
  },
  {
    id: 'q31',
    question: 'Which beloved Nordic island village inspired the sunlit bakery town in Kiki’s Delivery Service?',
    options: [
      'Visby in Sweden (blended warmly with Stockholm & Mediterranean harbors)',
      'Bruges in Belgium',
      'Zermatt in Switzerland',
    ],
    correctIndex: 0,
    funFact:
      'Hayao Miyazaki sketched Visby’s cobblestone alleys, seaside clocktower, and rose-covered cottages while crafting Koriko.',
  },
  {
    id: 'q32',
    question: 'How do humpback whales spread hit songs across entire oceans?',
    options: [
      'Traveling pods learn new melodies from neighbors and pass them basin to basin',
      'Echoes bounce seasonally off underwater polar icebergs',
      'Baby calves hum inherited melodies strictly at twilight',
    ],
    correctIndex: 0,
    funFact:
      'Marine acoustic researchers tracked whale “pop hits” rippling thousands of miles westward across South Pacific oceans!',
  },
];

export const SHREDDER_CALMING_MESSAGES: string[] = [
  'Gone into the quiet air. You do not have to carry that weight right now.',
  'Let the pieces settle and fade. You are allowed to take this day one gentle hour at a time.',
  'Released. Notice your shoulders dropping a little—this moment belongs just to you.',
  'Shredded and swept clean. Whatever is waiting can wait until you have had a breath.',
];

export const THOUGHTFUL_COMPLIMENTS: string[] = [
  'You notice the small details that make other people feel genuinely seen, even when nobody is keeping score.',
  'There is a quiet steadiness in the way you keep showing up—and the people around you feel safer because of it.',
  'Your curiosity makes ordinary conversations warmer and far more interesting than they would be without you.',
  'You have already made it through days you once worried you could not handle, and you still stayed kind.',
  'The care you put into the things you love leaves a gentle mark on the world, even on days you feel unseen.',
  'Someone out there still remembers a small, thoughtful thing you once said and feels grateful for it.',
  'You bring a calm, grounding presence to rooms just by being sincerely yourself.',
  'Give yourself credit for the quiet effort nobody else sees—you are doing much better than you think.',
  'Your laugh has a way of making other people feel like they can exhale and drop their guard.',
  'You deserve the exact same patience and gentleness that you so freely offer to everyone else.',
];

export const VIDEO_REWARDS: VideoReward[] = [
  {
    id: 'video_yuzu_capybara',
    title: 'Yuzu Bath Serenity',
    subtitle: 'Curated Wholesome Animal Moment',
    caption:
      'Capybaras soaking peacefully in a warm citrus mineral bath—a quiet reminder to let steam carry today’s hurry away.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=capybara+yuzu+hot+spring+relaxing',
  },
  {
    id: 'video_debussy_piano',
    title: 'Moonlit Conservatory Piano',
    subtitle: 'Gentle Evening Keys · Clair de Lune',
    caption:
      'Close your eyes for three minutes while warm hammer-felt notes settle over a quiet afternoon room.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: 'CvFH_6DNRCY',
    watchUrl: 'https://www.youtube.com/watch?v=CvFH_6DNRCY',
  },
  {
    id: 'video_tokyo_lofi_rain',
    title: 'Rainy Study Window Radio',
    subtitle: 'Warm Desk Beats & Gentle Calm',
    caption:
      'Steady soft rain and unhurried lo-fi chords—designed to make your desk feel like a sunlit wooden cabin.',
    imageUrl: rewardCookiesImg,
    youtubeVideoId: 'jfKfPfyJRdk',
    watchUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
  },
  {
    id: 'video_sea_otters',
    title: 'Sea Otters Holding Paws',
    subtitle: 'Ocean Kindness Moment',
    caption:
      'Floating otters clasp paws so neither drifts apart in ocean currents while napping on calm kelp beds.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=sea+otters+holding+hands+floating',
  },
  {
    id: 'video_jazz_hearth',
    title: 'Warm Café Piano & Fireplace',
    subtitle: 'Velvet Jazz Background Moment',
    caption:
      'Amber candlelight, soft upright piano voicings, and rainy streetlamp haze for slow breathing.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: 'Dx5qFachd3A',
    watchUrl: 'https://www.youtube.com/watch?v=Dx5qFachd3A',
  },
  {
    id: 'video_snow_monkeys',
    title: 'Jigokudani Hot Spring Monkeys',
    subtitle: 'Winter Mountain Steam',
    caption:
      'Japanese macaques blinking happily in steaming cedar-framed thermal pools while silent snow falls.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=snow+monkeys+hot+spring+relaxing+4k',
  },
  {
    id: 'video_chopin_nocturne',
    title: 'Rainy Salon Nocturne',
    subtitle: 'Solo Acoustic Piano Reverie',
    caption:
      'Soft pearl-like arpeggios floating over rain-washed windows—made for unhurried tea sips.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: 'CvFH_6DNRCY',
    watchUrl: 'https://www.youtube.com/results?search_query=chopin+nocturne+op+9+no+2+rain',
  },
  {
    id: 'video_ducklings_nap',
    title: 'Sleepy Ducklings Under Sunlamps',
    subtitle: 'Farmyard Cozy Nap',
    caption:
      'Tiny fluffy ducklings curling feathers together into one warm afternoon nap pile.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=cute+baby+ducklings+sleeping+cozy',
  },
  {
    id: 'video_kyoto_bamboo',
    title: 'Morning Walk Through Arashiyama',
    subtitle: 'Wind Through Green Bamboo',
    caption:
      'Tall emerald stalks rustling softly in early sunlight before the morning crowds arrive.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=kyoto+bamboo+forest+morning+walk+4k',
  },
  {
    id: 'video_french_bakery',
    title: '5 AM Parisian Boulangerie Craft',
    subtitle: 'Warm Crust & Butter Steam',
    caption:
      'Watch golden croissants flake fresh out of stone deck ovens to acoustic accordion jazz.',
    imageUrl: rewardCookiesImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=paris+bakery+morning+croissants+asmr',
  },
  {
    id: 'video_alpine_train',
    title: 'Swiss Glacier Slow Train Cab View',
    subtitle: 'Snowy Pines & Wooden Bridges',
    caption:
      'An unhurried rail journey gliding peacefully past turquoise lakes and wooden mountain chalets.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=swiss+alps+scenic+train+cab+view+4k',
  },
  {
    id: 'video_red_pandas_snow',
    title: 'Red Pandas Discovering Fresh Snow',
    subtitle: 'Playful Fluffy Somersaults',
    caption:
      'Curious rust-colored pandas leaping joyfully into powdery winter drifts.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=red+pandas+playing+in+snow',
  },
  {
    id: 'video_bossanova_rio',
    title: 'Rio Afternoon Bossa Nova Guitar',
    subtitle: 'Warm Nylon Strings & Sea Breeze',
    caption:
      'Gentle sunlit bossa nova chords that make even folding laundry feel like a coastal vacation.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: 'KJzWGKGpjRg',
    watchUrl: 'https://www.youtube.com/watch?v=KJzWGKGpjRg',
  },
  {
    id: 'video_ceramic_wheel',
    title: 'Handmade Stoneware Mug Throwing',
    subtitle: 'Hypnotic Quiet Clay Craft',
    caption:
      'Watch soft river clay spin seamlessly into sturdy morning tea mugs under warm studio lamps.',
    imageUrl: rewardCookiesImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=relaxing+pottery+wheel+stoneware+mug',
  },
  {
    id: 'video_quokka_smile',
    title: 'Quokkas Munching Clover Leaves',
    subtitle: 'Island Sunshine Critters',
    caption:
      'Tiny Australian marsupials nibbling fresh greens with effortless golden-hour smiles.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=happy+quokka+eating+leaves',
  },
  {
    id: 'video_tokyo_city_pop',
    title: 'Neon Rain City Pop Vinyl Session',
    subtitle: 'Warm 1980s Synth & Groove',
    caption:
      'Cruising rain-slick evening boulevards with smooth Rhodes keys and uplifting chorus lines.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: 'jfKfPfyJRdk',
    watchUrl: 'https://www.youtube.com/results?search_query=tokyo+city+pop+vinyl+chill+mix',
  },
  {
    id: 'video_baby_otters_milk',
    title: 'Rescued Baby Otters Squeaking',
    subtitle: 'Marine Sanctuary Care',
    caption:
      'Keepers wrapping sleepy baby otters in fluffy towels after gentle swimming practice.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=cute+baby+sea+otter+sanctuary',
  },
  {
    id: 'video_norway_fjord_rain',
    title: 'Cabin Porch Overlooking Misty Fjord',
    subtitle: 'Rain Drops & Calm Pine Air',
    caption:
      'Soft mist drifting slowly across glassy Norwegian water while distant waterfalls hum.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=norway+cabin+rain+fjord+ambience+4k',
  },
  {
    id: 'video_hedgehogs_berries',
    title: 'Tiny Hedgehog Blueberry Picnic',
    subtitle: 'Cozy Miniature Feast',
    caption:
      'An unhurried hedgehog snuffling happily toward fresh blueberries on a knit blanket.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=cute+hedgehog+eating+blueberries',
  },
  {
    id: 'video_matcha_whisking',
    title: 'Kyoto Tea Master Whisking Matcha',
    subtitle: 'Bamboo Chasen & Steam',
    caption:
      'Mindful three-minute preparation of emerald whisked tea inside a sunlit tatami room.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=kyoto+matcha+whisking+calm+asmr',
  },
  {
    id: 'video_coral_reef_drift',
    title: 'Sunlit Coral Reef Turtles Drifting',
    subtitle: 'Weightless Blue Silence',
    caption:
      'Sea turtles gliding slowly past rainbow coral fans in crystalline morning water.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=sea+turtles+gliding+coral+reef+4k',
  },
  {
    id: 'video_sourdough_score',
    title: 'Artisan Sourdough Loaf Baking',
    subtitle: 'Crackling Golden Crust',
    caption:
      'Listen to the faint musical crackle of a freshly baked country boule cooling on linen.',
    imageUrl: rewardCookiesImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=fresh+sourdough+bread+crackling+cooling',
  },
  {
    id: 'video_sakura_tram',
    title: 'Tokyo Toden Tram Under Cherry Blossoms',
    subtitle: 'Spring Petals & Bell Chimes',
    caption:
      'A classic retro streetcar ringing softly past blooming pink branches at golden hour.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=tokyo+sakura+tram+spring+4k',
  },
  {
    id: 'video_sleeping_foxes',
    title: 'Curled Red Foxes in Autumn Leaves',
    subtitle: 'Fluffy Tail Warmth',
    caption:
      'Two rescued woodland foxes tucking noses neatly beneath amber tails for a nap.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=cute+red+fox+curled+sleeping+leaves',
  },
  {
    id: 'video_watercolor_landscape',
    title: 'Watercolors Spreading Over Wet Cotton Paper',
    subtitle: 'Relaxing Studio Sketchbook',
    caption:
      'Sage green and warm ochre pigment blooming softly across textured paper.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=cozy+watercolor+sketchbook+painting+calm',
  },
  {
    id: 'video_scottish_highland_cows',
    title: 'Fluffy Highland Cows in Morning Mist',
    subtitle: 'Gentle Ginger Giants',
    caption:
      'Shaggy bangs swaying slowly in heather hills while calves trot beside stone walls.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=fluffy+highland+cows+scotland+relaxing',
  },
  {
    id: 'video_vinyl_jazz_cafe',
    title: '1950s Kyoto Jazz Kissa Afternoon',
    subtitle: 'Warm Tube Amps & Coffee',
    caption:
      'Amber vacuum-tube glow spinning mellow saxophone ballads in a wooden listening café.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: 'Dx5qFachd3A',
    watchUrl: 'https://www.youtube.com/watch?v=Dx5qFachd3A',
  },
  {
    id: 'video_fireflies_forest',
    title: 'Twilight Meadow Firefly Ballet',
    subtitle: 'Silent Golden Lanterns',
    caption:
      'Hundreds of warm yellow flashes drifting peacefully above tall July clover.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=fireflies+forest+summer+night+relaxing',
  },
  {
    id: 'video_golden_retriever_garden',
    title: 'Old Golden Retriever Sunbathing in Daisies',
    subtitle: 'Pure Gentle Contentment',
    caption:
      'A silver-faced golden retriever resting softly in clover while butterflies pass by.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=happy+golden+retriever+sunbathing+grass',
  },
  {
    id: 'video_calligraphy_ink',
    title: 'Fountain Pen & Ink Wash Journaling',
    subtitle: 'Quiet Paper Scratch & Steam',
    caption:
      'Slow handwritten reflections on cream paper beside flickering afternoon candlelight.',
    imageUrl: rewardCookiesImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=cozy+fountain+pen+journaling+asmr',
  },
  {
    id: 'video_aurora_cabin',
    title: 'Glass Igloo Aurora & Gentle Wind',
    subtitle: 'Emerald Ribbons Overhead',
    caption:
      'Soft green northern lights rippling silently across Arctic pine silhouettes.',
    imageUrl: heroMorningTeaImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=northern+lights+cabin+winter+4k+relaxing',
  },
  {
    id: 'video_baby_pandas_bamboo',
    title: 'Sleepy Giant Pandas Rolling Down Grass',
    subtitle: 'Round Tumbling Joy',
    caption:
      'Playful pandas munching bamboo shoots and rolling effortlessly down soft hillsides.',
    imageUrl: rewardCapybaraImg,
    youtubeVideoId: '',
    watchUrl: 'https://www.youtube.com/results?search_query=cute+baby+pandas+rolling+playing',
  },
];

export const RECIPE_REWARDS: RecipeReward[] = [
  {
    id: 'recipe_honey_cookies',
    title: 'Warm Honey-Cinnamon Oat Cookies',
    subtitle: 'Cozy 15-Minute Kitchen Reward',
    prepTime: '15 min',
    servings: '8 cookies',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1 cup old-fashioned rolled oats',
      '1/2 cup oat or all-purpose flour',
      '1/3 cup warm wildflower honey',
      '1/4 cup melted butter or coconut oil',
      '1/2 tsp ground cinnamon & pinch of sea salt',
    ],
    steps: [
      'Preheat your oven to 350°F (175°C) and line a small tray with parchment paper.',
      'Stir melted butter and honey together until glossy, then fold in oats, flour, cinnamon, and salt.',
      'Spoon 8 gentle rounds onto the tray and press lightly with the back of a spoon.',
      'Bake 10–12 minutes until golden at the edges. Let cool slightly and enjoy beside a warm mug of tea.',
    ],
  },
  {
    id: 'recipe_chamomile_latte',
    title: 'Spiced Honey Chamomile Moon Milk',
    subtitle: '5-Minute Evening Wind-Down',
    prepTime: '5 min',
    servings: '1 mug',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 cup warm oat or whole milk',
      '1 chamomile tea bag or 1 tbsp dried flowers',
      '1 tsp wildflower honey or maple syrup',
      'Pinch of cinnamon & vanilla extract',
    ],
    steps: [
      'Warm the milk gently in a small saucepan until steaming, without boiling.',
      'Steep the chamomile in the warm milk for 4 minutes, then remove the bag.',
      'Whisk in honey, vanilla, and cinnamon until lightly frothy, then pour into your favorite mug.',
    ],
  },
  {
    id: 'recipe_cardamom_toast',
    title: 'Warm Cardamom-Brioche Honey Toast',
    subtitle: '4-Minute Afternoon Bakery Bite',
    prepTime: '4 min',
    servings: '1 plate',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '2 thick slices brioche or milk bread',
      '1 tbsp salted butter softened',
      '1 tsp wildflower honey',
      'Pinch ground cardamom & flaky sea salt',
    ],
    steps: [
      'Toast bread golden in a skillet or toaster so crisp edges meet a pillowy center.',
      'Brush warm butter across both sides while piping hot.',
      'Drizzle honey in warm ribbons, dust lightly with cardamom, and serve with tea.',
    ],
  },
  {
    id: 'recipe_matcha_cloud',
    title: 'Iced Oat Matcha Sunbeam',
    subtitle: '3-Minute Focus Refresh',
    prepTime: '3 min',
    servings: '1 tall glass',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 tsp ceremonial matcha green tea',
      '2 oz warm water (not boiling)',
      '3/4 cup chilled oat milk & ice',
      '1 tsp maple syrup or honey',
    ],
    steps: [
      'Whisk matcha briskly with warm water until silky emerald microfoam forms.',
      'Fill a clear glass with ice, maple drizzle, and creamy oat milk.',
      'Pour emerald matcha slowly over the milk to watch soft ribbons swirl.',
    ],
  },
  {
    id: 'recipe_cinnamon_apples',
    title: 'Skillet Spiced Cinnamon Apples',
    subtitle: '7-Minute Cabin Kitchen Treat',
    prepTime: '7 min',
    servings: '2 bowls',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '2 crisp apples sliced thin',
      '1 tbsp butter or coconut oil',
      '1 tbsp maple syrup & 1/2 tsp cinnamon',
      'Pinch sea salt & splash warm water',
    ],
    steps: [
      'Warm butter in a small skillet over medium-low heat and add apple slices.',
      'Toss gently with cinnamon, maple, and a splash of water for 5 minutes until glossy.',
      'Spoon warm over yogurt or oats and savor the orchard aroma.',
    ],
  },
  {
    id: 'recipe_london_fog',
    title: 'Vanilla Earl Grey London Fog',
    subtitle: '5-Minute Café Comfort',
    prepTime: '5 min',
    servings: '1 tall mug',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 Earl Grey tea bag',
      '1/2 cup freshly boiled water',
      '1/2 cup steamed milk & 1/4 tsp vanilla extract',
      '1 tsp maple syrup or honey',
    ],
    steps: [
      'Steep Earl Grey in hot water for 4 minutes until fragrant with bergamot.',
      'Warm milk with vanilla and honey until silky clouds form on top.',
      'Pour milk gently over brewed tea and inhale the calming citrus steam.',
    ],
  },
  {
    id: 'recipe_peanut_butter_mug',
    title: '60-Second Peanut Butter Choco Mug Cake',
    subtitle: '2-Minute Late-Night Hug',
    prepTime: '2 min',
    servings: '1 mug',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '3 tbsp flour & 1 tbsp cocoa powder',
      '1 tbsp peanut butter & 2 tbsp maple or sugar',
      '3 tbsp milk & pinch baking powder',
    ],
    steps: [
      'Stir dry ingredients inside a microwave-safe ceramic mug until smooth.',
      'Drop peanut butter into the center with milk and fold gently.',
      'Microwave 55–65 seconds so the center stays warm and fudgy.',
    ],
  },
  {
    id: 'recipe_lemon_ginger_tonic',
    title: 'Golden Lemon-Ginger Honey Steep',
    subtitle: '4-Minute Throat & Mood Reset',
    prepTime: '4 min',
    servings: '1 mug',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '4 thin coins fresh ginger',
      'Juice of 1/2 fresh lemon',
      '1 tsp wildflower honey & hot water',
    ],
    steps: [
      'Place fresh ginger in a warm mug and pour hot water over top.',
      'Steep 3 minutes, then stir in fresh lemon juice and sweet raw honey.',
    ],
  },
  {
    id: 'recipe_ricotta_berry_toast',
    title: 'Whipped Ricotta & Warm Berry Toast',
    subtitle: '5-Minute Sunlit Brunch',
    prepTime: '5 min',
    servings: '1 slice',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1 thick slice toasted country sourdough',
      '3 tbsp creamy whole-milk ricotta',
      'Handful warm strawberries or blueberries & honey drizzle',
    ],
    steps: [
      'Spread cool ricotta thickly across crispy warm sourdough toast.',
      'Spoon berries over top, finish with honey and lemon zest.',
    ],
  },
  {
    id: 'recipe_hojicha_latte',
    title: 'Roasted Hojicha Maple Latte',
    subtitle: 'Low-Caffeine Autumn Comfort',
    prepTime: '5 min',
    servings: '1 mug',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 tsp roasted green hojicha powder or tea bag',
      '3/4 cup warmed oat or almond milk',
      '1 tsp pure maple syrup',
    ],
    steps: [
      'Dissolve hojicha in 2 oz warm water until nutty and toasted.',
      'Top with steamed maple milk for a caramel-like cozy evening cup.',
    ],
  },
  {
    id: 'recipe_butter_herb_pasta',
    title: '10-Minute Garlic-Sage Butter Noodles',
    subtitle: 'Simple Comfort Supper',
    prepTime: '10 min',
    servings: '1 cozy bowl',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1 generous portion spaghetti or egg noodles',
      '1 tbsp salted butter & 1 clove crushed garlic',
      '2 tbsp grated Parmesan & cracked pepper',
    ],
    steps: [
      'Boil pasta until tender, reserving 2 tbsp starchy pasta water.',
      'Toss off heat with melted butter, garlic, pasta water, cheese, and black pepper.',
    ],
  },
  {
    id: 'recipe_maple_tahini_oats',
    title: 'Creamy Tahini-Maple Morning Oats',
    subtitle: '6-Minute Stovetop Glow',
    prepTime: '6 min',
    servings: '1 warm bowl',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1/2 cup rolled oats & 1 cup water or milk',
      '1 tbsp creamy tahini & 1 tbsp maple syrup',
      'Pinch flaky sea salt & sliced banana',
    ],
    steps: [
      'Simmer oats gently for 5 minutes until velvety thick.',
      'Swirl tahini, maple, and sea salt over top with banana slices.',
    ],
  },
  {
    id: 'recipe_mango_lassi',
    title: 'Cardamom Sunshine Mango Yogurt',
    subtitle: '3-Minute Blender Treat',
    prepTime: '3 min',
    servings: '1 tall glass',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 cup sweet frozen or ripe mango',
      '1/2 cup yogurt & 1/4 cup milk',
      'Pinch ground cardamom & honey',
    ],
    steps: [
      'Blend all ingredients 30 seconds until silky golden.',
      'Pour over chilled glass and dust gently with cardamom.',
    ],
  },
  {
    id: 'recipe_french_chocolate',
    title: 'Parisian Thick Velvet Hot Chocolate',
    subtitle: '6-Minute Café Chocolat Chaud',
    prepTime: '6 min',
    servings: '2 small cups',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1 cup whole or oat milk',
      '3 oz chopped dark baking chocolate (65–70%)',
      'Pinch sea salt & 1/2 tsp vanilla',
    ],
    steps: [
      'Warm milk gently in a small pot without boiling.',
      'Remove from heat, whisk chopped dark chocolate until mirror-glossy, and sip slowly.',
    ],
  },
  {
    id: 'recipe_cucumber_herb_pita',
    title: 'Crisp Herb Yogurt & Warm Pita',
    subtitle: '4-Minute Mediterranean Snack',
    prepTime: '4 min',
    servings: '1 snack plate',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 warm toasted pita pocket',
      '1/2 cup thick Greek yogurt & lemon zest',
      'Diced cucumber, olive oil drizzle & dill',
    ],
    steps: [
      'Swirl yogurt onto a small plate with lemon zest, olive oil, salt, and crisp cucumber.',
      'Tear warm pita into wedges and enjoy immediately.',
    ],
  },
  {
    id: 'recipe_citrus_rosemary_spritz',
    title: 'Sparkling Blood Orange & Mint Spritz',
    subtitle: '2-Minute Alcohol-Free Refresher',
    prepTime: '2 min',
    servings: '1 tall glass',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      'Juice of 1 fresh orange or tangerine',
      'Chilled sparkling water & ice cubes',
      'Fresh mint leaf slapped gently to release aroma',
    ],
    steps: [
      'Fill a cold glass with ice, orange juice, and sparkling water.',
      'Tuck fragrant mint inside and enjoy between study sprints.',
    ],
  },
  {
    id: 'recipe_apple_cheddar_melt',
    title: 'Crisp Honeycrisp & Sharp Cheddar Panini',
    subtitle: '7-Minute Golden Skillet Lunch',
    prepTime: '7 min',
    servings: '1 sandwich',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '2 slices crusty bread & butter',
      'Sharp cheddar slices & thin crisp apple',
      'Tiny smear Dijon mustard',
    ],
    steps: [
      'Layer cheese and crisp apple between buttered sourdough slices.',
      'Toast slowly in a skillet until golden and melty on both sides.',
    ],
  },
  {
    id: 'recipe_shortbread_squares',
    title: 'Brown-Sugar Sea-Salt Shortbread Bites',
    subtitle: '18-Minute Bakery Box',
    prepTime: '18 min',
    servings: '9 squares',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1/2 cup softened salted butter',
      '1/4 cup light brown sugar & 1 cup flour',
      '1/2 tsp vanilla & flaky salt',
    ],
    steps: [
      'Cream butter and sugar, press flour gently into a small parchment tin.',
      'Bake at 325°F (165°C) for 15–18 minutes until pale gold, then slice into cozy squares.',
    ],
  },
  {
    id: 'recipe_lavender_lemonade',
    title: 'Soothing Honey Lavender Lemonade',
    subtitle: '4-Minute Garden Pitcher',
    prepTime: '4 min',
    servings: '1 tall glass',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      'Juice of 1 fresh lemon',
      '1 tsp honey dissolved in splash warm water',
      'Tiny pinch culinary dried lavender & cold sparkling water',
    ],
    steps: [
      'Steep lavender pinch 2 minutes in honey-warm water, then strain over ice and lemon juice.',
      'Top cleanly with cold still or sparkling water.',
    ],
  },
  {
    id: 'recipe_miso_egg_soup',
    title: '5-Minute Ginger Scallion Miso Broth',
    subtitle: 'Restorative Warm Mug',
    prepTime: '5 min',
    servings: '1 mug',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 cup steaming water (off boil)',
      '1 tbsp mellow white or yellow miso paste',
      'Sliced green scallions & tiny drizzle sesame oil',
    ],
    steps: [
      'Whisk miso gently into hot—never boiling—water so sweet aromatics stay bright.',
      'Top with fresh scallions and sip warm beside your journal.',
    ],
  },
  {
    id: 'recipe_cinnamon_toast_crunch',
    title: 'Nordic Buttered Rye & Cinnamon Sugar Toast',
    subtitle: '3-Minute Childhood Nostalgia',
    prepTime: '3 min',
    servings: '1 slice',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1 crisp slice warm white or sourdough bread',
      '1 tbsp salted butter',
      '1 tsp sugar mixed with 1/4 tsp cinnamon',
    ],
    steps: [
      'Butter warm toast corner-to-corner right out of the toaster.',
      'Dust generously with cinnamon sugar so it melts into sweet crystals.',
    ],
  },
  {
    id: 'recipe_strawberry_milk',
    title: 'Homemade Korean Fresh Strawberry Milk',
    subtitle: '4-Minute Café Drink',
    prepTime: '4 min',
    servings: '1 glass',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '6 ripe strawberries diced tiny',
      '2 tsp sugar or honey',
      '3/4 cup cold milk & ice',
    ],
    steps: [
      'Mash diced strawberries gently with sugar at the bottom of a tall glass until syrupy.',
      'Fill with ice and pour creamy cold milk over ruby fruit.',
    ],
  },
  {
    id: 'recipe_roasted_almonds',
    title: '5-Minute Maple Rosemary Stovetop Almonds',
    subtitle: 'Crunchy Study Desk Jar',
    prepTime: '5 min',
    servings: '1 cup',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1 cup raw whole almonds',
      '1 tbsp maple syrup & pinch sea salt',
      'Finely minced fresh rosemary',
    ],
    steps: [
      'Toast almonds in a dry pan 3 minutes until fragrant.',
      'Toss off heat with maple, sea salt, and rosemary; cool on parchment until crisp.',
    ],
  },
  {
    id: 'recipe_chai_oat_steep',
    title: 'Stovetop Cardamom Masala Chai',
    subtitle: '6-Minute Spiced Warmth',
    prepTime: '6 min',
    servings: '1 large mug',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 black tea bag & 2 crushed green cardamom pods',
      '1 slice ginger & pinch cinnamon',
      '1/2 cup water + 1/2 cup milk + brown sugar',
    ],
    steps: [
      'Simmer spices gently in water 2 minutes, add tea bag and milk.',
      'Bring briefly to gentle froth, sweeten to taste, and strain warm.',
    ],
  },
  {
    id: 'recipe_avocado_lemon_egg',
    title: 'Crushed Avocado, Lemon & Chili Flake Toast',
    subtitle: '5-Minute Savory Fuel',
    prepTime: '5 min',
    servings: '1 hearty toast',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1/2 ripe avocado & squeeze fresh lemon',
      '1 toasted sourdough slice',
      'Flaky salt, black pepper & mild chili flakes',
    ],
    steps: [
      'Fork-mash avocado with lemon and flaky sea salt directly on warm toast.',
      'Finish with cracked pepper and a sunny sprinkle of chili flakes.',
    ],
  },
  {
    id: 'recipe_peach_sparkler',
    title: 'Minty Ginger Peach Sunroom Cooler',
    subtitle: '3-Minute Summer Refresher',
    prepTime: '3 min',
    servings: '1 glass',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      'Splash peach nectar or mashed ripe peach',
      'Cold ginger ale or sparkling water',
      'Ice & squeezed lime wedge',
    ],
    steps: [
      'Layer peach over cold ice, squeeze fresh lime, and top gently with chilled bubbles.',
    ],
  },
  {
    id: 'recipe_baked_oatmeal_cup',
    title: '6-Minute Air-Fryer or Mug Blueberry Bake',
    subtitle: 'Warm Bakery Aroma Fast',
    prepTime: '6 min',
    servings: '1 ramekin',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1/2 ripe banana mashed & 1/3 cup oats',
      '3 tbsp milk, 1 tsp maple & cinnamon',
      'Handful blueberries',
    ],
    steps: [
      'Mash banana with milk and oats inside a small mug or ramekin, dot with berries.',
      'Microwave 90s or bake 8 minutes until puffed and fragrant.',
    ],
  },
  {
    id: 'recipe_peppermint_hot_cocoa',
    title: 'Winter Cabin Peppermint Cocoa',
    subtitle: '4-Minute Cozy Cup',
    prepTime: '4 min',
    servings: '1 mug',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1 cup hot milk & 1 tbsp cocoa powder',
      '1 tbsp sugar or maple & tiny drop peppermint extract',
      'Pinch sea salt',
    ],
    steps: [
      'Whisk cocoa, sweetener, salt, and peppermint into steaming milk until smooth.',
    ],
  },
  {
    id: 'recipe_sesame_cucumber',
    title: '2-Minute Crisp Sesame Smashed Cucumbers',
    subtitle: 'Refreshing Savory Crunch',
    prepTime: '2 min',
    servings: '1 side bowl',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 crisp Persian cucumber sliced thin',
      '1 tsp soy sauce & 1 tsp rice vinegar',
      '1/2 tsp toasted sesame oil & sesame seeds',
    ],
    steps: [
      'Toss sliced cucumber in soy, vinegar, toasted sesame oil, and seeds for a snappy midday bite.',
    ],
  },
  {
    id: 'recipe_coconut_pineapple_snow',
    title: 'Creamy Pineapple Coconut Frosted Whip',
    subtitle: '3-Minute Tropical Calm',
    prepTime: '3 min',
    servings: '1 bowl',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      '1 cup frozen pineapple chunks',
      '1/3 cup chilled coconut milk & squeeze lime',
      'Pinch sea salt',
    ],
    steps: [
      'Blend frozen pineapple and coconut milk until soft-serve silky.',
      'Scoop into a chilled bowl with bright lime zest.',
    ],
  },
  {
    id: 'recipe_olive_oil_granola',
    title: '7-Minute Skillet Honey Oat Granola',
    subtitle: 'No-Oven Crunchy Yogurt Topper',
    prepTime: '7 min',
    servings: '3 servings',
    imageUrl: rewardCookiesImg,
    ingredients: [
      '1 cup rolled oats & 2 tbsp chopped nuts or seeds',
      '1 tbsp olive oil or butter & 1 tbsp honey',
      'Pinch cinnamon & sea salt',
    ],
    steps: [
      'Stir oats in a warm skillet 4 minutes until nutty gold, then drizzle honey and salt.',
      'Spread flat on a cool plate 3 minutes so clusters crisp up.',
    ],
  },
  {
    id: 'recipe_vanilla_chamomile_float',
    title: 'Iced Chamomile Vanilla Cream Steep',
    subtitle: '4-Minute Floral Iced Latte',
    prepTime: '4 min',
    servings: '1 glass',
    imageUrl: heroMorningTeaImg,
    ingredients: [
      'Chilled double-strength chamomile tea',
      'Splash cream or oat milk & vanilla syrup',
      'Clear ice cubes',
    ],
    steps: [
      'Pour cooled chamomile tea over ice and swirl in sweet vanilla cream for a serene afternoon sip.',
    ],
  },
];

export const QUOTE_REWARDS: QuoteReward[] = [
  {
    id: 'quote_unplug',
    title: 'A Moment to Unplug',
    quote: 'Almost everything will work again if you unplug it for a few minutes, including you.',
    author: 'Anne Lamott',
    reflection:
      'Nothing urgent requires you to sprint right now. Sip some water, soften your jaw, and take one slow breath before stepping back into your day.',
  },
  {
    id: 'quote_small_steps',
    title: 'Gentle Progress',
    quote: 'How we spend our days is, of course, how we spend our lives.',
    author: 'Annie Dillard',
    reflection:
      'Even a tiny pocket of warmth—making a cup of tea, sharing a kind word, or noticing sunlight on a wall—counts as living well today.',
  },
  {
    id: 'quote_patience_seasons',
    title: 'Unhurried Seasons',
    quote: 'Adopt the pace of nature: her secret is patience.',
    author: 'Ralph Waldo Emerson',
    reflection:
      'Seeds do not force themselves open in an afternoon. Give your own steady efforts room to take root without rushing.',
  },
  {
    id: 'quote_tiny_lantern',
    title: 'Soft Courage',
    quote: 'Keep a little fire burning; however small, however hidden.',
    author: 'Cormac McCarthy',
    reflection:
      'Quiet consistency—returning tomorrow with mild kindness toward yourself—matters more than noisy perfection.',
  },
  {
    id: 'quote_curiosity_door',
    title: 'Open Horizons',
    quote: 'Attention is the rarest and purest form of generosity.',
    author: 'Simone Weil',
    reflection:
      'Listening deeply to one friend, one song lyric, or your own quiet breath turns ordinary minutes luminous.',
  },
  {
    id: 'quote_quiet_harbor',
    title: 'Kindness Mirror',
    quote: 'Talk to yourself like you would to someone you love.',
    author: 'Brené Brown',
    reflection:
      'Notice the tone inside your head today—trade harsh urgency for the encouragement you would offer a tired friend.',
  },
  {
    id: 'quote_bird_by_bird',
    title: 'One Thing at a Time',
    quote: 'Bird by bird, buddy. Just take it bird by bird.',
    author: 'Anne Lamott',
    reflection:
      'Pick one tiny next step instead of carrying the whole month on your shoulders before breakfast.',
  },
  {
    id: 'quote_stillness_pond',
    title: 'Quiet Depth',
    quote: 'Within you, there is a stillness and a sanctuary to which you can retreat at any time.',
    author: 'Hermann Hesse',
    reflection:
      'Calmness is not waiting at the end of a checklist—you can touch it right now in three slow breaths.',
  },
  {
    id: 'quote_kindness_ripple',
    title: 'Everyday Generosity',
    quote: 'No act of kindness, no matter how small, is ever wasted.',
    author: 'Aesop',
    reflection:
      'A sincere compliment, a held door, or a friendly message changes an afternoon more than we ever witness.',
  },
  {
    id: 'quote_begin_again',
    title: 'Gentle Restarts',
    quote: 'Every moment is a fresh beginning.',
    author: 'T.S. Eliot',
    reflection:
      'If morning went sideways, afternoon is still completely wide open to greet softly.',
  },
  {
    id: 'quote_wonder_mary',
    title: 'Wild & Precious Day',
    quote: 'Pay attention. Be astonished. Tell about it.',
    author: 'Mary Oliver',
    reflection:
      'Notice one colorful detail on your walk or desk today and let yourself appreciate it simply for existing.',
  },
  {
    id: 'quote_small_joys',
    title: 'Quiet Abundance',
    quote: 'Enjoy the little things, for one day you may look back and realize they were the big things.',
    author: 'Robert Brault',
    reflection:
      'Warm mugs, shared laughs, and calm rainy evenings weave the happiest memories later on.',
  },
  {
    id: 'quote_slow_bloom',
    title: 'Steady Growth',
    quote: 'The day you plant the seed is not the day you eat the fruit.',
    author: 'Fabienne Fredrickson',
    reflection:
      'Celebrate showing up calmly today—even before you can measure every outward result.',
  },
  {
    id: 'quote_soft_voice',
    title: 'Inner Tenderness',
    quote: 'Be gentle with yourself. You are a child of the universe, no less than the trees and the stars.',
    author: 'Max Ehrmann',
    reflection:
      'You belong in quiet sunlit spaces without needing to earn your right to rest.',
  },
  {
    id: 'quote_curious_life',
    title: 'Playful Mind',
    quote: 'Creativity is intelligence having fun.',
    author: 'Albert Einstein',
    reflection:
      'Doodle badly, learn a silly juggle trick, or hum a chorus—play refuels deeper focus.',
  },
  {
    id: 'quote_sunshine_rain',
    title: 'After the Clouds',
    quote: 'Learn to light a candle in the darkest moments of someone’s life. Be the light that helps others see.',
    author: 'Roy T. Bennett',
    reflection:
      'Warm encouragement costs nothing and multiplies the moment you share it.',
  },
  {
    id: 'quote_music_soul',
    title: 'Rhythm of Relief',
    quote: 'Where words fail, music speaks.',
    author: 'Hans Christian Andersen',
    reflection:
      'Put on one comforting song when your brain feels tangled—melody softens knots faster than overthinking.',
  },
  {
    id: 'quote_present_hour',
    title: 'Right Here',
    quote: 'The best way to take care of the future is to take care of the present moment.',
    author: 'Thich Nhat Hanh',
    reflection:
      'Drop into what your hands and senses feel right now; the rest will unfold step by step.',
  },
  {
    id: 'quote_brave_enough',
    title: 'Quiet Bravery',
    quote: 'Courage doesn’t always roar. Sometimes courage is the quiet voice saying I will try again tomorrow.',
    author: 'Mary Anne Radmacher',
    reflection:
      'Rest tonight knowing that tomorrow’s lighter version of you has got your back.',
  },
  {
    id: 'quote_shared_table',
    title: 'True Connection',
    quote: 'A single rose can be my garden; a single friend, my world.',
    author: 'Leo Buscaglia',
    reflection:
      'Send one thoughtful check-in to somebody whose friendship makes life brighter.',
  },
  {
    id: 'quote_ocean_calm',
    title: 'Wide Horizons',
    quote: 'Rest is not idleness, and to lie sometimes on the grass under trees is no waste of time.',
    author: 'John Lubbock',
    reflection:
      'Step back from productivity metrics for ten minutes; clouds and leaves do good work in silence.',
  },
  {
    id: 'quote_warm_tea',
    title: 'Simple Rituals',
    quote: 'There is something in the nature of tea that leads us into a world of quiet contemplation of life.',
    author: 'Lin Yutang',
    reflection:
      'Hold a warm mug with both hands before opening the next browser tab.',
  },
  {
    id: 'quote_patience_craft',
    title: 'Craftsmanship of Days',
    quote: 'Little by little, one travels far.',
    author: 'J.R.R. Tolkien',
    reflection:
      'Ten honest minutes every day beats an exhausting marathon once a season.',
  },
  {
    id: 'quote_hopeful_wings',
    title: 'Resilient Hope',
    quote: 'Hope is the thing with feathers that perches in the soul.',
    author: 'Emily Dickinson',
    reflection:
      'Even on heavy days, curiosity and small kindnesses keep your spirit lighter than gravity.',
  },
  {
    id: 'quote_open_book',
    title: 'Good Company',
    quote: 'A room without books is like a body without a soul.',
    author: 'Marcus Tullius Cicero',
    reflection:
      'Read even four unhurried pages tonight just because a story feels comforting.',
  },
  {
    id: 'quote_morning_glow',
    title: 'New Daylight',
    quote: 'Write it on your heart that every day is the best day in the year.',
    author: 'Ralph Waldo Emerson',
    reflection:
      'Even rainy Tuesdays carry tiny sparks if you look gently for them.',
  },
  {
    id: 'quote_gratitude_door',
    title: 'Grateful Eyes',
    quote: 'Gratitude turns what we have into enough.',
    author: 'Melody Beattie',
    reflection:
      'Naming two ordinary comforts right now softens comparison immediately.',
  },
  {
    id: 'quote_peace_stride',
    title: 'Unhurried Walk',
    quote: 'Nothing can bring you peace but yourself.',
    author: 'Ralph Waldo Emerson',
    reflection:
      'Quiet inner steadiness travels with you into every room you enter.',
  },
  {
    id: 'quote_wonder_stars',
    title: 'Starlit Perspective',
    quote: 'Look up at the stars and not down at your feet.',
    author: 'Stephen Hawking',
    reflection:
      'Zoom out gently when small annoyances feel oversized—you are part of an extraordinary sky.',
  },
  {
    id: 'quote_friendly_heart',
    title: 'Warm Presence',
    quote: 'Be kind, for everyone you meet is fighting a harder battle.',
    author: 'Ian Maclaren',
    reflection:
      'Patience with strangers and patience with yourself share the exact same root.',
  },
  {
    id: 'quote_harvest_joy',
    title: 'Seeds of Tomorrow',
    quote: 'Don’t judge each day by the harvest you reap, but by the seeds that you plant.',
    author: 'Robert Louis Stevenson',
    reflection:
      'Every honest question, sketch, or kind word planted today counts meaningfully.',
  },
  {
    id: 'quote_home_heart',
    title: 'Quiet Harbor',
    quote: 'Home is not a place, it is a feeling of safe stillness.',
    author: 'Sunbeam Sanctuary Journal',
    reflection:
      'Take three soft breaths and thank yourself for carving out five calm, ad-free minutes.',
  },
];

export const VIDEO_REWARD = VIDEO_REWARDS[0];
export const RECIPE_REWARD = RECIPE_REWARDS[0];
export const QUOTE_REWARD = QUOTE_REWARDS[0];

export const REWARD_CATALOG: CuratedRewardItem[] = [
  ...VIDEO_REWARDS.map((v) => ({
    id: v.id,
    kind: 'video' as const,
    title: v.title,
    subtitle: v.subtitle,
  })),
  ...RECIPE_REWARDS.map((r) => ({
    id: r.id,
    kind: 'recipe' as const,
    title: r.title,
    subtitle: `${r.prepTime} · ${r.servings}`,
  })),
  ...QUOTE_REWARDS.map((q) => ({
    id: q.id,
    kind: 'quote' as const,
    title: q.title,
    subtitle: q.author,
  })),
];

export const SUGGESTED_CHAT_TOPICS = [
  {
    name: 'Morning Tea & Check-In',
    topic: 'Daily Check-In',
    description: 'Say hello, share what kind of tea or coffee you are having, and set one gentle intention.',
  },
  {
    name: 'Small Wins Today',
    topic: 'Gratitude',
    description: 'Celebrate ordinary victories—finishing laundry, stepping outside, or getting through a tough call.',
  },
  {
    name: 'Cozy Recipes & Books',
    topic: 'Cozy Living',
    description: 'Swap comforting recipes, quiet reading recommendations, and rainy-day playlists.',
  },
];

export const SUNBEAM_FALLBACK_ORIGIN = 'https://sunbeam-joy.netlify.app';
export const SUNBEAM_FALLBACK_HOST = 'sunbeam-joy.netlify.app';

export function getSunbeamOriginUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    return window.location.origin.replace(/\/+$/, '');
  }
  return SUNBEAM_FALLBACK_ORIGIN;
}

export function getSunbeamHostLabel(): string {
  if (typeof window !== 'undefined' && window.location?.host) {
    return window.location.host;
  }
  return SUNBEAM_FALLBACK_HOST;
}

export function buildSunbeamShareUrl(suffix = ''): string {
  const origin = getSunbeamOriginUrl();
  if (!suffix) return origin;
  if (typeof window !== 'undefined' && window.location?.pathname) {
    if (suffix.startsWith('#')) {
      const basePath = window.location.pathname || '/';
      return `${origin}${basePath}${suffix}`;
    }
    const rawPath = window.location.pathname;
    const dirPath = rawPath.endsWith('.html')
      ? rawPath.replace(/\/[^/]*$/, '')
      : rawPath.replace(/\/+$/, '');
    if (suffix.startsWith('/?')) {
      return `${origin}${dirPath}/${suffix.slice(1)}`;
    }
    if (suffix.startsWith('?')) {
      return `${origin}${dirPath}/${suffix}`;
    }
  }
  return suffix.startsWith('/') ? `${origin}${suffix}` : `${origin}/${suffix}`;
}

export const SUNBEAM_LIVE_URL = getSunbeamOriginUrl();

export type CafeStatusBadge =
  | 'Studying with rain'
  | 'Drinking tea'
  | 'Taking a deep breath'
  | 'Learning Spanish lyrics';

export const CAFE_STATUS_BADGES: CafeStatusBadge[] = [
  'Studying with rain',
  'Drinking tea',
  'Taking a deep breath',
  'Learning Spanish lyrics',
];

export interface SimulatedCafeRegular {
  visitorId: string;
  displayName: string;
  city: string;
  avatarKind: CompanionSpecies;
  statusBadge: CafeStatusBadge;
  seatIndex: number;
}

export const SIMULATED_CAFE_REGULARS: SimulatedCafeRegular[] = [
  {
    visitorId: 'sim_maya_tokyo',
    displayName: 'Maya · Tokyo',
    city: 'Tokyo',
    avatarKind: 'cat',
    statusBadge: 'Studying with rain',
    seatIndex: 1,
  },
  {
    visitorId: 'sim_mateo_madrid',
    displayName: 'Mateo · Madrid',
    city: 'Madrid',
    avatarKind: 'fox',
    statusBadge: 'Learning Spanish lyrics',
    seatIndex: 3,
  },
  {
    visitorId: 'sim_linnea_stockholm',
    displayName: 'Linnea · Stockholm',
    city: 'Stockholm',
    avatarKind: 'sprout',
    statusBadge: 'Drinking tea',
    seatIndex: 5,
  },
  {
    visitorId: 'sim_oliver_portland',
    displayName: 'Oliver · Portland',
    city: 'Portland',
    avatarKind: 'cat',
    statusBadge: 'Taking a deep breath',
    seatIndex: 7,
  },
  {
    visitorId: 'sim_hana_seoul',
    displayName: 'Hana · Seoul',
    city: 'Seoul',
    avatarKind: 'fox',
    statusBadge: 'Drinking tea',
    seatIndex: 9,
  },
];

export interface SunbeamRadioStation {
  id: string;
  title: string;
  subtitle: string;
  youtubeId: string;
}

export const SUNBEAM_RADIO_STATIONS: SunbeamRadioStation[] = [
  {
    id: 'tokyo_lofi',
    title: 'Rainy Tokyo Lo-Fi',
    subtitle: '24/7 mellow beats to study & unwind',
    youtubeId: 'jfKfPfyJRdk',
  },
  {
    id: 'acoustic_birds',
    title: 'Acoustic Guitar & Birds',
    subtitle: 'Sunny morning fingerstyle & garden breeze',
    youtubeId: 'D1lH55N72U0',
  },
  {
    id: 'classical_piano',
    title: 'Classical Piano for Focus',
    subtitle: 'Debussy & gentle solo conservatory keys',
    youtubeId: 'CvFH_6DNRCY',
  },
  {
    id: 'latin_acoustic',
    title: 'Latin & World Acoustic',
    subtitle: 'Warm bossa nova & nylon-string guitar',
    youtubeId: 'TwVzBrMx1Xk',
  },
];

export interface SeededForestItem {
  id: string;
  planterName: string;
  kind: 'sunflower' | 'tree' | 'mushroom';
  wish: string;
  x: number;
  y: number;
}

export const FOREST_GOAL_TARGET = 1000;
export const FOREST_BASELINE_COUNT = 742;

export const SEEDED_FOREST_PLANTINGS: SeededForestItem[] = [
  { id: 'seed_t1', planterName: 'Clara', kind: 'tree', wish: 'Steady breath for a calm week ahead.', x: 110, y: 210 },
  { id: 'seed_s1', planterName: 'Kenji', kind: 'sunflower', wish: 'Warm tea and gentle deadlines today.', x: 210, y: 270 },
  { id: 'seed_m1', planterName: 'Nora', kind: 'mushroom', wish: 'May small joys find you this evening.', x: 295, y: 315 },
  { id: 'seed_s2', planterName: 'Mateo', kind: 'sunflower', wish: 'Singing loudly even when shy!', x: 385, y: 235 },
  { id: 'seed_t2', planterName: 'Sora', kind: 'tree', wish: 'Sending quiet courage to anyone reading.', x: 485, y: 195 },
  { id: 'seed_s3', planterName: 'Elena', kind: 'sunflower', wish: 'Grateful for golden afternoon light.', x: 575, y: 290 },
  { id: 'seed_m2', planterName: 'Liam', kind: 'mushroom', wish: 'Sleep deep and wake up rested.', x: 665, y: 335 },
  { id: 'seed_t3', planterName: 'Amina', kind: 'tree', wish: 'Kindness multiplies when shared freely.', x: 755, y: 220 },
  { id: 'seed_s4', planterName: 'Juniper', kind: 'sunflower', wish: 'You are doing better than you realize.', x: 865, y: 280 },
];

export const BREATHE_AFFIRMATIONS: string[] = [
  'Your shoulders can drop now. You are safe in this moment, and nothing needs to be rushed.',
  'Notice how much softer the room feels after sixty quiet seconds. Carry this steadiness forward.',
  'One gentle breath at a time is more than enough. You have handled hard moments before, and you are here.',
];

// =====================================================================
// Wave 1: Live Global Mascot Stage, Sanctuary Studio & Catch the Flamingo
// =====================================================================

export type GlobalMascotSpecies =
  | 'flamingo'
  | 'tiger'
  | 'cat'
  | 'lion'
  | 'elephant'
  | 'snake';

export type GlobalMascotCoat =
  | 'classic'
  | 'cosmic_blue'
  | 'sunset_gold'
  | 'galaxy_purple'
  | 'emerald_mint'
  | 'rose_pink';

export type GlobalMascotEnv =
  | 'christmas_tree'
  | 'milky_way'
  | 'tokyo_rooftop'
  | 'tropical_beach';

export type GlobalMascotAction =
  | 'sleeping'
  | 'space_glide'
  | 'sipping_cocoa'
  | 'cosmic_battle';

export type SanctuarySpecies =
  | 'flamingo'
  | 'cat'
  | 'tiger'
  | 'lion'
  | 'elephant'
  | 'snake'
  | 'fox'
  | 'sprout'
  | 'toucan'
  | 'chameleon'
  | 'redpanda'
  | 'axolotl';

export type SanctuaryPattern = 'solid' | 'speckles' | 'stripes' | 'heart' | 'ombre';

export type SanctuaryBeakGradient =
  | 'sunset_classic'
  | 'mango_flame'
  | 'aurora_prism'
  | 'starlight_gold';

export type SanctuaryAccessory =
  | 'none'
  | 'crown'
  | 'scarf'
  | 'glasses'
  | 'flower_crown'
  | 'wizard_hat';

export type SanctuaryRitualId = 'wash' | 'brush' | 'lullaby';

export interface CoatColorThemeMeta {
  id: GlobalMascotCoat;
  label: string;
  primary: string;
  secondary: string;
}

export const GLOBAL_MASCOT_SPECIES: { id: GlobalMascotSpecies; label: string }[] = [
  { id: 'flamingo', label: 'Flamingo' },
  { id: 'tiger', label: 'Tiger' },
  { id: 'cat', label: 'Cat' },
  { id: 'lion', label: 'Lion' },
  { id: 'elephant', label: 'Elephant' },
  { id: 'snake', label: 'Garden Snake' },
];

export const GLOBAL_MASCOT_COATS: CoatColorThemeMeta[] = [
  { id: 'classic', label: 'Classic', primary: '#F3949D', secondary: '#FFE1E4' },
  { id: 'cosmic_blue', label: 'Cosmic Blue', primary: '#5E85D6', secondary: '#C4D9FF' },
  { id: 'sunset_gold', label: 'Sunset Gold', primary: '#E8A849', secondary: '#FCE5B0' },
  { id: 'galaxy_purple', label: 'Galaxy Purple', primary: '#8F71C7', secondary: '#DFD2FA' },
  { id: 'emerald_mint', label: 'Emerald Mint', primary: '#5FA686', secondary: '#CDECD9' },
  { id: 'rose_pink', label: 'Rose Pink', primary: '#E37C95', secondary: '#FAD9E2' },
];

export const GLOBAL_MASCOT_ENVS: {
  id: GlobalMascotEnv;
  label: string;
  caption: string;
}[] = [
  {
    id: 'christmas_tree',
    label: 'Cozy Christmas Tree',
    caption: 'Twinkling evergreen lights beside a crackling hearth',
  },
  {
    id: 'milky_way',
    label: 'Milky Way Space',
    caption: 'Drifting softly through warm golden nebulae and stardust',
  },
  {
    id: 'tokyo_rooftop',
    label: 'Rainy Tokyo Rooftop',
    caption: 'Lantern-lit quiet skyline under gentle evening raindrops',
  },
  {
    id: 'tropical_beach',
    label: 'Sunny Tropical Beach',
    caption: 'Swaying palms, warm sand, and sunlit ocean ripples',
  },
];

export const GLOBAL_MASCOT_ACTIONS: { id: GlobalMascotAction; label: string }[] = [
  { id: 'sleeping', label: 'Sleeping Peacefully (Zzz)' },
  { id: 'space_glide', label: 'Gliding with Star Trails' },
  { id: 'sipping_cocoa', label: 'Sipping Steaming Cocoa' },
  { id: 'cosmic_battle', label: 'Battling Cosmic Shadow Villain' },
];

export interface SanctuarySpeciesMeta {
  id: SanctuarySpecies;
  label: string;
  defaultName: string;
  defaultPrimary: string;
  defaultSecondary: string;
  groomLabel: string;
  tagline: string;
  sunDropsCost: number;
  starShardsCost: number;
  starterEligible?: boolean;
  earnHint: string;
}

export const STARTER_COLOR_HEXES = ['#F08B98', '#F3EBDD', '#FADCE0', '#DFC5AA'] as const;

export const SANCTUARY_SPECIES_LIST: SanctuarySpeciesMeta[] = [
  {
    id: 'flamingo',
    label: 'Flamingo',
    defaultName: 'Pippa',
    defaultPrimary: '#F08B98',
    defaultSecondary: '#FADCE0',
    groomLabel: 'Feather Trim & Comb',
    tagline: 'Balances gracefully on one leg while daydreaming.',
    sunDropsCost: 0,
    starShardsCost: 0,
    starterEligible: true,
    earnHint: 'Free starter companion',
  },
  {
    id: 'cat',
    label: 'Cat',
    defaultName: 'Sunny',
    defaultPrimary: '#F3EBDD',
    defaultSecondary: '#DFC5AA',
    groomLabel: 'Whisker & Fur Brush',
    tagline: 'Purrs in rhythm with soft raindrops.',
    sunDropsCost: 6,
    starShardsCost: 0,
    starterEligible: true,
    earnHint: 'Care rituals, Pond Quests & Study Sprints',
  },
  {
    id: 'sprout',
    label: 'Pocket Sprout',
    defaultName: 'Pip',
    defaultPrimary: '#7D9B82',
    defaultSecondary: '#C86D51',
    groomLabel: 'Leaf Prune & Mist',
    tagline: 'Unfurls fresh sunlit leaves when cared for gently.',
    sunDropsCost: 8,
    starShardsCost: 0,
    earnHint: 'Care rituals, Study Sprints & Cloud Hop drops',
  },
  {
    id: 'fox',
    label: 'Fox',
    defaultName: 'Maple',
    defaultPrimary: '#D4744A',
    defaultSecondary: '#FFFDF9',
    groomLabel: 'Fluffy Tail Brush',
    tagline: 'Tucks its bushy tail neatly beside teacups.',
    sunDropsCost: 10,
    starShardsCost: 1,
    earnHint: 'Sun Drops + 1 Star Shard from mini-games or streaks',
  },
  {
    id: 'snake',
    label: 'Garden Snake',
    defaultName: 'Clover',
    defaultPrimary: '#7AA67E',
    defaultSecondary: '#DFECDA',
    groomLabel: 'Scale Shine & Polish',
    tagline: 'Coils cheerfully around warm sunbeams.',
    sunDropsCost: 12,
    starShardsCost: 1,
    earnHint: 'Sun Drops + 1 Star Shard from mini-games or streaks',
  },
  {
    id: 'elephant',
    label: 'Elephant',
    defaultName: 'Pebble',
    defaultPrimary: '#9AA8B5',
    defaultSecondary: '#D8E0E8',
    groomLabel: 'Ear Mist & Polish',
    tagline: 'Remembers every tiny kindness you show today.',
    sunDropsCost: 14,
    starShardsCost: 2,
    earnHint: 'Earn Star Shards in Comet Rush, Cloud Hop & Pond Combos',
  },
  {
    id: 'tiger',
    label: 'Tiger',
    defaultName: 'Bramble',
    defaultPrimary: '#E38B47',
    defaultSecondary: '#FFF3DF',
    groomLabel: 'Stripe Fur Trim',
    tagline: 'Fiercely gentle guardian of sunny naps.',
    sunDropsCost: 16,
    starShardsCost: 2,
    earnHint: 'Earn Star Shards in Starlight/Comet Rush & Cloud Hop',
  },
  {
    id: 'lion',
    label: 'Lion',
    defaultName: 'Saffron',
    defaultPrimary: '#E5AE58',
    defaultSecondary: '#A86234',
    groomLabel: 'Golden Mane Trim',
    tagline: 'Wears a warm sunlit mane and loves chamomile.',
    sunDropsCost: 18,
    starShardsCost: 3,
    earnHint: 'Higher-difficulty game clears & streak milestones',
  },
  {
    id: 'toucan',
    label: 'Toucan',
    defaultName: 'Mango',
    defaultPrimary: '#2A2B36',
    defaultSecondary: '#F4A236',
    groomLabel: 'Tropical Beak Polish',
    tagline: 'Flaunts a rainbow tropical beak & hops for star-berries.',
    sunDropsCost: 48,
    starShardsCost: 3,
    earnHint: 'Multi-day Star Shards from Comet Rush, Cloud Hop 1400m+ & care streaks',
  },
  {
    id: 'chameleon',
    label: 'Chameleon',
    defaultName: 'Pascal',
    defaultPrimary: '#5FA686',
    defaultSecondary: '#F4C458',
    groomLabel: 'Crest Mist & Shine',
    tagline: 'Shifts vibrant crest colors along with your room weather.',
    sunDropsCost: 68,
    starShardsCost: 4,
    earnHint: 'Multi-day Star Shards from high-difficulty clears & milestones',
  },
  {
    id: 'redpanda',
    label: 'Red Panda',
    defaultName: 'Kiko',
    defaultPrimary: '#C95D3A',
    defaultSecondary: '#FFF4E6',
    groomLabel: 'Ringed Tail Brush',
    tagline: 'Stands on fluffy paws to inspect cinnamon snacks & koi.',
    sunDropsCost: 95,
    starShardsCost: 5,
    earnHint: 'Veteran Star Shards from Comet Rush & 1400m+ Cloud Hop runs',
  },
  {
    id: 'axolotl',
    label: 'Axolotl',
    defaultName: 'Bubbles',
    defaultPrimary: '#F7B2C4',
    defaultSecondary: '#E56D91',
    groomLabel: 'Frill Mist & Swim',
    tagline: 'Smiles beside your koi pond with feathery coral gills.',
    sunDropsCost: 140,
    starShardsCost: 7,
    earnHint: 'Master sanctuary companion · multi-day Koi combos & Comet Rush clears',
  },
];

export interface SanctuaryPaletteMeta {
  name: string;
  hex: string;
  sunDropsCost: number;
  starShardsCost: number;
  starterFree?: boolean;
  earnHint: string;
}

export const SANCTUARY_STANDARD_PALETTES: SanctuaryPaletteMeta[] = [
  { name: 'Flamingo Rose', hex: '#F08B98', sunDropsCost: 0, starShardsCost: 0, starterFree: true, earnHint: 'Starter coat shade' },
  { name: 'Cream Oat', hex: '#F3EBDD', sunDropsCost: 0, starShardsCost: 0, starterFree: true, earnHint: 'Starter coat shade' },
  { name: 'Warm Terracotta', hex: '#D4744A', sunDropsCost: 3, starShardsCost: 0, earnHint: 'Daily care & pond catches' },
  { name: 'Sage Leaf', hex: '#7D9B82', sunDropsCost: 3, starShardsCost: 0, earnHint: 'Daily care & study sprints' },
  { name: 'Honey Gold', hex: '#E5AE58', sunDropsCost: 4, starShardsCost: 0, earnHint: 'Pond quests & Cloud Hop' },
  { name: 'Misty Slate', hex: '#9AA8B5', sunDropsCost: 4, starShardsCost: 0, earnHint: 'Pond quests & Study Room' },
  { name: 'Blush Peach', hex: '#F3B49F', sunDropsCost: 5, starShardsCost: 0, earnHint: 'Care rituals & drops' },
  { name: 'Lavender Mist', hex: '#B9A4D8', sunDropsCost: 5, starShardsCost: 1, earnHint: 'Sun Drops + 1 Star Shard' },
  { name: 'Sky Cornflower', hex: '#7FA8D6', sunDropsCost: 6, starShardsCost: 1, earnHint: 'Sun Drops + 1 Star Shard' },
  { name: 'Buttercream', hex: '#F4D57D', sunDropsCost: 5, starShardsCost: 0, earnHint: 'Care rituals & Cloud Hop' },
  { name: 'Chestnut Cocoa', hex: '#9E6B52', sunDropsCost: 6, starShardsCost: 0, earnHint: 'Study sprints & care' },
  { name: 'Mint Moss', hex: '#8CC4A8', sunDropsCost: 6, starShardsCost: 1, earnHint: 'Sun Drops + 1 Star Shard' },
];

export interface CosmicRarePalette {
  id: string;
  name: string;
  primaryHex: string;
  secondaryHex: string;
  sunDropsCost: number;
  starShardsCost: number;
  earnHint: string;
}

export const COSMIC_RARE_PALETTES: CosmicRarePalette[] = [
  {
    id: 'nebula_indigo',
    name: 'Nebula Indigo',
    primaryHex: '#4E5CA8',
    secondaryHex: '#BAC6FF',
    sunDropsCost: 12,
    starShardsCost: 2,
    earnHint: 'Catch the Flamingo expedition OR 12 Drops + 2 Shards',
  },
  {
    id: 'stardust_teal',
    name: 'Stardust Teal',
    primaryHex: '#3B9491',
    secondaryHex: '#B8F2EC',
    sunDropsCost: 14,
    starShardsCost: 2,
    earnHint: 'Catch the Flamingo expedition OR 14 Drops + 2 Shards',
  },
  {
    id: 'aurora_violet',
    name: 'Aurora Violet',
    primaryHex: '#8459B8',
    secondaryHex: '#F3D0FF',
    sunDropsCost: 16,
    starShardsCost: 3,
    earnHint: 'Catch the Flamingo expedition OR 16 Drops + 3 Shards',
  },
  {
    id: 'comet_gold',
    name: 'Comet Gold',
    primaryHex: '#D8962E',
    secondaryHex: '#FFF0AC',
    sunDropsCost: 18,
    starShardsCost: 4,
    earnHint: 'Catch the Flamingo expedition OR 18 Drops + 4 Shards',
  },
];

export interface SanctuaryBeakGradientMeta {
  id: SanctuaryBeakGradient;
  label: string;
  stops: [string, string, string];
  sunDropsCost: number;
  starShardsCost: number;
  earnHint: string;
}

export const SANCTUARY_BEAK_GRADIENTS: SanctuaryBeakGradientMeta[] = [
  {
    id: 'sunset_classic',
    label: 'Sunset Tangerine',
    stops: ['#FFD166', '#F4A236', '#E05263'],
    sunDropsCost: 0,
    starShardsCost: 0,
    earnHint: 'Starter beak gradient',
  },
  {
    id: 'mango_flame',
    label: 'Mango Coral',
    stops: ['#FFE37E', '#FF8E53', '#D7385E'],
    sunDropsCost: 6,
    starShardsCost: 1,
    earnHint: 'Sun Drops + 1 Star Shard',
  },
  {
    id: 'aurora_prism',
    label: 'Aurora Prism',
    stops: ['#7BE3D0', '#6BA2E8', '#9D6BE8'],
    sunDropsCost: 8,
    starShardsCost: 2,
    earnHint: 'Cloud Hop milestones or Comet Rush',
  },
  {
    id: 'starlight_gold',
    label: 'Celestial Gold',
    stops: ['#FFF4B8', '#F4C458', '#C67B28'],
    sunDropsCost: 10,
    starShardsCost: 3,
    earnHint: 'Comet Rush / high-combo Pond clear',
  },
];

export const SANCTUARY_PATTERNS: {
  id: SanctuaryPattern;
  label: string;
  sunDropsCost: number;
  starShardsCost: number;
  earnHint: string;
}[] = [
  { id: 'solid', label: 'Solid Coat', sunDropsCost: 0, starShardsCost: 0, earnHint: 'Starter pattern' },
  { id: 'speckles', label: 'Starry Speckles', sunDropsCost: 5, starShardsCost: 0, earnHint: 'Daily care & Koi Pond' },
  { id: 'stripes', label: 'Cozy Stripes', sunDropsCost: 7, starShardsCost: 1, earnHint: 'Sun Drops + 1 Star Shard' },
  { id: 'heart', label: 'Heart Patch', sunDropsCost: 9, starShardsCost: 1, earnHint: 'Sun Drops + 1 Star Shard' },
  { id: 'ombre', label: 'Soft Ombré', sunDropsCost: 12, starShardsCost: 2, earnHint: 'Sun Drops + 2 Star Shards' },
];

export const SANCTUARY_ACCESSORIES: {
  id: SanctuaryAccessory;
  label: string;
  sunDropsCost: number;
  starShardsCost: number;
  earnHint: string;
}[] = [
  { id: 'none', label: 'Natural', sunDropsCost: 0, starShardsCost: 0, earnHint: 'Always available' },
  { id: 'flower_crown', label: 'Flower Crown', sunDropsCost: 0, starShardsCost: 0, earnHint: 'Starter accessory' },
  { id: 'scarf', label: 'Cozy Scarf', sunDropsCost: 6, starShardsCost: 0, earnHint: 'Care rituals & study sprints' },
  { id: 'glasses', label: 'Star Glasses', sunDropsCost: 8, starShardsCost: 1, earnHint: 'Sun Drops + 1 Star Shard' },
  { id: 'crown', label: 'Tiny Crown', sunDropsCost: 14, starShardsCost: 2, earnHint: 'Sun Drops + 2 Star Shards' },
  { id: 'wizard_hat', label: 'Wizard Hat', sunDropsCost: 16, starShardsCost: 3, earnHint: 'Higher-difficulty game clears' },
];

export const SUPPORTER_COSMETIC_PERK = {
  id: 'supporter_golden_halo',
  label: 'Golden Sanctuary Halo ✨',
  description:
    'Optional honor-system thank-you shimmer for Buy Me a Coffee / PayPal supporters. Gameplay cosmetics above always stay earned through play.',
};

export const SANCTUARY_EVOLUTION_MILESTONES: {
  day: number;
  title: string;
  reward: string;
}[] = [
  { day: 1, title: 'Day 1 · Cozy Rug', reward: 'Warm woven floor mat unlocked' },
  { day: 3, title: 'Day 3 · Woven Nest', reward: 'Plush resting nest added to habitat' },
  { day: 7, title: 'Day 7 · Wooden Toys', reward: 'Carved toys + Week 1 Keepsake Postcard' },
  { day: 14, title: 'Day 14 · Fireflies', reward: 'Golden evening fireflies + Week 2 Keepsake' },
  { day: 21, title: 'Day 21 · Potted Ferns', reward: 'Lush indoor ferns + Week 3 Keepsake' },
  { day: 30, title: 'Day 30 · Starlight Skylight', reward: 'Celestial sanctuary roof + Golden Crown' },
];

export const FLAMINGO_EXPEDITION_SENTENCES: string[] = [
  'Starlight carries gentle travelers home across the Milky Way.',
  'Follow the golden trail softly through quiet velvet galaxies.',
  'Every small step of patience brings distant wings closer.',
  'Warm constellations guide our friendly flamingo through space.',
  'Breathe calmly and let stardust settle around your shoulders.',
];

// =====================================================================
// Wave 2: GTA-Style Retro Radio, Spin a Classic Vinyl & Crystal Garden
// =====================================================================

export interface RetroRadioStation {
  id: string;
  dialFreq: string;
  shortName: string;
  title: string;
  eraTag: string;
  description: string;
  youtubeId: string;
  accentHex: string;
}

export const RETRO_RADIO_STATIONS: RetroRadioStation[] = [
  {
    id: 'golden_oldies',
    dialFreq: '88.5 FM',
    shortName: 'Oldies 58',
    title: 'Golden Oldies & 50s/60s Classics',
    eraTag: '1950s–1960s Crooners',
    description: 'Volare, sunlit Italian Riviera serenades & velvet vinyl warmth.',
    youtubeId: '6jWsIpAbo-8',
    accentHex: '#E5AE58',
  },
  {
    id: 'west_coast_90s',
    dialFreq: '93.7 FM',
    shortName: 'Los Santos 93',
    title: 'West Coast 90s Hip-Hop & Funk',
    eraTag: '1990s G-Funk & Groove',
    description: 'Cruising palm-lined sunset boulevards with smooth funk basslines.',
    youtubeId: 'S0x8J2L4M_s',
    accentHex: '#D4744A',
  },
  {
    id: 'late_night_jazz',
    dialFreq: '98.3 FM',
    shortName: 'Velvet Jazz',
    title: 'Late-Night Jazz & Soul Lounge',
    eraTag: 'Midnight Sax & Rhodes',
    description: 'Warm upright bass, brushed drums, and cozy corner café brass.',
    youtubeId: 'Dx5qFachd3A',
    accentHex: '#8F71C7',
  },
  {
    id: 'acoustic_latin',
    dialFreq: '101.9 FM',
    shortName: 'Sol Acoustic',
    title: 'Acoustic & Latin Guitar',
    eraTag: 'Mariachi & Bossa Nova',
    description: 'Nylon-string boleros, sunlit Rio bossa nova & fireside chords.',
    youtubeId: 'TwVzBrMx1Xk',
    accentHex: '#5FA686',
  },
  {
    id: 'rainy_study_lofi',
    dialFreq: '106.4 FM',
    shortName: 'Rainy Lo-Fi',
    title: 'Rainy Study Lo-Fi Beats',
    eraTag: '24/7 Chill Homework',
    description: 'Gentle tape hiss, soft raindrops, and calm late-night focus loops.',
    youtubeId: 'jfKfPfyJRdk',
    accentHex: '#5E85D6',
  },
];

export interface ClassicVinylRecord {
  id: string;
  title: string;
  artist: string;
  year: string;
  stationName: string;
  youtubeId: string;
  story: string;
  triviaQuestion: string;
  triviaOptions: string[];
  triviaCorrectIndex: number;
}

export const CLASSIC_VINYL_RECORDS: ClassicVinylRecord[] = [
  {
    id: 'vinyl_volare',
    title: 'Nel Blu Dipinto di Blu (Volare)',
    artist: 'Domenico Modugno',
    year: '1958',
    stationName: 'Golden Oldies 88.5 FM',
    youtubeId: '6jWsIpAbo-8',
    story:
      'Modugno dreamed of painting his hands and face blue to vanish into the sky—turning a whimsical daydream into Italy’s most beloved global singalong.',
    triviaQuestion: 'What does “Volare” mean in Italian?',
    triviaOptions: ['To dance in moonlight', 'To fly', 'To sail home'],
    triviaCorrectIndex: 1,
  },
  {
    id: 'vinyl_sukiyaki',
    title: 'Ue o Muite Arukō (Sukiyaki)',
    artist: 'Kyu Sakamoto',
    year: '1961',
    stationName: 'Golden Oldies 88.5 FM',
    youtubeId: 'C35DrtPlUbc',
    story:
      'Written during a quiet evening walk home, its uplifting whistle became the only all-Japanese song to reach #1 on the US pop charts.',
    triviaQuestion: 'What gesture does the song encourage so tears won’t fall?',
    triviaOptions: ['Looking up as you walk', 'Running to the station', 'Closing your umbrella'],
    triviaCorrectIndex: 0,
  },
  {
    id: 'vinyl_lavie',
    title: 'La Vie en Rose',
    artist: 'Édith Piaf',
    year: '1947',
    stationName: 'Late-Night Jazz 98.3 FM',
    youtubeId: 'iv56J8kQrD0',
    story:
      'Piaf scribbled the lyrics on a café paper tablecloth for a close friend—creating a timeless emblem of seeing the gentle beauty in ordinary life.',
    triviaQuestion: 'Where did Édith Piaf famously draft the song’s early lyrics?',
    triviaOptions: ['On a Paris café napkin', 'On a train ticket', 'Inside a guitar case'],
    triviaCorrectIndex: 0,
  },
  {
    id: 'vinyl_ipanema',
    title: 'Garota de Ipanema',
    artist: 'Tom Jobim & Astrud Gilberto',
    year: '1964',
    stationName: 'Acoustic & Latin 101.9 FM',
    youtubeId: 'KJzWGKGpjRg',
    story:
      'Astrud Gilberto stepped up to the studio mic with zero prior commercial recordings and sang the English verse in one breezy, unforgettable take.',
    triviaQuestion: 'Which seaside neighborhood in Rio inspired the song?',
    triviaOptions: ['Copacabana Harbor', 'Ipanema Beach', 'Santa Teresa'],
    triviaCorrectIndex: 1,
  },
  {
    id: 'vinyl_besame',
    title: 'Bésame Mucho',
    artist: 'Consuelo Velázquez',
    year: '1940',
    stationName: 'Acoustic & Latin 101.9 FM',
    youtubeId: 'kijpcUv-b8M',
    story:
      'Mexican concert pianist Consuelo Velázquez composed this sweeping bolero at age 16 before ever falling in love, turning longing into pure melody.',
    triviaQuestion: 'What classical instrument did composer Consuelo Velázquez play?',
    triviaOptions: ['Concert piano', 'Cello', 'Accordion'],
    triviaCorrectIndex: 0,
  },
  {
    id: 'vinyl_mariachi',
    title: 'Canción del Mariachi',
    artist: 'Los Lobos & Antonio Banderas',
    year: '1995',
    stationName: 'Acoustic & Latin 101.9 FM',
    youtubeId: '1nA6f6vDxtg',
    story:
      'Recorded with blazing acoustic guitarrón and requinto guitars in East LA, celebrating craftsmanship, pride, and music played from the heart.',
    triviaQuestion: 'Which phrase opens the chorus (“with my heart”)?',
    triviaOptions: ['Con el corazón', 'Bajo la luna', 'En la montaña'],
    triviaCorrectIndex: 0,
  },
];

export type ReferralCrystalKind = 'citrine' | 'rose_quartz' | 'aquamarine' | 'amethyst';

export const CRYSTAL_GARDEN_META: Record<
  ReferralCrystalKind,
  { label: string; primaryHex: string; facetHex: string; glowHex: string }
> = {
  citrine: {
    label: 'Sunbeam Citrine',
    primaryHex: '#E8A849',
    facetHex: '#FFF0B8',
    glowHex: 'rgba(232, 168, 73, 0.35)',
  },
  rose_quartz: {
    label: 'Warm Rose Quartz',
    primaryHex: '#E58A9C',
    facetHex: '#FFE0E8',
    glowHex: 'rgba(229, 138, 156, 0.35)',
  },
  aquamarine: {
    label: 'Sky Aquamarine',
    primaryHex: '#5CA3B8',
    facetHex: '#CBEFF7',
    glowHex: 'rgba(92, 163, 184, 0.35)',
  },
  amethyst: {
    label: 'Starlight Amethyst',
    primaryHex: '#8E72C8',
    facetHex: '#E5D8FF',
    glowHex: 'rgba(142, 114, 200, 0.35)',
  },
};

// =====================================================================
// Wave 3: Live World Radio, Monthly Living Ecosystem, 15-Page Billboard,
// Shared Café Tables, World Sandbox, Mood Match & Real-World Side Quests
// =====================================================================

export type RadioSynthFlavor = 'piano' | 'citypop' | 'lofi' | 'funk' | 'jazz';

export interface CuratedRadioStream {
  name: string;
  url: string;
  country: string;
  tags: string;
  codec?: string;
}

export interface WorldRadioPreset {
  id: string;
  label: string;
  shortLabel: string;
  emoji: string;
  dialFreq: string;
  eraTag: string;
  description: string;
  searchTag: string;
  countryCode?: string;
  countryName?: string;
  omitCountryFilter?: boolean;
  prioritizeCuratedFirst?: boolean;
  excludedTags?: string[];
  curatedStations?: CuratedRadioStream[];
  synthFlavor: RadioSynthFlavor;
  accentHex: string;
  fallbackUrls: string[];
}

export const WORLD_RADIO_PRESETS: WorldRadioPreset[] = [
  {
    id: 'japan_city_pop',
    label: 'Japan Radio / Tokyo City Pop',
    shortLabel: 'Tokyo City Pop',
    emoji: '🇯🇵',
    dialFreq: '84.7 FM',
    eraTag: 'Live Tokyo & City Pop',
    description: 'Shibuya neon glow, breezy city-pop basslines & melodic late-night J-pop.',
    searchTag: 'citypop',
    countryCode: 'JP',
    countryName: 'Japan',
    omitCountryFilter: true,
    prioritizeCuratedFirst: true,
    excludedTags: ['hiphop', 'hip-hop', 'rap', 'trap', 'gangsta', 'metal', 'hardcore', 'talk', 'news'],
    curatedStations: [
      {
        name: 'LISTEN.moe J-Pop Radio',
        url: 'https://listen.moe/stream',
        country: 'Japan',
        tags: 'j-pop, city-pop, shibuya-kei',
        codec: 'MP3',
      },
      {
        name: 'Tokyo City Pop & Shibuya Waves',
        url: 'https://stream.laut.fm/japanradio',
        country: 'Japan / Global',
        tags: 'city-pop, japanese pop, retro synth',
        codec: 'MP3',
      },
      {
        name: 'J-Pop Sakura Nostalgia',
        url: 'https://kathy.torontocast.com:3060/stream',
        country: 'Japan',
        tags: 'j-pop, 80s city pop, acoustic',
        codec: 'MP3',
      },
    ],
    synthFlavor: 'citypop',
    accentHex: '#E37C95',
    fallbackUrls: [
      'https://listen.moe/stream',
      'https://stream.laut.fm/japanradio',
      'https://kathy.torontocast.com:3060/stream',
    ],
  },
  {
    id: 'solo_piano',
    label: 'Solo Classical Piano',
    shortLabel: 'Classical Piano',
    emoji: '🎹',
    dialFreq: '89.1 FM',
    eraTag: 'Conservatory & Debussy Keys',
    description: 'Warm upright hammers, nocturnal preludes & gentle focus piano.',
    searchTag: 'piano',
    countryName: 'International',
    excludedTags: ['hiphop', 'rap', 'metal', 'rock', 'edm', 'techno', 'talk', 'news'],
    curatedStations: [
      {
        name: 'Whisperings Solo Piano Radio',
        url: 'https://pianosolo.streamguys1.com/live',
        country: 'United States',
        tags: 'solo piano, neoclassical, focus',
        codec: 'MP3',
      },
      {
        name: 'Swiss Classic Conservatory Piano',
        url: 'https://stream.srg-ssr.ch/m/rsc_de/mp3_128',
        country: 'Switzerland',
        tags: 'classical, piano, chamber',
        codec: 'MP3',
      },
    ],
    synthFlavor: 'piano',
    accentHex: '#8F71C7',
    fallbackUrls: [
      'https://pianosolo.streamguys1.com/live',
      'https://stream.srg-ssr.ch/m/rsc_de/mp3_128',
      'https://stream.radioparadise.com/mellow-128',
    ],
  },
  {
    id: 'rainy_lofi',
    label: 'Rainy Lo-Fi Beats',
    shortLabel: 'Rainy Lo-Fi',
    emoji: '🌧️',
    dialFreq: '94.5 FM',
    eraTag: '24/7 Chill Homework',
    description: 'Warm vinyl crackle, dusty Rhodes chords & study-room rain calm.',
    searchTag: 'lofi',
    countryName: 'Global',
    excludedTags: ['metal', 'punk', 'talk', 'news', 'hardcore'],
    curatedStations: [
      {
        name: 'Chill Study Lo-Fi',
        url: 'https://play.streamafrica.net/lofiradio',
        country: 'Global',
        tags: 'lofi, chillhop, study beats',
        codec: 'MP3',
      },
      {
        name: 'Laut.fm Lo-Fi Attic',
        url: 'https://stream.laut.fm/lofi',
        country: 'Germany',
        tags: 'lofi, beats, vinyl chill',
        codec: 'MP3',
      },
    ],
    synthFlavor: 'lofi',
    accentHex: '#5E85D6',
    fallbackUrls: [
      'https://play.streamafrica.net/lofiradio',
      'https://stream.laut.fm/lofi',
      'https://stream.radioparadise.com/mellow-128',
    ],
  },
  {
    id: 'west_coast_90s',
    label: '90s West Coast Hip-Hop & Funk',
    shortLabel: '90s West Coast',
    emoji: '📻',
    dialFreq: '98.9 FM',
    eraTag: '1990s G-Funk & Old-School',
    description: 'Boom-bap drum kicks, G-funk basslines, classic hip-hop & sunny coastal groove.',
    searchTag: 'hiphop',
    countryName: 'United States',
    excludedTags: ['classical', 'opera', 'country', 'metal'],
    curatedStations: [
      {
        name: 'Old-School Boom-Bap FM',
        url: 'https://stream.laut.fm/oldschool',
        country: 'Global',
        tags: '90s hip-hop, boom-bap, funk',
        codec: 'MP3',
      },
      {
        name: 'SomaFM Beat Blender',
        url: 'https://ice1.somafm.com/beatblender-128-mp3',
        country: 'United States',
        tags: 'groove, downtempo, funk beats',
        codec: 'MP3',
      },
    ],
    synthFlavor: 'funk',
    accentHex: '#D4744A',
    fallbackUrls: [
      'https://stream.laut.fm/oldschool',
      'https://stream.laut.fm/g-funk',
      'https://ice1.somafm.com/beatblender-128-mp3',
      'https://ice1.somafm.com/groove-128-mp3',
    ],
  },
  {
    id: 'late_night_jazz',
    label: 'Late-Night Jazz Lounge',
    shortLabel: 'Jazz Lounge',
    emoji: '🎷',
    dialFreq: '103.3 FM',
    eraTag: 'Midnight Sax & Coffeehouse',
    description: 'Brushed snare drums, upright bass, and candlelit velvet sax.',
    searchTag: 'jazz',
    countryName: 'France / Switzerland',
    excludedTags: ['metal', 'techno', 'hardcore', 'edm', 'talk', 'news'],
    curatedStations: [
      {
        name: 'Jazz Radio Midnight',
        url: 'https://jazz-wr01.ice.infomaniak.ch/jazz-wr01-128.mp3',
        country: 'France',
        tags: 'jazz, lounge, smooth sax',
        codec: 'MP3',
      },
      {
        name: 'Radio Swiss Jazz',
        url: 'https://stream.srg-ssr.ch/m/rsj/mp3_128',
        country: 'Switzerland',
        tags: 'jazz, swing, acoustic',
        codec: 'MP3',
      },
    ],
    synthFlavor: 'jazz',
    accentHex: '#E5AE58',
    fallbackUrls: [
      'https://jazz-wr01.ice.infomaniak.ch/jazz-wr01-128.mp3',
      'https://ice1.somafm.com/secretagent-128-mp3',
      'https://stream.srg-ssr.ch/m/rsj/mp3_128',
    ],
  },
];

export type EcosystemKind =
  | 'wildflower'
  | 'cloud'
  | 'fireflies'
  | 'bush'
  | 'stone'
  | 'sunbeam'
  | 'tree'
  | 'stream';

export interface EcosystemCatalogItem {
  kind: EcosystemKind;
  tier: 0 | 2 | 3 | 5;
  label: string;
  tierLabel: string;
  description: string;
}

export const ECOSYSTEM_ELEMENTS_CATALOG: EcosystemCatalogItem[] = [
  {
    kind: 'wildflower',
    tier: 2,
    label: 'Golden Wildflower Patch',
    tierLabel: '$2 Tier',
    description: 'Blooms gently in the valley meadow with petals that sway in the breeze.',
  },
  {
    kind: 'cloud',
    tier: 2,
    label: 'Drifting Rain Cloud',
    tierLabel: '$2 Tier',
    description: 'Drifts softly overhead — click anytime to sprinkle warm sun-rain!',
  },
  {
    kind: 'fireflies',
    tier: 2,
    label: 'Cluster of Fireflies',
    tierLabel: '$2 Tier',
    description: 'Twinkles softly with warm amber lanterns across the meadow dusk.',
  },
  {
    kind: 'bush',
    tier: 3,
    label: 'Blossom Berry Bush',
    tierLabel: '$3 Tier',
    description: 'A lush flowering shrub dotted with rose-blush petals.',
  },
  {
    kind: 'stone',
    tier: 3,
    label: 'Mossy Story Stone',
    tierLabel: '$3 Tier',
    description: 'Warm resting boulder tucked neatly with emerald valley moss.',
  },
  {
    kind: 'sunbeam',
    tier: 3,
    label: 'Warm Sunbeam Ray',
    tierLabel: '$3 Tier',
    description: 'Diagonal shaft of amber morning sunlight illuminating the meadow.',
  },
  {
    kind: 'tree',
    tier: 5,
    label: 'Giant Cherry / Oak Tree',
    tierLabel: '$5+ Tier',
    description: 'A towering canopy tree anchoring the monthly community ecosystem.',
  },
  {
    kind: 'stream',
    tier: 5,
    label: 'Winding Waterfall Stream',
    tierLabel: '$5+ Tier',
    description: 'A shimmering spring flowing across the panoramic hillside.',
  },
];

export type BillboardStickerId = 'none' | 'sun' | 'cat' | 'tea' | 'flower' | 'sparkle';
export type BillboardTriggerId = 'none' | 'confetti' | 'running_cat' | 'sparkle';

export const BILLBOARD_STICKERS: { id: BillboardStickerId; emoji: string; label: string }[] = [
  { id: 'sun', emoji: '☀️', label: 'Warm Sun' },
  { id: 'cat', emoji: '🐱', label: 'Cozy Cat' },
  { id: 'tea', emoji: '🍵', label: 'Matcha Tea' },
  { id: 'flower', emoji: '🌻', label: 'Sunflower' },
  { id: 'sparkle', emoji: '✨', label: 'Starlight' },
  { id: 'none', emoji: '🖼️', label: 'Photo / Clean' },
];

export const BILLBOARD_TRIGGERS: { id: BillboardTriggerId; label: string }[] = [
  { id: 'confetti', label: 'Confetti Burst' },
  { id: 'running_cat', label: 'Running Cat Across Screen' },
  { id: 'sparkle', label: 'Golden Sparkle Shower' },
  { id: 'none', label: 'Quiet Postcard' },
];

export type WorldLandmarkId = 'tokyo' | 'paris' | 'rio' | 'vilnius' | 'sahara' | 'reykjavik';

export interface WorldSandboxLandmark {
  id: WorldLandmarkId;
  name: string;
  country: string;
  mapX: number;
  mapY: number;
  skyTop: string;
  skyBottom: string;
  accentColor: string;
  ambientNote: string;
  verifiedFact: string;
  monumentTitle: string;
}

export const WORLD_SANDBOX_LANDMARKS: WorldSandboxLandmark[] = [
  {
    id: 'tokyo',
    name: 'Tokyo Rooftop',
    country: 'Japan',
    mapX: 815,
    mapY: 188,
    skyTop: '#242B49',
    skyBottom: '#D67B84',
    accentColor: '#F3949D',
    ambientNote: 'Neon lanterns reflect softly on wet cedar railings above Tokyo.',
    monumentTitle: 'Tokyo Tower & Shibuya Crossing',
    verifiedFact: 'Tokyo’s 332.9-meter lattice tower is repainted by hand every five years to keep its classic aviation orange bright.',
  },
  {
    id: 'paris',
    name: 'Parisian Café Awning',
    country: 'France',
    mapX: 482,
    mapY: 146,
    skyTop: '#6A839E',
    skyBottom: '#F2C9A0',
    accentColor: '#AC5338',
    ambientNote: 'Warm croissants, brass lamps, and rain tapping softly along the Seine.',
    monumentTitle: 'Eiffel Tower & Left Bank Café',
    verifiedFact: 'Because wrought iron expands in summer sunlight, the Eiffel Tower grows up to 15 centimeters taller on hot July afternoons.',
  },
  {
    id: 'rio',
    name: 'Rio de Janeiro Palms',
    country: 'Brazil',
    mapX: 332,
    mapY: 312,
    skyTop: '#2D6C7A',
    skyBottom: '#F5D28B',
    accentColor: '#5FA686',
    ambientNote: 'Ocean breezes roll over Guanabara hills with sunlit bossa chords.',
    monumentTitle: 'Sugarloaf Mountain & Tijuca Forest',
    verifiedFact: 'Rio shelters Tijuca National Park—one of the world’s largest urban rainforests, hand-replanted in the 1860s.',
  },
  {
    id: 'vilnius',
    name: 'Vilnius Red Roofs',
    country: 'Lithuania',
    mapX: 540,
    mapY: 122,
    skyTop: '#4A5D7A',
    skyBottom: '#E6B792',
    accentColor: '#C86D51',
    ambientNote: 'Terracotta chimneys, pine riverbanks, and peaceful Baltic twilight.',
    monumentTitle: 'Gediminas Tower & Old Town Spires',
    verifiedFact: 'Roughly half of Vilnius is covered by parks, riverbanks, and pine hills, earning it one of Europe’s greenest capital profiles.',
  },
  {
    id: 'sahara',
    name: 'Sahara Starry Dunes',
    country: 'North Africa',
    mapX: 505,
    mapY: 222,
    skyTop: '#1A2038',
    skyBottom: '#C9844E',
    accentColor: '#E5AE58',
    ambientNote: 'Endless cinnamon sand dunes cooling beneath crisp Milky Way stars.',
    monumentTitle: 'Erg Chebbi Singing Dunes',
    verifiedFact: 'Dry wind sliding across fine Sahara quartz grains can create low, resonant "singing dune" hums audible across quiet evenings.',
  },
  {
    id: 'reykjavik',
    name: 'Reykjavik Geothermal Harbor',
    country: 'Iceland',
    mapX: 430,
    mapY: 96,
    skyTop: '#1D3347',
    skyBottom: '#78B9A6',
    accentColor: '#7BE3D0',
    ambientNote: 'Steaming basalt lagoons and soft emerald aurora ribbons over Nordic bays.',
    monumentTitle: 'Hallgrímskirkja & Aurora Sky',
    verifiedFact: 'Over 99% of Reykjavik’s home heating comes naturally from clean underground geothermal springs.',
  },
];

export type KindredEmotionId = 'sad' | 'stressed' | 'lonely' | 'anxious' | 'grateful';

export interface KindredMoodMeta {
  id: KindredEmotionId;
  label: string;
  emoji: string;
  gentlePrompt: string;
  cardBg: string;
  borderHex: string;
}

export const KINDRED_MOODS: KindredMoodMeta[] = [
  {
    id: 'sad',
    label: 'Sad',
    emoji: '🌧️',
    gentlePrompt: 'Even quiet rain nourishes tomorrow’s soil. You don’t have to pretend to shine today.',
    cardBg: '#EAF0F6',
    borderHex: '#9EB7D0',
  },
  {
    id: 'stressed',
    label: 'Stressed',
    emoji: '🌪️',
    gentlePrompt: 'Unclench your jaw and drop your shoulders an inch. Only the very next small step matters.',
    cardBg: '#F7ECE6',
    borderHex: '#D8A38F',
  },
  {
    id: 'lonely',
    label: 'Lonely',
    emoji: '🌙',
    gentlePrompt: 'Someone miles away is sitting right here in the same quiet warmth with a mug of tea.',
    cardBg: '#EFEAF6',
    borderHex: '#B7A7D6',
  },
  {
    id: 'anxious',
    label: 'Anxious',
    emoji: '🌊',
    gentlePrompt: 'Waves crest and settle on their own. Breathe in for four slow counts, and out for six.',
    cardBg: '#E4F1EC',
    borderHex: '#8FB7A4',
  },
  {
    id: 'grateful',
    label: 'Grateful',
    emoji: '☀️',
    gentlePrompt: 'Pass a spark of your bright morning forward for someone needing encouragement tonight.',
    cardBg: '#FBF2DC',
    borderHex: '#E0C172',
  },
];

export const SEEDED_KINDRED_NOTES: {
  id: string;
  emotion: KindredEmotionId;
  authorName: string;
  message: string;
  heartsCount: number;
}[] = [
  {
    id: 'seed_mood_1',
    emotion: 'sad',
    authorName: 'Clara · Kyoto',
    message: 'It is completely okay if all you managed today was making tea and getting through the afternoon.',
    heartsCount: 18,
  },
  {
    id: 'seed_mood_2',
    emotion: 'stressed',
    authorName: 'Devon · Toronto',
    message: 'Take 90 seconds away from your tabs right now. Half of what feels urgent today shrinks by Friday.',
    heartsCount: 24,
  },
  {
    id: 'seed_mood_3',
    emotion: 'lonely',
    authorName: 'Mei · Lisbon',
    message: 'Sending you a quiet chair at our café window—rain outside, warm cocoa inside, zero pressure.',
    heartsCount: 31,
  },
  {
    id: 'seed_mood_4',
    emotion: 'anxious',
    authorName: 'Jonas · Vilnius',
    message: 'You have survived 100% of the days your mind once worried you couldn’t handle. Breathe easy.',
    heartsCount: 29,
  },
  {
    id: 'seed_mood_5',
    emotion: 'grateful',
    authorName: 'Nora · Oslo',
    message: 'Caught warm sunlight across my notebook while studying—hope a bright sliver lands on your desk too!',
    heartsCount: 22,
  },
];

export const SEEDED_EMBER_ARCHIVE: {
  id: string;
  message: string;
  candlesCount: number;
}[] = [
  {
    id: 'seed_ember_1',
    message: 'I finally forgive myself for not knowing everything when I was younger. I was trying my best with what I had.',
    candlesCount: 42,
  },
  {
    id: 'seed_ember_2',
    message: 'Thank you for the quiet walk we took that autumn afternoon. Even though life pulled us apart, I still wish you gentle mornings.',
    candlesCount: 37,
  },
  {
    id: 'seed_ember_3',
    message: 'Releasing the pressure to always look unbothered. Tonight I let myself rest without earning it first.',
    candlesCount: 54,
  },
];

export interface CozyKitchenQuest {
  id: string;
  title: string;
  prepMinutes: number;
  timerSeconds: number;
  ingredients: string[];
  stepNote: string;
}

export interface SkillPlayQuest {
  id: string;
  title: string;
  durationLabel: string;
  steps: string[];
}

export interface FitnessLegendQuest {
  id: string;
  title: string;
  legendFact: string;
  targetReps: number;
  unitLabel: string;
  stepIncrement: number;
}

export const COZY_KITCHEN_QUESTS: CozyKitchenQuest[] = [
  {
    id: 'kitchen_honey_tea',
    title: 'Brew Cinnamon-Honey Chamomile',
    prepMinutes: 5,
    timerSeconds: 240,
    ingredients: ['1 mug hot water', '1 chamomile tea bag', '1 tsp honey', 'Pinch cinnamon'],
    stepNote: 'Steep for 4 minutes while stepping away from every notification.',
  },
  {
    id: 'kitchen_cinnamon_rolls',
    title: '5-Minute Mug Cinnamon Roll',
    prepMinutes: 5,
    timerSeconds: 90,
    ingredients: ['4 tbsp flour & 1/4 tsp baking powder', '3 tbsp milk & 1 tbsp melted butter', 'Brown sugar + cinnamon swirl'],
    stepNote: 'Stir batter in a mug, ribbon cinnamon sugar in, microwave 60–75s and drizzle vanilla glaze.',
  },
  {
    id: 'kitchen_matcha_latte',
    title: 'Velvet Iced or Hot Matcha Latte',
    prepMinutes: 4,
    timerSeconds: 180,
    ingredients: ['1 tsp ceremonial matcha', '2 oz warm water', '3/4 cup oat milk & maple drop'],
    stepNote: 'Whisk matcha gently into a silky emerald foam before pouring over warmed or iced oat milk.',
  },
  {
    id: 'kitchen_mug_brownie',
    title: '60-Second Warm Mug Brownie',
    prepMinutes: 3,
    timerSeconds: 65,
    ingredients: ['3 tbsp flour & 2 tbsp cocoa powder', '2 tbsp sugar & pinch sea salt', '3 tbsp milk & 1 tbsp oil + chocolate chips'],
    stepNote: 'Mix straight in your favorite ceramic mug and microwave 55–65s so the center stays gooey.',
  },
  {
    id: 'kitchen_garlic_toast',
    title: 'Crisp Garlic-Herb Butter Toast',
    prepMinutes: 5,
    timerSeconds: 180,
    ingredients: ['2 thick sourdough slices', '1 tbsp softened butter', 'Garlic powder, parsley & flaky salt'],
    stepNote: 'Toast until golden-crisp and rub warm butter over top while listening to gentle rain.',
  },
  {
    id: 'kitchen_mug_oats',
    title: '2-Minute Warm Maple Mug Oats',
    prepMinutes: 3,
    timerSeconds: 120,
    ingredients: ['1/2 cup rolled oats', '1/2 cup milk', 'Maple drizzle & pinch salt'],
    stepNote: 'Microwave 90s–120s until bubbling softly; top with berries or cinnamon.',
  },
  {
    id: 'kitchen_apple_cider',
    title: 'Spiced Fireside Apple Cider',
    prepMinutes: 5,
    timerSeconds: 240,
    ingredients: ['1 cup apple cider', '1 cinnamon stick or ground cinnamon', 'Orange peel twist & pinch nutmeg'],
    stepNote: 'Simmer or heat gently until fragrant so your kitchen smells like an autumn cabin.',
  },
  {
    id: 'kitchen_cardamom_cocoa',
    title: 'Cardamom & Dark Chocolate Cocoa',
    prepMinutes: 4,
    timerSeconds: 180,
    ingredients: ['1 cup milk of choice', '1 tbsp unsweetened cocoa', '1 tbsp brown sugar & pinch cardamom'],
    stepNote: 'Whisk slowly while warming so steam curls cleanly; garnish with a marshmallow or cinnamon.',
  },
  {
    id: 'kitchen_banana_toast',
    title: 'Brown-Butter Banana Honey Toast',
    prepMinutes: 5,
    timerSeconds: 180,
    ingredients: ['1 slice warm brioche or toast', '1 sliced ripe banana', 'Peanut butter & honey drizzle'],
    stepNote: 'Spread creamy nut butter while toast is still warm, shingle banana coins, add honey.',
  },
  {
    id: 'kitchen_strawberry_parfait',
    title: 'Honey Crunch Berry Parfait',
    prepMinutes: 3,
    timerSeconds: 120,
    ingredients: ['1/2 cup Greek yogurt', 'Fresh strawberries or blueberries', 'Granola & drizzle of honey'],
    stepNote: 'Layer cleanly in a clear glass and eat slowly away from work tabs.',
  },
  {
    id: 'kitchen_ginger_tonic',
    title: 'Golden Lemon-Ginger Reset Tea',
    prepMinutes: 4,
    timerSeconds: 180,
    ingredients: ['Fresh ginger slices', 'Juice of 1/2 lemon', '1 tsp raw honey & hot water'],
    stepNote: 'Let ginger steep 3 minutes to soothe tight shoulders and wake up tired focus.',
  },
  {
    id: 'kitchen_cheddar_toast',
    title: 'Broiled Sharp Cheddar & Chive Melt',
    prepMinutes: 5,
    timerSeconds: 150,
    ingredients: ['1 slice crusty bread', 'Handful aged cheddar', 'Cracked black pepper & chives'],
    stepNote: 'Toast bread first, top with cheddar, and melt until bubbly golden.',
  },
  {
    id: 'kitchen_smoothie',
    title: 'Velvet Peanut Butter Banana Shake',
    prepMinutes: 3,
    timerSeconds: 90,
    ingredients: ['1 frozen banana', '1 tbsp peanut butter', '3/4 cup milk & pinch cinnamon'],
    stepNote: 'Blend 35 seconds until frosty like soft-serve ice cream.',
  },
  {
    id: 'kitchen_spa_water',
    title: 'Cucumber Mint Sunroom Carafe',
    prepMinutes: 2,
    timerSeconds: 90,
    ingredients: ['Cold filtered water', '4 thin cucumber ribbons', 'Fresh mint leaves & ice'],
    stepNote: 'Set beside your Study Room notebook so staying hydrated feels like a mini spa.',
  },
  {
    id: 'kitchen_vanilla_chia',
    title: '5-Minute Warm Vanilla Berry Bowl',
    prepMinutes: 5,
    timerSeconds: 180,
    ingredients: ['Warm almond milk', '2 tbsp quick oats or chia', 'Vanilla extract & raspberries'],
    stepNote: 'Stir gently until creamy and sweeten lightly with maple.',
  },
  {
    id: 'kitchen_earl_grey_fog',
    title: 'Frothy Earl Grey London Fog',
    prepMinutes: 5,
    timerSeconds: 240,
    ingredients: ['1 Earl Grey tea bag', 'Warm oat or dairy milk', '1/4 tsp vanilla & honey'],
    stepNote: 'Steep tea 4 minutes in half a mug of hot water, then pour steamed vanilla milk over top.',
  },
  {
    id: 'kitchen_cinnamon_toast_crunch',
    title: 'Nordic Buttered Cinnamon-Sugar Toast',
    prepMinutes: 3,
    timerSeconds: 120,
    ingredients: ['2 slices crusty sourdough', '1 tbsp salted butter', '1 tsp brown sugar & cinnamon'],
    stepNote: 'Toast crisp golden, spread salted butter right away, and dust generously with cinnamon sugar.',
  },
  {
    id: 'kitchen_lemon_sparkler',
    title: 'Sunroom Mint & Meyer Lemon Fizz',
    prepMinutes: 2,
    timerSeconds: 90,
    ingredients: ['Chilled sparkling water', 'Squeezed 1/2 fresh lemon', 'Slapped mint sprig & ice'],
    stepNote: 'Lightly clap the mint leaf between your palms first so fresh garden oils perfume the bubbles.',
  },
  {
    id: 'kitchen_miso_mug',
    title: '3-Minute Ginger Scallion Miso Broth',
    prepMinutes: 3,
    timerSeconds: 120,
    ingredients: ['1 mug hot water', '1 tbsp white miso paste', 'Snipped scallions & sesame drop'],
    stepNote: 'Whisk miso cleanly into warm (not boiling) water and sip slowly like an instant soup hug.',
  },
  {
    id: 'kitchen_ricotta_fig',
    title: 'Whipped Ricotta & Honey Berry Tartine',
    prepMinutes: 4,
    timerSeconds: 150,
    ingredients: ['1 toasted country bread slice', '3 tbsp cool ricotta', 'Blueberries, honey & lemon zest'],
    stepNote: 'Swirl creamy ricotta thickly onto hot toast so berries nest warmly inside.',
  },
  {
    id: 'kitchen_peach_iced_tea',
    title: '5-Minute Crushed Peach Black Iced Tea',
    prepMinutes: 5,
    timerSeconds: 180,
    ingredients: ['Brewed chilled black tea', '2 diced ripe peach wedges', 'Ice cubes & mint'],
    stepNote: 'Muddle sweet peach slices inside the glass bottom before pouring over ice.',
  },
  {
    id: 'kitchen_rosemary_almonds',
    title: 'Skillet Maple Sea-Salt Almonds',
    prepMinutes: 5,
    timerSeconds: 180,
    ingredients: ['1/2 cup raw almonds', '1 tsp maple syrup', 'Pinch rosemary & flaky salt'],
    stepNote: 'Warm dry almonds 3 minutes in a pan, toss off heat with maple & salt, and cool on parchment.',
  },
  {
    id: 'kitchen_peppermint_cocoa',
    title: 'Winter Cabin Peppermint Cocoa',
    prepMinutes: 4,
    timerSeconds: 180,
    ingredients: ['1 cup hot milk', '1 tbsp cocoa & maple', 'Tiny drop pure peppermint extract'],
    stepNote: 'Whisk frothy until cozy cocoa steam rises and warm both palms on your mug.',
  },
  {
    id: 'kitchen_hojicha_steep',
    title: 'Toasted Hojicha Evening Milk Tea',
    prepMinutes: 4,
    timerSeconds: 180,
    ingredients: ['1 roasted hojicha tea bag', '1/2 cup hot water & steamed milk', '1 tsp brown sugar'],
    stepNote: 'Low-caffeine roasted leaves smell like warm toasted caramel by sunset.',
  },
  {
    id: 'kitchen_sesame_cucumbers',
    title: '2-Minute Crisp Sesame Cucumber Bites',
    prepMinutes: 2,
    timerSeconds: 90,
    ingredients: ['1 Persian cucumber sliced', '1 tsp soy sauce & rice vinegar', 'Sesame oil & toasted seeds'],
    stepNote: 'Toss cleanly in a tiny bowl for a refreshing, crunchy afternoon brain wake-up.',
  },
  {
    id: 'kitchen_orange_clove_tea',
    title: 'Spiced Valencia Orange Peel Steep',
    prepMinutes: 4,
    timerSeconds: 180,
    ingredients: ['Hot black or herbal tea', '2 wide orange peel strips', 'Pinch cinnamon & honey'],
    stepNote: 'Twist orange peel over the hot mug first so bright citrus mist hits the surface.',
  },
  {
    id: 'kitchen_apple_cheddar_bite',
    title: 'Crisp Apple Slices & Aged Cheddar Plate',
    prepMinutes: 3,
    timerSeconds: 120,
    ingredients: ['1 crisp honeycrisp apple', 'Thin slices aged cheddar', 'Optional walnut halves'],
    stepNote: 'Arrange neatly on a small plate and step away from email tabs for five quiet minutes.',
  },
  {
    id: 'kitchen_vanilla_steamed_milk',
    title: 'Bedtime Vanilla Cinnamon Steamer',
    prepMinutes: 3,
    timerSeconds: 150,
    ingredients: ['1 cup milk of choice', '1/2 tsp pure vanilla', 'Maple drop & cinnamon'],
    stepNote: 'Frothing milk by shaking warmly in a lidded jar adds instant café foam without gadgets.',
  },
  {
    id: 'kitchen_strawberry_korean_milk',
    title: 'Fresh Mashed Strawberry Café Milk',
    prepMinutes: 4,
    timerSeconds: 120,
    ingredients: ['5 ripe strawberries', '1 tsp honey or sugar', '3/4 cup cold milk & ice'],
    stepNote: 'Fork-crush sweet berries inside the tall glass bottom before pouring creamy cold milk.',
  },
  {
    id: 'kitchen_coconut_pineapple',
    title: '3-Minute Pineapple Coconut Frosted Spoon',
    prepMinutes: 3,
    timerSeconds: 90,
    ingredients: ['Frozen pineapple chunks', 'Splash chilled coconut milk', 'Fresh lime squeeze'],
    stepNote: 'Blend 30s into bright tropical soft-serve joy whenever afternoon energy dips.',
  },
  {
    id: 'kitchen_savory_oat_broth',
    title: 'Warm Savory Scallion & Black-Pepper Oats',
    prepMinutes: 5,
    timerSeconds: 180,
    ingredients: ['1/2 cup rolled oats', '1 cup chicken or veg broth', 'Sesame oil & cracked black pepper'],
    stepNote: 'Cozy porridge comfort in 3 minutes—taste-tested by rainy-night home cooks everywhere.',
  },
];

export const SKILL_PLAY_QUESTS: SkillPlayQuest[] = [
  {
    id: 'skill_juggle_socks',
    title: 'Learn to Juggle 3 Rolled Socks',
    durationLabel: '4 min playful drill',
    steps: [
      'Start with 1 rolled sock: toss in a smooth chest-high arc from left hand to right hand 10 times.',
      'Add sock #2: throw A in an arc; as it peaks, toss B gently underneath it (scoop-throw-catch-catch).',
      'Try 3 socks for one clean cycle—dropped socks only mean your hands are learning!',
    ],
  },
  {
    id: 'skill_origami_crane',
    title: 'Fold an Origami Paper Crane',
    durationLabel: '5 min calm craft',
    steps: [
      'Cut or fold any receipt/paper into a clean square, crease both diagonals, and collapse into a diamond base.',
      'Fold kite-flaps inward to raise neck and tail points, then reverse-fold the slim beak tip.',
      'Gently spread both wings open and perch your tiny paper crane beside your keyboard!',
    ],
  },
  {
    id: 'skill_pen_spin',
    title: 'Master the Classic Thumb-Around Pen Spin',
    durationLabel: '3 min dexterous trick',
    steps: [
      'Hold a balanced pen near the middle between thumb and index/middle finger.',
      'Push gently with your middle finger while keeping your thumb stationary like a pivot post.',
      'Keep your palm soft so the pen completes one smooth 360° loop around your thumb and lands back cleanly!',
    ],
  },
  {
    id: 'skill_useful_phrases',
    title: 'Speak 3 Warm Phrases in a New Language',
    durationLabel: '3 min voice & memory spark',
    steps: [
      'Japanese: "Otsukaresama desu" (Oh-tsoo-kah-reh-sah-mah — "Thank you for your hard work today!").',
      'Spanish: "Poco a poco se llega lejos" ("Little by little, one goes far").',
      'French: "Prends soin de toi" ("Take gentle care of yourself").',
    ],
  },
  {
    id: 'skill_origami_boat',
    title: 'Fold a Desk Coin Balance & Origami Boat',
    durationLabel: '3 min tactile reset',
    steps: [
      'Fold any scrap receipt or square note cleanly in half, then fold top corners to the center.',
      'Fold up bottom edges on both sides, tuck corners, and pop the middle open into a tiny paper boat.',
      'Set your miniature boat by your monitor as today’s calm desk mascot.',
    ],
  },
  {
    id: 'skill_blind_contour',
    title: '2-Minute Blind Contour Mug Sketch',
    durationLabel: '2 min creativity unlock',
    steps: [
      'Place any cup, plant, or your hand beside a scrap paper and promise not to look down at the page.',
      'Draw slowly in one unbroken line while your eyes trace every edge of the real object.',
      'Look down and laugh at the delightfully quirky modern-art portrait you made!',
    ],
  },
  {
    id: 'skill_whistle_rhythm',
    title: 'Learn a 4-Beat Desk Tap Poly-Rhythm',
    durationLabel: '3 min music groove',
    steps: [
      'Tap steady "1 - 2 - 3 - 4" softly on your knee with your left hand.',
      'Clap or snap gently on beats 2 and 4 like a lazy jazz drummer.',
      'Layer a gentle hum over your favorite Cozy Audio rain preset!',
    ],
  },
  {
    id: 'skill_glider_plane',
    title: 'Build a High-Glide Origami Dart Plane',
    durationLabel: '4 min tactile fun',
    steps: [
      'Fold an A4/letter sheet lengthwise, crease crisp nose triangles twice, then fold wings slightly upturned (dihedral).',
      'Add a tiny 3mm upward curl on the back edge of both wings for smooth loft.',
      'Test-fly it gently across your room toward a soft pillow!',
    ],
  },
  {
    id: 'skill_coin_knuckle_roll',
    title: 'Practice a Smooth 4-Finger Coin Roll',
    durationLabel: '4 min finger dexterity',
    steps: [
      'Rest a large coin cleanly on top of your index finger near the first knuckle.',
      'Lift your middle finger slightly to roll the coin smoothly across onto the ring and pinky fingers.',
      'Catch lightly with your thumb underneath to return it seamlessly to start!',
    ],
  },
  {
    id: 'skill_memory_palace_list',
    title: 'Memorize 6 Groceries Using the Silly Room Trick',
    durationLabel: '3 min brain craft',
    steps: [
      'Pick 6 errands or items and picture each absurdly big at your front door (e.g., giant lemons rolling down the hallway).',
      'Connect each doorway to the next room in vivid cartoon color.',
      'Walk mentally back through your apartment—every detail sticks cleanly!',
    ],
  },
  {
    id: 'skill_non_dominant_sign',
    title: 'Write Your Name & 3 Stars With Your Non-Dominant Hand',
    durationLabel: '2 min neural wake-up',
    steps: [
      'Switch your pen into your opposite hand and write your name slowly on scrap paper.',
      'Draw three small five-pointed stars beside it without rushing the lines.',
      'Notice how calmly your brain shifts focus when hands slow down.',
    ],
  },
  {
    id: 'skill_origami_bookmark',
    title: 'Fold an Origami Corner Page-Hugger Bookmark',
    durationLabel: '3 min reader craft',
    steps: [
      'Fold a crisp square sticky-note or scrap paper in half diagonally into a triangle.',
      'Fold both bottom corners up to the peak, open, then tuck each flap neatly inside the top pocket.',
      'Slip your paper cap over the corner of the novel on your nightstand!',
    ],
  },
  {
    id: 'skill_chord_hum_harmony',
    title: 'Sing a 3-Note Major Triad Harmony Warmup',
    durationLabel: '2 min vocal calm',
    steps: [
      'Hum one comfortable low note ("mmm") for 4 slow seconds.',
      'Step gently up two notes ("Do - Mi - Sol") like ringing wind chimes.',
      'Smile slightly on the top note to brighten vocal tone effortlessly.',
    ],
  },
  {
    id: 'skill_eye_palming_reset',
    title: 'Palming & 20-20-20 Horizon Eye Rest',
    durationLabel: '2 min screen relief',
    steps: [
      'Rub both palms briskly together for 6 seconds until warmly glowing.',
      'Cup warm hands softly over closed eyes without pressing eyeballs for 30 seconds.',
      'Open eyes and gaze softly at the farthest tree or cloud outside for 20 seconds.',
    ],
  },
  {
    id: 'skill_korean_vowels',
    title: 'Read & Trace 3 Simple Korean Hangul Blocks',
    durationLabel: '4 min alphabet spark',
    steps: [
      'ㅇ (silent circle before vowel) + ㅏ (ah) = 아 ("ah").',
      'ㅂ (b/p) + ㅗ (oh) + ㅁ (m) = 봄 ("bom" — spring season!).',
      'Trace 봄 lightly three times on scratch paper to read your first real Hangul word!',
    ],
  },
  {
    id: 'skill_knot_bowline',
    title: 'Tie the Classic Un-Jamming Sailor’s Bowline Knot',
    durationLabel: '4 min outdoor knot',
    steps: [
      'Form a small overhand loop with any shoelace or hoodie drawstring.',
      'Bring the rabbit (loose end) up out of the hole, around the tree (standing line), and back down the hole.',
      'Pull tight—this hero knot never slips under load yet unties easily afterward!',
    ],
  },
  {
    id: 'skill_speed_estimate_min',
    title: 'Calibrate Your Internal 30-Second Clock',
    durationLabel: '2 min mindful game',
    steps: [
      'Close your eyes without peeking at a clock and count slow steady breaths until you feel 30 seconds pass.',
      'Open your eyes and check a phone stopwatch—notice whether your mind ran fast or slow.',
      'Try once more after a slow exhale; your second guess will get eerily close!',
    ],
  },
  {
    id: 'skill_five_minute_haiku',
    title: 'Write a 5-7-5 Haiku About Right Outside Your Window',
    durationLabel: '3 min micro-poetry',
    steps: [
      'Line 1 (5 syllables): Name the sky, rain, or street outside right now.',
      'Line 2 (7 syllables): Describe one tiny moving detail—bird, leaf, tram, or cloud.',
      'Line 3 (5 syllables): End with what your cup or shoulders feel beside the glass.',
    ],
  },
  {
    id: 'skill_finger_piano_scales',
    title: 'Drill Desk-Edge Piano Finger Independence',
    durationLabel: '3 min musical warm-up',
    steps: [
      'Rest all five fingertips lightly arched on a tabletop like holding an invisible tangerine.',
      'Tap fingers smoothly 1-2-3-4-5-4-3-2-1 cleanly while keeping resting fingers relaxed.',
      'Try tapping 1-3-2-4-3-5 to wake up lazy ring fingers!',
    ],
  },
  {
    id: 'skill_card_riffle_cut',
    title: 'Practice a One-Handed Charlier Deck Cut',
    durationLabel: '4 min card magic',
    steps: [
      'Hold half a deck of cards lightly near your fingertips with thumb along one edge.',
      'Drop the bottom half smoothly into your palm, push the bottom packet upward with index finger, and clear top edge.',
      'Let gravity fold both halves neatly back together—instant tabletop magician energy!',
    ],
  },
  {
    id: 'skill_shadow_puppet_dog',
    title: 'Craft a Classic Wall Shadow Puppet Hound',
    durationLabel: '2 min playful light',
    steps: [
      'Turn your desk lamp toward a plain wall and cross thumbs gently for floppy hound ears.',
      'Rest three middle fingers flat along the snout and bend your pinky slightly to make it bark!',
      'Give your shadow pup a playful ear wiggle before returning to work.',
    ],
  },
  {
    id: 'skill_two_minute_posture',
    title: 'Wall Angel & Chin-Tuck Posture Reset',
    durationLabel: '3 min desk relief',
    steps: [
      'Stand with heels, shoulder blades, and back of head resting lightly against a flat wall.',
      'Slide both bent arms slowly upward like drawing giant snow-angel wings.',
      'Lower slowly for 8 clean reps and feel chest stiffness vanish.',
    ],
  },
  {
    id: 'skill_lithuanian_greetings',
    title: 'Master 3 Cozy Lithuanian Everyday Phrases',
    durationLabel: '3 min Baltic spark',
    steps: [
      'Labas! (LAH-bahs) — Friendly everyday “Hi!”',
      'Ačiū labai (AH-choo lah-BAI) — “Thank you very much!”',
      'Geros dienos (GEH-rohs dee-EH-nohs) — “Have a wonderful day!”',
    ],
  },
  {
    id: 'skill_japanese_hiragana',
    title: 'Sketch & Recognize 3 Japanese Hiragana Characters',
    durationLabel: '4 min brush fun',
    steps: [
      'あ (a) looks a little like an apple curved around a cross.',
      'の (no) swirls cleanly like a single gentle wave curl (used to show possession!).',
      'こ (ko) is two soft parallel strokes facing each other—super relaxing to draw.',
    ],
  },
  {
    id: 'skill_mental_math_tip',
    title: 'Master Instant 15% & 20% Mental Restaurant Tips',
    durationLabel: '2 min handy trick',
    steps: [
      'Move the decimal left once for instant 10% (e.g., $24.00 -> $2.40).',
      'Double that for 20% ($4.80) or add half of itself ($2.40 + $1.20 = $3.60) for effortless 15%.',
      'Test two playful restaurant totals right in your head!',
    ],
  },
  {
    id: 'skill_origami_star_box',
    title: 'Fold a Tiny Scrap-Paper Snack Tray',
    durationLabel: '4 min practical origami',
    steps: [
      'Crease any A4/letter sheet cleanly into a 16-square grid or fold edges inward around center.',
      'Pop the four triangular corners upright to form crisp low desk walls.',
      'Use your clean paper dish to hold almonds, paperclips, or tea bags!',
    ],
  },
  {
    id: 'skill_fountain_pen_loops',
    title: 'Practice Smooth Oval Calligraphy Cursive Loops',
    durationLabel: '3 min mindful ink',
    steps: [
      'Draw one continuous row of relaxed slanted "l-e-l-e-l-e" loops across lined paper.',
      'Keep grip feather-light so fingers glide cleanly instead of squeezing.',
      'Finish with one extra neat word you want to keep in mind today.',
    ],
  },
  {
    id: 'skill_whistle_vibrato',
    title: 'Learn Soft Rounded-Lip Folk Whistling',
    durationLabel: '2 min breezy music',
    steps: [
      'Shape lips like sipping quietly through a thin straw without tightening cheeks.',
      'Direct a feather-soft breath gently across your lower lip edge until a clear flute note rings.',
      'Slide cleanly up and down two notes like a morning songbird!',
    ],
  },
  {
    id: 'skill_three_color_palette',
    title: 'Notice & Name 3 Color Harmonies in Your Room',
    durationLabel: '2 min artist eye',
    steps: [
      'Scan your immediate view for one warm tone (terracotta, oak, tea, amber).',
      'Pair it mentally with one grounding neutral (linen, stone, cream) and one lively accent (sage leaf or sky).',
      'Notice how intentional spaces already hold tiny color palettes!',
    ],
  },
  {
    id: 'skill_card_fan_snap',
    title: 'Practice a Clean Thumb Card Fan',
    durationLabel: '3 min sleight-of-hand',
    steps: [
      'Pinch the bottom-left corner of a card deck lightly between left thumb and middle fingers.',
      'Sweep your right thumb in one smooth half-circle arc upward across the side edges.',
      'Snap shut briskly with one wrist turn and smile at how clean it looks!',
    ],
  },
  {
    id: 'skill_gratitude_postcard_draft',
    title: 'Draft a 3-Sentence Real Postcard for Someone You Miss',
    durationLabel: '3 min warm connection',
    steps: [
      'Sentence 1: Mention one tiny thing today that reminded you of them.',
      'Sentence 2: Name one specific quality of theirs you genuinely appreciate.',
      'Sentence 3: Send it via text or jot it onto real paper to mail tomorrow!',
    ],
  },
  {
    id: 'skill_breath_box_4x4',
    title: 'Complete 4 Cycles of Coast-Guard Box Breathing',
    durationLabel: '2 min calm focus',
    steps: [
      'Inhale quietly through the nose for 4 steady counts, then hold gently for 4 counts.',
      'Exhale completely for 4 soft counts, then rest empty for 4 counts.',
      'Repeat four smooth squares and feel your pulse slow naturally.',
    ],
  },
];

export const FITNESS_LEGEND_QUESTS: FitnessLegendQuest[] = [
  {
    id: 'legend_tyson_squats',
    title: 'Mike Tyson’s 1,000-Squat Deck',
    legendFact:
      'Prime Mike Tyson knocked out 1,000 bodyweight squats a day alongside 2,000 sit-ups! Beat 25 crisp reps right now to honor the discipline.',
    targetReps: 25,
    unitLabel: 'squats',
    stepIncrement: 5,
  },
  {
    id: 'legend_ronaldo_core',
    title: 'Cristiano Ronaldo’s 100-Crunch Burst',
    legendFact:
      'Ronaldo reportedly completes hundreds of core sets even while winding down at home. Log 30 controlled crunches or standing knee-raises!',
    targetReps: 30,
    unitLabel: 'crunches',
    stepIncrement: 5,
  },
  {
    id: 'legend_seal_pushups',
    title: 'Navy SEAL 2-Minute Push-Up Standard',
    legendFact:
      'A classic tactical benchmark aims for 50 clean push-ups in 2 minutes—or incline desk push-ups! Every set of 5 builds quiet resilience.',
    targetReps: 20,
    unitLabel: 'push-ups',
    stepIncrement: 5,
  },
  {
    id: 'legend_bruce_stretch',
    title: 'Bruce Lee’s Explosive Calf Raises',
    legendFact:
      'Martial artists and concert violinists alike swear by slow standing calf raises between focus blocks to restore posture and light energy.',
    targetReps: 30,
    unitLabel: 'calf raises',
    stepIncrement: 5,
  },
  {
    id: 'legend_kipchoge_step',
    title: 'Eliud Kipchoge’s Rhythm High-Knees',
    legendFact:
      'Marathon legend Eliud Kipchoge keeps a serene smile at grueling paces—march or bounce light high-knees for 40 smooth counts.',
    targetReps: 40,
    unitLabel: 'steps',
    stepIncrement: 10,
  },
  {
    id: 'legend_nadia_balance',
    title: 'Flamingo One-Leg Balance Holds',
    legendFact:
      'Olympic gymnasts practice quiet single-leg balance holds for 10 seconds per side to sharpen mind-body calm.',
    targetReps: 6,
    unitLabel: '10s holds',
    stepIncrement: 1,
  },
  {
    id: 'legend_ali_shuffle',
    title: 'Muhammad Ali’s Light Shadow-Box Footwork',
    legendFact:
      'Muhammad Ali glided lightly on the balls of his feet between rounds to keep breathing calm and rhythm playful.',
    targetReps: 40,
    unitLabel: 'light footwork steps',
    stepIncrement: 10,
  },
  {
    id: 'legend_kobe_wall_sit',
    title: 'Kobe Bryant’s 60-Second Wall-Sit Hold',
    legendFact:
      'Steady isometric holds build leg endurance cleanly without noise or equipment—hold 15 seconds per rep.',
    targetReps: 4,
    unitLabel: '15s wall holds',
    stepIncrement: 1,
  },
  {
    id: 'legend_serena_lunges',
    title: 'Serena Williams’s Court Split-Lunges',
    legendFact:
      'Alternating controlled lunges unlock hip stiffness after long study sessions at a desk.',
    targetReps: 20,
    unitLabel: 'lunges',
    stepIncrement: 5,
  },
  {
    id: 'legend_bolt_jacks',
    title: 'Usain Bolt’s Fast-Snap Jumping Jacks',
    legendFact:
      'Crisp, springy jumping jacks wake up sluggish circulation in less than 45 seconds.',
    targetReps: 30,
    unitLabel: 'jumping jacks',
    stepIncrement: 5,
  },
  {
    id: 'legend_simon_biles_plank',
    title: 'Simone Biles’s Core Hollow Plank',
    legendFact:
      'Gymnasts anchor every landing with quiet core bracing—hold clean 10-second plank intervals.',
    targetReps: 6,
    unitLabel: '10s holds',
    stepIncrement: 1,
  },
  {
    id: 'legend_jordan_jump',
    title: 'Michael Jordan’s Pogo Ankle Rebounds',
    legendFact:
      'Soft, silent pogo hops build elastic calf spring and warm your focus before tackling hard notes.',
    targetReps: 30,
    unitLabel: 'soft hops',
    stepIncrement: 10,
  },
  {
    id: 'legend_phelps_shoulder',
    title: 'Michael Phelps’s 40-Rep Arm-Swing Reset',
    legendFact:
      'Open chest and wide swimmer arm swings unwind computer-hunched posture instantly.',
    targetReps: 30,
    unitLabel: 'arm swings',
    stepIncrement: 10,
  },
  {
    id: 'legend_jokic_chair_dips',
    title: 'Desk Chair Tricep Dips Set',
    legendFact:
      'Controlled upper-body dips against a sturdy chair edge build steady arm strength cleanly.',
    targetReps: 16,
    unitLabel: 'chair dips',
    stepIncrement: 4,
  },
  {
    id: 'legend_federer_shadow_swing',
    title: 'Roger Federer’s Graceful Torso Twists',
    legendFact:
      'Fluid, balanced rotational twists keep spine and shoulders supple between study chapters.',
    targetReps: 30,
    unitLabel: 'smooth twists',
    stepIncrement: 10,
  },
  {
    id: 'legend_steph_handle_taps',
    title: 'Steph Curry’s Quick-Hand Shoulder Taps',
    legendFact:
      'In plank or standing wall-plank, alternate gentle shoulder taps to train lightning core stability.',
    targetReps: 24,
    unitLabel: 'shoulder taps',
    stepIncrement: 6,
  },
  {
    id: 'legend_messi_ankle_agility',
    title: 'Lionel Messi’s Quick Side-Step Shuffles',
    legendFact:
      'Short feather-light side shuffles train agile ankles and boost mood in under a minute.',
    targetReps: 30,
    unitLabel: 'side steps',
    stepIncrement: 10,
  },
  {
    id: 'legend_bobby_fisher_walk',
    title: '2-Minute Pacing Thinker’s March',
    legendFact:
      'Grandmasters and writers famously pace crisp indoor laps to unlock stubborn puzzles—log 60 brisk indoor steps!',
    targetReps: 60,
    unitLabel: 'brisk steps',
    stepIncrement: 15,
  },
  {
    id: 'legend_osaka_breath_reach',
    title: 'Naomi Osaka’s Overhead Sun Salutation Reach',
    legendFact:
      'Reaching tall toward the ceiling on deep inhales opens ribs and resets mental focus cleanly.',
    targetReps: 12,
    unitLabel: 'tall reaches',
    stepIncrement: 4,
  },
  {
    id: 'legend_nadal_wrist_snap',
    title: 'Rafael Nadal’s Forearm & Grip Flexions',
    legendFact:
      'Opening and closing fists briskly 40 times clears typing tension and warms forearm muscles.',
    targetReps: 40,
    unitLabel: 'grip squeezes',
    stepIncrement: 10,
  },
  {
    id: 'legend_shiffrin_ski_tuck',
    title: 'Mikaela Shiffrin’s Downhill Ski Squat Hold',
    legendFact:
      'Alpine skiers hold low aerodynamic tucks—sink cleanly halfway and count 5-second blocks!',
    targetReps: 6,
    unitLabel: '5s ski holds',
    stepIncrement: 1,
  },
  {
    id: 'legend_pacquiao_shadow_jabs',
    title: 'Manny Pacquiao’s 40 Crisp Light Shadow Jabs',
    legendFact:
      'Fast, light air jabs burn away sluggish afternoon fog faster than a second espresso.',
    targetReps: 40,
    unitLabel: 'air jabs',
    stepIncrement: 10,
  },
  {
    id: 'legend_karch_glute_bridge',
    title: 'Volleyball Hero Standing Hip Hinges',
    legendFact:
      'Clean slow hip hinges stretch tight desk hamstrings and fire up posture muscles.',
    targetReps: 20,
    unitLabel: 'hip hinges',
    stepIncrement: 5,
  },
  {
    id: 'legend_katie_ledecky_flutter',
    title: 'Katie Ledecky’s Seated Flutter-Kick Sprint',
    legendFact:
      'Sitting on your chair edge, kick straight legs lightly in the air for clean lower-abs endurance.',
    targetReps: 30,
    unitLabel: 'flutter kicks',
    stepIncrement: 10,
  },
  {
    id: 'legend_lebron_scapula_pull',
    title: 'LeBron James’s Doorway Scapular Squeezes',
    legendFact:
      'Squeeze shoulder blades softly together for 2 seconds per rep to melt desk-neck tightness.',
    targetReps: 20,
    unitLabel: 'shoulder squeezes',
    stepIncrement: 5,
  },
  {
    id: 'legend_felix_high_skip',
    title: 'Allyson Felix’s Springy March Skips',
    legendFact:
      'Sprinters warm up with joyful bouncy knee lifts—pop off the toes softly 30 times!',
    targetReps: 30,
    unitLabel: 'spring skips',
    stepIncrement: 10,
  },
  {
    id: 'legend_hanyu_spiral_reach',
    title: 'Yuzuru Hanyu’s Ice-Skater Single-Leg Reach',
    legendFact:
      'Tip softly forward on one soft knee while reaching back with the opposite heel for Poise.',
    targetReps: 10,
    unitLabel: 'skater reaches',
    stepIncrement: 2,
  },
  {
    id: 'legend_ohtani_hip_circles',
    title: 'Shohei Ohtani’s Smooth Hip-Opener Circles',
    legendFact:
      'Wide controlled knee-gate circles unlock stiff hips from hours of sitting.',
    targetReps: 16,
    unitLabel: 'hip circles',
    stepIncrement: 4,
  },
  {
    id: 'legend_vonn_lateral_squat',
    title: 'Lindsey Vonn’s Side-to-Side Cossack Shifts',
    legendFact:
      'Gentle side-to-side weight shifts limber up ankles, knees, and inner thighs gracefully.',
    targetReps: 16,
    unitLabel: 'side shifts',
    stepIncrement: 4,
  },
  {
    id: 'legend_wembanyama_door_reach',
    title: 'Victor Wembanyama’s Tip-Toe Sky Touches',
    legendFact:
      'Stretch tall onto tip-toes reaching alternate hands skyward to decompress your whole spine.',
    targetReps: 20,
    unitLabel: 'sky reaches',
    stepIncrement: 5,
  },
  {
    id: 'legend_marta_foot_taps',
    title: 'Marta’s Quick Soccer Toe-Taps',
    legendFact:
      'Imagine tapping the top of a soccer ball lightly left-right-left-right at crisp tempo!',
    targetReps: 40,
    unitLabel: 'toe taps',
    stepIncrement: 10,
  },
  {
    id: 'legend_duplantis_tuck_march',
    title: 'Mondo Duplantis’s Pole-Vault Knee Drives',
    legendFact:
      'Crisp explosive knee drives fire up morning alertness in just 30 seconds.',
    targetReps: 24,
    unitLabel: 'knee drives',
    stepIncrement: 6,
  },
];

export const TYPING_PROMPTS: string[] = [
  'Warm morning sunlight spilled across the quiet oak table beside my steaming jasmine teacup.',
  'Little steps taken calmly every afternoon carry travelers farther than frantic midnight sprints.',
  'Listening to vinyl rain loops while checking off real-world goals keeps my shoulders relaxed.',
  'Fresh cinnamon cookies cooled on the windowsill while soft jazz drifted from the corner radio.',
  'Holding onto small moments of peace makes even crowded Tuesdays feel spacious and kind.',
  'Sea otters clasp paws gently over swaying kelp beds so currents never drift them apart.',
  'Three quiet breaths before opening the next tab turn rushed hours back into clear focus.',
  'Golden autumn leaves spun down across stone garden paths after the morning rain cleared.',
  'Every language holds one gentle word that makes a faraway neighbor smile at the door.',
  'A tidy wooden desk, a flickering lamp, and a sleepy cat make hard homework feel lighter.',
  'Pine trees share water through hidden soil threads long before green shoots reach sunlight.',
  'Slow trains wind past misty valleys where hot tea steams beside clear panoramic glass.',
  'One sincere compliment tucked inside a short note can turn someone’s whole afternoon bright.',
  'Warm brioche toast brushed with clover honey pairs effortlessly with rainy afternoon lofi.',
  'Gentle repetition builds skill quietly long before perfection ever shows up on stage.',
  'Evening fireflies blinked polite golden signals above cool meadow clover after dusk.',
  'Libraries lend paperbacks, guitars, and heirloom garden seeds to anyone holding a local card.',
  'Soft upright piano chords filled the wooden hall while snow drifted past tall streetlamps.',
  'Kindness shared quietly without keeping score always finds its way back around town.',
  'Stepping away from bright screens to stretch your shoulders resets clarity twice as fast.',
  'Freshly whisked emerald matcha ribbons swirled smoothly into chilled glass cups of oat milk.',
  'Patient bakers knead dough slowly before sunrise so neighbors wake to warm crusty loaves.',
  'Flamingos balance effortlessly on one slender leg while bright lagoon waves ripple by.',
  'Tiny origami paper cranes perched beside keyboards remind busy minds to fold calmly.',
  'Handwritten postcards cross blue oceans carrying five warm lines and a colorful stamp.',
  'Raindrops drummed a comforting waltz across skylights above cozy armchairs and knit blankets.',
  'Humpback whale songs travel thousands of miles across calm basins from neighbor to neighbor.',
  'Learning three friendly chorus lines in Spanish or Japanese turns chores into instant travel.',
  'Afternoon sunbeams warmed sleepy paws curled neatly near soft lavender cushions.',
  'Small consistent sprints build real confidence much better than waiting for perfect days.',
  'Hot lemon ginger tea and ten quiet minutes without notifications restore tired eyes gently.',
  'Every new sunrise brings a fresh page waiting calmly for curiosity, warmth, and small joy.',
];

export interface RealWorldStatBenchmark {
  id: 'wpm' | 'reaction' | 'memory';
  title: string;
  benchmarkLabel: string;
  subtitle: string;
}

export const REAL_WORLD_STAT_BENCHMARKS: RealWorldStatBenchmark[] = [
  {
    id: 'wpm',
    title: '15-Sec Typing Speed vs. 50 WPM',
    benchmarkLabel: 'Global avg: 42–50 WPM',
    subtitle: 'Type the cozy sentence fast & cleanly to see your exact WPM percentile.',
  },
  {
    id: 'reaction',
    title: 'Visual Reflex vs. 250ms Benchmark',
    benchmarkLabel: 'Human avg: ~250 ms',
    subtitle: 'Wait for the card to flash sunlit green, then tap as fast as you can!',
  },
  {
    id: 'memory',
    title: '7-Digit Working Memory Challenge',
    benchmarkLabel: 'Global avg: 6–7 digits',
    subtitle: 'Memorize the glowing code for 3 seconds and recall it cleanly.',
  },
];

export type MovieMoodId = 'cozy' | 'scifi' | 'nostalgia' | 'comedy' | 'indie';

export interface MovieShowPick {
  id: string;
  mood: MovieMoodId;
  title: string;
  year: string;
  format: 'Movie' | 'Series';
  runtimeOrSeasons: string;
  whyWatch: string;
  cozyPairing: string;
}

export const MOVIE_SHOW_MOODS: { id: MovieMoodId; label: string; emoji: string }[] = [
  { id: 'cozy', label: 'Cozy & Heartwarming', emoji: '🍵' },
  { id: 'scifi', label: 'Mind-Bending Sci-Fi', emoji: '🌌' },
  { id: 'nostalgia', label: '90s Nostalgia', emoji: '📼' },
  { id: 'comedy', label: 'Feel-Good Comedy', emoji: '☀️' },
  { id: 'indie', label: 'Hidden Indie Gem', emoji: '🎞️' },
];

export const MOVIE_SHOW_RECOMMENDATIONS: MovieShowPick[] = [
  {
    id: 'mov_kiki',
    mood: 'cozy',
    title: 'Kiki’s Delivery Service',
    year: '1989',
    format: 'Movie',
    runtimeOrSeasons: '1h 43m',
    whyWatch: 'Zero villains—just seaside bakery breezes, a chatty black cat, and finding creative rhythm at your own pace.',
    cozyPairing: 'Warm cinnamon roll + iced matcha oat latte',
  },
  {
    id: 'mov_ted_lasso',
    mood: 'cozy',
    title: 'Ted Lasso',
    year: '2020',
    format: 'Series',
    runtimeOrSeasons: '3 Seasons',
    whyWatch: 'Relentlessly kind-hearted comedy about believing in people, shortbread biscuits, and second chances.',
    cozyPairing: 'Buttery shortbread cookies & Earl Grey tea',
  },
  {
    id: 'mov_paddington2',
    mood: 'cozy',
    title: 'Paddington 2',
    year: '2017',
    format: 'Movie',
    runtimeOrSeasons: '1h 43m',
    whyWatch: 'Widely adored as cinema’s purest burst of storybook warmth, pastel London charm, and marmalade kindness.',
    cozyPairing: 'Toasted sourdough with warm orange marmalade',
  },
  {
    id: 'mov_arrival',
    mood: 'scifi',
    title: 'Arrival',
    year: '2016',
    format: 'Movie',
    runtimeOrSeasons: '1h 56m',
    whyWatch: 'A deeply moving, cerebral sci-fi mystery about language, time, and choosing love with open eyes.',
    cozyPairing: 'Rainy Lo-Fi ambiance + dark cardamom hot cocoa',
  },
  {
    id: 'mov_severance',
    mood: 'scifi',
    title: 'Severance',
    year: '2022',
    format: 'Series',
    runtimeOrSeasons: '2 Seasons',
    whyWatch: 'Razor-sharp retro-futuristic office thriller with unforgettable cinematography and addictive mystery.',
    cozyPairing: 'Crisp salted kettle popcorn',
  },
  {
    id: 'mov_wall_e',
    mood: 'scifi',
    title: 'WALL-E',
    year: '2008',
    format: 'Movie',
    runtimeOrSeasons: '1h 38m',
    whyWatch: 'Almost silent poetic first act in outer space about curiosity, little green sprouts, and holding hands.',
    cozyPairing: 'Warm mug brownie under fairy lights',
  },
  {
    id: 'mov_goodwill',
    mood: 'nostalgia',
    title: 'Good Will Hunting',
    year: '1997',
    format: 'Movie',
    runtimeOrSeasons: '2h 06m',
    whyWatch: 'Golden autumn Boston streets, unforgettable park-bench conversations, and pure 90s heart.',
    cozyPairing: 'Spiced apple cider & cozy cardigan',
  },
  {
    id: 'mov_truman',
    mood: 'nostalgia',
    title: 'The Truman Show',
    year: '1998',
    format: 'Movie',
    runtimeOrSeasons: '1h 43m',
    whyWatch: 'Playful, visionary 90s classic about breaking out of comforting illusions to touch real horizons.',
    cozyPairing: 'Peanut butter banana toast',
  },
  {
    id: 'mov_freaks',
    mood: 'nostalgia',
    title: 'My Neighbor Totoro',
    year: '1988',
    format: 'Movie',
    runtimeOrSeasons: '1h 26m',
    whyWatch: 'Timeless countryside nostalgia—rainy bus stops, giant camphor trees, and childhood wonder.',
    cozyPairing: 'Honey chamomile tea & strawberry parfait',
  },
  {
    id: 'mov_chef',
    mood: 'comedy',
    title: 'Chef',
    year: '2014',
    format: 'Movie',
    runtimeOrSeasons: '1h 54m',
    whyWatch: 'Zero cynicism—just sizzling Cuban sandwiches, Latin brass music, and a father-son food-truck road trip.',
    cozyPairing: 'Garlic butter herb toast right out of the oven',
  },
  {
    id: 'mov_abbott',
    mood: 'comedy',
    title: 'Abbott Elementary',
    year: '2021',
    format: 'Series',
    runtimeOrSeasons: '4 Seasons',
    whyWatch: 'Snappy, warm workplace laughs cheering on big-hearted teachers.',
    cozyPairing: 'Iced oat latte & pretzels',
  },
  {
    id: 'mov_mitchells',
    mood: 'comedy',
    title: 'The Mitchells vs. the Machines',
    year: '2021',
    format: 'Movie',
    runtimeOrSeasons: '1h 54m',
    whyWatch: 'Hilarious, inventive animation bursting with family road-trip chaos and goofy dog energy.',
    cozyPairing: 'Caramel drizzle popcorn',
  },
  {
    id: 'mov_littleforest',
    mood: 'indie',
    title: 'Little Forest (2018)',
    year: '2018',
    format: 'Movie',
    runtimeOrSeasons: '1h 43m',
    whyWatch: 'Ultra-soothing Korean slow-cinema about returning to a quiet village to cook seasonal meals across four seasons.',
    cozyPairing: 'Warm maple oats or homemade vegetable broth',
  },
  {
    id: 'mov_pastlives',
    mood: 'indie',
    title: 'The Secret Life of Walter Mitty',
    year: '2013',
    format: 'Movie',
    runtimeOrSeasons: '1h 54m',
    whyWatch: 'Breathtaking Iceland longboard vistas and inspiring daydreamer courage set to warm indie folk.',
    cozyPairing: 'Chamomile honey tea with lemon',
  },
  {
    id: 'mov_perfectdays',
    mood: 'indie',
    title: 'Perfect Days',
    year: '2023',
    format: 'Movie',
    runtimeOrSeasons: '2h 04m',
    whyWatch: 'Meditative Tokyo ode to cassette tapes, paperbacks under park trees, and finding joy in tiny daily rituals.',
    cozyPairing: 'Tokyo City Pop radio + matcha latte',
  },
];

// =====================================================================
// Wave 4: Kindness Roulette, Cloud Hop Weekly Seeds & Shared Room Notes
// =====================================================================

export interface KindnessRouletteAct {
  id: string;
  label: string;
  description: string;
  color: string;
}

export const KINDNESS_ROULETTE_BASELINE = 1284;

export const KINDNESS_ROULETTE_ACTS: KindnessRouletteAct[] = [
  {
    id: 'act_memory',
    label: 'Text an Old Friend',
    description: 'Text an old friend a favorite warm or funny memory you still smile about.',
    color: '#E58A9C',
  },
  {
    id: 'act_cafe',
    label: '5-Star Local Review',
    description: 'Leave a 2-sentence 5-star review for a small neighborhood café or shop.',
    color: '#E5AE58',
  },
  {
    id: 'act_water',
    label: 'Hydrate & Stretch',
    description: 'Drink a full glass of water slowly and stretch your shoulders back cleanly.',
    color: '#7FA8D6',
  },
  {
    id: 'act_thank',
    label: 'Send a Thank-You',
    description: 'Message someone who helped you recently and thank them for one specific thing.',
    color: '#7D9B82',
  },
  {
    id: 'act_compliment',
    label: 'Sincere Compliment',
    description: 'Offer one genuine, specific compliment to someone in person or online.',
    color: '#D4744A',
  },
  {
    id: 'act_tidy',
    label: 'Clear One Corner',
    description: 'Spend 30 seconds tidying one mug or corner of your desk for Future You.',
    color: '#B9A4D8',
  },
  {
    id: 'act_voicenote',
    label: '20s Voice Note',
    description: 'Send a short voice note wishing someone you care about a gentle week.',
    color: '#F0B67F',
  },
  {
    id: 'act_gratitude',
    label: 'Leave a Cozy Note',
    description: 'Write an uplifting sticky note on a friend’s Cozy Room or in your journal.',
    color: '#8CC4A8',
  },
];

export interface CloudHopSeedScore {
  id: string;
  playerName: string;
  species: SanctuarySpecies;
  score: number;
  sunDropsCollected: number;
}

export const CLOUD_HOP_SEED_LEADERBOARD: CloudHopSeedScore[] = [
  { id: 'seed_ch_1', playerName: 'Maya · Tokyo', species: 'flamingo', score: 1420, sunDropsCollected: 18 },
  { id: 'seed_ch_2', playerName: 'Mateo · Madrid', species: 'fox', score: 1180, sunDropsCollected: 14 },
  { id: 'seed_ch_3', playerName: 'Linnea · Stockholm', species: 'cat', score: 960, sunDropsCollected: 12 },
  { id: 'seed_ch_4', playerName: 'Jonas · Vilnius', species: 'tiger', score: 780, sunDropsCollected: 9 },
  { id: 'seed_ch_5', playerName: 'Nora · Oslo', species: 'lion', score: 620, sunDropsCollected: 7 },
  { id: 'seed_ch_6', playerName: 'Hana · Seoul', species: 'sprout', score: 450, sunDropsCollected: 5 },
];

export type GuestbookColorTheme = 'cream' | 'sage' | 'terracotta' | 'butter';

// =====================================================================
// Wave 5: Global Good News & Trending Joy Around the World
// =====================================================================

export type GoodNewsCategory = 'kindness' | 'animals' | 'science' | 'culture';

export interface GoodNewsHeadline {
  id: string;
  category: GoodNewsCategory;
  categoryLabel: string;
  region: string;
  title: string;
  summary: string;
  joyTakeaway: string;
  accentHex: string;
}

export interface TrendingJoyMoment {
  id: string;
  title: string;
  originLabel: string;
  trendTag: string;
  description: string;
  tryPrompt: string;
  baseReactions: number;
  accentHex: string;
  watchUrl: string;
  watchLabel: string;
}

export const TRENDING_JOY_MOMENTS: TrendingJoyMoment[] = [
  {
    id: 'trend_micro_joy',
    title: 'The "Glimmers" Photo Walk Trend',
    originLabel: 'Global Wellness & Photography',
    trendTag: '#DailyGlimmers',
    description:
      'Instead of waiting for huge vacations, millions of people are snapping 15-second clips of tiny everyday sparks—sunlight hitting a tea glass, a dog carrying a giant stick, or raindrops on a bus window.',
    tryPrompt:
      'Look around your room or window right now and name one tiny color, shadow, or cozy object that feels quietly comforting.',
    baseReactions: 428,
    accentHex: '#E5AE58',
    watchUrl: 'https://www.youtube.com/results?search_query=daily+glimmers+cozy+aesthetic+moments',
    watchLabel: 'Watch Glimmer Clips on YouTube',
  },
  {
    id: 'trend_kindness_sticky',
    title: 'Mirror & Library Book Sticky Notes',
    originLabel: 'Campus & Café Community Trend',
    trendTag: '#WarmNotes',
    description:
      'Students and café regulars are tucking encouraging handwritten notes inside library books and on bathroom mirrors—"You are doing better than your stressed brain thinks!"',
    tryPrompt:
      'Leave a short encouraging note on Sunbeam’s Daily Gratitude Wall or inside a notebook you will open next week.',
    baseReactions: 391,
    accentHex: '#AC5338',
    watchUrl: 'https://www.youtube.com/results?search_query=kindness+sticky+notes+library+books',
    watchLabel: 'Explore Warm Notes Stories',
  },
  {
    id: 'trend_grandpa_dance',
    title: 'Kitchen Counter Groove While Cooking',
    originLabel: 'Wholesome Dance Challenge',
    trendTag: '#KitchenGroove',
    description:
      'Families and solo cooks everywhere are filming joyful 20-second kitchen dances while waiting for pasta water to boil or kettle steam to rise—proving chores feel lighter with an old-school groove.',
    tryPrompt:
      'Put on Retro Radio or Japan City Pop in the bottom-left bar and do a 10-second shoulder groove right in your chair!',
    baseReactions: 514,
    accentHex: '#E37C95',
    watchUrl: 'https://www.youtube.com/results?search_query=wholesome+kitchen+dancing+joy+cooking',
    watchLabel: 'Watch Kitchen Grooves',
  },
  {
    id: 'trend_puddle_tea',
    title: '5-Minute "Look Up From Your Screen" Tea Break',
    originLabel: 'Remote Worker & Student Trend',
    trendTag: '#AnalogFive',
    description:
      'People worldwide are setting a gentle rule: drink one full mug of tea, coffee, or water without scrolling any feed—just staring out the window or resting their eyes.',
    tryPrompt:
      'Take three slow breaths right now, drop your shoulders, and sip water or tea without rushing.',
    baseReactions: 602,
    accentHex: '#7D9B82',
    watchUrl: 'https://www.youtube.com/results?search_query=slow+living+morning+tea+rain+window',
    watchLabel: 'Watch Slow Living Breaks',
  },
  {
    id: 'trend_compliment_relay',
    title: 'Specific Compliment Relay',
    originLabel: 'Viral Kindness Experiment',
    trendTag: '#SayItOutLoud',
    description:
      'Friends are challenging themselves to tell one person something they genuinely admire about their effort, kindness, or creativity—turning quiet appreciation into an instant mood lift.',
    tryPrompt:
      'Share who brightened your week on the Gratitude Wall below, or text one thoughtful sentence to someone you appreciate.',
    baseReactions: 347,
    accentHex: '#5E85D6',
    watchUrl: 'https://www.youtube.com/results?search_query=telling+friends+what+i+appreciate+reaction',
    watchLabel: 'Watch Kindness Reactions',
  },
  {
    id: 'trend_pet_narration',
    title: 'Narrating Your Pet’s "Very Busy Day"',
    originLabel: 'Cozy Animal Lovers Trend',
    trendTag: '#TinyManager',
    description:
      'Pet owners (and digital companion keepers!) are giving wholesome status reports on their animals’ tough schedules: "9 AM sunlight inspection, 11 AM heavy nap, 2 PM snack supervision."',
    tryPrompt:
      'Give your customized Sanctuary pet a playful job title for today and share it with the community!',
    baseReactions: 479,
    accentHex: '#D4744A',
    watchUrl: 'https://www.youtube.com/results?search_query=cute+pets+busy+day+narration+wholesome',
    watchLabel: 'Watch Pet Manager Clips',
  },
];

export const GOOD_NEWS_HEADLINES: GoodNewsHeadline[] = [
  {
    id: 'gn_whale_song',
    category: 'animals',
    categoryLabel: 'Animals',
    region: 'South Atlantic & Pacific',
    title: 'Humpback whale populations rebound dramatically after decades of ocean protection',
    summary:
      'Marine biologists documented booming humpback nursery songs across coastal migration corridors—rising from just a few hundred whales decades ago back into tens of thousands.',
    joyTakeaway: 'When oceans get quiet space to heal, giants return singing.',
    accentHex: '#5CA3B8',
  },
  {
    id: 'gn_coffee_suspended',
    category: 'kindness',
    categoryLabel: 'Kindness',
    region: 'Naples & Worldwide Cafés',
    title: 'Neighborhood bakeries revive "Caffè Sospeso" — paying forward warm breakfasts for strangers',
    summary:
      'From corner espresso bars in Naples to community bakeries in Montréal and Tokyo, visitors quietly pre-pay for a second pastry or hot mug so anyone having a tough week eats free.',
    joyTakeaway: 'A single quiet coffee ticket turns an ordinary morning around.',
    accentHex: '#AC5338',
  },
  {
    id: 'gn_coral_3d',
    category: 'science',
    categoryLabel: 'Science',
    region: 'Great Barrier & Caribbean Reefs',
    title: '3D-printed terracotta reef tiles help baby corals settle 4x faster on damaged seabed',
    summary:
      'Ocean engineers teamed up with ceramicists to craft porous, natural clay tiles shaped like ancient brain corals—giving tiny larvae safe shelters to rebuild thriving fish habitats.',
    joyTakeaway: 'Artistry and gentle engineering are literally regrowing underwater cities.',
    accentHex: '#3A543D',
  },
  {
    id: 'gn_grandma_gamers',
    category: 'culture',
    categoryLabel: 'Cozy Culture',
    region: 'Osaka & Seoul',
    title: 'Senior-center gaming clubs spark weekly inter-generational friendships & laughter',
    summary:
      'Neighborhood arcades and retirement lounges have started pairing retirees with local students for Mario Kart afternoons and cozy rhythm-game tournaments over green tea.',
    joyTakeaway: 'Playfulness never expires—and shared laughter bridges every decade.',
    accentHex: '#E5AE58',
  },
  {
    id: 'gn_bee_bus_stops',
    category: 'animals',
    categoryLabel: 'Animals',
    region: 'Utrecht & European Cities',
    title: 'Hundreds of city bus shelters now wear blooming wildflower roofs for tired bees',
    summary:
      'Urban planners turned flat bus-stop rooftops into miniature sedum and clover gardens, cooling shaded benches below while giving city pollinators tiny resting islands.',
    joyTakeaway: 'Even waiting for the 8:15 bus can shelter a tiny meadow overhead.',
    accentHex: '#7D9B82',
  },
  {
    id: 'gn_solar_microgrid',
    category: 'science',
    categoryLabel: 'Science',
    region: 'Himalayan & Island Villages',
    title: 'Clean solar micro-grids bring quiet evening study lamps to remote mountain classrooms',
    summary:
      'Lightweight solar panels and community-owned battery banks have replaced noisy kerosene generators, letting students read safely after dusk under silent starry skies.',
    joyTakeaway: 'Clean sunlight stored in a box turns nightfall into quiet possibility.',
    accentHex: '#D4744A',
  },
  {
    id: 'gn_library_tools',
    category: 'kindness',
    categoryLabel: 'Kindness',
    region: 'Libraries Around the World',
    title: 'Public libraries expand "Things Libraries" lending cake pans, guitars, seeds & sewing kits',
    summary:
      'Thousands of town libraries now let neighbors borrow everything from thermal cameras and ukuleles to heirloom tomato seeds and binoculars—completely free with a library card.',
    joyTakeaway: 'Sharing what we already have turns every neighborhood into a treasure chest.',
    accentHex: '#8E72C8',
  },
  {
    id: 'gn_slow_train',
    category: 'culture',
    categoryLabel: 'Cozy Culture',
    region: 'Swiss Alps & Rural Japan',
    title: 'Scenic wooden "slow trains" add tea lounges & panoramic windows for unhurried riders',
    summary:
      'Instead of racing to shave minutes, local rail lines restored vintage wooden cars with warm lamps and local bakery carts—making the journey itself the relaxing destination.',
    joyTakeaway: 'Not everything in life needs to rush; watching pines pass is healing too.',
    accentHex: '#5E85D6',
  },
  {
    id: 'gn_sea_turtle',
    category: 'animals',
    categoryLabel: 'Animals',
    region: 'Mediterranean & Costa Rica',
    title: 'Volunteer night patrols help record numbers of baby sea turtles reach moonlit waves',
    summary:
      'Local teens, fishers, and travelers shield sandy nests with amber-friendly lights each summer, cheering quietly as thousands of tiny hatchlings paddle out safely.',
    joyTakeaway: 'Small communities showing up gently at midnight save whole generations.',
    accentHex: '#5FA686',
  },
  {
    id: 'gn_clean_river',
    category: 'science',
    categoryLabel: 'Science',
    region: 'Seine, Thames & Urban Rivers',
    title: 'Once-industrial city rivers welcome back otters, salmon & public summer swimming',
    summary:
      'Decades of careful wetland restoration and filtration turned forgotten waterways clear enough for shy river otters to return—alongside floating wooden river pools for residents.',
    joyTakeaway: 'No landscape is too worn out to become clear and playful again.',
    accentHex: '#5CA3B8',
  },
  {
    id: 'gn_book_bike',
    category: 'kindness',
    categoryLabel: 'Kindness',
    region: 'Portland, Bogotá & Vilnius',
    title: 'Pedal-powered Book Bikes roll into sunny city parks with free paperbacks & iced tea',
    summary:
      'Volunteer librarians ride custom wooden cargo trikes stacked with novels, picture books, and sidewalk chalk into parks so anyone resting in the grass can grab a good read.',
    joyTakeaway: 'Good stories travel best on two wheels and a warm smile.',
    accentHex: '#AC5338',
  },
  {
    id: 'gn_silent_book_club',
    category: 'culture',
    categoryLabel: 'Cozy Culture',
    region: '50+ Countries Worldwide',
    title: '"Silent Book Clubs" boom globally: friends gather just to read quietly together with tea',
    summary:
      'With zero assigned chapters and zero small-talk pressure, thousands of local chapters meet in cafés each week simply to enjoy shared quiet company and a good book.',
    joyTakeaway: 'Sometimes the sweetest company asks for nothing except cozy presence.',
    accentHex: '#7D9B82',
  },
];

// =====================================================================
// Wave 7: Live Hourly Community Co-Op Goals & Neighborhood Park Pals
// =====================================================================

export interface HourlyCoopChallengeTemplate {
  challengeId: string;
  title: string;
  unitLabel: string;
  targetCount: number;
}

export const HOURLY_COOP_CHALLENGES: HourlyCoopChallengeTemplate[] = [
  {
    challengeId: 'pop_stars',
    title: 'Together this hour: Pop 500 Space Fidget Stars',
    unitLabel: 'stars popped',
    targetCount: 500,
  },
  {
    challengeId: 'kindness_paws',
    title: 'Together this hour: Send 40 Kindness Acts & Park High-Fives',
    unitLabel: 'acts & paws',
    targetCount: 40,
  },
  {
    challengeId: 'cozy_wins',
    title: 'Together this hour: Score 35 Daily Ritual & Benchmark Wins',
    unitLabel: 'sunlit wins',
    targetCount: 35,
  },
  {
    challengeId: 'sunbeam_sparks',
    title: 'Together this hour: Gather 120 Warm Sunbeam Sparks',
    unitLabel: 'sparks',
    targetCount: 120,
  },
];

export interface SeededParkPal {
  ownerUid: string;
  ownerName: string;
  bioBadge: string;
  petName: string;
  species: SanctuarySpecies;
  primaryColor: string;
  secondaryColor: string;
  pattern: SanctuaryPattern;
  accessory: SanctuaryAccessory;
  growthStage: 'baby' | 'juvenile' | 'adult';
  moodQuote: string;
  highFivesCount: number;
}

export const SEEDED_PARK_PALS: SeededParkPal[] = [
  {
    ownerUid: 'seed_pal_maya',
    ownerName: 'Maya · Tokyo',
    bioBadge: '7-Day City Pop Streak',
    petName: 'Yuzu',
    species: 'toucan',
    primaryColor: '#E5AE58',
    secondaryColor: '#3A543D',
    pattern: 'solid',
    accessory: 'glasses',
    growthStage: 'adult',
    moodQuote: 'Listening to Shibuya rain & snacking on berries!',
    highFivesCount: 28,
  },
  {
    ownerUid: 'seed_pal_mateo',
    ownerName: 'Mateo · Madrid',
    bioBadge: 'Cozy Study Architect',
    petName: 'Sol',
    species: 'flamingo',
    primaryColor: '#F08B98',
    secondaryColor: '#FADCE0',
    pattern: 'heart',
    accessory: 'scarf',
    growthStage: 'juvenile',
    moodQuote: 'Practicing guitar chords in the warm afternoon sun.',
    highFivesCount: 19,
  },
  {
    ownerUid: 'seed_pal_linnea',
    ownerName: 'Linnea · Stockholm',
    bioBadge: 'Chamomile Regular',
    petName: 'Bramble',
    species: 'redpanda',
    primaryColor: '#C86D51',
    secondaryColor: '#F5E6D3',
    pattern: 'stripes',
    accessory: 'flower_crown',
    growthStage: 'adult',
    moodQuote: 'Napping under the giant cherry blossom tree.',
    highFivesCount: 34,
  },
  {
    ownerUid: 'seed_pal_jonas',
    ownerName: 'Jonas · Vilnius',
    bioBadge: 'Flamingo Navigator',
    petName: 'Pebble',
    species: 'axolotl',
    primaryColor: '#F29EB1',
    secondaryColor: '#D6EEF2',
    pattern: 'speckles',
    accessory: 'wizard_hat',
    growthStage: 'baby',
    moodQuote: 'Always happy to trade a high-five for a sunny treat!',
    highFivesCount: 15,
  },
];

export type CozyRoomThemeId = 'attic_loft' | 'greenhouse' | 'rainy_tram' | 'night_observatory';

export interface CozyRoomThemeMeta {
  id: CozyRoomThemeId;
  label: string;
  subtitle: string;
  wallHex: string;
  trimHex: string;
  floorHex: string;
  rugHex: string;
}

export const COZY_ROOM_THEMES: CozyRoomThemeMeta[] = [
  {
    id: 'attic_loft',
    label: 'Warm Attic Loft',
    subtitle: 'Sunlit dormer beams, honey floorboards & sage rug',
    wallHex: '#FAF3E6',
    trimHex: '#B68A63',
    floorHex: '#D8C3A5',
    rugHex: '#E3ECE4',
  },
  {
    id: 'greenhouse',
    label: 'Botanical Greenhouse',
    subtitle: 'Botanical glass arches, terracotta tiles & moss rug',
    wallHex: '#EBF3EC',
    trimHex: '#5F8264',
    floorHex: '#CE9B7D',
    rugHex: '#D4E4D6',
  },
  {
    id: 'rainy_tram',
    label: 'Rainy City Tram Car',
    subtitle: 'Brass arched windows, deep cedar paneling & warm sconce glow',
    wallHex: '#E6DDD1',
    trimHex: '#6F4E37',
    floorHex: '#B79370',
    rugHex: '#EFE4D2',
  },
  {
    id: 'night_observatory',
    label: 'Starry Night Observatory',
    subtitle: 'Indigo dome windows, brass telescope trim & twilight plush rug',
    wallHex: '#252B44',
    trimHex: '#8E72C8',
    floorHex: '#4A3B36',
    rugHex: '#3A4366',
  },
];

export interface StudyPackProduct {
  id: string;
  title: string;
  subtitle: string;
  priceLabel: string;
  badgeText: string;
  description: string;
  checkoutUrl: string;
  filename: string;
  markdownContent: string;
}

export const STUDY_PACKS_CONFIG: StudyPackProduct[] = [
  {
    id: 'pack_language_lyric_kit',
    title: 'Language Lyric & Study Kit',
    subtitle: 'Bilingual Lyric Breakdown, 25/5 Sprint Sheets & Vocab Recall Cards',
    priceLabel: '€3 – €7 · Pay What You Want',
    badgeText: 'Featured Study & Lyric Kit',
    description:
      'Annotated bilingual lyric study sheets (Spanish, French, Italian, Japanese, Portuguese, Lithuanian), pronunciation cues, 25/5 sprint tracker, and spaced-repetition flashcards.',
    checkoutUrl: '',
    filename: 'sunbeam-language-lyric-study-kit.md',
    markdownContent: `# Sunbeam Language Lyric & Study Kit (Free Sample Pack)

> Sample from the €3–€7 Complete Kit — includes bilingual lyric study, 25/5 focus log, and recall cards.

## How to Practice With One Song (15 Minutes)
1. **Listen First (0.75x or Normal)**: Follow the melody once without typing.
2. **Phrase Loop**: Pick 2–3 lines, read the grammar cue, and write them from memory.
3. **Echo Aloud**: Speak the line right after the singer to train natural cadence.
4. **25/5 Sprint Pair**: Pair 25 min of song vocab recall + 5 min tea/stretch break.

## Bilingual Lyric Phrase Log (6 Languages Included)
| Language | Song Title | Key Phrase | Plain Meaning | Grammar / Pronunciation Cue |
|---|---|---|---|---|
| Spanish | Canción del Mariachi | Toco mi guitarra con el corazón | I play my guitar with my heart | *toco* = I play an instrument |
| French | Les Champs-Élysées | Il y a tout ce que vous voulez | There is everything you could want | *il y a* = there is / there are |
| Italian | Volare | Nel blu dipinto di blu | In the blue painted blue | *nel* = *in + il* |
| Japanese | Sukiyaki | Ue o muite arukou | I look up as I walk | *arukou* = let's walk |
| Portuguese | Garota de Ipanema | Olha que coisa mais linda | Look at the loveliest sight | *lh* = soft "lli" sound |
| Lithuanian | Ąžuolų Šnaresys | Žalias ąžuolas prie kelio | Green oak beside the road | *ąžuolas* = oak tree (*ą* nasalized long a) |

## 25 / 5 Study Sprint Check-In
- Sprint Focus: ____________________________________
- [ ] 25m Focused Study Completed   [ ] 5m Screen-Free Break
- Check-In: [ ] Moved forward   [ ] Struggled cleanly — gentlest next step: __________________

## Cut-Out / Fold Active Recall Flashcards
- **Card 1 Front**: Je voudrais une tasse de thé (FR) | **Back**: I would like a cup of tea (*je voudrais* = polite request)
- **Card 2 Front**: Poco a poco se va lejos (ES) | **Back**: Little by little, one goes far (*se va* = impersonal movement)
- **Card 3 Front**: Ganbatte kudasai (JP) | **Back**: Keep going gently / do your best
`,
  },
  {
    id: 'pack_printable_planner',
    title: 'Sunbeam Gentle Weekly & Daily Planner',
    subtitle: 'Printable A4 / Letter + Markdown Worksheet',
    priceLabel: '$4 · Pay What You Want',
    badgeText: 'Printable PDF / Sheet',
    description:
      'Calm single-page morning brain-dump, 3 daily non-negotiables, hydration & stretch checkmarks, and an evening gratitude reflection box.',
    checkoutUrl: '',
    filename: 'sunbeam-cozy-weekly-planner.md',
    markdownContent: `# Sunbeam Gentle Weekly & Daily Planner

## Morning Intention
- Today's single calm priority: ____________________________________
- How I want to pace today: [ ] Slow & steady  [ ] Focused bursts  [ ] Restorative

## 3 Gentle Milestones
1. [ ] __________________________________________________________
2. [ ] __________________________________________________________
3. [ ] __________________________________________________________

## Hydration, Movement & Sunbeams
- Water refills: [ ] [ ] [ ] [ ]
- Step away from screen for 5 minutes: [ ]
- One kind note to myself or someone else: [ ]

## Evening Wind-Down
- One small win from today: ______________________________________
- What can peacefully wait until tomorrow: __________________________
`,
  },
  {
    id: 'pack_active_recall_deck',
    title: 'Active Recall Flashcard & Feynman Template',
    subtitle: 'Spaced-Repetition Study Pack',
    priceLabel: '$5 · Creator Digital Pack',
    badgeText: 'Study System',
    description:
      'Structured question-cue templates, 1-3-7-21 day spaced repetition log, and Feynman plain-English explanation prompts ready for classes or languages.',
    checkoutUrl: '',
    filename: 'sunbeam-active-recall-deck-template.md',
    markdownContent: `# Sunbeam Active Recall & Feynman Study Pack

## Topic / Chapter: __________________________
## Target Date: _____________________________

### Step 1 — Explain Like Teaching a Friend (Feynman Prompt)
Write what you understand from memory without checking notes:
- 

### Step 2 — Active Recall Cue Cards
| Prompt / Question | Plain-Language Answer | Confidence (1-5) |
|---|---|---|
| Q1: | | |
| Q2: | | |
| Q3: | | |

### Step 3 — Spaced Repetition Checkboxes
- Day 1 Review: [ ]
- Day 3 Review: [ ]
- Day 7 Review: [ ]
- Day 21 Mastery: [ ]
`,
  },
  {
    id: 'pack_habit_focus_tracker',
    title: 'Cozy 12-Week Habit & Focus Sprint Tracker',
    subtitle: 'Printable 84-Day Heatmap + Pomodoro Log',
    priceLabel: '$3 · Cozy Reset Sheet',
    badgeText: 'Tracker Sheet',
    description:
      'Match your 12-week Sunbeam activity heatmap on paper with calm 25-minute sprint blocks, study breaks, and kindness habit squares.',
    checkoutUrl: 'https://buymeacoffee.com/armulisxd',
    filename: 'sunbeam-12-week-habit-tracker.md',
    markdownContent: `# Sunbeam 12-Week Habit & Focus Sprint Tracker

## Daily Focus Sprints Log
- Sprint #1 (25m): Topic ___________________  Reward taken: [ ]
- Sprint #2 (25m): Topic ___________________  Reward taken: [ ]
- Sprint #3 (25m): Topic ___________________  Reward taken: [ ]

## Weekly Kindness & Calm Grid (Mon - Sun)
- Gentle Sleep Routine:   [ ] [ ] [ ] [ ] [ ] [ ] [ ]
- Analog Break (No feed): [ ] [ ] [ ] [ ] [ ] [ ] [ ]
- Language / Reading:     [ ] [ ] [ ] [ ] [ ] [ ] [ ]
`,
  },
];

export interface WorldCountryPostcard {
  id: string;
  name: string;
  regionLabel: string;
  mapX: number; // 0..1000 on explorer SVG
  mapY: number; // 0..420 on explorer SVG
  verifiedFact: string;
  curatedStoryTitle: string;
  curatedStory: string;
  famousSongTitle: string;
  famousSongArtist: string;
  songLanguage: string;
  radioPresetId: string;
  radioMoodLabel: string;
  singLearnSongId?: string;
  sampleLyricLine?: string;
  googleMapsQuery: string;
}

export const WORLD_COUNTRY_POSTCARDS: WorldCountryPostcard[] = [
  {
    id: 'lt',
    name: 'Lithuania',
    regionLabel: 'Vilnius & Curonian Spit',
    mapX: 570,
    mapY: 79,
    verifiedFact:
      'Lithuanian is one of the oldest living Indo-European languages, preserving ancient phonetic roots alongside UNESCO-listed pine forests along the Curonian Spit.',
    curatedStoryTitle: 'Lanterns by the Neris River',
    curatedStory:
      'In Vilnius each spring, neighbors gather along wooden river walkways to trade birch-bark bookmarks and warm rye bread while singing centuries-old polyphonic sutartinės.',
    famousSongTitle: 'Paukščiai',
    famousSongArtist: 'Vytautas Kernagis',
    songLanguage: 'Lithuanian',
    radioPresetId: 'solo_piano',
    radioMoodLabel: 'Tune Solo Piano Calm',
    singLearnSongId: 'pauksciai_lt',
    googleMapsQuery: 'Vilnius Lithuania',
  },
  {
    id: 'jp',
    name: 'Japan',
    regionLabel: 'Kyoto & Tokyo',
    mapX: 884,
    mapY: 133,
    verifiedFact:
      'Japan maintains over 68% forest coverage and celebrates “Shinrin-yoku” (forest bathing) as a recognized public wellness practice for lowering stress.',
    curatedStoryTitle: 'The Corner Bookshop Bell',
    curatedStory:
      'On quiet Kyoto side streets after rain, tiny neighborhood kissaten coffee houses still spin classic 70s vinyl records and serve roasted hojicha tea in handmade ceramic cups.',
    famousSongTitle: 'Ue o Muite Arukō (Sukiyaki)',
    famousSongArtist: 'Kyu Sakamoto',
    songLanguage: 'Japanese',
    radioPresetId: 'japan_city_pop',
    radioMoodLabel: 'Tune Tokyo City Pop',
    singLearnSongId: 'sukiyaki_ja',
    googleMapsQuery: 'Kyoto Japan',
  },
  {
    id: 'it',
    name: 'Italy',
    regionLabel: 'Naples & Dolomites',
    mapX: 535,
    mapY: 116,
    verifiedFact:
      'Italy holds more UNESCO World Heritage cultural and natural sites than any other country on earth, from Dolomite limestone peaks to coastal olive groves.',
    curatedStoryTitle: 'Caffè Sospeso at Dawn',
    curatedStory:
      'In Neapolitan cafés, the “suspended coffee” tradition lets an early riser quietly pay for an extra espresso so the next neighbor who needs warmth gets one free.',
    famousSongTitle: 'Nel Blu Dipinto di Blu (Volare)',
    famousSongArtist: 'Domenico Modugno',
    songLanguage: 'Italian',
    radioPresetId: 'late_night_jazz',
    radioMoodLabel: 'Tune Jazz Lounge',
    singLearnSongId: 'volare_it',
    googleMapsQuery: 'Naples Italy',
  },
  {
    id: 'fr',
    name: 'France',
    regionLabel: 'Paris & Provence',
    mapX: 506,
    mapY: 96,
    verifiedFact:
      'France’s public “Boîtes à Lire” (tiny neighborhood street book boxes) appear in thousands of villages so residents can leave and borrow paperbacks freely.',
    curatedStoryTitle: 'Lavender Postcards from Luberon',
    curatedStory:
      'Every July in Provence, bakers dust warm fougasse bread on open market tables as swallows swoop between terracotta rooftops before dusk.',
    famousSongTitle: 'La Vie en Rose',
    famousSongArtist: 'Édith Piaf',
    songLanguage: 'French',
    radioPresetId: 'late_night_jazz',
    radioMoodLabel: 'Tune Parisian Jazz',
    singLearnSongId: 'lavie_fr',
    googleMapsQuery: 'Provence France',
  },
  {
    id: 'br',
    name: 'Brazil',
    regionLabel: 'Rio & Atlantic Rainforest',
    mapX: 367,
    mapY: 284,
    verifiedFact:
      'Brazil shelters roughly 60% of the Amazon rainforest and boasts one of the highest diversities of hummingbirds and tropical flowering trees on the planet.',
    curatedStoryTitle: 'Sunday Nylon Guitars',
    curatedStory:
      'As sea mist rolls past Ipanema, neighbors set out plastic stools on cobblestone corners to share chilled coconut water and softly strum bossa nova chords.',
    famousSongTitle: 'Garota de Ipanema',
    famousSongArtist: 'Tom Jobim & Vinicius de Moraes',
    songLanguage: 'Portuguese',
    radioPresetId: 'west_coast_90s',
    radioMoodLabel: 'Tune Coastal Groove',
    singLearnSongId: 'ipanema_pt',
    googleMapsQuery: 'Rio de Janeiro Brazil',
  },
  {
    id: 'mx',
    name: 'Mexico',
    regionLabel: 'Oaxaca & Michoacán',
    mapX: 225,
    mapY: 181,
    verifiedFact:
      'Every autumn, millions of monarch butterflies complete a multi-thousand-kilometer migration to overwinter peacefully inside Michoacán’s sacred oyamel fir forests.',
    curatedStoryTitle: 'Marigolds on the Courtyard Wall',
    curatedStory:
      'In Oaxaca plazas at dusk, families hang warm paper lanterns beside clay pots of cinnamon hot chocolate while acoustic guitars echo softly under the jacarandas.',
    famousSongTitle: 'Canción del Mariachi',
    famousSongArtist: 'Antonio Banderas & Los Lobos',
    songLanguage: 'Spanish',
    radioPresetId: 'west_coast_90s',
    radioMoodLabel: 'Tune Warm Groove',
    singLearnSongId: 'mariachi_es',
    googleMapsQuery: 'Oaxaca Mexico',
  },
  {
    id: 'eg',
    name: 'Egypt',
    regionLabel: 'Cairo & Upper Nile',
    mapX: 587,
    mapY: 151,
    verifiedFact:
      'The Nile River flows northward for over 6,600 kilometers, nourishing palm-lined felucca boat towns and ancient sandstone temples beneath clear desert skies.',
    curatedStoryTitle: 'Hibiscus Tea on a Wooden Felucca',
    curatedStory:
      'Near Aswan at sunset, white lateen sails catch a cool evening breeze while boatmen pour ruby karkadeh tea steeped with fresh mint.',
    famousSongTitle: 'Nour El Ain',
    famousSongArtist: 'Amr Diab',
    songLanguage: 'Arabic',
    radioPresetId: 'late_night_jazz',
    radioMoodLabel: 'Tune Acoustic Lounge',
    sampleLyricLine: 'Habibi ya nour el ein ya sakin khayali',
    googleMapsQuery: 'Aswan Nile Egypt',
  },
  {
    id: 'is',
    name: 'Iceland',
    regionLabel: 'Reykjavík & Westfjords',
    mapX: 439,
    mapY: 52,
    verifiedFact:
      'Over 85% of Iceland’s homes are heated by natural geothermal springs, powering year-round outdoor community pools where neighbors talk regardless of winter snow.',
    curatedStoryTitle: 'Jólabókaflóð (Christmas Book Flood)',
    curatedStory:
      'Each December in Iceland, families gift one another newly printed books on Christmas Eve and spend the quiet snowy night reading together with hot cocoa.',
    famousSongTitle: 'Hoppipolla',
    famousSongArtist: 'Sigur Rós',
    songLanguage: 'Icelandic',
    radioPresetId: 'solo_piano',
    radioMoodLabel: 'Tune Nordic Piano',
    sampleLyricLine: 'Hoppípolla í polli með blautan skó',
    googleMapsQuery: 'Reykjavik Iceland',
  },
  {
    id: 'ke',
    name: 'Kenya',
    regionLabel: 'Nairobi & Rift Valley',
    mapX: 602,
    mapY: 241,
    verifiedFact:
      'Rift Valley alkaline lakes like Lake Nakuru and Lake Bogoria attract vast pink flocks of flamingos, alongside acacia savannas and misty highland tea farms.',
    curatedStoryTitle: 'Morning Chai in the Karura Canopy',
    curatedStory:
      'Just beside Nairobi’s bustle, Karura Forest trails fill at sunrise with joggers, birdwatchers, and friends sharing spiced Kenyan chai after a calm walk.',
    famousSongTitle: 'Malaika',
    famousSongArtist: 'Miriam Makeba / Fadhili William',
    songLanguage: 'Swahili',
    radioPresetId: 'rainy_lofi',
    radioMoodLabel: 'Tune Mellow Study Beats',
    sampleLyricLine: 'Malaika nakupenda malaika',
    googleMapsQuery: 'Lake Nakuru Kenya',
  },
  {
    id: 'in',
    name: 'India',
    regionLabel: 'Jaipur & Kerala',
    mapX: 714,
    mapY: 177,
    verifiedFact:
      'Monsoon-fed backwaters in Kerala weave through hundreds of kilometers of coconut palms, houseboats, and lotus ponds rich with kingfishers.',
    curatedStoryTitle: 'Monsoon Chai & Clay Kulhads',
    curatedStory:
      'When the first cool monsoon drizzle taps on Jaipur rooftops, street corners smell like earthy wet soil and fresh ginger-cardamom chai poured into unglazed terracotta cups.',
    famousSongTitle: 'Kun Faya Kun',
    famousSongArtist: 'A.R. Rahman',
    songLanguage: 'Hindi',
    radioPresetId: 'rainy_lofi',
    radioMoodLabel: 'Tune Rainy Calm',
    sampleLyricLine: 'Sajra savera mere tan barse',
    googleMapsQuery: 'Alleppey Backwaters Kerala India',
  },
  {
    id: 'pe',
    name: 'Peru',
    regionLabel: 'Cusco & Sacred Valley',
    mapX: 300,
    mapY: 277,
    verifiedFact:
      'Peruvian Andean farmers cultivate over 3,000 native varieties of heritage potatoes across terraced mountainsides watered by snowmelt.',
    curatedStoryTitle: 'Wool Looms Above the Clouds',
    curatedStory:
      'In Chinchero courtyards, elders dye soft alpaca wool with marigold petals and cochineal while hummingbird wings hum past sunlit adobe walls.',
    famousSongTitle: 'El Cóndor Pasa',
    famousSongArtist: 'Daniel Alomía Robles',
    songLanguage: 'Spanish',
    radioPresetId: 'solo_piano',
    radioMoodLabel: 'Tune Andean Reflection',
    sampleLyricLine: 'Canta cóndor libre bajo el cielo azul',
    googleMapsQuery: 'Sacred Valley Peru',
  },
  {
    id: 'kr',
    name: 'South Korea',
    regionLabel: 'Seoul & Jeju Island',
    mapX: 853,
    mapY: 129,
    verifiedFact:
      'Jeju Island’s volcanic Hallasan crater lake and coastal basalt paths host seasonal tangerine orchards and centuries-old stone windbreak walls.',
    curatedStoryTitle: 'Midnight Study Cafés & Persimmon Tea',
    curatedStory:
      'Along Seoul’s quiet stone palace walls in autumn, ginkgo leaves turn bright gold while cozy tea rooms serve sweet cinnamon sujeonggwa and roasted rice cake.',
    famousSongTitle: 'Spring Day (Bomnal)',
    famousSongArtist: 'BTS',
    songLanguage: 'Korean',
    radioPresetId: 'japan_city_pop',
    radioMoodLabel: 'Tune East Asian Pop',
    sampleLyricLine: 'Bogo sipda ireoke malhanikka deo bogo sipda',
    googleMapsQuery: 'Jeju Island South Korea',
  },
  {
    id: 'pt',
    name: 'Portugal',
    regionLabel: 'Lisbon & Porto',
    mapX: 475,
    mapY: 125,
    verifiedFact:
      'Portugal’s Alentejo region nurtures ancient cork oak forests that absorb millions of tons of carbon while harvesting bark without cutting a single tree down.',
    curatedStoryTitle: 'The Yellow Tram Bell at Alfama',
    curatedStory:
      'On steep tiled Lisbon hills covered in blue azulejos, Tram 28 clatters gently past laundry lines while bakery windows cool warm custard pastéis de nata.',
    famousSongTitle: 'Amar Pelos Dois',
    famousSongArtist: 'Salvador Sobral',
    songLanguage: 'Portuguese',
    radioPresetId: 'late_night_jazz',
    radioMoodLabel: 'Tune Acoustic Lounge',
    singLearnSongId: 'ipanema_pt',
    googleMapsQuery: 'Alfama Lisbon Portugal',
  },
  {
    id: 'ca',
    name: 'Canada',
    regionLabel: 'Banff & Montreal',
    mapX: 233,
    mapY: 81,
    verifiedFact:
      'Canada contains more freshwater lakes than the rest of the world combined, framed by boreal spruce forests and glacial turquoise valleys in Banff.',
    curatedStoryTitle: 'Sugar Shack Maple Snow',
    curatedStory:
      'When early spring sun thaws Quebec maple groves, neighbors gather at wooden tables to pour warm amber maple syrup over fresh snow and roll it onto birch sticks.',
    famousSongTitle: 'Hallelujah (Acoustic Tribute)',
    famousSongArtist: 'Leonard Cohen',
    songLanguage: 'French',
    radioPresetId: 'solo_piano',
    radioMoodLabel: 'Tune Acoustic Piano',
    sampleLyricLine: 'Douce lumière sur la neige blanche',
    googleMapsQuery: 'Banff National Park Canada',
  },
  {
    id: 'au',
    name: 'Australia',
    regionLabel: 'Sydney & Great Ocean Road',
    mapX: 875,
    mapY: 310,
    verifiedFact:
      'Along Australia’s coastal eucalyptus forests, laughing kookaburras greet dawn with chorus calls while sea cliffs drop toward southern ocean swells.',
    curatedStoryTitle: 'Sunrise Ferry Flat Whites',
    curatedStory:
      'Commuters crossing Sydney Harbour early in the morning stand on the open bow deck wrapped in scarves, sipping warm coffee as golden light hits the sandstone coves.',
    famousSongTitle: 'Scar',
    famousSongArtist: 'Missy Higgins',
    songLanguage: 'English',
    radioPresetId: 'rainy_lofi',
    radioMoodLabel: 'Tune Calm Acoustic',
    sampleLyricLine: 'Morning light across the quiet harbour bay',
    googleMapsQuery: 'Great Ocean Road Australia',
  },
  {
    id: 'gr',
    name: 'Greece',
    regionLabel: 'Crete & Cyclades',
    mapX: 566,
    mapY: 128,
    verifiedFact:
      'Crete is home to ancient living olive trees over 2,000 years old whose silvery leaves still yield golden olives beneath breezy Aegean skies.',
    curatedStoryTitle: 'Figs & Backgammon Under the Pergola',
    curatedStory:
      'In coastal Aegean squares around 6 p.m., elders click wooden backgammon pieces beside bougainvillea vines while salt air cools the sunlit stone steps.',
    famousSongTitle: 'Tha Spaso Koupes',
    famousSongArtist: 'Marina Satti',
    songLanguage: 'Greek',
    radioPresetId: 'late_night_jazz',
    radioMoodLabel: 'Tune Mediterranean Warmth',
    sampleLyricLine: 'Ena ki ena kanoun dyo stin avli',
    googleMapsQuery: 'Crete Greece',
  },
];




