import {
  CozyCornerRoom,
  CozyRoomTheme,
  SavedSongProgress,
  SanctuaryStudioState,
  StudyCheckInEntry,
  StudyGoalsState,
  StudyPinboardItem,
  SunbeamCompanionState,
} from '../services/sunbeamStore';
import {
  SanctuaryAccessory,
  SanctuaryBeakGradient,
  SanctuaryPattern,
  SanctuarySpecies,
} from '../data/content';
import { ActivityHeatmapMap, readActivityHeatmap } from './activityHeatmap';

export const SUNBEAM_BACKUP_VERSION = 1 as const;

export type ExportedStudioSlice = Pick<
  SanctuaryStudioState,
  | 'species'
  | 'petName'
  | 'primaryColor'
  | 'secondaryColor'
  | 'pattern'
  | 'accessory'
  | 'beakGradient'
  | 'unlockedCosmicColors'
  | 'unlockedSpecies'
  | 'unlockedPalettes'
  | 'unlockedPatterns'
  | 'unlockedAccessories'
  | 'unlockedBeakGradients'
  | 'bondingDays'
  | 'lastBondDate'
  | 'careHistoryDates'
  | 'flamingoWins'
  | 'flamingoBestScore'
>;

export type ExportedStudyPinItem = Pick<
  StudyPinboardItem,
  'id' | 'kind' | 'title' | 'body' | 'backText' | 'done' | 'createdAtMs'
>;

export interface SunbeamPortableBackup {
  schema: 'sunbeam-portable-backup';
  version: typeof SUNBEAM_BACKUP_VERSION;
  exportedAt: string;
  sunDrops: number;
  starShards: number;
  companion: {
    species: SunbeamCompanionState['species'];
    name: string;
    equippedAccessory: SunbeamCompanionState['equippedAccessory'];
    level: number;
    affectionXp: number;
    seedsXp: number;
    unlockedBadges: string[];
  };
  studio: ExportedStudioSlice;
  studyGoals: {
    mainGoal: string;
    checkIns: StudyCheckInEntry[];
  };
  studyItems: ExportedStudyPinItem[];
  savedSongs: SavedSongProgress[];
  room: {
    weather: CozyCornerRoom['weather'];
    theme: CozyRoomTheme;
    items: CozyCornerRoom['items'];
  } | null;
  activityHeatmap: ActivityHeatmapMap;
}

export interface BackupImportDiffSummary {
  newSongsCount: number;
  newCheckInsCount: number;
  newStudyItemsCount: number;
  newSpeciesCount: number;
  newPalettesCount: number;
  newAccessoriesCount: number;
  sunDropsDelta: number;
  starShardsDelta: number;
  heatmapDaysImported: number;
  roomItemsImported: number;
}

const VALID_SPECIES = new Set<SanctuarySpecies>([
  'flamingo',
  'cat',
  'tiger',
  'lion',
  'elephant',
  'snake',
  'fox',
  'sprout',
  'toucan',
  'chameleon',
  'redpanda',
  'axolotl',
]);

const VALID_PATTERNS = new Set<SanctuaryPattern>([
  'solid',
  'speckles',
  'stripes',
  'heart',
  'ombre',
]);

const VALID_BEAKS = new Set<SanctuaryBeakGradient>([
  'sunset_classic',
  'mango_flame',
  'aurora_prism',
  'starlight_gold',
]);

const VALID_ACCESSORIES = new Set<SanctuaryAccessory>([
  'none',
  'crown',
  'scarf',
  'glasses',
  'flower_crown',
  'wizard_hat',
]);

const VALID_THEMES = new Set<CozyRoomTheme>([
  'attic_loft',
  'greenhouse',
  'rainy_tram',
  'night_observatory',
]);

const VALID_WEATHERS = new Set<CozyCornerRoom['weather']>(['sunny', 'rainy', 'snowy']);

