import { FOREST_BASELINE_COUNT } from '../data/content';
import {
  ForestPlanting,
  SanctuaryStudioState,
  SavedJukeboxTrack,
  SavedSongProgress,
  StudyGoalsState,
  StudyPinboardItem,
  SunbeamCompanionState,
  TimeCapsule,
  createDefaultCompanionState,
  createDefaultSanctuaryState,
  createDefaultStudyGoalsState,
  migrateSanctuaryStudioFields,
} from '../services/sunbeamStore';

export function safeReadStorageString(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeWriteStorageString(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota or private browsing storage restrictions
  }
}

export function safeRemoveStorageItem(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

export function safeReadStorageNumber(key: string, fallback = 0, min = 0): number {
  const raw = safeReadStorageString(key);
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, parsed);
}

export function safeReadStorageJson<T>(
  key: string,
  fallback: T,
  normalize?: (parsed: unknown) => T,
): T {
  try {
    const raw = safeReadStorageString(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (normalize) {
      return normalize(parsed);
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function safeWriteStorageJson(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or serialization errors
  }
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

export function normalizeArray<T>(val: unknown, maxLen = 60): T[] {
  if (!Array.isArray(val)) return [];
  return val.slice(0, maxLen) as T[];
}

export function normalizeCompanionState(raw: unknown): SunbeamCompanionState {
  const base = createDefaultCompanionState('guest');
  const rec = asRecord(raw);
  if (!rec) return base;

  const rawName = typeof rec.name === 'string' ? rec.name.trim().slice(0, 30) : '';
  const migratedName = !rawName || rawName === 'Mochi' ? 'Sunny' : rawName;

  return {
    ...base,
    userId: typeof rec.userId === 'string' ? rec.userId : base.userId,
    species:
      rec.species === 'cat' || rec.species === 'sprout' || rec.species === 'fox'
        ? rec.species
        : base.species,
    name: migratedName,
    sunDrops:
      typeof rec.sunDrops === 'number' && Number.isFinite(rec.sunDrops)
        ? Math.max(0, Math.round(rec.sunDrops))
        : base.sunDrops,
    affectionXp:
      typeof rec.affectionXp === 'number' && Number.isFinite(rec.affectionXp)
        ? Math.max(0, Math.round(rec.affectionXp))
        : base.affectionXp,
    level:
      typeof rec.level === 'number' && Number.isFinite(rec.level)
        ? Math.max(1, Math.round(rec.level))
        : base.level,
    equippedAccessory:
      rec.equippedAccessory === 'none' ||
      rec.equippedAccessory === 'scarf' ||
      rec.equippedAccessory === 'hat' ||
      rec.equippedAccessory === 'teacup' ||
      rec.equippedAccessory === 'collar' ||
      rec.equippedAccessory === 'cushion'
        ? rec.equippedAccessory
        : base.equippedAccessory,
    lastCareDate: typeof rec.lastCareDate === 'string' ? rec.lastCareDate : base.lastCareDate,
    seedsXp:
      typeof rec.seedsXp === 'number' && Number.isFinite(rec.seedsXp)
        ? Math.max(0, Math.round(rec.seedsXp))
        : base.seedsXp,
    questDateKey: typeof rec.questDateKey === 'string' ? rec.questDateKey : base.questDateKey,
    completedQuests: normalizeArray<string>(rec.completedQuests, 10),
    unlockedBadges: normalizeArray<string>(rec.unlockedBadges, 25),
    ritualDateKey: typeof rec.ritualDateKey === 'string' ? rec.ritualDateKey : base.ritualDateKey,
    lyricMysterySolved: Boolean(rec.lyricMysterySolved),
    riddleSolved: Boolean(rec.riddleSolved),
  };
}

export function normalizeSanctuaryStudio(raw: unknown): SanctuaryStudioState {
  const base = createDefaultSanctuaryState('guest');
  const rec = asRecord(raw);
  if (!rec) return base;

  const rawPetName = typeof rec.petName === 'string' ? rec.petName.trim().slice(0, 30) : '';
  const migratedPetName = !rawPetName || rawPetName === 'Mochi' ? 'Pippa' : rawPetName;
  const hexOk = (val: unknown, fallback: string) =>
    typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;

  return migrateSanctuaryStudioFields(
    {
      userId: typeof rec.userId === 'string' ? rec.userId : base.userId,
      species: typeof rec.species === 'string' ? (rec.species as SanctuaryStudioState['species']) : base.species,
      petName: migratedPetName,
      primaryColor: hexOk(rec.primaryColor, base.primaryColor),
      secondaryColor: hexOk(rec.secondaryColor, base.secondaryColor),
      pattern: typeof rec.pattern === 'string' ? (rec.pattern as SanctuaryStudioState['pattern']) : base.pattern,
      accessory:
        typeof rec.accessory === 'string'
          ? (rec.accessory as SanctuaryStudioState['accessory'])
          : base.accessory,
      beakGradient:
        typeof rec.beakGradient === 'string'
          ? (rec.beakGradient as SanctuaryStudioState['beakGradient'])
          : base.beakGradient,
      unlockedCosmicColors: normalizeArray<string>(rec.unlockedCosmicColors, 12),
      bondingDays:
        typeof rec.bondingDays === 'number' && Number.isFinite(rec.bondingDays)
          ? Math.max(1, Math.min(3650, Math.round(rec.bondingDays)))
          : base.bondingDays,
      lastBondDate: typeof rec.lastBondDate === 'string' ? rec.lastBondDate : base.lastBondDate,
      careHistoryDates: normalizeArray<string>(rec.careHistoryDates, 35),
      completedRitualsToday: normalizeArray<SanctuaryStudioState['completedRitualsToday'][number]>(
        rec.completedRitualsToday,
        6,
      ),
      ritualDateKey: typeof rec.ritualDateKey === 'string' ? rec.ritualDateKey : base.ritualDateKey,
      flamingoWins:
        typeof rec.flamingoWins === 'number' && Number.isFinite(rec.flamingoWins)
          ? Math.max(0, Math.round(rec.flamingoWins))
          : base.flamingoWins,
      flamingoBestScore:
        typeof rec.flamingoBestScore === 'number' && Number.isFinite(rec.flamingoBestScore)
          ? Math.max(0, Math.round(rec.flamingoBestScore))
          : base.flamingoBestScore,
      starShards:
        typeof rec.starShards === 'number' && Number.isFinite(rec.starShards)
          ? Math.max(0, Math.round(rec.starShards))
          : 0,
      unlockedSpecies: normalizeArray<SanctuaryStudioState['species']>(rec.unlockedSpecies, 16),
      unlockedPalettes: normalizeArray<string>(rec.unlockedPalettes, 30),
      unlockedPatterns: normalizeArray<SanctuaryStudioState['pattern']>(rec.unlockedPatterns, 10),
      unlockedAccessories: normalizeArray<SanctuaryStudioState['accessory']>(
        rec.unlockedAccessories,
        12,
      ),
      unlockedBeakGradients: normalizeArray<SanctuaryStudioState['beakGradient']>(
        rec.unlockedBeakGradients,
        8,
      ),
      supporterPerkUnlocked: Boolean(rec.supporterPerkUnlocked),
      supporterAuraEnabled: Boolean(rec.supporterAuraEnabled),
    },
    typeof rec.userId === 'string' ? rec.userId : 'guest',
  );
}

export function normalizeStudyGoals(raw: unknown): StudyGoalsState {
  const base = createDefaultStudyGoalsState('guest');
  const rec = asRecord(raw);
  if (!rec) return base;
  return {
    ...base,
    userId: typeof rec.userId === 'string' ? rec.userId : base.userId,
    mainGoal: typeof rec.mainGoal === 'string' && rec.mainGoal.trim() ? rec.mainGoal.slice(0, 160) : base.mainGoal,
    checkIns: normalizeArray<StudyGoalsState['checkIns'][number]>(rec.checkIns, 30),
  };
}

export interface GuestForestStore {
  totalPlanted: number;
  plantings: ForestPlanting[];
}

export function normalizeGuestForest(raw: unknown): GuestForestStore {
  const rec = asRecord(raw);
  if (!rec) return { totalPlanted: FOREST_BASELINE_COUNT, plantings: [] };
  const totalPlanted =
    typeof rec.totalPlanted === 'number' && Number.isFinite(rec.totalPlanted)
      ? Math.max(FOREST_BASELINE_COUNT, Math.round(rec.totalPlanted))
      : FOREST_BASELINE_COUNT;
  return {
    totalPlanted,
    plantings: normalizeArray<ForestPlanting>(rec.plantings, 40),
  };
}

export function normalizeCapsules(raw: unknown): TimeCapsule[] {
  return normalizeArray<TimeCapsule>(raw, 25).filter(
    (c) =>
      c &&
      typeof c === 'object' &&
      typeof c.id === 'string' &&
      typeof c.letter === 'string' &&
      typeof c.unlockAtMs === 'number',
  );
}

export function normalizeSavedSongs(raw: unknown): SavedSongProgress[] {
  return normalizeArray<unknown>(raw, 30)
    .map((item) => {
      const rec = asRecord(item);
      if (!rec || typeof rec.songId !== 'string' || !rec.songId.trim()) return null;
      return {
        userId: typeof rec.userId === 'string' ? rec.userId : 'guest',
        songId: rec.songId.slice(0, 64),
        title:
          typeof rec.title === 'string' && rec.title.trim()
            ? rec.title.slice(0, 100)
            : 'Saved Song',
        artist:
          typeof rec.artist === 'string' && rec.artist.trim()
            ? rec.artist.slice(0, 80)
            : 'Sunbeam Artist',
        language:
          typeof rec.language === 'string' && rec.language.trim()
            ? rec.language.slice(0, 40)
            : 'Custom',
        youtubeId:
          typeof rec.youtubeId === 'string' && rec.youtubeId.trim()
            ? rec.youtubeId.slice(0, 20)
            : '1nA6f6vDxtg',
        isCustom: Boolean(rec.isCustom),
        customLines: normalizeArray<unknown>(rec.customLines, 12).filter(
          (l): l is string => typeof l === 'string' && l.trim().length > 0,
        ),
        masteredLineIds: normalizeArray<unknown>(rec.masteredLineIds, 20).filter(
          (l): l is string => typeof l === 'string' && l.trim().length > 0,
        ),
        isCompleted: Boolean(rec.isCompleted),
      } satisfies SavedSongProgress;
    })
    .filter((item): item is SavedSongProgress => item !== null);
}

export function normalizeSavedJukebox(raw: unknown): SavedJukeboxTrack[] {
  return normalizeArray<unknown>(raw, 30)
    .map((item) => {
      const rec = asRecord(item);
      if (!rec || typeof rec.trackId !== 'string' || !rec.trackId.trim()) return null;
      return {
        userId: typeof rec.userId === 'string' ? rec.userId : 'guest',
        trackId: rec.trackId.slice(0, 64),
        title:
          typeof rec.title === 'string' && rec.title.trim()
            ? rec.title.slice(0, 100)
            : 'Classic Track',
        artist:
          typeof rec.artist === 'string' && rec.artist.trim()
            ? rec.artist.slice(0, 80)
            : 'Sunbeam Vinyl',
        year: typeof rec.year === 'string' ? rec.year.slice(0, 16) : '',
        youtubeId:
          typeof rec.youtubeId === 'string' && rec.youtubeId.trim()
            ? rec.youtubeId.slice(0, 20)
            : '1nA6f6vDxtg',
        story: typeof rec.story === 'string' ? rec.story.slice(0, 300) : '',
        savedAtMs:
          typeof rec.savedAtMs === 'number' && Number.isFinite(rec.savedAtMs)
            ? rec.savedAtMs
            : Date.now(),
      } satisfies SavedJukeboxTrack;
    })
    .filter((item): item is SavedJukeboxTrack => item !== null);
}

export function normalizeStudyPinboardItems(raw: unknown): StudyPinboardItem[] {
  return normalizeArray<unknown>(raw, 50)
    .map((item) => {
      const rec = asRecord(item);
      if (!rec || typeof rec.id !== 'string' || !rec.id.trim()) return null;
      const kind: StudyPinboardItem['kind'] =
        rec.kind === 'flashcard' || rec.kind === 'photo' ? rec.kind : 'note';
      return {
        id: rec.id.slice(0, 64),
        userId: typeof rec.userId === 'string' ? rec.userId : 'guest',
        kind,
        title: typeof rec.title === 'string' ? rec.title.slice(0, 120) : 'Study Note',
        body: typeof rec.body === 'string' ? rec.body.slice(0, 500) : '',
        backText: typeof rec.backText === 'string' ? rec.backText.slice(0, 500) : '',
        done: Boolean(rec.done),
        imageDataUrl:
          typeof rec.imageDataUrl === 'string' ? rec.imageDataUrl.slice(0, 210000) : '',
        createdAtMs:
          typeof rec.createdAtMs === 'number' && Number.isFinite(rec.createdAtMs)
            ? rec.createdAtMs
            : Date.now(),
      } satisfies StudyPinboardItem;
    })
    .filter((item): item is StudyPinboardItem => item !== null);
}

