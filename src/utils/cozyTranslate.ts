import { useEffect, useMemo, useState } from 'react';

export type TranslateTargetCode =
  | 'en'
  | 'pl'
  | 'ja'
  | 'ko'
  | 'es'
  | 'lt'
  | 'fr'
  | 'de'
  | 'pt'
  | 'it';

export type TranslateSourceCode = 'auto' | TranslateTargetCode;

export interface TranslationLanguageOption {
  code: TranslateTargetCode;
  name: string;
  optionLabel: string;
}

export const TRANSLATION_TARGET_LANGUAGES: TranslationLanguageOption[] = [
  { code: 'en', name: 'English', optionLabel: 'English (en)' },
  { code: 'pl', name: 'Polish', optionLabel: 'Polish (pl)' },
  { code: 'ja', name: 'Japanese', optionLabel: 'Japanese (ja)' },
  { code: 'ko', name: 'Korean', optionLabel: 'Korean (ko)' },
  { code: 'es', name: 'Spanish', optionLabel: 'Spanish (es)' },
  { code: 'lt', name: 'Lithuanian', optionLabel: 'Lithuanian (lt)' },
  { code: 'fr', name: 'French', optionLabel: 'French (fr)' },
  { code: 'de', name: 'German', optionLabel: 'German (de)' },
  { code: 'pt', name: 'Portuguese', optionLabel: 'Portuguese (pt)' },
  { code: 'it', name: 'Italian', optionLabel: 'Italian (it)' },
];

export interface CozyTranslationResult {
  originalText: string;
  translatedText: string;
  detectedLang: string;
  langLabel: string;
  targetLang: TranslateTargetCode;
  targetLangLabel: string;
  mode: 'translated' | 'polished' | 'unchanged' | 'fallback';
  fallbackUsed: boolean;
}

const LANGUAGE_LABELS: Record<string, string> = {
  ko: 'Korean',
  ja: 'Japanese',
  'zh-CN': 'Chinese',
  lt: 'Lithuanian',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  pt: 'Portuguese',
  it: 'Italian',
  ru: 'Russian',
  uk: 'Ukrainian',
  pl: 'Polish',
  tr: 'Turkish',
  ar: 'Arabic',
  hi: 'Hindi',
  th: 'Thai',
  el: 'Greek',
  he: 'Hebrew',
  vi: 'Vietnamese',
  id: 'Indonesian',
  tl: 'Tagalog',
  en: 'English',
};

const VALID_TARGET_SET = new Set<string>(TRANSLATION_TARGET_LANGUAGES.map((l) => l.code));

export function isValidTranslateTargetCode(code: string): code is TranslateTargetCode {
  return VALID_TARGET_SET.has(code);
}

export function isValidTranslateSourceCode(code: string): code is TranslateSourceCode {
  return code === 'auto' || VALID_TARGET_SET.has(code);
}

export function getTranslationLangName(code: string): string {
  return LANGUAGE_LABELS[code] ?? 'International';
}

const TRANSLATION_PREFS_STORAGE = 'sunbeam_room_translate_prefs_v1';

export interface StoredRoomTranslationPrefs {
  enabled: boolean;
  sourceLang: TranslateSourceCode;
  targetLang: TranslateTargetCode;
}

export function readRoomTranslationPrefs(): StoredRoomTranslationPrefs {
  const defaults: StoredRoomTranslationPrefs = {
    enabled: true,
    sourceLang: 'auto',
    targetLang: 'en',
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(TRANSLATION_PREFS_STORAGE);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StoredRoomTranslationPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
      sourceLang:
        typeof parsed.sourceLang === 'string' && isValidTranslateSourceCode(parsed.sourceLang)
          ? parsed.sourceLang
          : defaults.sourceLang,
      targetLang:
        typeof parsed.targetLang === 'string' && isValidTranslateTargetCode(parsed.targetLang)
          ? parsed.targetLang
          : defaults.targetLang,
    };
  } catch {
    return defaults;
  }
}

export function writeRoomTranslationPrefs(prefs: StoredRoomTranslationPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRANSLATION_PREFS_STORAGE, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private mode
  }
}

const TRANSLATION_CACHE = new Map<string, CozyTranslationResult>();
const INFLIGHT_CACHE = new Map<string, Promise<CozyTranslationResult>>();

function buildCacheKey(
  sourceLang: TranslateSourceCode,
  targetLang: TranslateTargetCode,
  cleanText: string,
): string {
  return `${sourceLang}|${targetLang}|${cleanText}`;
}

