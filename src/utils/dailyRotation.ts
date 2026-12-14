import { useEffect, useState } from 'react';
import { safeReadStorageJson, safeWriteStorageJson } from './storage';

const DAILY_ROTATION_CACHE_KEY = 'sunbeam_daily_rotation_cache_v1';
const DAILY_ROTATION_EVENT = 'sunbeam-daily-rotation-updated';

export interface DailyRotationCache {
  lastDate: string;
  challengeRerollUsed: boolean;
  challengeRerollOffset: number;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12, 0, 0, 0);
  return getLocalDateKey(prev);
}

export function getDayOfYear(year: number, monthIndex0: number, day: number): number {
  const currentUtc = Date.UTC(year, monthIndex0, day);
  const startUtc = Date.UTC(year, 0, 0);
  return Math.max(1, Math.round((currentUtc - startUtc) / 86400000));
}

export function getCalendarDailySeed(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (match) {
    const year = Number(match[1]);
    const monthIndex0 = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (Number.isFinite(year) && Number.isFinite(monthIndex0) && Number.isFinite(day)) {
      return Math.floor(Date.UTC(year, monthIndex0, day) / 86400000);
    }
  }
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
}

const SALT_OFFSETS: Record<string, number> = {
  prompt: 0,
  daily_song: 2,
  trivia: 4,
  reward_video: 6,
  lyric: 8,
  reward_recipe: 10,
  riddle: 12,
  movie_mood: 14,
  reward_quote: 16,
  poll: 18,
  kitchen: 20,
  skill: 22,
  legend: 24,
  typing: 26,
  stat_mode: 28,
  movie_cursor: 30,
};

function getSaltOffset(salt: string | number): number {
  if (typeof salt === 'number' && Number.isFinite(salt)) return Math.trunc(salt);
  const key = String(salt || '').trim();
  if (!key) return 0;
  if (Object.prototype.hasOwnProperty.call(SALT_OFFSETS, key)) {
    return SALT_OFFSETS[key];
  }
  let sum = 0;
  for (let i = 0; i < key.length; i++) {
    sum += key.charCodeAt(i) * (i + 1);
  }
  return sum % 31;
}

/**
 * Deterministic calendar-date index:
 * Advances strictly by +1 each consecutive local day (dayOfYear + year * 366),
 * ensuring 0 repeats across a full month when pool length >= 30.
 */
export function getCalendarDailyIndex(
  dateKey: string,
  length: number,
  salt: string | number = '',
): number {
  if (length <= 0) return 0;
  const seed = getCalendarDailySeed(dateKey);
  const offset = getSaltOffset(salt);
  const idx = (seed + offset) % length;
  return idx < 0 ? idx + length : idx;
}

export function formatFreshTodayBadge(dateKey = getLocalDateKey()): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  const dateObj = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0)
    : new Date();
  const monthDay = dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `Fresh Today • ${monthDay}`;
}

export function formatDailyRefreshCountdown(now = new Date()): string {
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0,
  );
  const diffSec = Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

const STALE_DAILY_KEYS = ['sunbeam_daily_side_quests_v1', 'sunbeam_daily_hub_ui_v1'];

export function invalidateStaleDailyStorageCaches(todayKey = getLocalDateKey()): void {
  if (typeof window === 'undefined') return;
  try {
    const rawCache = window.localStorage.getItem(DAILY_ROTATION_CACHE_KEY);
    const parsedCache = rawCache ? (JSON.parse(rawCache) as Partial<DailyRotationCache>) : null;
    if (!parsedCache || parsedCache.lastDate !== todayKey) {
      const fresh: DailyRotationCache = {
        lastDate: todayKey,
        challengeRerollUsed: false,
        challengeRerollOffset: 0,
      };
      safeWriteStorageJson(DAILY_ROTATION_CACHE_KEY, fresh);
      for (const k of STALE_DAILY_KEYS) {
        try {
          const itemRaw = window.localStorage.getItem(k);
          if (!itemRaw) continue;
          const itemParsed = JSON.parse(itemRaw) as { dateKey?: string; lastDate?: string };
          const storedDate = itemParsed?.dateKey || itemParsed?.lastDate;
          if (storedDate && storedDate !== todayKey) {
            window.localStorage.removeItem(k);
          }
        } catch {
          window.localStorage.removeItem(k);
        }
      }
    }
  } catch {
    // Ignore storage access issues
  }
}

export function readDailyRotationCache(todayKey = getLocalDateKey()): DailyRotationCache {
  invalidateStaleDailyStorageCaches(todayKey);
  const parsed = safeReadStorageJson<Partial<DailyRotationCache>>(DAILY_ROTATION_CACHE_KEY, {});
  if (parsed.lastDate === todayKey) {
    return {
      lastDate: todayKey,
      challengeRerollUsed: Boolean(parsed.challengeRerollUsed),
      challengeRerollOffset:
        typeof parsed.challengeRerollOffset === 'number' && parsed.challengeRerollOffset >= 0
          ? Math.floor(parsed.challengeRerollOffset)
          : 0,
    };
  }
  const fresh: DailyRotationCache = {
    lastDate: todayKey,
    challengeRerollUsed: false,
    challengeRerollOffset: 0,
  };
  safeWriteStorageJson(DAILY_ROTATION_CACHE_KEY, fresh);
  return fresh;
}

export function useBonusChallengeReroll(todayKey = getLocalDateKey()): {
  applied: boolean;
  cache: DailyRotationCache;
} {
  const current = readDailyRotationCache(todayKey);
  if (current.challengeRerollUsed) {
    return { applied: false, cache: current };
  }
  const next: DailyRotationCache = {
    lastDate: todayKey,
    challengeRerollUsed: true,
    challengeRerollOffset: current.challengeRerollOffset + 1,
  };
  safeWriteStorageJson(DAILY_ROTATION_CACHE_KEY, next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DAILY_ROTATION_EVENT, { detail: next }));
  }
  return { applied: true, cache: next };
}

export function subscribeDailyRotationCache(
  listener: (cache: DailyRotationCache) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onEvent = (ev: Event) => {
    const detail = (ev as CustomEvent<DailyRotationCache>).detail;
    if (detail) {
      listener(detail);
    } else {
      listener(readDailyRotationCache());
    }
  };
  window.addEventListener(DAILY_ROTATION_EVENT, onEvent);
  return () => window.removeEventListener(DAILY_ROTATION_EVENT, onEvent);
}

/**
 * Keeps components automatically synced to local YYYY-MM-DD even when a browser tab
 * remains open past midnight.
 */
export function useLocalDateKey(onDateChange?: (nextDateKey: string) => void): string {
  const [dateKey, setDateKey] = useState<string>(() => {
    const key = getLocalDateKey();
    invalidateStaleDailyStorageCaches(key);
    return key;
  });

  useEffect(() => {
    invalidateStaleDailyStorageCaches(dateKey);
    const id = window.setInterval(() => {
      const current = getLocalDateKey();
      if (current !== dateKey) {
        invalidateStaleDailyStorageCaches(current);
        setDateKey(current);
        onDateChange?.(current);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [dateKey, onDateChange]);

  return dateKey;
}
