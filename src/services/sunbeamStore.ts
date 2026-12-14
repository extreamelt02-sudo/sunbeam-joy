import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import {
  BillboardStickerId,
  BillboardTriggerId,
  BookmarkKind,
  COSMIC_RARE_PALETTES,
  CafeStatusBadge,
  CompanionAccessory,
  CompanionSpecies,
  CuratedRewardItem,
  EcosystemKind,
  FOREST_BASELINE_COUNT,
  GlobalMascotAction,
  GlobalMascotCoat,
  GlobalMascotEnv,
  GlobalMascotSpecies,
  GuestbookColorTheme,
  HOURLY_COOP_CHALLENGES,
  KINDNESS_ROULETTE_BASELINE,
  KindredEmotionId,
  ReferralCrystalKind,
  STARTER_COLOR_HEXES,
  SanctuaryAccessory,
  SanctuaryBeakGradient,
  SanctuaryPattern,
  SanctuaryRitualId,
  SanctuarySpecies,
} from '../data/content';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import { assertCleanContent, sanitizeSafeShoutoutUrl } from '../utils/moderation';
import {
  clampStudyFuelProfile,
  computeStudyFuelEstimate,
  type StudyFuelSavedRecord,
} from '../utils/studyFuelEstimator';
import { safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';

export const ADMIN_UID = 'VDMOEYffDDUf40gUOOacFJ4FqC73';
export const ADMIN_EMAIL = 'extreamelt02@gmail.com';

export function isAdminAccount(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.uid === ADMIN_UID) return true;
  return Boolean(user.emailVerified) && (user.email || '').toLowerCase() === ADMIN_EMAIL;
}

export type ActivityId = 'trivia' | 'shredder' | 'joy';
export type RoomWeather = 'sunny' | 'rainy' | 'snowy';
export type NoteColorTheme = 'cream' | 'sage' | 'terracotta';
export type CapsuleUnlockPeriod = '7d' | '30d' | '6m';