function cacheResult(key: string, value: CozyTranslationResult): CozyTranslationResult {
  if (TRANSLATION_CACHE.size >= 500) {
    const oldestKey = TRANSLATION_CACHE.keys().next().value;
    if (oldestKey) TRANSLATION_CACHE.delete(oldestKey);
  }
  TRANSLATION_CACHE.set(key, value);
  return value;
}

export function detectCozySourceLanguage(raw: string): { code: string; label: string } {
  const text = raw.trim();
  const make = (code: string) => ({ code, label: LANGUAGE_LABELS[code] ?? 'International' });

  if (!text) return make('en');

  // Script-based deterministic detection first
  if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(text)) return make('ko');
  if (/[\u3040-\u309F\u30A0-\u30FF]/.test(text)) return make('ja');
  if (/[\u4E00-\u9FFF]/.test(text)) return make('zh-CN');
  if (/[\u0400-\u04FF]/.test(text)) {
    return /[іїєґІЇЄҐ]/.test(text) ? make('uk') : make('ru');
  }
  if (/[\u0600-\u06FF]/.test(text)) return make('ar');
  if (/[\u0900-\u097F]/.test(text)) return make('hi');
  if (/[\u0E00-\u0E7F]/.test(text)) return make('th');
  if (/[\u0370-\u03FF]/.test(text)) return make('el');
  if (/[\u0590-\u05FF]/.test(text)) return make('he');

  // Latin diacritics & unmistakable casual tokens
  const lower = text.toLowerCase();

  if (
    /[ăâđêôơư]|(?:à|á|ả|ã|ạ|ằ|ắ|ẳ|ẵ|ặ|ầ|ấ|ẩ|ẫ|ậ|ề|ế|ể|ễ|ệ|ì|í|ỉ|ĩ|ị|ò|ó|ỏ|õ|ọ|ồ|ố|ổ|ỗ|ộ|ờ|ớ|ở|ỡ|ợ|ù|ú|ủ|ũ|ụ|ừ|ứ|ử|ữ|ự|ỳ|ý|ỷ|ỹ|ỵ)/i.test(
      text,
    ) &&
    /[đươă]/i.test(text)
  ) {
    return make('vi');
  }
  if (
    /[ąčęėįšųūž]/i.test(text) ||
    /\b(labas|kaip|sekasi|aciu|myliu|labanakt|sveiki|gerai|siandien|labai|noriu|tave|viskas)\b/i.test(
      lower,
    )
  ) {
    return make('lt');
  }
  if (
    /[ğışİ]/i.test(text) ||
    /\b(merhaba|nasilsin|tesekkur|iyiyim|gunaydin|seviyorum|iyi\s+geceler)\b/i.test(lower)
  ) {
    return make('tr');
  }
  if (
    /[łńśźż]/i.test(text) ||
    /\b(czesc|dziekuje|dobrze|kocham|bardzo|dobranoc|dzien\s+dobry)\b/i.test(lower)
  ) {
    return make('pl');
  }
  if (
    /[ñ¿¡]/i.test(text) ||
    /\b(hola|gracias|buenos|dias|buenas|noches|tardes|como\s+estas|te\s+quiero|te\s+amo|contigo|siempre|tambien|por\s+favor|amigo|amiga|hoy)\b/i.test(
      lower,
    )
  ) {
    return make('es');
  }
  if (
    /\b(bonjour|salut|merci|beaucoup|comment\s+ca\s+va|aujourd|je\s+t'aime|bonne\s+nuit|coucou|toujours|avec\s+toi|bisous)\b/i.test(
      lower,
    )
  ) {
    return make('fr');
  }
  if (
    /ß/.test(text) ||
    /\b(hallo|guten\s+morgen|guten\s+abend|gute\s+nacht|danke|wie\s+geht|ich\s+liebe|schon|heute|nicht)\b/i.test(
      lower,
    )
  ) {
    return make('de');
  }
  if (
    /[ãõ]/i.test(text) ||
    /\b(obrigado|obrigada|tudo\s+bem|boa\s+noite|bom\s+dia|saudade|saudades|voce)\b/i.test(lower)
  ) {
    return make('pt');
  }
  if (
    /\b(ciao|grazie|buongiorno|buonanotte|buonasera|come\s+stai|ti\s+amo|ti\s+voglio\s+bene|oggi|molto\s+bene)\b/i.test(
      lower,
    )
  ) {
    return make('it');
  }
  if (/\b(aku|kamu|terima\s+kasih|apa\s+kabar|selamat\s+pagi|selamat\s+malam|sayang)\b/i.test(lower)) {
    return make('id');
  }
  if (/\b(mahal\s+kita|kumusta|kamusta|salamat|magandang\s+umaga|magandang\s+gabi)\b/i.test(lower)) {
    return make('tl');
  }

  return make('en');
}

