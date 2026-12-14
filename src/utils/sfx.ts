import { safeReadStorageString, safeWriteStorageString } from './storage';

const SFX_MUTE_STORAGE_KEY = 'sunbeam_sfx_muted_v1';
const SFX_MUTE_EVENT = 'sunbeam-sfx-mute-change';

export type SunbeamSfxKind =
  | 'combo_up'
  | 'combo_break'
  | 'purchase_unlock'
  | 'stage_clear'
  | 'splash'
  | 'hop'
  | 'boost'
  | 'chime'
  | 'bell'
  | 'hazard'
  | 'espresso'
  | 'vinyl'
  | 'lamp'
  | 'thunder'
  | 'shield';

let sharedAudioCtx: AudioContext | null = null;
let studyFocusHushed = false;

export function setStudyFocusHush(hushed: boolean): void {
  studyFocusHushed = hushed;
}

export function isStudyFocusHushed(): boolean {
  return studyFocusHushed;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function isGlobalSfxMuted(): boolean {
  return safeReadStorageString(SFX_MUTE_STORAGE_KEY) === '1';
}

export function setGlobalSfxMuted(muted: boolean): void {
  safeWriteStorageString(SFX_MUTE_STORAGE_KEY, muted ? '1' : '0');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SFX_MUTE_EVENT, { detail: { muted } }));
  }
}

export function toggleGlobalSfxMuted(): boolean {
  const next = !isGlobalSfxMuted();
  setGlobalSfxMuted(next);
  return next;
}