export function createSunbeamBackupJson(params: {
  sunDrops: number;
  starShards: number;
  companion: SunbeamCompanionState;
  studio: SanctuaryStudioState;
  studyGoals: StudyGoalsState;
  studyItems: StudyPinboardItem[];
  savedSongs: SavedSongProgress[];
  room: CozyCornerRoom | null;
}): string {
  // Never serialize supporter perks, UIDs, emails, or admin flags
  const safeStudio: ExportedStudioSlice = {
    species: params.studio.species,
    petName: params.studio.petName,
    primaryColor: params.studio.primaryColor,
    secondaryColor: params.studio.secondaryColor,
    pattern: params.studio.pattern,
    accessory: params.studio.accessory,
    beakGradient: params.studio.beakGradient,
    unlockedCosmicColors: [...(params.studio.unlockedCosmicColors ?? [])],
    unlockedSpecies: [...(params.studio.unlockedSpecies ?? [params.studio.species])],
    unlockedPalettes: [...(params.studio.unlockedPalettes ?? [])],
    unlockedPatterns: [...(params.studio.unlockedPatterns ?? [])],
    unlockedAccessories: [...(params.studio.unlockedAccessories ?? [])],
    unlockedBeakGradients: [...(params.studio.unlockedBeakGradients ?? [])],
    bondingDays: params.studio.bondingDays,
    lastBondDate: params.studio.lastBondDate,
    careHistoryDates: [...(params.studio.careHistoryDates ?? [])].slice(-60),
    flamingoWins: params.studio.flamingoWins,
    flamingoBestScore: params.studio.flamingoBestScore,
  };

  const payload: SunbeamPortableBackup = {
    schema: 'sunbeam-portable-backup',
    version: SUNBEAM_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    sunDrops: Math.max(0, Math.round(params.sunDrops)),
    starShards: Math.max(0, Math.round(params.starShards)),
    companion: {
      species: params.companion.species,
      name: params.companion.name,
      equippedAccessory: params.companion.equippedAccessory,
      level: params.companion.level,
      affectionXp: params.companion.affectionXp,
      seedsXp: params.companion.seedsXp,
      unlockedBadges: [...(params.companion.unlockedBadges ?? [])],
    },
    studio: safeStudio,
    studyGoals: {
      mainGoal: params.studyGoals.mainGoal,
      checkIns: [...(params.studyGoals.checkIns ?? [])].slice(0, 30),
    },
    studyItems: params.studyItems.slice(0, 120).map((item) => ({
      id: item.id,
      kind: item.kind,
      title: item.title,
      body: item.body,
      backText: item.backText,
      done: item.done,
      createdAtMs: item.createdAtMs,
    })),
    savedSongs: params.savedSongs.slice(0, 60),
    room: params.room
      ? {
          weather: params.room.weather,
          theme: params.room.theme ?? 'attic_loft',
          items: params.room.items.slice(0, 32),
        }
      : null,
    activityHeatmap: readActivityHeatmap(),
  };

  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateBackup(rawText: string): SunbeamPortableBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(rawText);
  } catch {
    throw new Error('This file is not valid JSON.');
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Backup root must be a valid JSON object.');
  }

  const obj = raw as Record<string, unknown>;
  if (obj.schema !== 'sunbeam-portable-backup' || obj.version !== SUNBEAM_BACKUP_VERSION) {
    throw new Error('Unsupported backup format or version.');
  }

  if (!obj.studio || typeof obj.studio !== 'object' || Array.isArray(obj.studio)) {
    throw new Error('Backup is missing valid companion studio data.');
  }

  const rawStudio = obj.studio as Record<string, unknown>;
  const species = VALID_SPECIES.has(rawStudio.species as SanctuarySpecies)
    ? (rawStudio.species as SanctuarySpecies)
    : 'flamingo';
  const pattern = VALID_PATTERNS.has(rawStudio.pattern as SanctuaryPattern)
    ? (rawStudio.pattern as SanctuaryPattern)
    : 'solid';
  const beakGradient = VALID_BEAKS.has(rawStudio.beakGradient as SanctuaryBeakGradient)
    ? (rawStudio.beakGradient as SanctuaryBeakGradient)
    : 'sunset_classic';
  const accessory = VALID_ACCESSORIES.has(rawStudio.accessory as SanctuaryAccessory)
    ? (rawStudio.accessory as SanctuaryAccessory)
    : 'none';

  const cleanHex = (val: unknown, fallback: string) =>
    typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val) ? val : fallback;

  const unlockedSpecies = Array.isArray(rawStudio.unlockedSpecies)
    ? rawStudio.unlockedSpecies.filter((s): s is SanctuarySpecies =>
        VALID_SPECIES.has(s as SanctuarySpecies),
      )
    : [species];

  const unlockedAccessories: SanctuaryAccessory[] = Array.isArray(rawStudio.unlockedAccessories)
    ? rawStudio.unlockedAccessories.filter((a): a is SanctuaryAccessory =>
        VALID_ACCESSORIES.has(a as SanctuaryAccessory),
      )
    : ['none', 'flower_crown'];

  const unlockedPatterns: SanctuaryPattern[] = Array.isArray(rawStudio.unlockedPatterns)
    ? rawStudio.unlockedPatterns.filter((p): p is SanctuaryPattern =>
        VALID_PATTERNS.has(p as SanctuaryPattern),
      )
    : ['solid'];

  const unlockedBeakGradients: SanctuaryBeakGradient[] = Array.isArray(rawStudio.unlockedBeakGradients)
    ? rawStudio.unlockedBeakGradients.filter((b): b is SanctuaryBeakGradient =>
        VALID_BEAKS.has(b as SanctuaryBeakGradient),
      )
    : ['sunset_classic'];

  const unlockedPalettes = Array.isArray(rawStudio.unlockedPalettes)
    ? rawStudio.unlockedPalettes.filter(
        (c): c is string => typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c),
      )
    : ['#f08b98', '#f3ebdd'];

  const unlockedCosmicColors = Array.isArray(rawStudio.unlockedCosmicColors)
    ? rawStudio.unlockedCosmicColors.filter(
        (c): c is string => typeof c === 'string' && c.length <= 40,
      )
    : [];

  const rawGoalsObj =
    obj.studyGoals && typeof obj.studyGoals === 'object' && !Array.isArray(obj.studyGoals)
      ? (obj.studyGoals as Record<string, unknown>)
      : {};
  const rawCheckIns = Array.isArray(rawGoalsObj.checkIns) ? rawGoalsObj.checkIns : [];
  const checkIns: StudyCheckInEntry[] = rawCheckIns
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .slice(0, 30)
    .map((c, idx) => ({
      id: typeof c.id === 'string' ? c.id.slice(0, 64) : `imported_chk_${idx}`,
      dateKey: typeof c.dateKey === 'string' ? c.dateKey.slice(0, 12) : '',
      mood: c.mood === 'struggled' ? 'struggled' : 'forward',
      note: typeof c.note === 'string' ? c.note.trim().slice(0, 220) : '',
    }));

  const rawItems = Array.isArray(obj.studyItems) ? obj.studyItems : [];
  const studyItems: ExportedStudyPinItem[] = rawItems
    .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
    .slice(0, 120)
    .map((it, idx) => ({
      id: typeof it.id === 'string' ? it.id.slice(0, 64) : `imported_item_${idx}`,
      kind: it.kind === 'flashcard' ? 'flashcard' : 'note',
      title: typeof it.title === 'string' ? it.title.trim().slice(0, 120) : 'Note',
      body: typeof it.body === 'string' ? it.body.trim().slice(0, 800) : '',
      backText: typeof it.backText === 'string' ? it.backText.trim().slice(0, 400) : '',
      done: Boolean(it.done),
      createdAtMs:
        typeof it.createdAtMs === 'number' && Number.isFinite(it.createdAtMs)
          ? it.createdAtMs
          : Date.now() - idx * 1000,
    }));

  const rawSongs = Array.isArray(obj.savedSongs) ? obj.savedSongs : [];
  const savedSongs: SavedSongProgress[] = rawSongs
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .slice(0, 60)
    .map((s, idx) => ({
      userId: 'imported',
      songId: typeof s.songId === 'string' ? s.songId.slice(0, 64) : `song_${idx}`,
      title: typeof s.title === 'string' && s.title.trim() ? s.title.trim().slice(0, 100) : 'Saved Song',
      artist:
        typeof s.artist === 'string' && s.artist.trim()
          ? s.artist.trim().slice(0, 80)
          : 'Sunbeam Track',
      language:
        typeof s.language === 'string' && s.language.trim()
          ? s.language.trim().slice(0, 40)
          : 'Spanish',
      youtubeId:
        typeof s.youtubeId === 'string' && s.youtubeId.trim().length >= 5
          ? s.youtubeId.trim().slice(0, 20)
          : 'M7lc1UVf-VE',
      isCustom: Boolean(s.isCustom),
      customLines: Array.isArray(s.customLines)
        ? s.customLines
            .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
            .map((l) => l.slice(0, 200))
            .slice(0, 12)
        : [],
      masteredLineIds: Array.isArray(s.masteredLineIds)
        ? s.masteredLineIds
            .filter((l): l is string => typeof l === 'string')
            .map((l) => l.slice(0, 40))
            .slice(0, 20)
        : [],
      isCompleted: Boolean(s.isCompleted),
    }));

  let room: SunbeamPortableBackup['room'] = null;
  if (obj.room && typeof obj.room === 'object' && !Array.isArray(obj.room)) {
    const r = obj.room as Record<string, unknown>;
    const rawRoomItems = Array.isArray(r.items) ? r.items : [];
    room = {
      weather: VALID_WEATHERS.has(r.weather as CozyCornerRoom['weather'])
        ? (r.weather as CozyCornerRoom['weather'])
        : 'rainy',
      theme: VALID_THEMES.has(r.theme as CozyRoomTheme)
        ? (r.theme as CozyRoomTheme)
        : 'attic_loft',
      items: rawRoomItems
        .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
        .slice(0, 25)
        .map((it, idx) => ({
          id: typeof it.id === 'string' ? it.id.slice(0, 64) : `item_${idx}`,
          kind:
            typeof it.kind === 'string' &&
            ['lamp', 'bookshelf', 'plant', 'chair', 'cat', 'mug', 'vinyl', 'hearth'].includes(
              it.kind,
            )
              ? it.kind
              : 'lamp',
          x:
            typeof it.x === 'number' && Number.isFinite(it.x)
              ? Math.max(40, Math.min(640, it.x))
              : 240,
          y:
            typeof it.y === 'number' && Number.isFinite(it.y)
              ? Math.max(120, Math.min(365, it.y))
              : 280,
        })),
    };
  }

  const rawComp =
    obj.companion && typeof obj.companion === 'object' && !Array.isArray(obj.companion)
      ? (obj.companion as Record<string, unknown>)
      : {};

  const rawHeatmap =
    obj.activityHeatmap &&
    typeof obj.activityHeatmap === 'object' &&
    !Array.isArray(obj.activityHeatmap)
      ? (obj.activityHeatmap as Record<string, unknown>)
      : {};
  const activityHeatmap: ActivityHeatmapMap = {};
  for (const [k, v] of Object.entries(rawHeatmap)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      activityHeatmap[k] = Math.min(999, Math.round(v));
    }
  }

  const clampInt = (n: unknown, max: number, min = 0) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : min;

  return {
    schema: 'sunbeam-portable-backup',
    version: SUNBEAM_BACKUP_VERSION,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    sunDrops: clampInt(obj.sunDrops, 25000),
    starShards: clampInt(obj.starShards, 5000),
    companion: {
      species:
        rawComp.species === 'cat' || rawComp.species === 'sprout' || rawComp.species === 'fox'
          ? rawComp.species
          : 'cat',
      name:
        typeof rawComp.name === 'string' && rawComp.name.trim()
          ? rawComp.name.trim().slice(0, 24)
          : 'Sunny',
      equippedAccessory:
        rawComp.equippedAccessory === 'scarf' ||
        rawComp.equippedAccessory === 'hat' ||
        rawComp.equippedAccessory === 'cushion' ||
        rawComp.equippedAccessory === 'teacup' ||
        rawComp.equippedAccessory === 'collar'
          ? rawComp.equippedAccessory
          : 'none',
      level: clampInt(rawComp.level, 50, 1),
      affectionXp: clampInt(rawComp.affectionXp, 50000, 0),
      seedsXp: clampInt(rawComp.seedsXp, 50000, 0),
      unlockedBadges: Array.isArray(rawComp.unlockedBadges)
        ? rawComp.unlockedBadges.filter((b): b is string => typeof b === 'string' && b.length <= 40).slice(0, 30)
        : [],
    },
    studio: {
      species,
      petName:
        typeof rawStudio.petName === 'string' && rawStudio.petName.trim()
          ? rawStudio.petName.trim().slice(0, 24)
          : 'Pippa',
      primaryColor: cleanHex(rawStudio.primaryColor, '#F08B98'),
      secondaryColor: cleanHex(rawStudio.secondaryColor, '#FADCE0'),
      pattern,
      accessory,
      beakGradient,
      unlockedCosmicColors,
      unlockedSpecies,
      unlockedPalettes,
      unlockedPatterns,
      unlockedBeakGradients,
      unlockedAccessories,
      bondingDays: clampInt(rawStudio.bondingDays, 3650, 1),
      lastBondDate:
        typeof rawStudio.lastBondDate === 'string' ? rawStudio.lastBondDate.slice(0, 12) : '',
      careHistoryDates: Array.isArray(rawStudio.careHistoryDates)
        ? rawStudio.careHistoryDates
            .filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
            .slice(-60)
        : [],
      flamingoWins: clampInt(rawStudio.flamingoWins, 5000, 0),
      flamingoBestScore: clampInt(rawStudio.flamingoBestScore, 100000, 0),
    },
    studyGoals: {
      mainGoal:
        typeof rawGoalsObj.mainGoal === 'string' && rawGoalsObj.mainGoal.trim()
          ? rawGoalsObj.mainGoal.trim().slice(0, 160)
          : 'Finish one chapter calmly with warm tea & no multitasking.',
      checkIns,
    },
    studyItems,
    savedSongs,
    room,
    activityHeatmap,
  };
}