export function polishEnglishShorthand(raw: string): string {
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';

  let out = collapsed
    .replace(/\bidk\b/gi, "I don't know")
    .replace(/\btbh\b/gi, 'to be honest')
    .replace(/\bimo\b/gi, 'in my opinion')
    .replace(/\bimho\b/gi, 'in my humble opinion')
    .replace(/\bbrb\b/gi, 'be right back')
    .replace(/\bomw\b/gi, 'on my way')
    .replace(/\bngl\b/gi, 'not gonna lie')
    .replace(/\brn\b/gi, 'right now')
    .replace(/\bthx\b/gi, 'thanks')
    .replace(/\bty\b/gi, 'thank you')
    .replace(/\bpls\b/gi, 'please')
    .replace(/\bplz\b/gi, 'please')
    .replace(/\bb\/c\b/gi, 'because')
    .replace(/\bbc\b/gi, 'because')
    .replace(/\bw\/o\b/gi, 'without')
    .replace(/(^|\s)w\//gi, '$1with ')
    .replace(/\bnvm\b/gi, 'never mind')
    .replace(/\bgm\b/gi, 'good morning')
    .replace(/\bgn\b/gi, 'good night')
    .replace(/\bily\b/gi, 'I love you')
    .replace(/\bur\b/gi, 'your')
    .replace(/\bu\b/gi, 'you')
    .replace(/\br\b/gi, 'are')
    .replace(/\bi\b/g, 'I')
    .replace(/\bim\b/gi, "I'm")
    .replace(/\bdont\b/gi, "don't")
    .replace(/\bcant\b/gi, "can't")
    .replace(/\bwont\b/gi, "won't")
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (out.includes(' ') && /^[a-z]/.test(out)) {
    out = out[0].toUpperCase() + out.slice(1);
  }
  return out;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export async function translateBetweenLanguages(
  rawText: string,
  options?: {
    sourceLang?: TranslateSourceCode;
    targetLang?: TranslateTargetCode;
  },
): Promise<CozyTranslationResult> {
  const sourceLang: TranslateSourceCode = options?.sourceLang ?? 'auto';
  const targetLang: TranslateTargetCode = options?.targetLang ?? 'en';
  const targetLangLabel = getTranslationLangName(targetLang);

  const originalText = rawText.replace(/\s+/g, ' ').trim();
  if (!originalText) {
    return {
      originalText: '',
      translatedText: '',
      detectedLang: targetLang,
      langLabel: targetLangLabel,
      targetLang,
      targetLangLabel,
      mode: 'unchanged',
      fallbackUsed: false,
    };
  }

  const cacheKey = buildCacheKey(sourceLang, targetLang, originalText);
  const cached = TRANSLATION_CACHE.get(cacheKey);
  if (cached) return cached;

  const inflight = INFLIGHT_CACHE.get(cacheKey);
  if (inflight) return inflight;

  const task = (async (): Promise<CozyTranslationResult> => {
    const resolvedSource =
      sourceLang === 'auto'
        ? detectCozySourceLanguage(originalText)
        : { code: sourceLang, label: getTranslationLangName(sourceLang) };

    const effectiveSourceCode = resolvedSource.code;
    const effectiveSourceLabel = resolvedSource.label;

    if (effectiveSourceCode === targetLang) {
      if (targetLang === 'en') {
        const polished = polishEnglishShorthand(originalText);
        const changed = polished !== originalText;
        return cacheResult(cacheKey, {
          originalText,
          translatedText: polished,
          detectedLang: 'en',
          langLabel: 'English',
          targetLang: 'en',
          targetLangLabel: 'English',
          mode: changed ? 'polished' : 'unchanged',
          fallbackUsed: false,
        });
      }
      return cacheResult(cacheKey, {
        originalText,
        translatedText: originalText,
        detectedLang: effectiveSourceCode,
        langLabel: effectiveSourceLabel,
        targetLang,
        targetLangLabel,
        mode: 'unchanged',
        fallbackUsed: false,
      });
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer =
      typeof window !== 'undefined' && controller
        ? window.setTimeout(() => controller.abort(), 4500)
        : null;

    try {
      const pair = `${effectiveSourceCode}|${targetLang}`;
      const endpoint = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        originalText,
      )}&langpair=${encodeURIComponent(pair)}`;

      const response = await fetch(endpoint, {
        method: 'GET',
        signal: controller?.signal,
      });

      if (!response.ok) {
        return {
          originalText,
          translatedText: originalText,
          detectedLang: effectiveSourceCode,
          langLabel: effectiveSourceLabel,
          targetLang,
          targetLangLabel,
          mode: 'fallback',
          fallbackUsed: true,
        };
      }

      const payload = (await response.json()) as {
        responseStatus?: number;
        responseData?: { translatedText?: string };
      };

      const candidate =
        typeof payload?.responseData?.translatedText === 'string'
          ? decodeHtmlEntities(payload.responseData.translatedText).replace(/\s+/g, ' ').trim()
          : '';

      if (
        payload?.responseStatus !== 200 ||
        !candidate ||
        candidate.toUpperCase().includes('MYMEMORY WARNING') ||
        candidate.toUpperCase().includes('INVALID LANGUAGE PAIR') ||
        candidate.toUpperCase().includes('PLEASE SELECT TWO')
      ) {
        return {
          originalText,
          translatedText: originalText,
          detectedLang: effectiveSourceCode,
          langLabel: effectiveSourceLabel,
          targetLang,
          targetLangLabel,
          mode: 'fallback',
          fallbackUsed: true,
        };
      }

      const finalTranslation =
        targetLang === 'en' ? polishEnglishShorthand(candidate) || candidate : candidate;

      return cacheResult(cacheKey, {
        originalText,
        translatedText: finalTranslation,
        detectedLang: effectiveSourceCode,
        langLabel: effectiveSourceLabel,
        targetLang,
        targetLangLabel,
        mode: 'translated',
        fallbackUsed: false,
      });
    } catch {
      return {
        originalText,
        translatedText: originalText,
        detectedLang: effectiveSourceCode,
        langLabel: effectiveSourceLabel,
        targetLang,
        targetLangLabel,
        mode: 'fallback',
        fallbackUsed: true,
      };
    } finally {
      if (timer !== null && typeof window !== 'undefined') {
        window.clearTimeout(timer);
      }
      INFLIGHT_CACHE.delete(cacheKey);
    }
  })();

  INFLIGHT_CACHE.set(cacheKey, task);
  return task;
}

export async function translateAndPolishToEnglish(
  rawText: string,
): Promise<CozyTranslationResult> {
  return translateBetweenLanguages(rawText, { sourceLang: 'auto', targetLang: 'en' });
}

export function useAutoTranslateBatch(
  texts: string[],
  enabled: boolean,
  sourceLang: TranslateSourceCode = 'auto',
  targetLang: TranslateTargetCode = 'en',
): { results: Record<string, CozyTranslationResult>; translating: boolean } {
  const uniqueCleanTexts = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of texts) {
      const clean = raw.replace(/\s+/g, ' ').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    }
    return list;
  }, [texts]);

  const [results, setResults] = useState<Record<string, CozyTranslationResult>>({});
  const [translating, setTranslating] = useState(false);
  const [retryEpoch, setRetryEpoch] = useState(0);

  const signature = `${sourceLang}|${targetLang}|${uniqueCleanTexts.join('\u0001')}`;

  useEffect(() => {
    if (typeof window === 'undefined' || !enabled) return;
    const onOnline = () => {
      setRetryEpoch((prev) => prev + 1);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || uniqueCleanTexts.length === 0) {
      setTranslating(false);
      return;
    }

    let cancelled = false;
    const immediate: Record<string, CozyTranslationResult> = {};
    const pending: string[] = [];

    for (const item of uniqueCleanTexts) {
      const cached = TRANSLATION_CACHE.get(buildCacheKey(sourceLang, targetLang, item));
      if (cached) {
        immediate[item] = cached;
      } else {
        pending.push(item);
      }
    }

    // Replace active results cleanly for the selected source -> target pair
    setResults(immediate);

    if (pending.length === 0) {
      setTranslating(false);
      return;
    }

    setTranslating(true);
    void Promise.all(
      pending.map((item) => translateBetweenLanguages(item, { sourceLang, targetLang })),
    ).then((resolved) => {
      if (cancelled) return;
      setResults((prev) => {
        const next = { ...prev };
        for (const r of resolved) {
          if (r.originalText) {
            next[r.originalText] = r;
          }
        }
        return next;
      });
      setTranslating(false);
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, signature, uniqueCleanTexts, sourceLang, targetLang, retryEpoch]);

  return { results, translating };
}
