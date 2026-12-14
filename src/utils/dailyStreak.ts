import { getLocalDateKey, getYesterdayDateKey } from './dailyRotation';
import { safeReadStorageJson, safeWriteStorageJson } from './storage';

export type DailyStreakStepId = 'challenge' | 'sprint' | 'care';

export const STREAK_MILESTONE_DAYS = [3, 7, 14, 30] as const;

export interface DailyThreeStepState {
  lastDate: string;
  completedSteps: DailyStreakStepId[];
  streakCount: number;
  lastActiveDate: string;
  unlockedMilestones: number[];
}

const THREE_STEP_STREAK_STORAGE_KEY = 'sunbeam_three_step_streak_v1';
const THREE_STEP_STREAK_EVENT = 'sunbeam-three-step-streak-updated';

const VALID_STEPS: DailyStreakStepId[] = ['challenge', 'sprint', 'care'];

function sanitizeSteps(raw: unknown): DailyStreakStepId[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.filter((x): x is DailyStreakStepId => VALID_STEPS.includes(x as DailyStreakStepId))),
  );
}

function sanitizeMilestones(raw: unknown, streakCount: number): number[] {
  const base = Array.isArray(raw)
    ? raw.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0)
    : [];
  const merged = new Set(base);
  for (const m of STREAK_MILESTONE_DAYS) {
    if (streakCount >= m) merged.add(m);
  }
  return Array.from(merged).sort((a, b) => a - b);
}

export function readDailyThreeStepState(todayKey = getLocalDateKey()): DailyThreeStepState {
  const yesterdayKey = getYesterdayDateKey();
  const parsed = safeReadStorageJson<Partial<DailyThreeStepState>>(
    THREE_STEP_STREAK_STORAGE_KEY,
    {},
  );

  const storedLastDate = typeof parsed.lastDate === 'string' ? parsed.lastDate : '';
  const storedLastActive = typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : '';
  const storedCount =
    typeof parsed.streakCount === 'number' && Number.isFinite(parsed.streakCount)
      ? Math.max(0, Math.floor(parsed.streakCount))
      : 0;

  // Streak stays alive only if active today or yesterday
  const isContinuable = storedLastActive === todayKey || storedLastActive === yesterdayKey;
  const effectiveStreak = isContinuable ? storedCount : 0;
  const completedSteps =
    storedLastDate === todayKey ? sanitizeSteps(parsed.completedSteps) : [];

  const normalized: DailyThreeStepState = {
    lastDate: todayKey,
    completedSteps,
    streakCount: effectiveStreak,
    lastActiveDate: isContinuable ? storedLastActive : '',
    unlockedMilestones: sanitizeMilestones(parsed.unlockedMilestones, effectiveStreak),
  };

  if (
    storedLastDate !== todayKey ||
    normalized.streakCount !== storedCount ||
    normalized.lastActiveDate !== storedLastActive
  ) {
    safeWriteStorageJson(THREE_STEP_STREAK_STORAGE_KEY, normalized);
  }

  return normalized;
}

export function recordDailyStreakStep(
  stepId: DailyStreakStepId,
  minExternalStreak = 0,
): {
  state: DailyThreeStepState;
  newlyLitToday: boolean;
  newlyReachedMilestone: number | null;
} {
  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayDateKey();
  const current = readDailyThreeStepState(todayKey);

  const nextSteps = current.completedSteps.includes(stepId)
    ? current.completedSteps
    : [...current.completedSteps, stepId];

  const alreadyActiveToday = current.lastActiveDate === todayKey;
  let nextStreak = current.streakCount;
  let newlyLitToday = false;

  if (!alreadyActiveToday) {
    newlyLitToday = true;
    nextStreak =
      current.lastActiveDate === yesterdayKey ? Math.max(1, current.streakCount + 1) : 1;
  }

  if (minExternalStreak > nextStreak) {
    nextStreak = minExternalStreak;
  }

  const prevMilestones = current.unlockedMilestones;
  const nextMilestones = sanitizeMilestones(prevMilestones, nextStreak);
  const newlyReachedMilestone =
    nextMilestones.find((m) => !prevMilestones.includes(m)) ?? null;

  const updated: DailyThreeStepState = {
    lastDate: todayKey,
    completedSteps: nextSteps,
    streakCount: nextStreak,
    lastActiveDate: todayKey,
    unlockedMilestones: nextMilestones,
  };

  safeWriteStorageJson(THREE_STEP_STREAK_STORAGE_KEY, updated);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THREE_STEP_STREAK_EVENT, { detail: updated }));
  }

  return {
    state: updated,
    newlyLitToday,
    newlyReachedMilestone,
  };
}

export function reconcileExternalProfileStreak(
  externalStreakCount: number,
  externalLastCheckInDate?: string,
): DailyThreeStepState {
  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayDateKey();
  const current = readDailyThreeStepState(todayKey);

  const cleanExternal = Math.max(0, Math.floor(externalStreakCount || 0));
  const extActiveRecent =
    externalLastCheckInDate === todayKey || externalLastCheckInDate === yesterdayKey;

  if (!extActiveRecent || cleanExternal <= current.streakCount) {
    return current;
  }

  const next: DailyThreeStepState = {
    ...current,
    streakCount: cleanExternal,
    lastActiveDate:
      externalLastCheckInDate === todayKey ? todayKey : current.lastActiveDate || yesterdayKey,
    unlockedMilestones: sanitizeMilestones(current.unlockedMilestones, cleanExternal),
  };

  safeWriteStorageJson(THREE_STEP_STREAK_STORAGE_KEY, next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THREE_STEP_STREAK_EVENT, { detail: next }));
  }
  return next;
}

export function subscribeDailyThreeStepStreak(
  listener: (state: DailyThreeStepState) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onEvent = (ev: Event) => {
    const detail = (ev as CustomEvent<DailyThreeStepState>).detail;
    if (detail) {
      listener(detail);
    } else {
      listener(readDailyThreeStepState());
    }
  };
  window.addEventListener(THREE_STEP_STREAK_EVENT, onEvent);
  return () => window.removeEventListener(THREE_STEP_STREAK_EVENT, onEvent);
}