export function computeBackupDiffSummary(
  current: {
    sunDrops: number;
    starShards: number;
    studio: SanctuaryStudioState;
    studyGoals: StudyGoalsState;
    studyItems: StudyPinboardItem[];
    savedSongs: SavedSongProgress[];
  },
  incoming: SunbeamPortableBackup,
): BackupImportDiffSummary {
  const newSongsCount = incoming.savedSongs.filter(
    (s) => !current.savedSongs.some((e) => e.songId === s.songId),
  ).length;
  const newCheckInsCount = incoming.studyGoals.checkIns.filter(
    (c) => !current.studyGoals.checkIns.some((e) => e.id === c.id || (e.dateKey === c.dateKey && e.note === c.note)),
  ).length;
  const newStudyItemsCount = incoming.studyItems.filter(
    (it) => !current.studyItems.some((e) => e.id === it.id || (e.title === it.title && e.kind === it.kind)),
  ).length;

  const existingSpecies = new Set(current.studio.unlockedSpecies ?? [current.studio.species]);
  const newSpeciesCount = (incoming.studio.unlockedSpecies ?? []).filter(
    (s) => !existingSpecies.has(s),
  ).length;

  const existingColors = new Set([
    ...(current.studio.unlockedPalettes ?? []),
    ...(current.studio.unlockedCosmicColors ?? []),
  ]);
  const newPalettesCount =
    (incoming.studio.unlockedPalettes ?? []).filter((c) => !existingColors.has(c)).length +
    (incoming.studio.unlockedCosmicColors ?? []).filter((c) => !existingColors.has(c)).length;

  const existingAccessories = new Set(current.studio.unlockedAccessories ?? []);
  const newAccessoriesCount = (incoming.studio.unlockedAccessories ?? []).filter(
    (a) => !existingAccessories.has(a),
  ).length;

  return {
    newSongsCount,
    newCheckInsCount,
    newStudyItemsCount,
    newSpeciesCount,
    newPalettesCount,
    newAccessoriesCount,
    sunDropsDelta: Math.max(0, incoming.sunDrops - current.sunDrops),
    starShardsDelta: Math.max(0, incoming.starShards - current.starShards),
    heatmapDaysImported: Object.keys(incoming.activityHeatmap).length,
    roomItemsImported: incoming.room?.items.length ?? 0,
  };
}