export interface UserProfile {
  uid: string;
  email?: string;
  displayName: string;
  bio: string;
  streakCount: number;
  longestStreak: number;
  totalCheckIns: number;
  totalActivitiesCompleted: number;
  lastCheckInDate: string;
  recentCheckInDates: string[];
  todayActivities: ActivityId[];
  todayActivitiesDate: string;
  dailyGratitudeNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserBookmark {
  userId: string;
  itemId: string;
  kind: BookmarkKind;
  title: string;
  liked: boolean;
  bookmarked: boolean;
  updatedAt?: Timestamp;
}

export interface PlaygroundProgress {
  userId: string;
  arcadeBestScore: number;
  asteroidsCleared: number;
  languageXp: number;
  masteredPhraseIds: string[];
  completedSongIds?: string[];
  kindnessAllocated: number;
  updatedAt?: Timestamp;
}

export interface SunbeamCompanionState {
  userId: string;
  species: CompanionSpecies;
  name: string;
  sunDrops: number;
  affectionXp: number;
  level: number;
  equippedAccessory: CompanionAccessory;
  lastCareDate: string;
  seedsXp: number;
  questDateKey: string;
  completedQuests: string[];
  unlockedBadges: string[];
  ritualDateKey: string;
  lyricMysterySolved: boolean;
  riddleSolved: boolean;
  updatedAt?: Timestamp;
}

export interface TimeCapsule {
  id: string;
  userId: string;
  letter: string;
  unlockPeriod: CapsuleUnlockPeriod;
  unlockAtMs: number;
  opened: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DailyPoll {
  dateKey: string;
  optionACount: number;
  optionBCount: number;
  updatedAt?: Timestamp;
}

export interface DailyPollVote {
  userId: string;
  dateKey: string;
  choice: 'a' | 'b';
  createdAt?: Timestamp;
}

export interface RoomPlacedItem {
  id: string;
  kind: string;
  x: number;
  y: number;
}

export type CozyRoomTheme = 'attic_loft' | 'greenhouse' | 'rainy_tram' | 'night_observatory';

export interface CozyCornerRoom {
  userId: string;
  weather: RoomWeather;
  theme?: CozyRoomTheme;
  items: RoomPlacedItem[];
  updatedAt?: Timestamp;
}

export interface KindnessBottle {
  id: string;
  authorId: string;
  authorName: string;
  message: string;
  heartsCount: number;
  reportedCount: number;
  status: 'active' | 'hidden';
  featured?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GratitudeNote {
  id: string;
  dateKey: string;
  authorId: string;
  authorName: string;
  colorTheme: NoteColorTheme;
  message: string;
  reactHeart: number;
  reactTea: number;
  reactSun: number;
  reportedCount: number;
  status: 'active' | 'hidden';
  featured?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export function getDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getDateKey(d);
}

export function getLastNDaysKeys(n: number): string[] {
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    keys.push(getDateKey(d));
  }
  return keys;
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw || 'Sunbeam Friend').trim().slice(0, 50);
  return cleaned.length > 0 ? cleaned : 'Sunbeam Friend';
}

export function createDefaultCompanionState(userId = 'guest'): SunbeamCompanionState {
  const today = getDateKey();
  return {
    userId,
    species: 'cat',
    name: 'Sunny',
    sunDrops: 4,
    affectionXp: 10,
    level: 1,
    equippedAccessory: 'none',
    lastCareDate: today,
    seedsXp: 0,
    questDateKey: today,
    completedQuests: [],
    unlockedBadges: [],
    ritualDateKey: today,
    lyricMysterySolved: false,
    riddleSolved: false,
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const cleanEmail = (user.email || '').trim().slice(0, 120);
    if (snap.exists()) {
      const existingData = snap.data() as UserProfile;
      if (cleanEmail && existingData.email !== cleanEmail) {
        await updateDoc(ref, {
          email: cleanEmail,
          updatedAt: serverTimestamp(),
        });
        return { ...existingData, email: cleanEmail };
      }
      return existingData;
    }

    const today = getDateKey();
    const initialProfile = {
      uid: user.uid,
      email: cleanEmail,
      displayName: sanitizeDisplayName(user.displayName),
      bio: 'Taking a quiet moment each day.',
      streakCount: 0,
      longestStreak: 0,
      totalCheckIns: 0,
      totalActivitiesCompleted: 0,
      lastCheckInDate: '',
      recentCheckInDates: [] as string[],
      todayActivities: [] as ActivityId[],
      todayActivitiesDate: today,
      dailyGratitudeNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, initialProfile);
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProfileDetails(
  uid: string,
  displayName: string,
  bio: string,
): Promise<void> {
  const path = `users/${uid}`;
  assertCleanContent(displayName, 'display name');
  assertCleanContent(bio, 'profile bio');
  const cleanName = sanitizeDisplayName(displayName);
  const cleanBio = bio.trim().slice(0, 160);
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      bio: cleanBio,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordDailyCheckIn(
  uid: string,
  profile: UserProfile,
  gratitudeNote: string,
): Promise<void> {
  const path = `users/${uid}`;
  assertCleanContent(gratitudeNote, 'gratitude note');
  const today = getDateKey();
  const yesterday = getYesterdayKey();
  const cleanNote = gratitudeNote.trim().slice(0, 280);

  const alreadyCheckedInToday = profile.lastCheckInDate === today;
  let nextStreak = profile.streakCount;
  let nextTotalCheckIns = profile.totalCheckIns;

  if (!alreadyCheckedInToday) {
    nextStreak = profile.lastCheckInDate === yesterday ? profile.streakCount + 1 : 1;
    nextTotalCheckIns = profile.totalCheckIns + 1;
  }

  const nextLongest = Math.max(profile.longestStreak, nextStreak);
  const nextRecentDates = Array.from(new Set([...profile.recentCheckInDates, today])).slice(-14);
  const nextTodayActivities =
    profile.todayActivitiesDate === today ? profile.todayActivities.slice(0, 3) : [];

  try {
    await updateDoc(doc(db, 'users', uid), {
      streakCount: nextStreak,
      longestStreak: nextLongest,
      totalCheckIns: nextTotalCheckIns,
      lastCheckInDate: today,
      recentCheckInDates: nextRecentDates,
      todayActivities: nextTodayActivities,
      todayActivitiesDate: today,
      dailyGratitudeNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordActivityCompletion(
  uid: string,
  profile: UserProfile,
  activityId: ActivityId,
): Promise<void> {
  const path = `users/${uid}`;
  const today = getDateKey();
  const yesterday = getYesterdayKey();

  const existingToday =
    profile.todayActivitiesDate === today ? profile.todayActivities : [];
  const nextTodayActivities = Array.from(new Set([...existingToday, activityId])).slice(0, 3);

  const alreadyCheckedInToday = profile.lastCheckInDate === today;
  const nextStreak = alreadyCheckedInToday
    ? profile.streakCount
    : profile.lastCheckInDate === yesterday
      ? profile.streakCount + 1
      : 1;
  const nextLongest = Math.max(profile.longestStreak, nextStreak);
  const nextTotalCheckIns = alreadyCheckedInToday
    ? profile.totalCheckIns
    : profile.totalCheckIns + 1;
  const nextRecentDates = Array.from(new Set([...profile.recentCheckInDates, today])).slice(-14);

  try {
    await updateDoc(doc(db, 'users', uid), {
      streakCount: nextStreak,
      longestStreak: nextLongest,
      totalCheckIns: nextTotalCheckIns,
      totalActivitiesCompleted: profile.totalActivitiesCompleted + 1,
      lastCheckInDate: today,
      recentCheckInDates: nextRecentDates,
      todayActivities: nextTodayActivities,
      todayActivitiesDate: today,
      dailyGratitudeNote: profile.dailyGratitudeNote || '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleRewardBookmark(
  uid: string,
  item: CuratedRewardItem,
  action: 'like' | 'bookmark',
  current?: UserBookmark,
): Promise<void> {
  const safeId = item.id.slice(0, 64);
  const path = `users/${uid}/bookmarks/${safeId}`;
  const nextLiked = action === 'like' ? !(current?.liked ?? false) : (current?.liked ?? false);
  const nextBookmarked =
    action === 'bookmark' ? !(current?.bookmarked ?? false) : (current?.bookmarked ?? false);

  try {
    const ref = doc(db, 'users', uid, 'bookmarks', safeId);
    if (!nextLiked && !nextBookmarked && current) {
      await deleteDoc(ref);
      return;
    }

    if (current) {
      await updateDoc(ref, {
        liked: nextLiked,
        bookmarked: nextBookmarked,
        title: item.title.slice(0, 200),
        kind: item.kind,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        itemId: safeId,
        kind: item.kind,
        title: item.title.slice(0, 200),
        liked: nextLiked,
        bookmarked: nextBookmarked,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensurePlaygroundProgress(uid: string): Promise<PlaygroundProgress> {
  const path = `users/${uid}/progress/playground`;
  try {
    const ref = doc(db, 'users', uid, 'progress', 'playground');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as PlaygroundProgress;
    }

    const initial = {
      userId: uid,
      arcadeBestScore: 0,
      asteroidsCleared: 0,
      languageXp: 0,
      masteredPhraseIds: [] as string[],
      completedSongIds: [] as string[],
      kindnessAllocated: 0,
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, initial);
    const created = await getDoc(ref);
    return created.data() as PlaygroundProgress;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveArcadeRun(
  uid: string,
  current: PlaygroundProgress | null,
  runScore: number,
  runCleared: number,
): Promise<void> {
  const path = `users/${uid}/progress/playground`;
  try {
    const base = current ?? (await ensurePlaygroundProgress(uid));
    const nextBest = Math.min(10000000, Math.max(base.arcadeBestScore, runScore));
    const nextCleared = Math.min(10000000, base.asteroidsCleared + Math.max(0, runCleared));

    await updateDoc(doc(db, 'users', uid, 'progress', 'playground'), {
      arcadeBestScore: nextBest,
      asteroidsCleared: nextCleared,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveLanguageMastery(
  uid: string,
  current: PlaygroundProgress | null,
  phraseId: string,
  xpEarned: number,
  completedSongId?: string,
): Promise<void> {
  const path = `users/${uid}/progress/playground`;
  const cleanId = phraseId.trim().slice(0, 40);
  try {
    const base = current ?? (await ensurePlaygroundProgress(uid));
    const nextIds = Array.from(new Set([...base.masteredPhraseIds, cleanId])).slice(0, 60);
    const nextXp = Math.min(10000000, base.languageXp + Math.max(0, xpEarned));
    const existingSongs = base.completedSongIds ?? [];
    const nextSongs = completedSongId
      ? Array.from(new Set([...existingSongs, completedSongId.trim().slice(0, 40)])).slice(0, 30)
      : existingSongs;

    await updateDoc(doc(db, 'users', uid, 'progress', 'playground'), {
      languageXp: nextXp,
      masteredPhraseIds: nextIds,
      completedSongIds: nextSongs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveKindnessTotal(
  uid: string,
  current: PlaygroundProgress | null,
  allocatedAmount: number,
): Promise<void> {
  const path = `users/${uid}/progress/playground`;
  try {
    const base = current ?? (await ensurePlaygroundProgress(uid));
    const nextTotal = Math.min(10000000, Math.max(base.kindnessAllocated, allocatedAmount));

    await updateDoc(doc(db, 'users', uid, 'progress', 'playground'), {
      kindnessAllocated: nextTotal,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Living Sunbeam Companion, Daily Quests, Badges & Daily Rituals
 */
export async function ensureCompanionState(uid: string): Promise<SunbeamCompanionState> {
  const path = `users/${uid}/companion/state`;
  try {
    const ref = doc(db, 'users', uid, 'companion', 'state');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as SunbeamCompanionState;
    }

    const base = createDefaultCompanionState(uid);
    await setDoc(ref, {
      ...base,
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(ref);
    return created.data() as SunbeamCompanionState;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCompanionIdentity(
  uid: string,
  current: SunbeamCompanionState | null,
  species: CompanionSpecies,
  name: string,
): Promise<void> {
  const path = `users/${uid}/companion/state`;
  assertCleanContent(name, 'companion name');
  const cleanName = name.trim().slice(0, 30) || 'Sunny';
  try {
    if (!current) await ensureCompanionState(uid);
    await updateDoc(doc(db, 'users', uid, 'companion', 'state'), {
      species,
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function careForCompanion(
  uid: string,
  current: SunbeamCompanionState | null,
  action: 'feed' | 'water' | 'pet',
): Promise<void> {
  const path = `users/${uid}/companion/state`;
  try {
    const base = current ?? (await ensureCompanionState(uid));
    const cost = action === 'pet' ? 0 : 1;
    if (base.sunDrops < cost) return;

    const gainedXp = action === 'pet' ? 6 : 15;
    const nextXp = Math.min(1000000, base.affectionXp + gainedXp);
    const nextLevel = Math.min(1000, Math.floor(nextXp / 40) + 1);

    await updateDoc(doc(db, 'users', uid, 'companion', 'state'), {
      sunDrops: Math.max(0, base.sunDrops - cost),
      affectionXp: nextXp,
      level: nextLevel,
      lastCareDate: getDateKey(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function equipCompanionAccessory(
  uid: string,
  current: SunbeamCompanionState | null,
  accessory: CompanionAccessory,
): Promise<void> {
  const path = `users/${uid}/companion/state`;
  try {
    if (!current) await ensureCompanionState(uid);
    await updateDoc(doc(db, 'users', uid, 'companion', 'state'), {
      equippedAccessory: accessory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface ProgressRewardPatch {
  questId?: 'bottle' | 'song' | 'riddle';
  seedsEarned?: number;
  sunDropsEarned?: number;
  badgeIds?: string[];
  lyricMysterySolved?: boolean;
  riddleSolved?: boolean;
}

export async function applyCompanionAndQuestReward(
  uid: string,
  current: SunbeamCompanionState | null,
  patch: ProgressRewardPatch,
): Promise<void> {
  const path = `users/${uid}/companion/state`;
  const today = getDateKey();
  try {
    const base = current ?? (await ensureCompanionState(uid));
    const existingQuests = base.questDateKey === today ? base.completedQuests : [];
    const nextQuests = patch.questId
      ? Array.from(new Set([...existingQuests, patch.questId])).slice(0, 5)
      : existingQuests;

    const extraBadgeIds = [...(patch.badgeIds ?? [])];
    if (nextQuests.length >= 3) {
      extraBadgeIds.push('seed_harvester');
    }

    const nextBadges = Array.from(
      new Set([...base.unlockedBadges, ...extraBadgeIds.map((b) => b.slice(0, 40))]),
    ).slice(0, 20);

    const nextLyric =
      base.ritualDateKey === today
        ? Boolean(base.lyricMysterySolved || patch.lyricMysterySolved)
        : Boolean(patch.lyricMysterySolved);
    const nextRiddle =
      base.ritualDateKey === today
        ? Boolean(base.riddleSolved || patch.riddleSolved)
        : Boolean(patch.riddleSolved);

    await updateDoc(doc(db, 'users', uid, 'companion', 'state'), {
      sunDrops: Math.min(1000000, base.sunDrops + Math.max(0, patch.sunDropsEarned ?? 0)),
      seedsXp: Math.min(1000000, base.seedsXp + Math.max(0, patch.seedsEarned ?? 0)),
      questDateKey: today,
      completedQuests: nextQuests,
      unlockedBadges: nextBadges,
      ritualDateKey: today,
      lyricMysterySolved: nextLyric,
      riddleSolved: nextRiddle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Time Capsule to Future Me
 */
export async function createTimeCapsule(
  uid: string,
  letter: string,
  unlockPeriod: CapsuleUnlockPeriod,
): Promise<void> {
  assertCleanContent(letter, 'time capsule letter');
  const capsuleId = `cap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/timeCapsules/${capsuleId}`;
  const cleanLetter = letter.trim().slice(0, 600);
  const days = unlockPeriod === '7d' ? 7 : unlockPeriod === '30d' ? 30 : 180;
  const unlockAtMs = Date.now() + days * 24 * 60 * 60 * 1000;

  try {
    await setDoc(doc(db, 'users', uid, 'timeCapsules', capsuleId), {
      id: capsuleId,
      userId: uid,
      letter: cleanLetter,
      unlockPeriod,
      unlockAtMs,
      opened: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function openTimeCapsule(uid: string, capsuleId: string): Promise<void> {
  const path = `users/${uid}/timeCapsules/${capsuleId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'timeCapsules', capsuleId), {
      opened: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTimeCapsule(uid: string, capsuleId: string): Promise<void> {
  const path = `users/${uid}/timeCapsules/${capsuleId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'timeCapsules', capsuleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Daily Global Poll ('Would You Rather: Cozy Edition')
 */
export async function castDailyPollVote(
  uid: string,
  dateKey: string,
  choice: 'a' | 'b',
  pollExists: boolean,
): Promise<void> {
  const path = `dailyPolls/${dateKey}`;
  try {
    const batch = writeBatch(db);
    const pollRef = doc(db, 'dailyPolls', dateKey);
    const voteRef = doc(db, 'dailyPolls', dateKey, 'votes', uid);

    batch.set(voteRef, {
      userId: uid,
      dateKey,
      choice,
      createdAt: serverTimestamp(),
    });

    if (pollExists) {
      batch.update(pollRef, {
        optionACount: increment(choice === 'a' ? 1 : 0),
        optionBCount: increment(choice === 'b' ? 1 : 0),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(pollRef, {
        dateKey,
        optionACount: choice === 'a' ? 1 : 0,
        optionBCount: choice === 'b' ? 1 : 0,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCozyCornerRoom(
  uid: string,
  weather: RoomWeather,
  items: RoomPlacedItem[],
  theme: CozyRoomTheme = 'attic_loft',
): Promise<void> {
  const path = `users/${uid}/rooms/cozyCorner`;
  const sanitizedItems = items.slice(0, 24).map((it) => ({
    id: it.id.slice(0, 64),
    kind: it.kind.slice(0, 30),
    x: Math.max(0, Math.min(1000, Math.round(it.x))),
    y: Math.max(0, Math.min(1000, Math.round(it.y))),
  }));

  try {
    const ref = doc(db, 'users', uid, 'rooms', 'cozyCorner');
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        weather,
        theme,
        items: sanitizedItems,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        weather,
        theme,
        items: sanitizedItems,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Kindness Bottles: Cast a bottle & wash a real previous bottle ashore
 */
export async function castKindnessBottle(
  user: User,
  profileName: string,
  message: string,
): Promise<KindnessBottle | null> {
  assertCleanContent(profileName, 'display name');
  assertCleanContent(message, 'Kindness Bottle');
  const cleanMessage = message.trim().slice(0, 200);
  const cleanAuthor = sanitizeDisplayName(profileName || user.displayName);
  const bottleId = `bottle_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `bottles/${bottleId}`;

  try {
    await setDoc(doc(db, 'bottles', bottleId), {
      id: bottleId,
      authorId: user.uid,
      authorName: cleanAuthor,
      message: cleanMessage,
      heartsCount: 0,
      reportedCount: 0,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const q = query(
      collection(db, 'bottles'),
      where('status', '==', 'active'),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    const pool = snap.docs.map((d) => d.data() as KindnessBottle);
    const fromOthers = pool.filter((b) => b.authorId !== user.uid && b.id !== bottleId);
    const candidates = fromOthers.length > 0 ? fromOthers : pool.filter((b) => b.id !== bottleId);

    if (candidates.length === 0) {
      return {
        id: bottleId,
        authorId: user.uid,
        authorName: cleanAuthor,
        message: cleanMessage,
        heartsCount: 0,
        reportedCount: 0,
        status: 'active',
      };
    }

    return candidates[Math.floor(Math.random() * candidates.length)];
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRandomShoreBottle(excludeUid?: string): Promise<KindnessBottle | null> {
  const path = 'bottles';
  try {
    const q = query(
      collection(db, 'bottles'),
      where('status', '==', 'active'),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    const pool = snap.docs.map((d) => d.data() as KindnessBottle);
    if (pool.length === 0) return null;
    const fromOthers = excludeUid ? pool.filter((b) => b.authorId !== excludeUid) : pool;
    const candidates = fromOthers.length > 0 ? fromOthers : pool;
    return candidates[Math.floor(Math.random() * candidates.length)];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function heartAndSaveBottle(
  uid: string,
  bottle: KindnessBottle,
  existingBookmark?: UserBookmark,
): Promise<void> {
  const path = `bottles/${bottle.id}`;
  try {
    await updateDoc(doc(db, 'bottles', bottle.id), {
      heartsCount: increment(1),
      updatedAt: serverTimestamp(),
    });

    await toggleRewardBookmark(
      uid,
      {
        id: bottle.id.slice(0, 64),
        kind: 'bottle',
        title: `${bottle.message} — ${bottle.authorName}`.slice(0, 200),
        subtitle: `Kindness Bottle · ${bottle.authorName}`,
      },
      'bookmark',
      existingBookmark,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reportBottle(bottle: KindnessBottle): Promise<void> {
  const path = `bottles/${bottle.id}`;
  const nextCount = bottle.reportedCount + 1;
  try {
    await updateDoc(doc(db, 'bottles', bottle.id), {
      reportedCount: nextCount,
      status: nextCount >= 3 ? 'hidden' : 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Daily Gratitude Wall
 */
export async function postGratitudeNote(
  user: User,
  profileName: string,
  message: string,
  colorTheme: NoteColorTheme,
): Promise<void> {
  assertCleanContent(profileName, 'display name');
  assertCleanContent(message, 'Gratitude Note');
  const cleanMessage = message.trim().slice(0, 220);
  const cleanAuthor = sanitizeDisplayName(profileName || user.displayName);
  const noteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `gratitudeNotes/${noteId}`;

  try {
    await setDoc(doc(db, 'gratitudeNotes', noteId), {
      id: noteId,
      dateKey: getDateKey(),
      authorId: user.uid,
      authorName: cleanAuthor,
      colorTheme,
      message: cleanMessage,
      reactHeart: 0,
      reactTea: 0,
      reactSun: 0,
      reportedCount: 0,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reactToGratitudeNote(
  noteId: string,
  reaction: 'reactHeart' | 'reactTea' | 'reactSun',
): Promise<void> {
  const path = `gratitudeNotes/${noteId}`;
  try {
    await updateDoc(doc(db, 'gratitudeNotes', noteId), {
      [reaction]: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reportGratitudeNote(note: GratitudeNote): Promise<void> {
  const path = `gratitudeNotes/${note.id}`;
  const nextCount = note.reportedCount + 1;
  try {
    await updateDoc(doc(db, 'gratitudeNotes', note.id), {
      reportedCount: nextCount,
      status: nextCount >= 3 ? 'hidden' : 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGratitudeNote(noteId: string): Promise<void> {
  const path = `gratitudeNotes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'gratitudeNotes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Live Cozy Café — Silent Co-Working Presence & Warm Gestures
 */
export type CafeGestureKind = 'mug' | 'spark' | 'wave';

export interface CafePetSnapshot {
  petSpecies?: SanctuarySpecies;
  petName?: string;
  petPrimaryColor?: string;
  petSecondaryColor?: string;
  petAccessory?: SanctuaryAccessory;
}

export interface CafePresence extends CafePetSnapshot {
  visitorId: string;
  displayName: string;
  avatarKind: CompanionSpecies;
  statusBadge: CafeStatusBadge;
  seatIndex: number;
  tableNumber?: number;
  lastSeenMs: number;
  updatedAt?: Timestamp;
}

export interface CafeGesture {
  id: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  gesture: CafeGestureKind;
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function upsertCafePresence(
  uid: string,
  displayName: string,
  avatarKind: CompanionSpecies,
  statusBadge: CafeStatusBadge,
  seatIndex: number,
  tableNumber = 1,
  petSnapshot?: CafePetSnapshot,
): Promise<void> {
  const path = `cafePresence/${uid}`;
  assertCleanContent(displayName, 'café display name');
  const cleanName = sanitizeDisplayName(displayName).slice(0, 40);
  const clampedSeat = Math.max(0, Math.min(11, Math.round(seatIndex)));
  const clampedTable = Math.max(1, Math.min(6, Math.round(tableNumber)));
  const optionalPetFields: Record<string, unknown> = {};
  if (petSnapshot?.petSpecies) optionalPetFields.petSpecies = petSnapshot.petSpecies;
  if (petSnapshot?.petName) optionalPetFields.petName = petSnapshot.petName.trim().slice(0, 30);
  if (petSnapshot?.petPrimaryColor && /^#[0-9a-fA-F]{6}$/.test(petSnapshot.petPrimaryColor)) {
    optionalPetFields.petPrimaryColor = petSnapshot.petPrimaryColor;
  }
  if (petSnapshot?.petSecondaryColor && /^#[0-9a-fA-F]{6}$/.test(petSnapshot.petSecondaryColor)) {
    optionalPetFields.petSecondaryColor = petSnapshot.petSecondaryColor;
  }
  if (petSnapshot?.petAccessory) optionalPetFields.petAccessory = petSnapshot.petAccessory;

  try {
    const ref = doc(db, 'cafePresence', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: cleanName,
        avatarKind,
        statusBadge,
        seatIndex: clampedSeat,
        tableNumber: clampedTable,
        ...optionalPetFields,
        lastSeenMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        visitorId: uid,
        displayName: cleanName,
        avatarKind,
        statusBadge,
        seatIndex: clampedSeat,
        tableNumber: clampedTable,
        ...optionalPetFields,
        lastSeenMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function leaveCafePresence(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'cafePresence', uid));
  } catch {
    // Best-effort cleanup on leave
  }
}

export async function sendCafeGesture(
  fromUserId: string,
  fromName: string,
  toUserId: string,
  gesture: CafeGestureKind,
): Promise<void> {
  const gestureId = `gest_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `cafeGestures/${gestureId}`;
  try {
    await setDoc(doc(db, 'cafeGestures', gestureId), {
      id: gestureId,
      fromUserId,
      fromName: sanitizeDisplayName(fromName).slice(0, 40),
      toUserId: toUserId.slice(0, 128),
      gesture,
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function consumeCafeGesture(gestureId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'cafeGestures', gestureId));
  } catch {
    // Ignore already consumed
  }
}

/**
 * Community Sunshine Forest — Shared Growth & Dedicated Sunflowers
 */
export type ForestFloraKind = 'sunflower' | 'tree' | 'mushroom';

export interface SunshineForestMeta {
  totalPlanted: number;
  updatedAt?: Timestamp;
}

export interface ForestPlanting {
  id: string;
  authorId: string;
  planterName: string;
  kind: ForestFloraKind;
  wish: string;
  featured?: boolean;
  x: number;
  y: number;
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function ensureSunshineForestMeta(): Promise<SunshineForestMeta> {
  const path = 'sunshineForest/meta';
  try {
    const ref = doc(db, 'sunshineForest', 'meta');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as SunshineForestMeta;
    }
    await setDoc(ref, {
      totalPlanted: FOREST_BASELINE_COUNT,
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(ref);
    return created.data() as SunshineForestMeta;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function plantInSunshineForest(
  authorId: string,
  planterName: string,
  kind: ForestFloraKind,
  wish: string,
  x: number,
  y: number,
): Promise<void> {
  assertCleanContent(planterName, 'planter name');
  assertCleanContent(wish, 'forest wish');
  const plantId = `plant_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `sunshineForest/meta/plantings/${plantId}`;
  const cleanName = sanitizeDisplayName(planterName).slice(0, 30);
  const cleanWish = wish.trim().slice(0, 50);
  const clampedX = Math.max(40, Math.min(960, Math.round(x)));
  const clampedY = Math.max(120, Math.min(420, Math.round(y)));

  try {
    await ensureSunshineForestMeta();
    const batch = writeBatch(db);
    const metaRef = doc(db, 'sunshineForest', 'meta');
    const plantRef = doc(db, 'sunshineForest', 'meta', 'plantings', plantId);

    batch.update(metaRef, {
      totalPlanted: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.set(plantRef, {
      id: plantId,
      authorId,
      planterName: cleanName,
      kind,
      wish: cleanWish,
      x: clampedX,
      y: clampedY,
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Admin Control Center Security & Moderation Operations
 * Restricted server-side via Firestore rules to verified ADMIN_EMAIL + PBKDF2 secondary passcode.
 */
export interface AdminSecurityConfig {
  passcodeHash: string;
  salt: string;
  updatedAt?: Timestamp;
}

export interface AdminUserRow {
  profile: UserProfile;
  sunDrops: number;
  seedsXp: number;
  companionName: string;
}

export interface AdminModerationFeed {
  bottles: KindnessBottle[];
  notes: GratitudeNote[];
  plantings: ForestPlanting[];
  billboardTiles: BillboardTile[];
  moodNotes: MoodMatchNote[];
  emberLetters: EmberArchiveLetter[];
  cafeTableNotes: CafeTableNote[];
  keyRooms: Array<{
    id: string;
    status: string;
    score: number;
    threshold: number;
    creatorLabel: string;
    creatorCountryName: string;
    challengerLabel: string;
    challengerCountryName: string;
    appealLine: string;
    reported: boolean;
    reportedCount: number;
    createdAtMs: number;
  }>;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function derivePasscodeHash(passcode: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(saltHex),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

export async function getAdminSecurityConfig(): Promise<AdminSecurityConfig | null> {
  const path = 'adminConfig/security';
  try {
    const snap = await getDoc(doc(db, 'adminConfig', 'security'));
    return snap.exists() ? (snap.data() as AdminSecurityConfig) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function setAdminPasscode(passcode: string): Promise<AdminSecurityConfig> {
  const trimmed = passcode.trim();
  if (trimmed.length < 6) {
    throw new Error('Choose a secondary passcode with at least 6 characters.');
  }
  const saltBytes = new Uint8Array(16);
  window.crypto.getRandomValues(saltBytes);
  const salt = bytesToHex(saltBytes);
  const passcodeHash = await derivePasscodeHash(trimmed, salt);

  const path = 'adminConfig/security';
  try {
    await setDoc(doc(db, 'adminConfig', 'security'), {
      passcodeHash,
      salt,
      updatedAt: serverTimestamp(),
    });
    return { passcodeHash, salt };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function verifyAdminPasscode(
  passcode: string,
  config: AdminSecurityConfig,
): Promise<boolean> {
  const candidate = await derivePasscodeHash(passcode.trim(), config.salt);
  return candidate === config.passcodeHash;
}

export async function adminFetchRegisteredUsers(): Promise<AdminUserRow[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    const profiles = snap.docs.map((d) => d.data() as UserProfile);
    const rows = await Promise.all(
      profiles.map(async (p) => {
        try {
          const compSnap = await getDoc(doc(db, 'users', p.uid, 'companion', 'state'));
          const comp = compSnap.exists() ? (compSnap.data() as SunbeamCompanionState) : null;
          return {
            profile: p,
            sunDrops: comp?.sunDrops ?? 0,
            seedsXp: comp?.seedsXp ?? 0,
            companionName: comp?.name ?? 'Sunny',
          };
        } catch {
          return {
            profile: p,
            sunDrops: 0,
            seedsXp: 0,
            companionName: 'Sunny',
          };
        }
      }),
    );
    return rows.sort((a, b) => {
      const ams = a.profile.createdAt?.toMillis() ?? 0;
      const bms = b.profile.createdAt?.toMillis() ?? 0;
      return bms - ams;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminDeleteUserAndWipeContent(targetUid: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    // 1. Delete user subcollections & singleton docs
    const bookmarksSnap = await getDocs(collection(db, 'users', targetUid, 'bookmarks'));
    for (const d of bookmarksSnap.docs) await deleteDoc(d.ref);

    const capsulesSnap = await getDocs(collection(db, 'users', targetUid, 'timeCapsules'));
    for (const d of capsulesSnap.docs) await deleteDoc(d.ref);

    const savedSongsSnap = await getDocs(collection(db, 'users', targetUid, 'savedSongs'));
    for (const d of savedSongsSnap.docs) await deleteDoc(d.ref);

    const jukeboxSnap = await getDocs(collection(db, 'users', targetUid, 'jukebox'));
    for (const d of jukeboxSnap.docs) await deleteDoc(d.ref);

    const studyItemsSnap = await getDocs(collection(db, 'users', targetUid, 'studyItems'));
    for (const d of studyItemsSnap.docs) await deleteDoc(d.ref);

    await Promise.all([
      deleteDoc(doc(db, 'users', targetUid, 'progress', 'playground')).catch(() => undefined),
      deleteDoc(doc(db, 'users', targetUid, 'companion', 'state')).catch(() => undefined),
      deleteDoc(doc(db, 'users', targetUid, 'rooms', 'cozyCorner')).catch(() => undefined),
      deleteDoc(doc(db, 'users', targetUid, 'sanctuary', 'studio')).catch(() => undefined),
      deleteDoc(doc(db, 'users', targetUid, 'study', 'goals')).catch(() => undefined),
      deleteDoc(doc(db, 'referrals', targetUid)).catch(() => undefined),
    ]);

    // 2. Delete user-authored public content across bottles, gratitudeNotes, forest, cafe
    const bottlesSnap = await getDocs(
      query(collection(db, 'bottles'), where('authorId', '==', targetUid)),
    );
    for (const d of bottlesSnap.docs) await deleteDoc(d.ref);

    const notesSnap = await getDocs(
      query(collection(db, 'gratitudeNotes'), where('authorId', '==', targetUid)),
    );
    for (const d of notesSnap.docs) await deleteDoc(d.ref);

    const forestSnap = await getDocs(
      query(
        collection(db, 'sunshineForest', 'meta', 'plantings'),
        where('authorId', '==', targetUid),
      ),
    );
    for (const d of forestSnap.docs) await deleteDoc(d.ref);

    const cafeGesturesSnap = await getDocs(
      query(collection(db, 'cafeGestures'), where('toUserId', '==', targetUid)),
    );
    for (const d of cafeGesturesSnap.docs) await deleteDoc(d.ref);

    const referralNudgesSnap = await getDocs(
      query(collection(db, 'referralNudges'), where('toUserId', '==', targetUid)),
    );
    for (const d of referralNudgesSnap.docs) await deleteDoc(d.ref);

    const billboardSnap = await getDocs(
      query(collection(db, 'billboardTiles'), where('authorId', '==', targetUid)),
    );
    for (const d of billboardSnap.docs) await deleteDoc(d.ref);

    const moodNotesSnap = await getDocs(
      query(collection(db, 'moodNotes'), where('authorId', '==', targetUid)),
    );
    for (const d of moodNotesSnap.docs) await deleteDoc(d.ref);

    const ecoElementsSnap = await getDocs(
      query(collection(db, 'ecosystems', getMonthKey(), 'elements'), where('authorId', '==', targetUid)),
    );
    for (const d of ecoElementsSnap.docs) await deleteDoc(d.ref);

    await deleteDoc(doc(db, 'cafePresence', targetUid)).catch(() => undefined);
    await deleteDoc(doc(db, 'sharedRooms', targetUid)).catch(() => undefined);
    await deleteDoc(doc(db, 'parkPlaydates', targetUid)).catch(() => undefined);

    const cafeNotesSnap = await getDocs(
      query(collection(db, 'cafeTableNotes'), where('authorId', '==', targetUid)),
    );
    for (const d of cafeNotesSnap.docs) await deleteDoc(d.ref);

    // 3. Delete profile root document
    await deleteDoc(doc(db, 'users', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminFetchModerationFeed(): Promise<AdminModerationFeed> {
  try {
    const [
      bottlesSnap,
      notesSnap,
      forestSnap,
      billboardSnap,
      moodSnap,
      emberSnap,
      cafeNotesSnap,
      keyRoomsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'bottles'), orderBy('createdAt', 'desc'), limit(60))),
      getDocs(query(collection(db, 'gratitudeNotes'), orderBy('createdAt', 'desc'), limit(60))),
      getDocs(
        query(
          collection(db, 'sunshineForest', 'meta', 'plantings'),
          orderBy('createdAtMs', 'desc'),
          limit(60),
        ),
      ),
      getDocs(query(collection(db, 'billboardTiles'), orderBy('createdAtMs', 'desc'), limit(80))),
      getDocs(query(collection(db, 'moodNotes'), orderBy('createdAtMs', 'desc'), limit(60))),
      getDocs(query(collection(db, 'emberLetters'), orderBy('createdAtMs', 'desc'), limit(60))),
      getDocs(query(collection(db, 'cafeTableNotes'), orderBy('createdAtMs', 'desc'), limit(60))).catch(
        () => ({ docs: [] }),
      ),
      getDocs(query(collection(db, 'keyRooms'), orderBy('createdAtMs', 'desc'), limit(60))).catch(
        () => ({ docs: [] }),
      ),
    ]);
    return {
      bottles: bottlesSnap.docs.map((d) => d.data() as KindnessBottle),
      notes: notesSnap.docs.map((d) => d.data() as GratitudeNote),
      plantings: forestSnap.docs.map((d) => d.data() as ForestPlanting),
      billboardTiles: billboardSnap.docs.map((d) => d.data() as BillboardTile),
      moodNotes: moodSnap.docs.map((d) => d.data() as MoodMatchNote),
      emberLetters: emberSnap.docs.map((d) => d.data() as EmberArchiveLetter),
      cafeTableNotes: cafeNotesSnap.docs.map((d) => d.data() as CafeTableNote),
      keyRooms: keyRoomsSnap.docs.map((d) => d.data() as AdminModerationFeed['keyRooms'][number]),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'moderationFeed');
  }
}

export async function adminApproveBillboardTile(
  tileId: string,
  approve: boolean,
): Promise<void> {
  const path = `billboardTiles/${tileId}`;
  try {
    await updateDoc(doc(db, 'billboardTiles', tileId), {
      pendingApproval: false,
      status: approve ? 'active' : 'hidden',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminToggleFeaturedPost(
  collectionKind: 'bottle' | 'note' | 'forest',
  id: string,
  nextFeatured: boolean,
): Promise<void> {
  const path =
    collectionKind === 'bottle'
      ? `bottles/${id}`
      : collectionKind === 'note'
        ? `gratitudeNotes/${id}`
        : `sunshineForest/meta/plantings/${id}`;
  try {
    if (collectionKind === 'bottle') {
      await updateDoc(doc(db, 'bottles', id), {
        featured: nextFeatured,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    if (collectionKind === 'note') {
      await updateDoc(doc(db, 'gratitudeNotes', id), {
        featured: nextFeatured,
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await updateDoc(doc(db, 'sunshineForest', 'meta', 'plantings', id), {
      featured: nextFeatured,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminRestoreHiddenPost(
  collectionKind: 'bottle' | 'note',
  id: string,
): Promise<void> {
  const col = collectionKind === 'bottle' ? 'bottles' : 'gratitudeNotes';
  const path = `${col}/${id}`;
  try {
    await updateDoc(doc(db, col, id), {
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteModeratedPost(
  collectionKind:
    | 'bottle'
    | 'note'
    | 'forest'
    | 'billboard'
    | 'mood'
    | 'ember'
    | 'cafe_note'
    | 'key_room',
  id: string,
): Promise<void> {
  const path =
    collectionKind === 'bottle'
      ? `bottles/${id}`
      : collectionKind === 'note'
        ? `gratitudeNotes/${id}`
        : collectionKind === 'forest'
          ? `sunshineForest/meta/plantings/${id}`
          : collectionKind === 'billboard'
            ? `billboardTiles/${id}`
            : collectionKind === 'mood'
              ? `moodNotes/${id}`
              : collectionKind === 'cafe_note'
                ? `cafeTableNotes/${id}`
                : collectionKind === 'key_room'
                  ? `keyRooms/${id}`
                  : `emberLetters/${id}`;
  try {
    if (collectionKind === 'bottle') {
      await deleteDoc(doc(db, 'bottles', id));
      return;
    }
    if (collectionKind === 'note') {
      await deleteDoc(doc(db, 'gratitudeNotes', id));
      return;
    }
    if (collectionKind === 'billboard') {
      await deleteDoc(doc(db, 'billboardTiles', id));
      return;
    }
    if (collectionKind === 'mood') {
      await deleteDoc(doc(db, 'moodNotes', id));
      return;
    }
    if (collectionKind === 'ember') {
      await deleteDoc(doc(db, 'emberLetters', id));
      return;
    }
    if (collectionKind === 'cafe_note') {
      await deleteDoc(doc(db, 'cafeTableNotes', id));
      return;
    }
    if (collectionKind === 'key_room') {
      await deleteDoc(doc(db, 'keyRooms', id));
      return;
    }
    await deleteDoc(doc(db, 'sunshineForest', 'meta', 'plantings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =====================================================================
// Wave 1: Live Global Mascot Stage (globalState/mascotStage)
// =====================================================================

export interface GlobalMascotStage {
  species: GlobalMascotSpecies;
  coatColor: GlobalMascotCoat;
  environment: GlobalMascotEnv;
  actionState: GlobalMascotAction;
  supporterName: string;
  tipTier: 2 | 5;
  transformationsCount: number;
  updatedAt?: Timestamp;
}

export const DEFAULT_GLOBAL_MASCOT_STAGE: GlobalMascotStage = {
  species: 'flamingo',
  coatColor: 'rose_pink',
  environment: 'milky_way',
  actionState: 'space_glide',
  supporterName: 'Sunbeam Keeper',
  tipTier: 5,
  transformationsCount: 14,
};

export function subscribeGlobalMascotStage(
  onUpdate: (stage: GlobalMascotStage) => void,
): Unsubscribe {
  const ref = doc(db, 'globalState', 'mascotStage');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as GlobalMascotStage);
      } else {
        onUpdate(DEFAULT_GLOBAL_MASCOT_STAGE);
      }
    },
    () => {
      onUpdate(DEFAULT_GLOBAL_MASCOT_STAGE);
    },
  );
}

export async function applyGlobalMascotTransformation(
  patch: {
    species: GlobalMascotSpecies;
    coatColor: GlobalMascotCoat;
    environment: GlobalMascotEnv;
    actionState: GlobalMascotAction;
    supporterName: string;
    tipTier: 2 | 5;
  },
  currentCount: number,
): Promise<void> {
  const path = 'globalState/mascotStage';
  assertCleanContent(patch.supporterName, 'supporter name');
  const cleanName = sanitizeDisplayName(patch.supporterName).slice(0, 40);
  const nextCount = Math.max(1, Math.min(10000000, currentCount + 1));

  try {
    const ref = doc(db, 'globalState', 'mascotStage');
    const existingSnap = await getDoc(ref);
    const payload = {
      species: patch.species,
      coatColor: patch.coatColor,
      environment: patch.environment,
      actionState: patch.actionState,
      supporterName: cleanName,
      tipTier: patch.tipTier,
      transformationsCount: existingSnap.exists()
        ? Math.max(nextCount, ((existingSnap.data() as GlobalMascotStage).transformationsCount ?? 0) + 1)
        : nextCount,
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =====================================================================
// Wave 1: Personal Sanctuary Animal Studio & 30-Day Evolution
// =====================================================================

export interface SanctuaryStudioState {
  userId: string;
  species: SanctuarySpecies;
  petName: string;
  primaryColor: string;
  secondaryColor: string;
  pattern: SanctuaryPattern;
  accessory: SanctuaryAccessory;
  unlockedCosmicColors: string[];
  bondingDays: number;
  lastBondDate: string;
  careHistoryDates: string[];
  completedRitualsToday: SanctuaryRitualId[];
  ritualDateKey: string;
  flamingoWins: number;
  flamingoBestScore: number;
  starShards: number;
  beakGradient: SanctuaryBeakGradient;
  unlockedSpecies: SanctuarySpecies[];
  unlockedPalettes: string[];
  unlockedPatterns: SanctuaryPattern[];
  unlockedAccessories: SanctuaryAccessory[];
  unlockedBeakGradients: SanctuaryBeakGradient[];
  supporterPerkUnlocked: boolean;
  supporterAuraEnabled: boolean;
  updatedAt?: Timestamp;
}

export function createDefaultSanctuaryState(userId = 'guest'): SanctuaryStudioState {
  const today = getDateKey();
  return {
    userId,
    species: 'flamingo',
    petName: 'Pippa',
    primaryColor: '#F08B98',
    secondaryColor: '#FADCE0',
    pattern: 'solid',
    accessory: 'flower_crown',
    unlockedCosmicColors: [],
    bondingDays: 1,
    lastBondDate: '',
    careHistoryDates: [],
    completedRitualsToday: [],
    ritualDateKey: today,
    flamingoWins: 0,
    flamingoBestScore: 0,
    starShards: 0,
    beakGradient: 'sunset_classic',
    unlockedSpecies: ['flamingo'],
    unlockedPalettes: ['#f08b98', '#f3ebdd'],
    unlockedPatterns: ['solid'],
    unlockedAccessories: ['none', 'flower_crown'],
    unlockedBeakGradients: ['sunset_classic'],
    supporterPerkUnlocked: false,
    supporterAuraEnabled: false,
  };
}

function sanitizeHexColor(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback;
}

export function migrateSanctuaryStudioFields(
  raw: Partial<SanctuaryStudioState>,
  userIdFallback = 'guest',
): SanctuaryStudioState {
  const base = createDefaultSanctuaryState(raw.userId || userIdFallback);
  const species = (raw.species || base.species) as SanctuarySpecies;
  const primaryColor = sanitizeHexColor(raw.primaryColor || base.primaryColor, base.primaryColor);
  const secondaryColor = sanitizeHexColor(
    raw.secondaryColor || base.secondaryColor,
    base.secondaryColor,
  );
  const pattern = (raw.pattern || base.pattern) as SanctuaryPattern;
  const accessory = (raw.accessory || base.accessory) as SanctuaryAccessory;
  const beakGradient = (raw.beakGradient || base.beakGradient) as SanctuaryBeakGradient;
  const unlockedCosmic = Array.isArray(raw.unlockedCosmicColors)
    ? raw.unlockedCosmicColors.slice(0, 8)
    : [];

  // Preserve starter free items AND any already-equipped or cosmic-unlocked items on migration
  const starterSpecies: SanctuarySpecies = species === 'cat' ? 'cat' : 'flamingo';
  const unlockedSpecies = Array.from(
    new Set<SanctuarySpecies>([
      'flamingo',
      starterSpecies,
      species,
      ...(Array.isArray(raw.unlockedSpecies) ? raw.unlockedSpecies : []),
    ]),
  ).slice(0, 16);

  const cosmicHexes = unlockedCosmic
    .map((id) => COSMIC_RARE_PALETTES.find((c) => c.id === id)?.primaryHex?.toLowerCase())
    .filter((v): v is string => Boolean(v));

  const unlockedPalettes = Array.from(
    new Set<string>([
      ...STARTER_COLOR_HEXES.slice(0, 2).map((h) => h.toLowerCase()),
      primaryColor.toLowerCase(),
      ...cosmicHexes,
      ...(Array.isArray(raw.unlockedPalettes)
        ? raw.unlockedPalettes
            .filter((p): p is string => typeof p === 'string' && /^#[0-9a-fA-F]{6}$/.test(p))
            .map((p) => p.toLowerCase())
        : []),
    ]),
  ).slice(0, 30);

  const unlockedPatterns = Array.from(
    new Set<SanctuaryPattern>([
      'solid',
      pattern,
      ...(Array.isArray(raw.unlockedPatterns) ? raw.unlockedPatterns : []),
    ]),
  ).slice(0, 10);

  const unlockedAccessories = Array.from(
    new Set<SanctuaryAccessory>([
      'none',
      'flower_crown',
      accessory,
      ...(Array.isArray(raw.unlockedAccessories) ? raw.unlockedAccessories : []),
    ]),
  ).slice(0, 12);

  const unlockedBeakGradients = Array.from(
    new Set<SanctuaryBeakGradient>([
      'sunset_classic',
      beakGradient,
      ...(Array.isArray(raw.unlockedBeakGradients) ? raw.unlockedBeakGradients : []),
    ]),
  ).slice(0, 8);

  return {
    ...base,
    ...raw,
    userId: raw.userId || userIdFallback,
    species,
    petName: (raw.petName || base.petName).trim().slice(0, 30) || base.petName,
    primaryColor,
    secondaryColor,
    pattern,
    accessory,
    beakGradient,
    unlockedCosmicColors: unlockedCosmic,
    bondingDays:
      typeof raw.bondingDays === 'number' && Number.isFinite(raw.bondingDays)
        ? Math.max(1, Math.min(3650, Math.round(raw.bondingDays)))
        : base.bondingDays,
    lastBondDate: typeof raw.lastBondDate === 'string' ? raw.lastBondDate : '',
    careHistoryDates: Array.isArray(raw.careHistoryDates) ? raw.careHistoryDates.slice(-30) : [],
    completedRitualsToday: Array.isArray(raw.completedRitualsToday)
      ? raw.completedRitualsToday.slice(0, 3)
      : [],
    ritualDateKey: typeof raw.ritualDateKey === 'string' ? raw.ritualDateKey : base.ritualDateKey,
    flamingoWins:
      typeof raw.flamingoWins === 'number' && Number.isFinite(raw.flamingoWins)
        ? Math.max(0, Math.round(raw.flamingoWins))
        : 0,
    flamingoBestScore:
      typeof raw.flamingoBestScore === 'number' && Number.isFinite(raw.flamingoBestScore)
        ? Math.max(0, Math.round(raw.flamingoBestScore))
        : 0,
    starShards:
      typeof raw.starShards === 'number' && Number.isFinite(raw.starShards)
        ? Math.max(0, Math.min(1000000, Math.round(raw.starShards)))
        : 0,
    unlockedSpecies,
    unlockedPalettes,
    unlockedPatterns,
    unlockedAccessories,
    unlockedBeakGradients,
    supporterPerkUnlocked: Boolean(raw.supporterPerkUnlocked),
    supporterAuraEnabled: Boolean(raw.supporterAuraEnabled),
  };
}

export async function ensureSanctuaryStudioState(uid: string): Promise<SanctuaryStudioState> {
  const path = `users/${uid}/sanctuary/studio`;
  try {
    const ref = doc(db, 'users', uid, 'sanctuary', 'studio');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return migrateSanctuaryStudioFields(snap.data() as Partial<SanctuaryStudioState>, uid);
    }
    const base = createDefaultSanctuaryState(uid);
    await setDoc(ref, {
      ...base,
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(ref);
    return migrateSanctuaryStudioFields(created.data() as Partial<SanctuaryStudioState>, uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSanctuaryCustomization(
  uid: string,
  current: SanctuaryStudioState | null,
  patch: Partial<
    Pick<
      SanctuaryStudioState,
      | 'species'
      | 'petName'
      | 'primaryColor'
      | 'secondaryColor'
      | 'pattern'
      | 'accessory'
      | 'beakGradient'
      | 'supporterPerkUnlocked'
      | 'supporterAuraEnabled'
    >
  >,
): Promise<void> {
  const path = `users/${uid}/sanctuary/studio`;
  if (patch.petName !== undefined) {
    assertCleanContent(patch.petName, 'pet name');
  }
  try {
    const base = migrateSanctuaryStudioFields(
      current ?? (await ensureSanctuaryStudioState(uid)),
      uid,
    );
    const nextName =
      patch.petName !== undefined ? patch.petName.trim().slice(0, 30) || 'Pippa' : base.petName;
    await updateDoc(doc(db, 'users', uid, 'sanctuary', 'studio'), {
      species: patch.species ?? base.species,
      petName: nextName,
      primaryColor: sanitizeHexColor(patch.primaryColor ?? base.primaryColor, '#F08B98'),
      secondaryColor: sanitizeHexColor(patch.secondaryColor ?? base.secondaryColor, '#FADCE0'),
      pattern: patch.pattern ?? base.pattern,
      accessory: patch.accessory ?? base.accessory,
      beakGradient: patch.beakGradient ?? base.beakGradient,
      unlockedSpecies: base.unlockedSpecies,
      unlockedPalettes: base.unlockedPalettes,
      unlockedPatterns: base.unlockedPatterns,
      unlockedAccessories: base.unlockedAccessories,
      unlockedBeakGradients: base.unlockedBeakGradients,
      starShards: base.starShards,
      supporterPerkUnlocked: patch.supporterPerkUnlocked ?? base.supporterPerkUnlocked,
      supporterAuraEnabled: patch.supporterAuraEnabled ?? base.supporterAuraEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export type CosmeticUnlockCategory =
  | 'species'
  | 'palette'
  | 'cosmic_palette'
  | 'pattern'
  | 'accessory'
  | 'beak_gradient';

export async function unlockSanctuaryCosmetic(
  uid: string,
  currentStudio: SanctuaryStudioState | null,
  currentCompanion: SunbeamCompanionState | null,
  payload: {
    category: CosmeticUnlockCategory;
    itemId: string;
    sunDropsCost: number;
    starShardsCost: number;
    equipPatch?: Partial<
      Pick<
        SanctuaryStudioState,
        'species' | 'primaryColor' | 'secondaryColor' | 'pattern' | 'accessory' | 'beakGradient'
      >
    >;
  },
): Promise<void> {
  const studioBase = migrateSanctuaryStudioFields(
    currentStudio ?? (await ensureSanctuaryStudioState(uid)),
    uid,
  );
  const compBase = currentCompanion ?? (await ensureCompanionState(uid));
  const dropCost = Math.max(0, Math.round(payload.sunDropsCost));
  const shardCost = Math.max(0, Math.round(payload.starShardsCost));

  if (compBase.sunDrops < dropCost || studioBase.starShards < shardCost) {
    throw new Error('Not enough Sun Drops or Star Shards to unlock this item.');
  }

  const nextUnlockedSpecies = [...studioBase.unlockedSpecies];
  const nextUnlockedPalettes = [...studioBase.unlockedPalettes];
  const nextUnlockedCosmic = [...studioBase.unlockedCosmicColors];
  const nextUnlockedPatterns = [...studioBase.unlockedPatterns];
  const nextUnlockedAccessories = [...studioBase.unlockedAccessories];
  const nextUnlockedBeaks = [...studioBase.unlockedBeakGradients];

  if (payload.category === 'species' && !nextUnlockedSpecies.includes(payload.itemId as SanctuarySpecies)) {
    nextUnlockedSpecies.push(payload.itemId as SanctuarySpecies);
  } else if (payload.category === 'palette') {
    const hex = payload.itemId.toLowerCase();
    if (!nextUnlockedPalettes.includes(hex)) nextUnlockedPalettes.push(hex);
  } else if (payload.category === 'cosmic_palette') {
    const cosmic = COSMIC_RARE_PALETTES.find((c) => c.id === payload.itemId);
    if (cosmic) {
      if (!nextUnlockedCosmic.includes(cosmic.id)) nextUnlockedCosmic.push(cosmic.id);
      const hex = cosmic.primaryHex.toLowerCase();
      if (!nextUnlockedPalettes.includes(hex)) nextUnlockedPalettes.push(hex);
    }
  } else if (payload.category === 'pattern' && !nextUnlockedPatterns.includes(payload.itemId as SanctuaryPattern)) {
    nextUnlockedPatterns.push(payload.itemId as SanctuaryPattern);
  } else if (payload.category === 'accessory' && !nextUnlockedAccessories.includes(payload.itemId as SanctuaryAccessory)) {
    nextUnlockedAccessories.push(payload.itemId as SanctuaryAccessory);
  } else if (
    payload.category === 'beak_gradient' &&
    !nextUnlockedBeaks.includes(payload.itemId as SanctuaryBeakGradient)
  ) {
    nextUnlockedBeaks.push(payload.itemId as SanctuaryBeakGradient);
  }

  const nextShards = Math.max(0, studioBase.starShards - shardCost);
  const nextDrops = Math.max(0, compBase.sunDrops - dropCost);

  try {
    if (dropCost > 0) {
      await updateDoc(doc(db, 'users', uid, 'companion', 'state'), {
        sunDrops: nextDrops,
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'users', uid, 'sanctuary', 'studio'), {
      starShards: nextShards,
      species: payload.equipPatch?.species ?? studioBase.species,
      primaryColor: sanitizeHexColor(
        payload.equipPatch?.primaryColor ?? studioBase.primaryColor,
        studioBase.primaryColor,
      ),
      secondaryColor: sanitizeHexColor(
        payload.equipPatch?.secondaryColor ?? studioBase.secondaryColor,
        studioBase.secondaryColor,
      ),
      pattern: payload.equipPatch?.pattern ?? studioBase.pattern,
      accessory: payload.equipPatch?.accessory ?? studioBase.accessory,
      beakGradient: payload.equipPatch?.beakGradient ?? studioBase.beakGradient,
      unlockedCosmicColors: nextUnlockedCosmic.slice(0, 8),
      unlockedSpecies: nextUnlockedSpecies.slice(0, 16),
      unlockedPalettes: nextUnlockedPalettes.slice(0, 30),
      unlockedPatterns: nextUnlockedPatterns.slice(0, 10),
      unlockedAccessories: nextUnlockedAccessories.slice(0, 12),
      unlockedBeakGradients: nextUnlockedBeaks.slice(0, 8),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/sanctuary/studio`);
  }
}

export async function addStarShardsToStudio(
  uid: string,
  currentStudio: SanctuaryStudioState | null,
  shardsEarned: number,
): Promise<void> {
  const delta = Math.max(0, Math.round(shardsEarned));
  if (delta <= 0) return;
  const path = `users/${uid}/sanctuary/studio`;
  try {
    const base = migrateSanctuaryStudioFields(
      currentStudio ?? (await ensureSanctuaryStudioState(uid)),
      uid,
    );
    await updateDoc(doc(db, 'users', uid, 'sanctuary', 'studio'), {
      starShards: Math.min(1000000, base.starShards + delta),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeSanctuaryRitual(
  uid: string,
  current: SanctuaryStudioState | null,
  ritualId: SanctuaryRitualId,
): Promise<void> {
  const path = `users/${uid}/sanctuary/studio`;
  const today = getDateKey();
  try {
    const base = current ?? (await ensureSanctuaryStudioState(uid));
    const priorRituals = base.ritualDateKey === today ? base.completedRitualsToday : [];
    const nextRituals = Array.from(new Set([...priorRituals, ritualId])).slice(0, 3);
    const alreadyBondedToday = base.lastBondDate === today;
    const nextBondingDays = alreadyBondedToday
      ? Math.max(1, base.bondingDays)
      : Math.min(3650, (base.bondingDays ?? 0) + 1);
    const nextHistory = Array.from(new Set([...base.careHistoryDates, today])).slice(-30);

    await updateDoc(doc(db, 'users', uid, 'sanctuary', 'studio'), {
      completedRitualsToday: nextRituals,
      ritualDateKey: today,
      bondingDays: nextBondingDays,
      lastBondDate: today,
      careHistoryDates: nextHistory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordFlamingoVictory(
  uid: string,
  current: SanctuaryStudioState | null,
  score: number,
  unlockedColorId: string | null,
  starShardsEarned = 0,
): Promise<void> {
  const path = `users/${uid}/sanctuary/studio`;
  try {
    const base = migrateSanctuaryStudioFields(
      current ?? (await ensureSanctuaryStudioState(uid)),
      uid,
    );
    const cosmicMatch = unlockedColorId
      ? COSMIC_RARE_PALETTES.find((c) => c.id === unlockedColorId)
      : undefined;
    const nextColors = unlockedColorId
      ? Array.from(new Set([...base.unlockedCosmicColors, unlockedColorId.slice(0, 30)])).slice(
          0,
          8,
        )
      : base.unlockedCosmicColors;
    const nextPalettes = cosmicMatch
      ? Array.from(new Set([...base.unlockedPalettes, cosmicMatch.primaryHex.toLowerCase()])).slice(0, 30)
      : base.unlockedPalettes;

    await updateDoc(doc(db, 'users', uid, 'sanctuary', 'studio'), {
      flamingoWins: Math.min(1000000, (base.flamingoWins ?? 0) + 1),
      flamingoBestScore: Math.min(10000000, Math.max(base.flamingoBestScore ?? 0, score)),
      unlockedCosmicColors: nextColors,
      unlockedPalettes: nextPalettes,
      starShards: Math.min(1000000, base.starShards + Math.max(0, Math.round(starShardsEarned))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =====================================================================
// Wave 2: Saved Language Songs, Retro Jukebox, Study Room & Referrals
// =====================================================================

export interface SavedSongProgress {
  userId: string;
  songId: string;
  title: string;
  artist: string;
  language: string;
  youtubeId: string;
  isCustom: boolean;
  customLines: string[];
  masteredLineIds: string[];
  isCompleted: boolean;
  updatedAt?: Timestamp;
}

export function sanitizeFirestoreId(raw: string, fallback = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function saveLanguageSongLock(
  uid: string,
  payload: {
    songId: string;
    title: string;
    artist: string;
    language: string;
    youtubeId: string;
    isCustom: boolean;
    customLines: string[];
    masteredLineIds: string[];
    isCompleted: boolean;
  },
): Promise<void> {
  const safeSongId = sanitizeFirestoreId(payload.songId, `song_${Date.now()}`);
  const path = `users/${uid}/savedSongs/${safeSongId}`;
  assertCleanContent(payload.title, 'song title');

  const cleanCustomLines = payload.customLines
    .map((line) => line.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 12);
  const cleanMastered = Array.from(
    new Set(payload.masteredLineIds.map((id) => id.trim().slice(0, 40)).filter(Boolean)),
  ).slice(0, 20);
  const cleanYt = payload.youtubeId.trim().slice(0, 20) || '1nA6f6vDxtg';

  try {
    const ref = doc(db, 'users', uid, 'savedSongs', safeSongId);
    const existing = await getDoc(ref);
    const docFields = {
      title: (payload.title.trim() || 'Saved Song').slice(0, 100),
      artist: (payload.artist.trim() || 'Sunbeam Artist').slice(0, 80),
      language: (payload.language.trim() || 'Custom').slice(0, 40),
      youtubeId: cleanYt.length >= 5 ? cleanYt : '1nA6f6vDxtg',
      isCustom: Boolean(payload.isCustom),
      customLines: cleanCustomLines,
      masteredLineIds: cleanMastered,
      isCompleted: Boolean(payload.isCompleted),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, docFields);
    } else {
      await setDoc(ref, {
        userId: uid,
        songId: safeSongId,
        ...docFields,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSavedSong(uid: string, songId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(songId);
  const path = `users/${uid}/savedSongs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedSongs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SavedJukeboxTrack {
  userId: string;
  trackId: string;
  title: string;
  artist: string;
  year: string;
  youtubeId: string;
  story: string;
  savedAtMs: number;
  createdAt?: Timestamp;
}

export async function saveJukeboxClassic(
  uid: string,
  track: {
    trackId: string;
    title: string;
    artist: string;
    year: string;
    youtubeId: string;
    story: string;
  },
): Promise<void> {
  const safeId = sanitizeFirestoreId(track.trackId, `vinyl_${Date.now()}`);
  const path = `users/${uid}/jukebox/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'jukebox', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    await setDoc(ref, {
      userId: uid,
      trackId: safeId,
      title: track.title.trim().slice(0, 100),
      artist: track.artist.trim().slice(0, 80),
      year: track.year.trim().slice(0, 16) || 'Classic',
      youtubeId: track.youtubeId.trim().slice(0, 20),
      story: track.story.trim().slice(0, 280),
      savedAtMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeJukeboxClassic(uid: string, trackId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(trackId);
  const path = `users/${uid}/jukebox/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'jukebox', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface StudyCheckInEntry {
  id: string;
  dateKey: string;
  mood: 'forward' | 'struggled';
  note: string;
}

export interface StudyGoalsState {
  userId: string;
  mainGoal: string;
  checkIns: StudyCheckInEntry[];
  updatedAt?: Timestamp;
}

export function createDefaultStudyGoalsState(userId = 'guest'): StudyGoalsState {
  return {
    userId,
    mainGoal: 'Finish one chapter calmly with warm tea & no multitasking.',
    checkIns: [],
  };
}

export async function ensureStudyGoalsState(uid: string): Promise<StudyGoalsState> {
  const path = `users/${uid}/study/goals`;
  try {
    const ref = doc(db, 'users', uid, 'study', 'goals');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as StudyGoalsState;
    }
    const base = createDefaultStudyGoalsState(uid);
    await setDoc(ref, {
      ...base,
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(ref);
    return created.data() as StudyGoalsState;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStudyMainGoal(
  uid: string,
  current: StudyGoalsState | null,
  mainGoal: string,
): Promise<void> {
  const path = `users/${uid}/study/goals`;
  assertCleanContent(mainGoal, 'study goal');
  const cleanGoal = mainGoal.trim().slice(0, 160);
  try {
    const base = current ?? (await ensureStudyGoalsState(uid));
    await updateDoc(doc(db, 'users', uid, 'study', 'goals'), {
      mainGoal: cleanGoal,
      checkIns: base.checkIns.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addStudyGoalCheckIn(
  uid: string,
  current: StudyGoalsState | null,
  mood: 'forward' | 'struggled',
  note: string,
): Promise<void> {
  const path = `users/${uid}/study/goals`;
  assertCleanContent(note, 'study check-in note');
  const entry: StudyCheckInEntry = {
    id: `chk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    dateKey: getDateKey(),
    mood,
    note: note.trim().slice(0, 220),
  };
  try {
    const base = current ?? (await ensureStudyGoalsState(uid));
    const nextCheckIns = [entry, ...base.checkIns].slice(0, 20);
    await updateDoc(doc(db, 'users', uid, 'study', 'goals'), {
      mainGoal: base.mainGoal.slice(0, 160),
      checkIns: nextCheckIns,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export type StudyPinboardKind = 'note' | 'flashcard' | 'photo';

export interface StudyPinboardItem {
  id: string;
  userId: string;
  kind: StudyPinboardKind;
  title: string;
  body: string;
  backText: string;
  done: boolean;
  imageDataUrl: string;
  createdAtMs: number;
  updatedAt?: Timestamp;
}

export async function createStudyPinboardItem(
  uid: string,
  item: {
    kind: StudyPinboardKind;
    title: string;
    body: string;
    backText?: string;
    imageDataUrl?: string;
  },
): Promise<void> {
  assertCleanContent(item.title, 'study item title');
  assertCleanContent(item.body, 'study item note');
  if (item.backText) assertCleanContent(item.backText, 'flashcard answer');

  const itemId = `st_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${uid}/studyItems/${itemId}`;
  const safeImage = (item.imageDataUrl ?? '').slice(0, 210000);

  try {
    await setDoc(doc(db, 'users', uid, 'studyItems', itemId), {
      id: itemId,
      userId: uid,
      kind: item.kind,
      title: (item.title.trim() || 'Study Note').slice(0, 120),
      body: item.body.trim().slice(0, 400),
      backText: (item.backText ?? '').trim().slice(0, 300),
      done: false,
      imageDataUrl: safeImage,
      createdAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleStudyNoteDone(
  uid: string,
  itemId: string,
  nextDone: boolean,
): Promise<void> {
  const path = `users/${uid}/studyItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'studyItems', itemId), {
      done: nextDone,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudyPinboardItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/studyItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studyItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface VerifiedReferral {
  referredUid: string;
  referrerUid: string;
  referredName: string;
  crystalKind: ReferralCrystalKind;
  createdAt?: Timestamp;
}

export interface ReferralNudge {
  id: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  read: boolean;
  createdAtMs: number;
  createdAt?: Timestamp;
}

const CRYSTAL_KINDS: ReferralCrystalKind[] = [
  'citrine',
  'rose_quartz',
  'aquamarine',
  'amethyst',
];

function pickCrystalForUid(uid: string): ReferralCrystalKind {
  let sum = 0;
  for (let i = 0; i < uid.length; i++) {
    sum = (sum + uid.charCodeAt(i) * (i + 3)) % 997;
  }
  return CRYSTAL_KINDS[sum % CRYSTAL_KINDS.length];
}

export async function claimVerifiedReferral(
  user: User,
  referrerUid: string,
): Promise<boolean> {
  const cleanReferrer = referrerUid.trim();
  if (!cleanReferrer || cleanReferrer === user.uid) return false;
  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(cleanReferrer)) return false;

  const refDoc = doc(db, 'referrals', user.uid);
  try {
    const existing = await getDoc(refDoc);
    if (existing.exists()) return false;

    await setDoc(refDoc, {
      referredUid: user.uid,
      referrerUid: cleanReferrer,
      referredName: sanitizeDisplayName(user.displayName).slice(0, 40),
      crystalKind: pickCrystalForUid(user.uid),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch {
    // Silent fallback if referrer doesn't exist or already claimed
    return false;
  }
}

export async function sendReferralNudge(
  fromUid: string,
  fromName: string,
  toUid: string,
): Promise<void> {
  const nudgeId = `nud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `referralNudges/${nudgeId}`;
  try {
    await setDoc(doc(db, 'referralNudges', nudgeId), {
      id: nudgeId,
      fromUserId: fromUid,
      fromName: sanitizeDisplayName(fromName).slice(0, 40),
      toUserId: toUid,
      read: false,
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function dismissReferralNudge(nudgeId: string): Promise<void> {
  const path = `referralNudges/${nudgeId}`;
  try {
    await updateDoc(doc(db, 'referralNudges', nudgeId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =====================================================================
// Wave 3: Shared Café Tables, Monthly Living Ecosystem, 15-Page Billboard,
// Kindred Mood Match & Zero-PII Ash & Ember Archive
// =====================================================================

export function getMonthKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getRecentMonthKeys(count = 4): string[] {
  const list: string[] = [];
  const d = new Date();
  for (let i = 0; i < count; i++) {
    const copy = new Date(d.getFullYear(), d.getMonth() - i, 1);
    list.push(getMonthKey(copy));
  }
  return list;
}

export type CafeTableEventKind = 'pet_visit' | 'poke' | 'clink' | 'confetti';

export interface CafeTableEvent {
  id: string;
  tableNumber: number;
  fromUserId: string;
  fromName: string;
  eventKind: CafeTableEventKind;
  petSpecies?: SanctuarySpecies;
  petName?: string;
  petPrimaryColor?: string;
  petSecondaryColor?: string;
  petAccessory?: SanctuaryAccessory;
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function sendCafeTableEvent(payload: {
  tableNumber: number;
  fromUserId: string;
  fromName: string;
  eventKind: CafeTableEventKind;
  petSpecies?: SanctuarySpecies;
  petName?: string;
  petPrimaryColor?: string;
  petSecondaryColor?: string;
  petAccessory?: SanctuaryAccessory;
}): Promise<void> {
  const eventId = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `cafeTableEvents/${eventId}`;
  const docData: Record<string, unknown> = {
    id: eventId,
    tableNumber: Math.max(1, Math.min(6, Math.round(payload.tableNumber))),
    fromUserId: payload.fromUserId,
    fromName: sanitizeDisplayName(payload.fromName).slice(0, 40),
    eventKind: payload.eventKind,
    createdAtMs: Date.now(),
    createdAt: serverTimestamp(),
  };
  if (payload.petSpecies) docData.petSpecies = payload.petSpecies;
  if (payload.petName) docData.petName = payload.petName.trim().slice(0, 30);
  if (payload.petPrimaryColor && /^#[0-9a-fA-F]{6}$/.test(payload.petPrimaryColor)) {
    docData.petPrimaryColor = payload.petPrimaryColor;
  }
  if (payload.petSecondaryColor && /^#[0-9a-fA-F]{6}$/.test(payload.petSecondaryColor)) {
    docData.petSecondaryColor = payload.petSecondaryColor;
  }
  if (payload.petAccessory) docData.petAccessory = payload.petAccessory;

  try {
    await setDoc(doc(db, 'cafeTableEvents', eventId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface CafeTableNote {
  id: string;
  tableNumber: number;
  authorId: string;
  authorName: string;
  message: string;
  reportedCount: number;
  status: 'active' | 'hidden';
  createdAtMs: number;
  createdAt?: Timestamp;
}

const cafeNoteCooldownByUser = new Map<string, number>();

export function subscribeCafeTableNotes(
  tableNumber: number,
  onUpdate: (notes: CafeTableNote[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'cafeTableNotes'),
    where('status', '==', 'active'),
    where('tableNumber', '==', tableNumber),
    limit(28),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as CafeTableNote)
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 14);
      onUpdate(rows);
    },
    () => {
      // Quiet listener fallback if offline/guest
    },
  );
}

export async function postCafeTableNote(payload: {
  tableNumber: number;
  authorId: string;
  authorName: string;
  message: string;
}): Promise<CafeTableNote> {
  const nowMs = Date.now();
  const lastPostMs = cafeNoteCooldownByUser.get(payload.authorId) ?? 0;
  const remainingSec = Math.ceil((20000 - (nowMs - lastPostMs)) / 1000);
  if (nowMs - lastPostMs < 20000) {
    throw new Error(`Please wait ${Math.max(1, remainingSec)}s before pinning another table note.`);
  }

  assertCleanContent(payload.authorName, 'display name');
  assertCleanContent(payload.message, 'table note');

  const cleanMessage = payload.message.trim().slice(0, 120);
  if (cleanMessage.length < 2) {
    throw new Error('Write at least 2 characters for your café table note.');
  }

  const noteId = `ctn_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `cafeTableNotes/${noteId}`;
  const cleanAuthor = sanitizeDisplayName(payload.authorName).slice(0, 40);
  const clampedTable = Math.max(1, Math.min(6, Math.round(payload.tableNumber)));

  try {
    await setDoc(doc(db, 'cafeTableNotes', noteId), {
      id: noteId,
      tableNumber: clampedTable,
      authorId: payload.authorId,
      authorName: cleanAuthor,
      message: cleanMessage,
      reportedCount: 0,
      status: 'active',
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
    cafeNoteCooldownByUser.set(payload.authorId, nowMs);
    return {
      id: noteId,
      tableNumber: clampedTable,
      authorId: payload.authorId,
      authorName: cleanAuthor,
      message: cleanMessage,
      reportedCount: 0,
      status: 'active',
      createdAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reportCafeTableNote(note: CafeTableNote): Promise<void> {
  const path = `cafeTableNotes/${note.id}`;
  const nextCount = (note.reportedCount ?? 0) + 1;
  const nextStatus: 'active' | 'hidden' = nextCount >= 3 ? 'hidden' : 'active';
  try {
    await updateDoc(doc(db, 'cafeTableNotes', note.id), {
      reportedCount: nextCount,
      status: nextStatus,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface EcosystemElement {
  id: string;
  monthKey: string;
  authorId: string;
  donorName: string;
  kind: EcosystemKind;
  tier: 0 | 2 | 3 | 5;
  wish: string;
  x: number;
  y: number;
  pokeCount: number;
  featured?: boolean;
  createdAtMs: number;
  createdAt?: Timestamp;
}

export interface EcosystemPoke {
  id: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  elementKind: string;
  monthKey: string;
  read: boolean;
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function addEcosystemElement(payload: {
  monthKey: string;
  authorId: string;
  donorName: string;
  kind: EcosystemKind;
  tier: 0 | 2 | 3 | 5;
  wish: string;
  x: number;
  y: number;
}): Promise<EcosystemElement> {
  assertCleanContent(payload.donorName, 'supporter name');
  assertCleanContent(payload.wish, 'nature wish');
  const elementId = `eco_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `ecosystems/${payload.monthKey}/elements/${elementId}`;
  const cleanDonor = sanitizeDisplayName(payload.donorName).slice(0, 36);
  const cleanWish = payload.wish.trim().slice(0, 60);
  const clampedX = Math.max(40, Math.min(1560, Math.round(payload.x)));
  const clampedY = Math.max(60, Math.min(430, Math.round(payload.y)));
  const createdAtMs = Date.now();

  try {
    await setDoc(doc(db, 'ecosystems', payload.monthKey, 'elements', elementId), {
      id: elementId,
      monthKey: payload.monthKey,
      authorId: payload.authorId,
      donorName: cleanDonor,
      kind: payload.kind,
      tier: payload.tier,
      wish: cleanWish,
      x: clampedX,
      y: clampedY,
      pokeCount: 0,
      createdAtMs,
      createdAt: serverTimestamp(),
    });
    return {
      id: elementId,
      monthKey: payload.monthKey,
      authorId: payload.authorId,
      donorName: cleanDonor,
      kind: payload.kind,
      tier: payload.tier,
      wish: cleanWish,
      x: clampedX,
      y: clampedY,
      pokeCount: 0,
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function pokeEcosystemGardener(payload: {
  monthKey: string;
  elementId: string;
  elementKind: EcosystemKind;
  targetAuthorId: string;
  fromUserId: string;
  fromName: string;
}): Promise<void> {
  const elementRef = doc(db, 'ecosystems', payload.monthKey, 'elements', payload.elementId);
  try {
    await updateDoc(elementRef, {
      pokeCount: increment(1),
    });
    if (
      payload.targetAuthorId &&
      payload.targetAuthorId !== 'guest' &&
      !payload.targetAuthorId.startsWith('seed_') &&
      payload.targetAuthorId !== payload.fromUserId
    ) {
      const pokeId = `epk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'ecosystemPokes', pokeId), {
        id: pokeId,
        fromUserId: payload.fromUserId,
        fromName: sanitizeDisplayName(payload.fromName).slice(0, 40),
        toUserId: payload.targetAuthorId,
        elementKind: payload.elementKind,
        monthKey: payload.monthKey,
        read: false,
        createdAtMs: Date.now(),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ecosystems/${payload.monthKey}/elements/${payload.elementId}`);
  }
}

export async function dismissEcosystemPoke(pokeId: string): Promise<void> {
  const path = `ecosystemPokes/${pokeId}`;
  try {
    await updateDoc(doc(db, 'ecosystemPokes', pokeId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface BillboardTile {
  id: string;
  pageNumber: number;
  authorId: string;
  authorName: string;
  message: string;
  shoutoutUrl: string;
  stickerId: BillboardStickerId;
  imageDataUrl: string;
  interactiveTrigger: BillboardTriggerId;
  tipTier: 1 | 2 | 5 | 10;
  pendingApproval: boolean;
  status: 'active' | 'hidden';
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function createBillboardTile(payload: {
  pageNumber: number;
  authorId: string;
  authorName: string;
  message: string;
  shoutoutUrl: string;
  stickerId: BillboardStickerId;
  imageDataUrl: string;
  interactiveTrigger: BillboardTriggerId;
  tipTier: 1 | 2 | 5 | 10;
}): Promise<BillboardTile> {
  assertCleanContent(payload.authorName, 'supporter name');
  assertCleanContent(payload.message, 'billboard message');
  const safeUrl = sanitizeSafeShoutoutUrl(payload.shoutoutUrl);
  const cleanMessage = payload.message.trim().slice(0, 140);
  if (cleanMessage.length < 2) {
    throw new Error('Please write at least 2 characters for your billboard postcard.');
  }
  const cleanAuthor = sanitizeDisplayName(payload.authorName).slice(0, 40);
  const cleanImage = (payload.imageDataUrl ?? '').slice(0, 210000);
  const pendingApproval = cleanImage.length > 0;
  const pageNumber = Math.max(1, Math.min(15, Math.round(payload.pageNumber)));
  const tileId = `bb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `billboardTiles/${tileId}`;
  const createdAtMs = Date.now();

  try {
    await setDoc(doc(db, 'billboardTiles', tileId), {
      id: tileId,
      pageNumber,
      authorId: payload.authorId,
      authorName: cleanAuthor,
      message: cleanMessage,
      shoutoutUrl: safeUrl,
      stickerId: payload.stickerId,
      imageDataUrl: cleanImage,
      interactiveTrigger: payload.interactiveTrigger,
      tipTier: payload.tipTier,
      pendingApproval,
      status: 'active',
      createdAtMs,
      createdAt: serverTimestamp(),
    });
    return {
      id: tileId,
      pageNumber,
      authorId: payload.authorId,
      authorName: cleanAuthor,
      message: cleanMessage,
      shoutoutUrl: safeUrl,
      stickerId: payload.stickerId,
      imageDataUrl: cleanImage,
      interactiveTrigger: payload.interactiveTrigger,
      tipTier: payload.tipTier,
      pendingApproval,
      status: 'active',
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface MoodMatchNote {
  id: string;
  authorId: string;
  authorName: string;
  emotion: KindredEmotionId;
  message: string;
  heartsCount: number;
  status: 'active' | 'hidden';
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function postMoodMatchNote(payload: {
  authorId: string;
  authorName: string;
  emotion: KindredEmotionId;
  message: string;
}): Promise<MoodMatchNote> {
  assertCleanContent(payload.authorName, 'display name');
  assertCleanContent(payload.message, 'mood match note');
  const cleanMessage = payload.message.trim().slice(0, 200);
  if (cleanMessage.length < 2) {
    throw new Error('Please write a gentle uplifting note to share.');
  }
  const cleanAuthor = sanitizeDisplayName(payload.authorName).slice(0, 40);
  const noteId = `mood_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `moodNotes/${noteId}`;
  const createdAtMs = Date.now();

  try {
    await setDoc(doc(db, 'moodNotes', noteId), {
      id: noteId,
      authorId: payload.authorId,
      authorName: cleanAuthor,
      emotion: payload.emotion,
      message: cleanMessage,
      heartsCount: 0,
      status: 'active',
      createdAtMs,
      createdAt: serverTimestamp(),
    });
    return {
      id: noteId,
      authorId: payload.authorId,
      authorName: cleanAuthor,
      emotion: payload.emotion,
      message: cleanMessage,
      heartsCount: 0,
      status: 'active',
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function heartMoodMatchNote(noteId: string): Promise<void> {
  const path = `moodNotes/${noteId}`;
  try {
    await updateDoc(doc(db, 'moodNotes', noteId), {
      heartsCount: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface EmberArchiveLetter {
  id: string;
  message: string;
  candlesCount: number;
  status: 'active' | 'hidden';
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function releaseAnonymousEmberLetter(message: string): Promise<EmberArchiveLetter> {
  assertCleanContent(message, 'unsent letter');
  const cleanMessage = message.trim().slice(0, 400);
  if (cleanMessage.length < 4) {
    throw new Error('Please write at least a few words before releasing to the archive.');
  }
  const letterId = `emb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `emberLetters/${letterId}`;
  const createdAtMs = Date.now();

  try {
    // Strictly ZERO PII stored (no authorId, no authorName, no email)
    await setDoc(doc(db, 'emberLetters', letterId), {
      id: letterId,
      message: cleanMessage,
      candlesCount: 0,
      status: 'active',
      createdAtMs,
      createdAt: serverTimestamp(),
    });
    return {
      id: letterId,
      message: cleanMessage,
      candlesCount: 0,
      status: 'active',
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function lightEmberCandle(letterId: string): Promise<void> {
  const path = `emberLetters/${letterId}`;
  try {
    await updateDoc(doc(db, 'emberLetters', letterId), {
      candlesCount: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =====================================================================
// Wave 4: Shared Cozy Room Visits, Guestbook, Cloud Hop Leaderboard & Kindness Roulette
// =====================================================================

export function getWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export interface SharedCozyRoom {
  ownerUid: string;
  ownerName: string;
  weather: RoomWeather;
  theme?: CozyRoomTheme;
  items: RoomPlacedItem[];
  petSpecies: SanctuarySpecies;
  petName: string;
  petPrimaryColor: string;
  petSecondaryColor: string;
  petPattern: SanctuaryPattern;
  petAccessory: SanctuaryAccessory;
  petsCount: number;
  updatedAt?: Timestamp;
}

export interface RoomGuestbookNote {
  id: string;
  ownerUid: string;
  authorId: string;
  authorName: string;
  colorTheme: GuestbookColorTheme;
  message: string;
  status: 'active' | 'hidden';
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function syncSharedCozyRoom(
  uid: string,
  ownerName: string,
  weather: RoomWeather,
  items: RoomPlacedItem[],
  studio: SanctuaryStudioState,
  theme: CozyRoomTheme = 'attic_loft',
): Promise<void> {
  const path = `sharedRooms/${uid}`;
  const cleanOwner = sanitizeDisplayName(ownerName).slice(0, 40);
  const sanitizedItems = items.slice(0, 24).map((it) => ({
    id: it.id.slice(0, 64),
    kind: it.kind.slice(0, 30),
    x: Math.max(0, Math.min(1000, Math.round(it.x))),
    y: Math.max(0, Math.min(1000, Math.round(it.y))),
  }));
  const cleanPetName = (studio.petName || 'Pippa').trim().slice(0, 30) || 'Pippa';

  try {
    const ref = doc(db, 'sharedRooms', uid);
    const snap = await getDoc(ref);
    const sharedFields = {
      ownerName: cleanOwner,
      weather,
      theme,
      items: sanitizedItems,
      petSpecies: studio.species,
      petName: cleanPetName,
      petPrimaryColor: sanitizeHexColor(studio.primaryColor, '#F08B98'),
      petSecondaryColor: sanitizeHexColor(studio.secondaryColor, '#FADCE0'),
      petPattern: studio.pattern,
      petAccessory: studio.accessory,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, sharedFields);
    } else {
      await setDoc(ref, {
        ownerUid: uid,
        petsCount: 0,
        ...sharedFields,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSharedCozyRoom(ownerUid: string): Promise<SharedCozyRoom | null> {
  const path = `sharedRooms/${ownerUid}`;
  try {
    const snap = await getDoc(doc(db, 'sharedRooms', ownerUid));
    return snap.exists() ? (snap.data() as SharedCozyRoom) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function petSharedRoomCompanion(ownerUid: string): Promise<void> {
  const path = `sharedRooms/${ownerUid}`;
  try {
    await updateDoc(doc(db, 'sharedRooms', ownerUid), {
      petsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeRoomGuestbook(
  ownerUid: string,
  onUpdate: (notes: RoomGuestbookNote[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'sharedRooms', ownerUid, 'guestbook'),
    where('status', '==', 'active'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as RoomGuestbookNote)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(rows);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `sharedRooms/${ownerUid}/guestbook`);
    },
  );
}

export async function postRoomGuestbookNote(payload: {
  ownerUid: string;
  authorId: string;
  authorName: string;
  colorTheme: GuestbookColorTheme;
  message: string;
}): Promise<RoomGuestbookNote> {
  assertCleanContent(payload.authorName, 'visitor name');
  assertCleanContent(payload.message, 'guestbook note');
  const cleanMessage = payload.message.trim().slice(0, 180);
  if (cleanMessage.length < 2) {
    throw new Error('Please write at least 2 characters for your wall sticky note.');
  }
  const cleanAuthor = sanitizeDisplayName(payload.authorName).slice(0, 40);
  const noteId = `gb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `sharedRooms/${payload.ownerUid}/guestbook/${noteId}`;
  const createdAtMs = Date.now();

  try {
    await setDoc(doc(db, 'sharedRooms', payload.ownerUid, 'guestbook', noteId), {
      id: noteId,
      ownerUid: payload.ownerUid,
      authorId: payload.authorId,
      authorName: cleanAuthor,
      colorTheme: payload.colorTheme,
      message: cleanMessage,
      status: 'active',
      createdAtMs,
      createdAt: serverTimestamp(),
    });
    return {
      id: noteId,
      ownerUid: payload.ownerUid,
      authorId: payload.authorId,
      authorName: cleanAuthor,
      colorTheme: payload.colorTheme,
      message: cleanMessage,
      status: 'active',
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface CloudHopScoreEntry {
  id: string;
  weekKey: string;
  userId: string;
  playerName: string;
  species: SanctuarySpecies;
  score: number;
  sunDropsCollected: number;
  createdAtMs: number;
  createdAt?: Timestamp;
}

export async function submitCloudHopScore(payload: {
  userId: string;
  playerName: string;
  species: SanctuarySpecies;
  score: number;
  sunDropsCollected: number;
}): Promise<CloudHopScoreEntry> {
  assertCleanContent(payload.playerName, 'player name');
  const weekKey = getWeekKey();
  const entryId = `ch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `cloudHopScores/${entryId}`;
  const cleanName = sanitizeDisplayName(payload.playerName).slice(0, 36);
  const cleanScore = Math.max(0, Math.min(1000000, Math.round(payload.score)));
  const cleanDrops = Math.max(0, Math.min(10000, Math.round(payload.sunDropsCollected)));
  const createdAtMs = Date.now();

  try {
    await setDoc(doc(db, 'cloudHopScores', entryId), {
      id: entryId,
      weekKey,
      userId: payload.userId,
      playerName: cleanName,
      species: payload.species,
      score: cleanScore,
      sunDropsCollected: cleanDrops,
      createdAtMs,
      createdAt: serverTimestamp(),
    });
    return {
      id: entryId,
      weekKey,
      userId: payload.userId,
      playerName: cleanName,
      species: payload.species,
      score: cleanScore,
      sunDropsCollected: cleanDrops,
      createdAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchWeeklyCloudHopScores(
  weekKey = getWeekKey(),
): Promise<CloudHopScoreEntry[]> {
  const path = 'cloudHopScores';
  try {
    const q = query(
      collection(db, 'cloudHopScores'),
      where('weekKey', '==', weekKey),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CloudHopScoreEntry)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface GlobalKindnessRouletteMeta {
  totalActsCompleted: number;
  lastActLabel: string;
  updatedAt?: Timestamp;
}

export function subscribeGlobalKindnessRoulette(
  onUpdate: (meta: GlobalKindnessRouletteMeta) => void,
): Unsubscribe {
  const ref = doc(db, 'globalState', 'kindnessRoulette');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as GlobalKindnessRouletteMeta);
      } else {
        onUpdate({
          totalActsCompleted: KINDNESS_ROULETTE_BASELINE,
          lastActLabel: 'Text an Old Friend',
        });
      }
    },
    () => {
      onUpdate({
        totalActsCompleted: KINDNESS_ROULETTE_BASELINE,
        lastActLabel: 'Text an Old Friend',
      });
    },
  );
}

export async function incrementGlobalKindnessRoulette(actLabel: string): Promise<void> {
  const path = 'globalState/kindnessRoulette';
  const cleanLabel = actLabel.trim().slice(0, 120) || 'Kindness Act';
  try {
    const ref = doc(db, 'globalState', 'kindnessRoulette');
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        totalActsCompleted: increment(1),
        lastActLabel: cleanLabel,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        totalActsCompleted: KINDNESS_ROULETTE_BASELINE + 1,
        lastActLabel: cleanLabel,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =====================================================================
// Wave 7: Neighborhood Park Pet Playdates & Hourly Community Co-Op Goal
// =====================================================================

export type PetGrowthStage = 'baby' | 'juvenile' | 'adult';

export interface ParkPlaydate {
  ownerUid: string;
  ownerName: string;
  bioBadge: string;
  petName: string;
  species: SanctuarySpecies;
  primaryColor: string;
  secondaryColor: string;
  pattern: SanctuaryPattern;
  accessory: SanctuaryAccessory;
  growthStage: PetGrowthStage;
  moodQuote: string;
  highFivesCount: number;
  lastSeenMs: number;
  updatedAt?: Timestamp;
}

export function subscribeParkPlaydates(onUpdate: (pets: ParkPlaydate[]) => void): Unsubscribe {
  const q = query(
    collection(db, 'parkPlaydates'),
    where('lastSeenMs', '>', 0),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => d.data() as ParkPlaydate)
        .sort((a, b) => b.lastSeenMs - a.lastSeenMs);
      onUpdate(rows);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'parkPlaydates');
    },
  );
}

export async function upsertParkPlaydate(payload: {
  ownerUid: string;
  ownerName: string;
  bioBadge: string;
  petName: string;
  species: SanctuarySpecies;
  primaryColor: string;
  secondaryColor: string;
  pattern: SanctuaryPattern;
  accessory: SanctuaryAccessory;
  growthStage: PetGrowthStage;
  moodQuote: string;
}): Promise<void> {
  assertCleanContent(payload.ownerName, 'owner name');
  if (payload.bioBadge.trim()) assertCleanContent(payload.bioBadge, 'bio badge');
  assertCleanContent(payload.petName, 'pet name');
  if (payload.moodQuote.trim()) assertCleanContent(payload.moodQuote, 'park quote');

  const path = `parkPlaydates/${payload.ownerUid}`;
  const cleanFields = {
    ownerName: sanitizeDisplayName(payload.ownerName).slice(0, 40),
    bioBadge: payload.bioBadge.trim().slice(0, 60) || 'Sunbeam Neighbor',
    petName: payload.petName.trim().slice(0, 30) || 'Pippa',
    species: payload.species,
    primaryColor: sanitizeHexColor(payload.primaryColor, '#F08B98'),
    secondaryColor: sanitizeHexColor(payload.secondaryColor, '#FADCE0'),
    pattern: payload.pattern,
    accessory: payload.accessory,
    growthStage: payload.growthStage,
    moodQuote: payload.moodQuote.trim().slice(0, 60) || 'Happy to stroll in the sunshine!',
    lastSeenMs: Date.now(),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'parkPlaydates', payload.ownerUid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, cleanFields);
    } else {
      await setDoc(ref, {
        ownerUid: payload.ownerUid,
        highFivesCount: 0,
        ...cleanFields,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function leaveParkPlaydate(ownerUid: string): Promise<void> {
  const path = `parkPlaydates/${ownerUid}`;
  try {
    await deleteDoc(doc(db, 'parkPlaydates', ownerUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function highFiveParkPet(ownerUid: string): Promise<void> {
  const path = `parkPlaydates/${ownerUid}`;
  try {
    await updateDoc(doc(db, 'parkPlaydates', ownerUid), {
      highFivesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface HourlyCoopChallengeState {
  hourKey: string;
  challengeId: string;
  title: string;
  unitLabel: string;
  targetCount: number;
  currentCount: number;
  goldenHourUntilMs: number;
  contributorsCount: number;
  updatedAt?: Timestamp;
}

export function getHourKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const hour = String(date.getUTCHours()).padStart(2, '0');
  return `${year}-${month}-${day}-${hour}`;
}

export function getDefaultHourlyCoopState(date = new Date()): HourlyCoopChallengeState {
  const hourKey = getHourKey(date);
  const hourIndex = (date.getUTCFullYear() * 365 + date.getUTCMonth() * 31 + date.getUTCDate() * 24 + date.getUTCHours()) % HOURLY_COOP_CHALLENGES.length;
  const tpl = HOURLY_COOP_CHALLENGES[Math.abs(hourIndex)] ?? HOURLY_COOP_CHALLENGES[0];
  return {
    hourKey,
    challengeId: tpl.challengeId,
    title: tpl.title,
    unitLabel: tpl.unitLabel,
    targetCount: tpl.targetCount,
    currentCount: 0,
    goldenHourUntilMs: 0,
    contributorsCount: 0,
  };
}

export function subscribeHourlyCoopChallenge(
  onUpdate: (state: HourlyCoopChallengeState) => void,
): Unsubscribe {
  const ref = doc(db, 'globalState', 'hourlyCoop');
  return onSnapshot(
    ref,
    (snap) => {
      const expected = getDefaultHourlyCoopState();
      if (snap.exists()) {
        const data = snap.data() as HourlyCoopChallengeState;
        if (data.hourKey === expected.hourKey) {
          onUpdate(data);
          return;
        }
      }
      onUpdate(expected);
    },
    () => {
      onUpdate(getDefaultHourlyCoopState());
    },
  );
}

export async function contributeHourlyCoopChallenge(
  rawDelta: number,
  isNewContributor = true,
): Promise<HourlyCoopChallengeState> {
  const path = 'globalState/hourlyCoop';
  const clampedDelta = Math.max(1, Math.min(15, Math.round(rawDelta)));
  const template = getDefaultHourlyCoopState();
  const ref = doc(db, 'globalState', 'hourlyCoop');
  const now = Date.now();

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const existing = snap.exists() ? (snap.data() as HourlyCoopChallengeState) : null;

      if (!existing || existing.hourKey !== template.hourKey) {
        const nextCount = clampedDelta;
        const unlockedGolden =
          nextCount >= template.targetCount ? now + 10 * 60 * 1000 : existing?.goldenHourUntilMs && existing.goldenHourUntilMs > now ? existing.goldenHourUntilMs : 0;
        const nextPayload = {
          hourKey: template.hourKey,
          challengeId: template.challengeId,
          title: template.title,
          unitLabel: template.unitLabel,
          targetCount: template.targetCount,
          currentCount: nextCount,
          goldenHourUntilMs: unlockedGolden,
          contributorsCount: 1,
          updatedAt: serverTimestamp(),
        };
        if (snap.exists()) {
          tx.update(ref, nextPayload);
        } else {
          tx.set(ref, nextPayload);
        }
        return {
          ...template,
          currentCount: nextCount,
          goldenHourUntilMs: unlockedGolden,
          contributorsCount: 1,
        };
      }

      const nextCount = Math.min(100000, existing.currentCount + clampedDelta);
      const alreadyGolden = existing.goldenHourUntilMs > now;
      const nextGolden =
        alreadyGolden
          ? existing.goldenHourUntilMs
          : nextCount >= existing.targetCount
            ? now + 10 * 60 * 1000
            : existing.goldenHourUntilMs;
      const nextContributors = Math.min(
        1000000,
        existing.contributorsCount + (isNewContributor ? 1 : 0),
      );

      tx.update(ref, {
        hourKey: existing.hourKey,
        challengeId: existing.challengeId,
        title: existing.title,
        unitLabel: existing.unitLabel,
        targetCount: existing.targetCount,
        currentCount: nextCount,
        goldenHourUntilMs: nextGolden,
        contributorsCount: nextContributors,
        updatedAt: serverTimestamp(),
      });

      return {
        ...existing,
        currentCount: nextCount,
        goldenHourUntilMs: nextGolden,
        contributorsCount: nextContributors,
      };
    });

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function mergePortableBackupToFirestore(
  uid: string,
  current: {
    companion: SunbeamCompanionState | null;
    studio: SanctuaryStudioState | null;
    studyGoals: StudyGoalsState | null;
    studyItems: StudyPinboardItem[];
    savedSongs: SavedSongProgress[];
  },
  backup: {
    sunDrops: number;
    starShards: number;
    companion: {
      level: number;
      affectionXp: number;
      seedsXp: number;
      unlockedBadges: string[];
    };
    studio: {
      unlockedCosmicColors: string[];
      unlockedSpecies: SanctuarySpecies[];
      unlockedPalettes: string[];
      unlockedPatterns: SanctuaryPattern[];
      unlockedAccessories: SanctuaryAccessory[];
      unlockedBeakGradients: SanctuaryBeakGradient[];
      bondingDays: number;
      lastBondDate: string;
      careHistoryDates: string[];
      flamingoWins: number;
      flamingoBestScore: number;
    };
    studyGoals: {
      mainGoal: string;
      checkIns: StudyCheckInEntry[];
    };
    studyItems: Array<{
      id: string;
      kind: StudyPinboardKind;
      title: string;
      body: string;
      backText: string;
      done: boolean;
      createdAtMs: number;
    }>;
    savedSongs: SavedSongProgress[];
    room: {
      weather: RoomWeather;
      theme: CozyRoomTheme;
      items: RoomPlacedItem[];
    } | null;
  },
  ownerDisplayName = 'Cozy Host',
): Promise<void> {
  const compBase = current.companion ?? (await ensureCompanionState(uid));
  const mergedBadges = Array.from(
    new Set([...compBase.unlockedBadges, ...(backup.companion.unlockedBadges ?? [])]),
  ).slice(0, 20);

  await updateDoc(doc(db, 'users', uid, 'companion', 'state'), {
    sunDrops: Math.min(1000000, Math.max(compBase.sunDrops, backup.sunDrops)),
    affectionXp: Math.min(1000000, Math.max(compBase.affectionXp, backup.companion.affectionXp)),
    seedsXp: Math.min(1000000, Math.max(compBase.seedsXp, backup.companion.seedsXp)),
    level: Math.min(1000, Math.max(compBase.level, backup.companion.level)),
    unlockedBadges: mergedBadges,
    updatedAt: serverTimestamp(),
  });

  const studioBase = migrateSanctuaryStudioFields(
    current.studio ?? (await ensureSanctuaryStudioState(uid)),
    uid,
  );
  // Strictly never touch supporterPerkUnlocked, supporterAuraEnabled, uid, email, or admin fields
  await updateDoc(doc(db, 'users', uid, 'sanctuary', 'studio'), {
    starShards: Math.min(1000000, Math.max(studioBase.starShards, backup.starShards)),
    unlockedCosmicColors: Array.from(
      new Set([...studioBase.unlockedCosmicColors, ...backup.studio.unlockedCosmicColors]),
    ).slice(0, 8),
    unlockedSpecies: Array.from(
      new Set([...studioBase.unlockedSpecies, ...backup.studio.unlockedSpecies]),
    ).slice(0, 16),
    unlockedPalettes: Array.from(
      new Set([...studioBase.unlockedPalettes, ...backup.studio.unlockedPalettes]),
    ).slice(0, 30),
    unlockedPatterns: Array.from(
      new Set([...studioBase.unlockedPatterns, ...backup.studio.unlockedPatterns]),
    ).slice(0, 10),
    unlockedAccessories: Array.from(
      new Set([...studioBase.unlockedAccessories, ...backup.studio.unlockedAccessories]),
    ).slice(0, 12),
    unlockedBeakGradients: Array.from(
      new Set([...studioBase.unlockedBeakGradients, ...backup.studio.unlockedBeakGradients]),
    ).slice(0, 8),
    bondingDays: Math.min(3650, Math.max(studioBase.bondingDays, backup.studio.bondingDays)),
    lastBondDate: studioBase.lastBondDate || backup.studio.lastBondDate.slice(0, 10),
    careHistoryDates: Array.from(
      new Set([...studioBase.careHistoryDates, ...backup.studio.careHistoryDates]),
    ).slice(-30),
    flamingoWins: Math.min(1000000, Math.max(studioBase.flamingoWins, backup.studio.flamingoWins)),
    flamingoBestScore: Math.min(
      10000000,
      Math.max(studioBase.flamingoBestScore, backup.studio.flamingoBestScore),
    ),
    updatedAt: serverTimestamp(),
  });

  const goalsBase = current.studyGoals ?? (await ensureStudyGoalsState(uid));
  const mergedCheckIns = [...goalsBase.checkIns];
  for (const chk of backup.studyGoals.checkIns) {
    if (
      !mergedCheckIns.some(
        (existing) => existing.id === chk.id || (existing.dateKey === chk.dateKey && existing.note === chk.note),
      )
    ) {
      mergedCheckIns.push({
        id: chk.id.slice(0, 40),
        dateKey: chk.dateKey.slice(0, 16),
        mood: chk.mood === 'struggled' ? 'struggled' : 'forward',
        note: chk.note.slice(0, 220),
      });
    }
  }
  await updateDoc(doc(db, 'users', uid, 'study', 'goals'), {
    mainGoal: (goalsBase.mainGoal || backup.studyGoals.mainGoal).slice(0, 160),
    checkIns: mergedCheckIns.slice(0, 20),
    updatedAt: serverTimestamp(),
  });

  const newItems = backup.studyItems
    .filter(
      (it) =>
        !current.studyItems.some(
          (existing) => existing.id === it.id || (existing.title === it.title && existing.kind === it.kind),
        ),
    )
    .slice(0, 20);
  for (const it of newItems) {
    await createStudyPinboardItem(uid, {
      kind: it.kind,
      title: it.title,
      body: it.body,
      backText: it.backText,
    });
  }

  const newSongs = backup.savedSongs
    .filter((s) => !current.savedSongs.some((existing) => existing.songId === s.songId))
    .slice(0, 20);
  for (const s of newSongs) {
    await saveLanguageSongLock(uid, {
      songId: s.songId,
      title: s.title,
      artist: s.artist,
      language: s.language,
      youtubeId: s.youtubeId,
      isCustom: s.isCustom,
      customLines: s.customLines,
      masteredLineIds: s.masteredLineIds,
      isCompleted: s.isCompleted,
    });
  }

  if (backup.room && backup.room.items.length > 0) {
    await saveCozyCornerRoom(uid, backup.room.weather, backup.room.items, backup.room.theme);
    await syncSharedCozyRoom(
      uid,
      ownerDisplayName,
      backup.room.weather,
      backup.room.items,
      studioBase,
      backup.room.theme,
    );
  }
}

export const STUDY_FUEL_STORAGE_KEY = 'sunbeam_study_fuel_target_v1';

export interface StudyFuelFirestoreDoc extends StudyFuelSavedRecord {
  userId: string;
  updatedAt?: Timestamp;
}

function normalizeSavedStudyFuelRecord(
  raw: Partial<StudyFuelSavedRecord> | null | undefined,
): StudyFuelSavedRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const ageNum = Number(raw.age);
  if (raw.adultConfirmed !== true || !Number.isFinite(ageNum) || ageNum < 18) {
    return null;
  }
  const profile = clampStudyFuelProfile(raw);
  const computed = computeStudyFuelEstimate(profile);
  if (!computed) return null;

  const rawTarget = Number(raw.targetKcal);
  const rawWater = Number(raw.waterMl);
  const rawTdee = Number(raw.tdeeKcal);
  const rawProtein = Number(raw.proteinGrams);
  const rawCarbs = Number(raw.carbsGrams);
  const rawFats = Number(raw.fatsGrams);
  const rawSavedAt = Number(raw.savedAtMs);
  const safeMin = profile.sex === 'male' ? 1500 : 1200;

  return {
    ...profile,
    tdeeKcal:
      Number.isFinite(rawTdee) && rawTdee >= 1000
        ? Math.min(6500, Math.round(rawTdee))
        : computed.tdeeKcal,
    targetKcal:
      Number.isFinite(rawTarget) && rawTarget >= safeMin
        ? Math.min(7000, Math.round(rawTarget))
        : computed.targetKcal,
    proteinGrams:
      Number.isFinite(rawProtein) && rawProtein >= 30
        ? Math.min(450, Math.round(rawProtein))
        : computed.proteinGrams,
    carbsGrams:
      Number.isFinite(rawCarbs) && rawCarbs >= 50
        ? Math.min(900, Math.round(rawCarbs))
        : computed.carbsGrams,
    fatsGrams:
      Number.isFinite(rawFats) && rawFats >= 20
        ? Math.min(250, Math.round(rawFats))
        : computed.fatsGrams,
    waterMl:
      Number.isFinite(rawWater) && rawWater >= 1500
        ? Math.min(4500, Math.round(rawWater))
        : computed.waterMl,
    savedAtMs:
      Number.isFinite(rawSavedAt) && rawSavedAt > 0 ? Math.round(rawSavedAt) : Date.now(),
  };
}

export function readLocalStudyFuelTarget(): StudyFuelSavedRecord | null {
  return safeReadStorageJson<StudyFuelSavedRecord | null>(
    STUDY_FUEL_STORAGE_KEY,
    null,
    (raw) => normalizeSavedStudyFuelRecord(raw as Partial<StudyFuelSavedRecord>),
  );
}

export function writeLocalStudyFuelTarget(record: StudyFuelSavedRecord): void {
  safeWriteStorageJson(STUDY_FUEL_STORAGE_KEY, record);
}

export async function fetchStudyFuelTargetFromFirestore(
  uid: string,
): Promise<StudyFuelSavedRecord | null> {
  const path = `users/${uid}/study/fuel`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'study', 'fuel'));
    if (!snap.exists()) return null;
    return normalizeSavedStudyFuelRecord(snap.data() as Partial<StudyFuelFirestoreDoc>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStudyFuelTargetToFirestore(
  uid: string,
  record: StudyFuelSavedRecord,
): Promise<void> {
  const path = `users/${uid}/study/fuel`;
  const safeMin = record.sex === 'male' ? 1500 : 1200;
  const payload = {
    userId: uid,
    adultConfirmed: true,
    age: Math.max(18, Math.min(99, Math.round(record.age))),
    sex: record.sex === 'male' ? 'male' : 'female',
    unitSystem: record.unitSystem === 'imperial' ? 'imperial' : 'metric',
    heightCm: Math.max(120, Math.min(235, Math.round(record.heightCm * 10) / 10)),
    weightKg: Math.max(35, Math.min(250, Math.round(record.weightKg * 10) / 10)),
    activityLevel: record.activityLevel,
    goalPace: record.goalPace,
    tdeeKcal: Math.max(1000, Math.min(6500, Math.round(record.tdeeKcal))),
    targetKcal: Math.max(safeMin, Math.min(7000, Math.round(record.targetKcal))),
    proteinGrams: Math.max(30, Math.min(450, Math.round(record.proteinGrams))),
    carbsGrams: Math.max(50, Math.min(900, Math.round(record.carbsGrams))),
    fatsGrams: Math.max(20, Math.min(250, Math.round(record.fatsGrams))),
    waterMl: Math.max(1500, Math.min(4500, Math.round(record.waterMl))),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'study', 'fuel'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =====================================================================
// Wave 27: Admin-Editable Study Kit Storefront URL (globalState/studyKitStorefront)
// =====================================================================

const STUDY_KIT_DIGITAL_PACK_URL_KEY = 'sunbeam_study_kit_digital_pack_url_v1';

export function sanitizeCustomDigitalPackUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 300 || /\s/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, 300);
  } catch {
    return '';
  }
}

export function readCachedStudyKitDigitalPackUrl(): string {
  return safeReadStorageJson<string>(STUDY_KIT_DIGITAL_PACK_URL_KEY, '', (raw) =>
    sanitizeCustomDigitalPackUrl(raw),
  );
}

export function subscribeStudyKitDigitalPackUrl(onUpdate: (url: string) => void): Unsubscribe {
  onUpdate(readCachedStudyKitDigitalPackUrl());
  const ref = doc(db, 'globalState', 'studyKitStorefront');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const clean = sanitizeCustomDigitalPackUrl(
          (snap.data() as { digitalPackUrl?: string }).digitalPackUrl,
        );
        safeWriteStorageJson(STUDY_KIT_DIGITAL_PACK_URL_KEY, clean);
        onUpdate(clean);
      } else {
        onUpdate(readCachedStudyKitDigitalPackUrl());
      }
    },
    () => {
      onUpdate(readCachedStudyKitDigitalPackUrl());
    },
  );
}

export async function adminUpdateStudyKitDigitalPackUrl(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  const clean = trimmed ? sanitizeCustomDigitalPackUrl(trimmed) : '';
  if (trimmed && !clean) {
    throw new Error('Enter a valid https:// storefront or digital pack URL (max 300 chars), or leave blank to use Buy Me a Coffee & PayPal.');
  }

  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with your verified admin Google account first.');
  }

  safeWriteStorageJson(STUDY_KIT_DIGITAL_PACK_URL_KEY, clean);
  const path = 'globalState/studyKitStorefront';
  try {
    await setDoc(doc(db, 'globalState', 'studyKitStorefront'), {
      digitalPackUrl: clean,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =====================================================================
// Wave 40: Admin Featured Daily Challenge & Song Override (globalState/dailyOverride)
// =====================================================================

export type DailyStatModeOverride = '' | 'wpm' | 'reaction' | 'memory';

export interface DailyOverrideConfig {
  dateKey: string;
  lyricId: string;
  riddleId: string;
  pollId: string;
  statMode: DailyStatModeOverride;
  songId: string;
  note: string;
  updatedByUid?: string;
}

const DAILY_OVERRIDE_CACHE_KEY = 'sunbeam_daily_override_cache_v1';

function sanitizeOverrideId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim().slice(0, 64);
  return /^[a-zA-Z0-9_-]+$/.test(clean) ? clean : '';
}

function sanitizeOverrideDateKey(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : '';
}

function sanitizeOverrideStatMode(raw: unknown): DailyStatModeOverride {
  return raw === 'wpm' || raw === 'reaction' || raw === 'memory' ? raw : '';
}

export function sanitizeDailyOverrideConfig(raw: unknown): DailyOverrideConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const dateKey = sanitizeOverrideDateKey(obj.dateKey);
  if (!dateKey) return null;

  const lyricId = sanitizeOverrideId(obj.lyricId);
  const riddleId = sanitizeOverrideId(obj.riddleId);
  const pollId = sanitizeOverrideId(obj.pollId);
  const statMode = sanitizeOverrideStatMode(obj.statMode);
  const songId = sanitizeOverrideId(obj.songId);
  const note = typeof obj.note === 'string' ? obj.note.trim().slice(0, 160) : '';

  if (!lyricId && !riddleId && !pollId && !statMode && !songId && !note) {
    return null;
  }

  return {
    dateKey,
    lyricId,
    riddleId,
    pollId,
    statMode,
    songId,
    note,
  };
}

export function readCachedDailyOverride(): DailyOverrideConfig | null {
  return safeReadStorageJson<DailyOverrideConfig | null>(DAILY_OVERRIDE_CACHE_KEY, null, (raw) =>
    sanitizeDailyOverrideConfig(raw),
  );
}

export function subscribeDailyOverride(
  onUpdate: (override: DailyOverrideConfig | null) => void,
): Unsubscribe {
  onUpdate(readCachedDailyOverride());
  const ref = doc(db, 'globalState', 'dailyOverride');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const clean = sanitizeDailyOverrideConfig(snap.data());
        safeWriteStorageJson(DAILY_OVERRIDE_CACHE_KEY, clean);
        onUpdate(clean);
      } else {
        safeWriteStorageJson(DAILY_OVERRIDE_CACHE_KEY, null);
        onUpdate(null);
      }
    },
    () => {
      onUpdate(readCachedDailyOverride());
    },
  );
}

export async function adminUpdateDailyOverride(
  input: Omit<DailyOverrideConfig, 'updatedByUid'>,
): Promise<DailyOverrideConfig | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with your verified admin Google account first.');
  }

  const dateKey = sanitizeOverrideDateKey(input.dateKey);
  const lyricId = sanitizeOverrideId(input.lyricId);
  const riddleId = sanitizeOverrideId(input.riddleId);
  const pollId = sanitizeOverrideId(input.pollId);
  const statMode = sanitizeOverrideStatMode(input.statMode);
  const songId = sanitizeOverrideId(input.songId);
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 160) : '';

  const hasSelection = Boolean(lyricId || riddleId || pollId || statMode || songId || note);
  const effectiveDateKey = hasSelection ? dateKey : '';

  const payload = {
    dateKey: effectiveDateKey,
    lyricId: effectiveDateKey ? lyricId : '',
    riddleId: effectiveDateKey ? riddleId : '',
    pollId: effectiveDateKey ? pollId : '',
    statMode: effectiveDateKey ? statMode : '',
    songId: effectiveDateKey ? songId : '',
    note: effectiveDateKey ? note : '',
    updatedByUid: uid,
    updatedAt: serverTimestamp(),
  };

  const normalized = sanitizeDailyOverrideConfig(payload);
  safeWriteStorageJson(DAILY_OVERRIDE_CACHE_KEY, normalized);

  const path = 'globalState/dailyOverride';
  try {
    await setDoc(doc(db, 'globalState', 'dailyOverride'), payload);
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminClearDailyOverride(): Promise<void> {
  await adminUpdateDailyOverride({
    dateKey: '',
    lyricId: '',
    riddleId: '',
    pollId: '',
    statMode: '',
    songId: '',
    note: '',
  });
}

