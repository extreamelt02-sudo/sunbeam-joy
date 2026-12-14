/**
 * Gentle, automatic profanity, slur, harassment, URL, and image safety filter for Sunbeam.
 * Applied in UI forms and right before any write to Firestore.
 */

const BLOCKED_TERMS = [
  'fuck',
  'fucking',
  'fucker',
  'motherfucker',
  'shit',
  'bullshit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'dickhead',
  'cock',
  'pussy',
  'cunt',
  'slut',
  'whore',
  'fag',
  'faggot',
  'dyke',
  'tranny',
  'nigger',
  'nigga',
  'chink',
  'spic',
  'kike',
  'wetback',
  'retard',
  'retarded',
  'kys',
  'kill yourself',
  'go die',
  'nazi',
  'hitler',
  'rape',
  'rapist',
  'pedophile',
  'pedo',
  'porn',
  'porno',
  'nsfw',
  'onlyfans',
  'hentai',
  'nude',
  'nudes',
  'xxx',
  'sexting',
  'boobs',
  'tits',
  'penis',
  'vagina',
];

function normalizeForModeration(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u200B-\u200D\uFEFF]/g, '')
    .replace(/[@$!*013457]/g, (ch) => {
      if (ch === '@' || ch === '4') return 'a';
      if (ch === '$' || ch === '5') return 's';
      if (ch === '0') return 'o';
      if (ch === '1' || ch === '!') return 'i';
      if (ch === '3') return 'e';
      if (ch === '7') return 't';
      return ch;
    });
}

export function containsInappropriateLanguage(text: string): boolean {
  if (!text) return false;
  const normalized = normalizeForModeration(text);
  const compact = normalized.replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const squashed = compact.replace(/\s+/g, '');

  return BLOCKED_TERMS.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordRegex = new RegExp(`(^|\\b|\\s)${escaped}(\\b|\\s|$)`, 'i');
    if (wordRegex.test(normalized) || wordRegex.test(compact)) {
      return true;
    }
    const cleanTerm = term.replace(/\s+/g, '');
    if (cleanTerm.length >= 5 && squashed.includes(cleanTerm)) {
      return true;
    }
    return false;
  });
}

export function containsUrlOrLink(text: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  return /(?:https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|io|co|me|app|dev|xyz|info|biz|gg|ly|tv|edu|gov)(?:[/?#\s]|$)|t\.me\/|discord\.gg)/i.test(
    trimmed,
  );
}

export function assertCleanContent(text: string, label = 'your message'): void {
  if (containsInappropriateLanguage(text)) {
    throw new Error(
      `Please keep ${label} warm, welcoming, and free of explicit or harmful language.`,
    );
  }
}

export function assertCleanTableText(
  text: string,
  label = 'your note',
  maxLength = 100,
): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length > maxLength) {
    throw new Error(`Please keep ${label} within ${maxLength} characters.`);
  }
  if (containsUrlOrLink(cleaned)) {
    throw new Error(`Links and website addresses are not allowed in ${label}.`);
  }
  assertCleanContent(cleaned, label);
  return cleaned;
}

export function sanitizeSafeShoutoutUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Please enter a valid website link (e.g., https://example.com).');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only standard http/https links are permitted.');
  }
  if (containsInappropriateLanguage(parsed.href)) {
    throw new Error('Shoutout links must stay wholesome and family-friendly.');
  }
  return parsed.href.slice(0, 140);
}

/**
 * Lightweight client-side heuristic screen for custom uploaded Billboard images.
 * Custom images always enter pending admin approval as an additional safety layer.
 */
export function inspectBillboardImageSafety(
  fileName: string,
  canvas: HTMLCanvasElement,
): { ok: boolean; reason?: string } {
  if (containsInappropriateLanguage(fileName)) {
    return {
      ok: false,
      reason: 'Please choose a warm, family-friendly image file.',
    };
  }

  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: true };
    const { width, height } = canvas;
    if (width === 0 || height === 0) return { ok: true };

    const data = ctx.getImageData(0, 0, width, height).data;
    let sampled = 0;
    let skinLike = 0;
    // Sample every 12th pixel for fast non-blocking inspection
    for (let i = 0; i < data.length; i += 48) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      sampled++;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (
        r > 95 &&
        g > 40 &&
        b > 20 &&
        max - min > 15 &&
        Math.abs(r - g) > 15 &&
        r > g &&
        r > b
      ) {
        skinLike++;
      }
    }

    if (sampled > 50 && skinLike / sampled > 0.72) {
      return {
        ok: false,
        reason:
          'This photo was held by our automated safety check. Try a cozy scene, pet, drawing, or nature photo!',
      };
    }
  } catch {
    // Allow canvas inspection to fail open while still requiring pendingApproval: true
  }

  return { ok: true };
}
