import { buildSunbeamShareUrl } from '../data/content';

export type PocketStickerId = 'cat' | 'tea' | 'star' | 'sprout';
export type PocketMelodyId = 'chime' | 'lullaby' | 'sunrise';

export interface PocketSunbeamPayload {
  from: string;
  message: string;
  sticker: PocketStickerId;
  melody: PocketMelodyId;
}

const VALID_STICKERS: PocketStickerId[] = ['cat', 'tea', 'star', 'sprout'];
const VALID_MELODIES: PocketMelodyId[] = ['chime', 'lullaby', 'sunrise'];

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(token: string): Uint8Array {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodePocketSunbeamUrl(payload: PocketSunbeamPayload): string {
  const sanitized: PocketSunbeamPayload = {
    from: payload.from.trim().slice(0, 30) || 'A friend',
    message: payload.message.trim().slice(0, 180) || 'Sending you a warm ray of calm today.',
    sticker: VALID_STICKERS.includes(payload.sticker) ? payload.sticker : 'cat',
    melody: VALID_MELODIES.includes(payload.melody) ? payload.melody : 'chime',
  };
  const json = JSON.stringify(sanitized);
  const encoded = toBase64Url(new TextEncoder().encode(json));
  return buildSunbeamShareUrl(`#sunbeam=${encoded}`);
}

export function decodePocketSunbeamFromLocation(): PocketSunbeamPayload | null {
  if (typeof window === 'undefined') return null;

  let rawToken: string | null = null;
  const hash = window.location.hash || '';
  if (hash.includes('sunbeam=')) {
    const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
    rawToken = hashParams.get('sunbeam');
  }
  if (!rawToken) {
    const searchParams = new URLSearchParams(window.location.search);
    rawToken = searchParams.get('sunbeam');
  }

  if (!rawToken || rawToken.length > 1000) return null;

  try {
    const bytes = fromBase64Url(rawToken.trim());
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<PocketSunbeamPayload>;
    if (!parsed || typeof parsed !== 'object') return null;

    const cleanMessage =
      typeof parsed.message === 'string' ? parsed.message.trim().slice(0, 180) : '';
    if (!cleanMessage) return null;

    const cleanFrom =
      typeof parsed.from === 'string' && parsed.from.trim()
        ? parsed.from.trim().slice(0, 30)
        : 'A friend';

    const sticker = VALID_STICKERS.includes(parsed.sticker as PocketStickerId)
      ? (parsed.sticker as PocketStickerId)
      : 'cat';
    const melody = VALID_MELODIES.includes(parsed.melody as PocketMelodyId)
      ? (parsed.melody as PocketMelodyId)
      : 'chime';

    return {
      from: cleanFrom,
      message: cleanMessage,
      sticker,
      melody,
    };
  } catch {
    return null;
  }
}

export function clearPocketSunbeamFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('sunbeam');
    if (url.hash.includes('sunbeam=')) {
      url.hash = '';
    }
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history restrictions in sandboxed previews
  }
}

export function playPocketMelody(melody: PocketMelodyId): void {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const sequence =
      melody === 'lullaby'
        ? [523.25, 659.25, 783.99, 659.25, 880.0, 783.99]
        : melody === 'sunrise'
          ? [392.0, 493.88, 587.33, 739.99, 987.77]
          : [587.33, 783.99, 987.77, 1174.66];

    sequence.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = melody === 'lullaby' ? 'triangle' : 'sine';
      const startAt = now + idx * (melody === 'lullaby' ? 0.22 : 0.14);
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.085, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0006, startAt + 1.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 1.1);
    });

    window.setTimeout(() => {
      void ctx.close();
    }, 2800);
  } catch {
    // Ignore Web Audio restrictions
  }
}