export function subscribeGlobalSfxMute(callback: (muted: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onCustom = (e: Event) => {
    const custom = e as CustomEvent<{ muted?: boolean }>;
    callback(typeof custom.detail?.muted === 'boolean' ? custom.detail.muted : isGlobalSfxMuted());
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === SFX_MUTE_STORAGE_KEY) {
      callback(isGlobalSfxMuted());
    }
  };
  window.addEventListener(SFX_MUTE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SFX_MUTE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

function playTone(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  startOffsetSec = 0,
  type: OscillatorType = 'sine',
  peakGain = 0.08,
  endFreq?: number,
): void {
  try {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (typeof endFreq === 'number') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore Web Audio autoplay blocks
  }
}

const activeCareOscillators = new Set<OscillatorNode>();

export function stopAllCareTones(): void {
  for (const osc of Array.from(activeCareOscillators)) {
    try {
      osc.stop();
    } catch {
      // Oscillator already stopped
    }
    try {
      osc.disconnect();
    } catch {
      // Already disconnected
    }
  }
  activeCareOscillators.clear();
}

export function playCareTone(options: {
  freq: number;
  durationSec: number;
  startOffsetSec?: number;
  type?: OscillatorType;
  peakGain?: number;
  endFreq?: number;
}): void {
  if (isGlobalSfxMuted()) return;
  if (studyFocusHushed) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const {
    freq,
    durationSec,
    startOffsetSec = 0,
    type = 'sine',
    peakGain = 0.055,
    endFreq,
  } = options;

  try {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (typeof endFreq === 'number') {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    activeCareOscillators.add(osc);
    osc.onended = () => {
      activeCareOscillators.delete(osc);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore cleanup noise
      }
    };
    osc.start(now);
    osc.stop(now + durationSec + 0.025);
  } catch {
    // Ignore blocked Web Audio autoplay
  }
}

export function playSfx(kind: SunbeamSfxKind, comboLevel = 1): void {
  if (isGlobalSfxMuted()) return;
  if (studyFocusHushed && kind !== 'bell') return;
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (kind) {
    case 'hop':
      playTone(ctx, 320, 0.11, 0, 'sine', 0.06, 560);
      break;
    case 'boost':
      playTone(ctx, 440, 0.16, 0, 'triangle', 0.07, 880);
      playTone(ctx, 660, 0.14, 0.06, 'sine', 0.06, 1100);
      break;
    case 'splash':
      playTone(ctx, 510, 0.09, 0, 'sine', 0.055, 290);
      playTone(ctx, 760, 0.11, 0.04, 'triangle', 0.04, 420);
      break;
    case 'combo_up': {
      const clamped = Math.max(1, Math.min(10, comboLevel));
      const baseFreq = 440 * Math.pow(1.06, clamped - 1);
      playTone(ctx, baseFreq, 0.12, 0, 'triangle', 0.07);
      playTone(ctx, baseFreq * 1.25, 0.14, 0.055, 'sine', 0.065);
      break;
    }
    case 'combo_break':
      playTone(ctx, 290, 0.14, 0, 'sawtooth', 0.04, 175);
      playTone(ctx, 210, 0.18, 0.07, 'triangle', 0.05, 130);
      break;
    case 'hazard':
      playTone(ctx, 185, 0.16, 0, 'sawtooth', 0.05, 95);
      break;
    case 'purchase_unlock':
      playTone(ctx, 523.25, 0.12, 0, 'triangle', 0.075);
      playTone(ctx, 659.25, 0.12, 0.08, 'triangle', 0.075);
      playTone(ctx, 783.99, 0.14, 0.16, 'triangle', 0.08);
      playTone(ctx, 1046.5, 0.28, 0.24, 'sine', 0.085);
      break;
    case 'stage_clear':
      playTone(ctx, 587.33, 0.12, 0, 'triangle', 0.07);
      playTone(ctx, 739.99, 0.12, 0.07, 'triangle', 0.07);
      playTone(ctx, 880, 0.2, 0.14, 'sine', 0.08);
      break;
    case 'chime':
      playTone(ctx, 659.25, 0.22, 0, 'sine', 0.065);
      playTone(ctx, 987.77, 0.26, 0.07, 'sine', 0.055);
      break;
    case 'bell':
      playTone(ctx, 528, 0.55, 0, 'sine', 0.08);
      playTone(ctx, 660, 0.65, 0.18, 'sine', 0.06);
      break;
    case 'espresso':
      playTone(ctx, 920, 0.18, 0, 'triangle', 0.045, 580);
      playTone(ctx, 1280, 0.24, 0.06, 'sine', 0.035, 840);
      break;
    case 'vinyl':
      playTone(ctx, 440, 0.14, 0, 'sine', 0.055);
      playTone(ctx, 554.37, 0.16, 0.08, 'sine', 0.05);
      playTone(ctx, 659.25, 0.22, 0.16, 'triangle', 0.05);
      break;
    case 'lamp':
      playTone(ctx, 880, 0.045, 0, 'triangle', 0.045, 420);
      playTone(ctx, 1320, 0.055, 0.03, 'sine', 0.03, 980);
      break;
    case 'thunder':
      playTone(ctx, 110, 0.28, 0, 'sawtooth', 0.055, 48);
      playTone(ctx, 160, 0.2, 0.05, 'triangle', 0.045, 65);
      break;
    case 'shield':
      playTone(ctx, 523.25, 0.14, 0, 'sine', 0.06, 1046.5);
      playTone(ctx, 783.99, 0.2, 0.06, 'triangle', 0.055, 1318.5);
      break;
  }
}

export function playPetChirp(species: string, variant: 'pat' | 'curious' = 'pat'): void {
  if (isGlobalSfxMuted()) return;
  if (studyFocusHushed) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (variant === 'curious') {
    const pitch = species === 'elephant' || species === 'lion' ? 420 : 620;
    playTone(ctx, pitch, 0.11, 0, 'sine', 0.038, pitch * 1.24);
    return;
  }

  switch (species) {
    case 'cat':
    case 'fox':
    case 'redpanda':
      // Soft rising purr-chirp
      playTone(ctx, 440, 0.12, 0, 'sine', 0.05, 587);
      playTone(ctx, 659, 0.16, 0.07, 'triangle', 0.04, 784);
      break;
    case 'flamingo':
    case 'toucan':
    case 'sprout':
      // Light melodic bird/sprout trill
      playTone(ctx, 698.46, 0.09, 0, 'sine', 0.05, 880);
      playTone(ctx, 880, 0.14, 0.07, 'sine', 0.045, 1046.5);
      break;
    case 'elephant':
    case 'lion':
    case 'tiger':
      // Warm gentle brassy hum-chime
      playTone(ctx, 329.63, 0.14, 0, 'triangle', 0.05, 440);
      playTone(ctx, 493.88, 0.18, 0.08, 'sine', 0.045, 587.33);
      break;
    default:
      // Bubbly chameleon / axolotl / snake chime
      playTone(ctx, 523.25, 0.1, 0, 'sine', 0.05, 783.99);
      playTone(ctx, 783.99, 0.15, 0.06, 'sine', 0.045, 987.77);
      break;
  }
}

const PENDING_PET_EVENT_KEY = 'sunbeam_pending_pet_event_v1';

export interface PetReactionEventDetail {
  type:
    | 'study_sprint'
    | 'streak_milestone'
    | 'custom_unlock'
    | 'pond_quest'
    | 'game_clear'
    | 'flamingo_win'
    | 'cloud_hop_milestone';
  text: string;
  pose?: 'hop' | 'splash' | 'beak_snap' | 'tail_swish' | 'droop' | 'perk';
  ts?: number;
}

export function emitSunbeamPetEvent(detail: PetReactionEventDetail): void {
  const payload = { ...detail, ts: Date.now() };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(PENDING_PET_EVENT_KEY, JSON.stringify(payload));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sunbeam-pet-event', { detail: payload }));
    }
  } catch {
    // Ignore storage/event issues
  }
}

export function consumePendingSunbeamPetEvent(maxAgeMs = 1000 * 60 * 15): PetReactionEventDetail | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(PENDING_PET_EVENT_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_PET_EVENT_KEY);
    const parsed = JSON.parse(raw) as PetReactionEventDetail;
    if (!parsed || typeof parsed.text !== 'string') return null;
    if (typeof parsed.ts === 'number' && Date.now() - parsed.ts > maxAgeMs) return null;
    return parsed;
  } catch {
    return null;
  }
}
