import { getLocalDateKey } from './dailyRotation';
import { safeReadStorageJson, safeWriteStorageJson } from './storage';

export type ArcadePbKey =
  | 'cloudhop'
  | 'asteroids'
  | 'flamingo'
  | 'stat_wpm'
  | 'stat_reaction'
  | 'stat_memory';

export interface ArcadePersonalBestsMap {
  cloudhop: number | null;
  asteroids: number | null;
  flamingo: number | null;
  stat_wpm: number | null;
  stat_reaction: number | null;
  stat_memory: number | null;
}

export interface ArcadePersonalBestsState {
  bests: ArcadePersonalBestsMap;
  lastDailyBonusDate: string;
  lastDailyBonusGame: ArcadePbKey | null;
}

export interface ArcadePbMeta {
  key: ArcadePbKey;
  label: string;
  shortLabel: string;
  lowerIsBetter: boolean;
}

export interface RecordArcadeScoreResult {
  state: ArcadePersonalBestsState;
  isNewBest: boolean;
  previousBest: number | null;
  newBest: number;
  earnedDailyBonus: boolean;
  bonusSunDrops: number;
}

export const ARCADE_PBS_STORAGE_KEY = 'sunbeam_arcade_pbs_v1';
export const ARCADE_PBS_UPDATED_EVENT = 'sunbeam-arcade-pbs-updated';
export const DAILY_HIGH_SCORE_BONUS_SUN_DROPS = 15;

export const ARCADE_PB_LIST: ArcadePbMeta[] = [
  { key: 'cloudhop', label: 'Cloud Hop Jumper', shortLabel: 'Cloud Hop', lowerIsBetter: false },
  {
    key: 'asteroids',
    label: 'Starlight Asteroid Sweeper',
    shortLabel: 'Asteroid Sweeper',
    lowerIsBetter: false,
  },
  {
    key: 'flamingo',
    label: 'Catch the Flamingo',
    shortLabel: 'Flamingo Rescue',
    lowerIsBetter: false,
  },
  { key: 'stat_wpm', label: 'Typing Sprint (WPM)', shortLabel: 'Typing WPM', lowerIsBetter: false },
  {
    key: 'stat_reaction',
    label: 'Reflex Tap (ms)',
    shortLabel: 'Reflex ms',
    lowerIsBetter: true,
  },
  {
    key: 'stat_memory',
    label: '7-Digit Memory',
    shortLabel: '7-Digit Memory',
    lowerIsBetter: false,
  },
];

function emptyBestsMap(): ArcadePersonalBestsMap {
  return {
    cloudhop: null,
    asteroids: null,
    flamingo: null,
    stat_wpm: null,
    stat_reaction: null,
    stat_memory: null,
  };
}

function defaultState(): ArcadePersonalBestsState {
  return {
    bests: emptyBestsMap(),
    lastDailyBonusDate: '',
    lastDailyBonusGame: null,
  };
}

function sanitizePbNum(raw: unknown, key: ArcadePbKey): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return null;
  const rounded = Math.round(raw);
  if (key === 'stat_memory') return Math.min(7, rounded);
  return rounded;
}

function sanitizeKey(raw: unknown): ArcadePbKey | null {
  if (
    raw === 'cloudhop' ||
    raw === 'asteroids' ||
    raw === 'flamingo' ||
    raw === 'stat_wpm' ||
    raw === 'stat_reaction' ||
    raw === 'stat_memory'
  ) {
    return raw;
  }
  return null;
}

export function readArcadePersonalBests(): ArcadePersonalBestsState {
  return safeReadStorageJson<ArcadePersonalBestsState>(
    ARCADE_PBS_STORAGE_KEY,
    defaultState(),
    (raw) => {
      if (!raw || typeof raw !== 'object') return defaultState();
      const obj = raw as Record<string, unknown>;
      const rawBests =
        obj.bests && typeof obj.bests === 'object'
          ? (obj.bests as Record<string, unknown>)
          : {};
      return {
        bests: {
          cloudhop: sanitizePbNum(rawBests.cloudhop, 'cloudhop'),
          asteroids: sanitizePbNum(rawBests.asteroids, 'asteroids'),
          flamingo: sanitizePbNum(rawBests.flamingo, 'flamingo'),
          stat_wpm: sanitizePbNum(rawBests.stat_wpm, 'stat_wpm'),
          stat_reaction: sanitizePbNum(rawBests.stat_reaction, 'stat_reaction'),
          stat_memory: sanitizePbNum(rawBests.stat_memory, 'stat_memory'),
        },
        lastDailyBonusDate:
          typeof obj.lastDailyBonusDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(obj.lastDailyBonusDate)
            ? obj.lastDailyBonusDate
            : '',
        lastDailyBonusGame: sanitizeKey(obj.lastDailyBonusGame),
      };
    },
  );
}

function writeAndEmit(next: ArcadePersonalBestsState): void {
  safeWriteStorageJson(ARCADE_PBS_STORAGE_KEY, next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ArcadePersonalBestsState>(ARCADE_PBS_UPDATED_EVENT, { detail: next }));
  }
}

export function isBetterArcadeValue(
  key: ArcadePbKey,
  candidate: number,
  currentBest: number | null,
): boolean {
  if (!Number.isFinite(candidate) || candidate <= 0) return false;
  if (currentBest === null) return true;
  if (key === 'stat_reaction') {
    return candidate < currentBest;
  }
  return candidate > currentBest;
}

export function formatArcadePbValue(key: ArcadePbKey, value: number | null): string {
  if (value === null || !Number.isFinite(value) || value <= 0) return '—';
  switch (key) {
    case 'cloudhop':
    case 'asteroids':
    case 'flamingo':
      return `${value.toLocaleString()} pts`;
    case 'stat_wpm':
      return `${value} WPM`;
    case 'stat_reaction':
      return `${value} ms`;
    case 'stat_memory':
      return `${Math.min(7, value)}/7 digits`;
  }
}

export function getArcadePbLabel(key: ArcadePbKey): string {
  return ARCADE_PB_LIST.find((m) => m.key === key)?.label ?? key;
}

export function hasClaimedDailyHighScoreBonusToday(
  state: ArcadePersonalBestsState,
  dateKey = getLocalDateKey(),
): boolean {
  return state.lastDailyBonusDate === dateKey;
}

/**
 * Hydrates a local Personal Best from persisted Firestore/profile score without triggering
 * the daily bonus (so returning players keep their historical best intact).
 */
export function seedArcadePersonalBest(key: ArcadePbKey, value: number): ArcadePersonalBestsState {
  const state = readArcadePersonalBests();
  const cleanVal = sanitizePbNum(value, key);
  if (cleanVal === null) return state;

  const currentBest = state.bests[key];
  if (!isBetterArcadeValue(key, cleanVal, currentBest)) return state;

  const next: ArcadePersonalBestsState = {
    ...state,
    bests: {
      ...state.bests,
      [key]: cleanVal,
    },
  };
  writeAndEmit(next);
  return next;
}

/**
 * Evaluates a finished arcade run or Real-World Stat test against the local Personal Best.
 * Awards +15 Sun Drops Daily High-Score Bonus once per local calendar day (YYYY-MM-DD).
 */
export function recordArcadeScore(
  key: ArcadePbKey,
  rawValue: number,
  dateKey = getLocalDateKey(),
): RecordArcadeScoreResult {
  const current = readArcadePersonalBests();
  const prev = current.bests[key];
  const cleanVal = sanitizePbNum(rawValue, key);

  if (cleanVal === null) {
    return {
      state: current,
      isNewBest: false,
      previousBest: prev,
      newBest: prev ?? 0,
      earnedDailyBonus: false,
      bonusSunDrops: 0,
    };
  }

  const isNewBest = isBetterArcadeValue(key, cleanVal, prev);
  if (!isNewBest) {
    return {
      state: current,
      isNewBest: false,
      previousBest: prev,
      newBest: prev ?? cleanVal,
      earnedDailyBonus: false,
      bonusSunDrops: 0,
    };
  }

  const canClaimToday = current.lastDailyBonusDate !== dateKey;
  const next: ArcadePersonalBestsState = {
    bests: {
      ...current.bests,
      [key]: cleanVal,
    },
    lastDailyBonusDate: canClaimToday ? dateKey : current.lastDailyBonusDate,
    lastDailyBonusGame: canClaimToday ? key : current.lastDailyBonusGame,
  };
  writeAndEmit(next);

  return {
    state: next,
    isNewBest: true,
    previousBest: prev,
    newBest: cleanVal,
    earnedDailyBonus: canClaimToday,
    bonusSunDrops: canClaimToday ? DAILY_HIGH_SCORE_BONUS_SUN_DROPS : 0,
  };
}

export function subscribeArcadePersonalBests(
  onUpdate: (state: ArcadePersonalBestsState) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = (e: Event) => {
    const custom = e as CustomEvent<ArcadePersonalBestsState>;
    onUpdate(custom.detail ?? readArcadePersonalBests());
  };
  const handleStorage = (e: StorageEvent) => {
    if (e.key === ARCADE_PBS_STORAGE_KEY) {
      onUpdate(readArcadePersonalBests());
    }
  };
  window.addEventListener(ARCADE_PBS_UPDATED_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(ARCADE_PBS_UPDATED_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
