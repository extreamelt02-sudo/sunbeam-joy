import {
  Unsubscribe,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  SanctuaryAccessory,
  SanctuaryPattern,
  SanctuarySpecies,
} from '../data/content';
import { MIND_MELD_PROMPTS, findTableMatchCountry } from '../data/tableMatchData';
import { PARTING_STAMPS, pickWildcardDilemma } from '../data/tableKeyData';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  assertCleanTableText,
  containsInappropriateLanguage,
  containsUrlOrLink,
} from '../utils/moderation';
import { TableKeyClashItem, TableKeyPayload } from '../utils/tableKeyCodec';
import { normalizeArray, safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';
import { TableMatchPet } from './tableMatchService';

const HIDDEN_KEY_ROOMS_STORAGE = 'sunbeam_hidden_key_rooms_v1';
const MY_KEY_ROOMS_STORAGE = 'sunbeam_recent_key_rooms_v1';
export const KEY_ROOM_TTL_MS = 24 * 60 * 60 * 1000;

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
const VALID_ACCESSORIES = new Set<SanctuaryAccessory>([
  'none',
  'crown',
  'scarf',
  'glasses',
  'flower_crown',
  'wizard_hat',
]);

function sanitizeHexColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function buildStrictTableMatchPet(pet: TableMatchPet, fallbackName = 'Pippa'): TableMatchPet {
  const species = VALID_SPECIES.has(pet.species) ? pet.species : 'flamingo';
  const pattern = VALID_PATTERNS.has(pet.pattern) ? pet.pattern : 'solid';
  const accessory = VALID_ACCESSORIES.has(pet.accessory) ? pet.accessory : 'none';
  const rawName = (pet.petName || '').replace(/\s+/g, ' ').trim().slice(0, 30);
  const safeName =
    rawName && !containsUrlOrLink(rawName) && !containsInappropriateLanguage(rawName)
      ? rawName
      : fallbackName;

  return {
    species,
    petName: safeName,
    primaryColor: sanitizeHexColor(pet.primaryColor, '#F08B98'),
    secondaryColor: sanitizeHexColor(pet.secondaryColor, '#FADCE0'),
    pattern,
    accessory,
  };
}

export function formatFriendlyTableKeyError(
  err: unknown,
  fallback = 'Could not reach shared room storage right now.',
): string {
  if (!(err instanceof Error) || !err.message) return fallback;
  const raw = err.message.trim();
  const lower = raw.toLowerCase();

  const looksLikeFirestoreJson =
    raw.startsWith('{') &&
    (raw.includes('"operationType"') || raw.includes('"authInfo"') || raw.includes('"error"'));

  if (
    looksLikeFirestoreJson ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied')
  ) {
    return 'Shared room storage blocked this save right now. Retry or open a self-contained #keyroom link instead.';
  }

  if (
    lower.includes('client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to fetch')
  ) {
    return 'You appear to be offline or the connection dropped. Retry or use a self-contained #keyroom link.';
  }

  return raw;
}

export type KeyRoomStatus = 'active' | 'appeal_pending' | 'finished' | 'hidden';

export interface KeyRoom {
  id: string;
  status: KeyRoomStatus;
  score: number;
  threshold: 3 | 4;
  creatorVisitorId: string;
  creatorLabel: string;
  creatorCountryCode: string;
  creatorCountryName: string;
  creatorPet: TableMatchPet;
  challengerVisitorId: string;
  challengerLabel: string;
  challengerCountryCode: string;
  challengerCountryName: string;
  challengerPet: TableMatchPet;
  appealLine: string;
  meldPrompt: string;
  clashPrompt: string;
  clashCreatorChoice: string;
  clashChallengerChoice: string;
  turn1CreatorWord: string;
  turn1ChallengerWord: string;
  turn2CreatorLine: string;
  turn2ChallengerLine: string;
  turn3CreatorStamp: string;
  turn3CreatorLine: string;
  turn3ChallengerStamp: string;
  turn3ChallengerLine: string;
  reportedCount: number;
  reported: boolean;
  expiresAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RecentKeyRoomBookmark {
  roomId: string;
  role: 'creator' | 'challenger';
  score: number;
  threshold: number;
  partnerCountryName: string;
  partnerPetName: string;
  expiresAtMs: number;
}

function makeRoomId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `kr_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getHiddenKeyRoomIds(): string[] {
  return safeReadStorageJson<string[]>(HIDDEN_KEY_ROOMS_STORAGE, [], (v) =>
    normalizeArray<string>(v, 100).filter((id) => typeof id === 'string'),
  );
}

export function markKeyRoomHiddenLocally(roomId: string): void {
  const current = getHiddenKeyRoomIds();
  if (!current.includes(roomId)) {
    safeWriteStorageJson(HIDDEN_KEY_ROOMS_STORAGE, [roomId, ...current].slice(0, 100));
  }
}

export function getRecentKeyRooms(): RecentKeyRoomBookmark[] {
  const now = Date.now();
  return safeReadStorageJson<RecentKeyRoomBookmark[]>(MY_KEY_ROOMS_STORAGE, [], (v) =>
    normalizeArray<RecentKeyRoomBookmark>(v, 24).filter(
      (item) =>
        Boolean(item) &&
        typeof item.roomId === 'string' &&
        typeof item.expiresAtMs === 'number' &&
        item.expiresAtMs > now,
    ),
  );
}

export function rememberRecentKeyRoom(entry: RecentKeyRoomBookmark): void {
  const filtered = getRecentKeyRooms().filter((r) => r.roomId !== entry.roomId);
  safeWriteStorageJson(MY_KEY_ROOMS_STORAGE, [entry, ...filtered].slice(0, 24));
}

export function forgetRecentKeyRoom(roomId: string): void {
  const filtered = getRecentKeyRooms().filter((r) => r.roomId !== roomId);
  safeWriteStorageJson(MY_KEY_ROOMS_STORAGE, filtered);
}

export function clearAllRecentKeyRooms(): void {
  safeWriteStorageJson(MY_KEY_ROOMS_STORAGE, []);
}

export async function deleteKeyRoomDoc(roomId: string): Promise<void> {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  forgetRecentKeyRoom(roomId);
  if (!cleanId) return;
  try {
    await deleteDoc(doc(db, 'keyRooms', cleanId));
  } catch {
    // Best-effort cleanup; local bookmark is already removed
  }
}

export function isKeyRoomExpired(room: KeyRoom, nowMs = Date.now()): boolean {
  return nowMs > room.expiresAtMs;
}

function pickSharedMeldPromptText(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const picked = MIND_MELD_PROMPTS[hash % MIND_MELD_PROMPTS.length] ?? MIND_MELD_PROMPTS[0];
  return picked.prompt.slice(0, 120);
}

function pickSharpestClash(
  payload: TableKeyPayload,
  clashes: TableKeyClashItem[],
  roomId: string,
): { prompt: string; creatorChoice: string; challengerChoice: string } {
  const split = clashes.find((c) => !c.matched);
  if (split) {
    return {
      prompt: split.prompt.slice(0, 120),
      creatorChoice: split.creatorChoice.slice(0, 60),
      challengerChoice: split.challengerChoice.slice(0, 60),
    };
  }
  const wildcard = pickWildcardDilemma(`${payload.pet.petName}_${roomId}`);
  return {
    prompt: wildcard.prompt.slice(0, 120),
    creatorChoice: wildcard.stanceA.slice(0, 60),
    challengerChoice: wildcard.stanceB.slice(0, 60),
  };
}

export interface CreateKeyRoomParams {
  payload: TableKeyPayload;
  clashes: TableKeyClashItem[];
  score: number;
  challengerVisitorId: string;
  challengerLabel: string;
  challengerCountryCode: string;
  challengerPet: TableMatchPet;
  appealLine?: string;
  clutchUnlocked?: boolean;
}

function buildNewKeyRoomRecord(params: CreateKeyRoomParams): KeyRoom {
  const roomId = makeRoomId();
  const now = Date.now();
  const expiresAtMs = now + KEY_ROOM_TTL_MS;

  const creatorCountry = findTableMatchCountry(params.payload.countryCode);
  const challengerCountry = findTableMatchCountry(params.challengerCountryCode);

  const cleanCreatorLabel = params.payload.displayLabel
    ? assertCleanTableText(params.payload.displayLabel, 'creator label', 20)
    : '';
  const cleanChallengerLabel = params.challengerLabel
    ? assertCleanTableText(params.challengerLabel, 'display label', 20)
    : '';
  const cleanAppeal = params.appealLine
    ? assertCleanTableText(params.appealLine, 'appeal note', 100)
    : '';

  const passed =
    params.score >= params.payload.threshold || Boolean(params.clutchUnlocked);
  if (!passed && cleanAppeal.length < 2) {
    throw new Error('Write a short 1-line appeal before sending.');
  }

  const normalizedScore = params.clutchUnlocked
    ? Math.max(params.score, params.payload.threshold)
    : Math.max(0, Math.min(5, Math.round(params.score)));

  const clash = pickSharpestClash(params.payload, params.clashes, roomId);
  const meldPrompt = pickSharedMeldPromptText(`${params.payload.countryCode}_${roomId}`);
  const safeChallengerVisitorId =
    params.challengerVisitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) ||
    `v_${now}_${Math.random().toString(36).slice(2, 8)}`;

  return {
    id: roomId,
    status: passed ? 'active' : 'appeal_pending',
    score: normalizedScore,
    threshold: params.payload.threshold,
    creatorVisitorId: '',
    creatorLabel: cleanCreatorLabel,
    creatorCountryCode: creatorCountry.code,
    creatorCountryName: creatorCountry.name.slice(0, 48),
    creatorPet: buildStrictTableMatchPet(params.payload.pet, 'Pippa'),
    challengerVisitorId: safeChallengerVisitorId,
    challengerLabel: cleanChallengerLabel,
    challengerCountryCode: challengerCountry.code,
    challengerCountryName: challengerCountry.name.slice(0, 48),
    challengerPet: buildStrictTableMatchPet(params.challengerPet, 'Pippa'),
    appealLine: passed ? '' : cleanAppeal,
    meldPrompt,
    clashPrompt: clash.prompt,
    clashCreatorChoice: clash.creatorChoice,
    clashChallengerChoice: clash.challengerChoice,
    turn1CreatorWord: '',
    turn1ChallengerWord: '',
    turn2CreatorLine: '',
    turn2ChallengerLine: '',
    turn3CreatorStamp: '',
    turn3CreatorLine: '',
    turn3ChallengerStamp: '',
    turn3ChallengerLine: '',
    reportedCount: 0,
    reported: false,
    expiresAtMs,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export function buildLocalFallbackKeyRoom(params: CreateKeyRoomParams): KeyRoom {
  return buildNewKeyRoomRecord(params);
}

export async function createKeyRoomFromChallenge(params: CreateKeyRoomParams): Promise<KeyRoom> {
  const roomData = buildNewKeyRoomRecord(params);
  const roomId = roomData.id;
  const path = `keyRooms/${roomId}`;

  try {
    await setDoc(doc(db, 'keyRooms', roomId), {
      ...roomData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    rememberRecentKeyRoom({
      roomId,
      role: 'challenger',
      score: roomData.score,
      threshold: roomData.threshold,
      partnerCountryName: roomData.creatorCountryName,
      partnerPetName: roomData.creatorPet.petName,
      expiresAtMs: roomData.expiresAtMs,
    });
    return roomData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function sanitizeKeyRoomDoc(raw: unknown, idFallback: string): KeyRoom | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const now = Date.now();
  const createdAtMs =
    typeof r.createdAtMs === 'number' && Number.isFinite(r.createdAtMs) && r.createdAtMs > 0
      ? r.createdAtMs
      : now;
  const expiresAtMs =
    typeof r.expiresAtMs === 'number' && Number.isFinite(r.expiresAtMs) && r.expiresAtMs > 0
      ? r.expiresAtMs
      : createdAtMs + KEY_ROOM_TTL_MS;
  const updatedAtMs =
    typeof r.updatedAtMs === 'number' && Number.isFinite(r.updatedAtMs) && r.updatedAtMs > 0
      ? r.updatedAtMs
      : createdAtMs;

  const status: KeyRoomStatus =
    r.status === 'active' ||
    r.status === 'appeal_pending' ||
    r.status === 'finished' ||
    r.status === 'hidden'
      ? r.status
      : 'active';

  const creatorCountry = findTableMatchCountry(
    typeof r.creatorCountryCode === 'string' ? r.creatorCountryCode : 'WLD',
  );
  const challengerCountry = findTableMatchCountry(
    typeof r.challengerCountryCode === 'string' ? r.challengerCountryCode : 'WLD',
  );
  const safePet = (val: unknown): TableMatchPet =>
    buildStrictTableMatchPet(
      (val && typeof val === 'object' ? (val as TableMatchPet) : {}) as TableMatchPet,
      'Pippa',
    );
  const safeStr = (val: unknown, maxLen: number, fallback = ''): string =>
    typeof val === 'string' ? val.trim().slice(0, maxLen) : fallback;

  return {
    id: safeStr(r.id, 120, idFallback) || idFallback,
    status,
    score:
      typeof r.score === 'number' && Number.isFinite(r.score)
        ? Math.max(0, Math.min(5, Math.round(r.score)))
        : 3,
    threshold: r.threshold === 4 ? 4 : 3,
    creatorVisitorId: safeStr(r.creatorVisitorId, 120),
    creatorLabel: safeStr(r.creatorLabel, 20),
    creatorCountryCode: creatorCountry.code,
    creatorCountryName: creatorCountry.name.slice(0, 48),
    creatorPet: safePet(r.creatorPet),
    challengerVisitorId: safeStr(r.challengerVisitorId, 120, 'challenger'),
    challengerLabel: safeStr(r.challengerLabel, 20),
    challengerCountryCode: challengerCountry.code,
    challengerCountryName: challengerCountry.name.slice(0, 48),
    challengerPet: safePet(r.challengerPet),
    appealLine: safeStr(r.appealLine, 100),
    meldPrompt: safeStr(r.meldPrompt, 120, 'One cozy afternoon word:'),
    clashPrompt: safeStr(r.clashPrompt, 120, 'Defend your biggest table split!'),
    clashCreatorChoice: safeStr(r.clashCreatorChoice, 60, 'Host pick'),
    clashChallengerChoice: safeStr(r.clashChallengerChoice, 60, 'Challenger pick'),
    turn1CreatorWord: safeStr(r.turn1CreatorWord, 24),
    turn1ChallengerWord: safeStr(r.turn1ChallengerWord, 24),
    turn2CreatorLine: safeStr(r.turn2CreatorLine, 120),
    turn2ChallengerLine: safeStr(r.turn2ChallengerLine, 120),
    turn3CreatorStamp: safeStr(r.turn3CreatorStamp, 30),
    turn3CreatorLine: safeStr(r.turn3CreatorLine, 120),
    turn3ChallengerStamp: safeStr(r.turn3ChallengerStamp, 30),
    turn3ChallengerLine: safeStr(r.turn3ChallengerLine, 120),
    reportedCount:
      typeof r.reportedCount === 'number' && Number.isFinite(r.reportedCount)
        ? Math.max(0, Math.round(r.reportedCount))
        : 0,
    reported: Boolean(r.reported),
    expiresAtMs,
    createdAtMs,
    updatedAtMs,
  };
}

export async function fetchKeyRoom(roomId: string): Promise<KeyRoom | null> {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return null;
  if (getHiddenKeyRoomIds().includes(cleanId)) return null;
  const path = `keyRooms/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'keyRooms', cleanId));
    if (!snap.exists()) return null;
    return sanitizeKeyRoomDoc(snap.data(), cleanId);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeKeyRoom(
  roomId: string,
  onRoom: (room: KeyRoom | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `keyRooms/${roomId}`;
  return onSnapshot(
    doc(db, 'keyRooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(sanitizeKeyRoomDoc(snap.data(), roomId));
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export async function unlockAppealKeyRoom(room: KeyRoom, creatorVisitorId: string): Promise<void> {
  if (room.status !== 'appeal_pending') return;
  if (creatorVisitorId === room.challengerVisitorId) {
    throw new Error('Only the Table Key creator can unlock an appealed room.');
  }
  const now = Date.now();
  if (now > room.expiresAtMs) {
    throw new Error('This Table Key room expired after 24 hours.');
  }
  const path = `keyRooms/${room.id}`;
  try {
    await updateDoc(doc(db, 'keyRooms', room.id), {
      status: 'active',
      creatorVisitorId,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitKeyRoomTurn1(
  room: KeyRoom,
  role: 'creator' | 'challenger',
  visitorId: string,
  rawWord: string,
): Promise<void> {
  if (room.status !== 'active') throw new Error('This room is not active.');
  const now = Date.now();
  if (now > room.expiresAtMs) throw new Error('This Table Key room expired after 24 hours.');

  const trimmedWord = rawWord.trim();
  if (!trimmedWord || /\s/.test(trimmedWord)) {
    throw new Error('Enter a single word without spaces.');
  }
  const cleanWord = assertCleanTableText(trimmedWord, '1-word answer', 24);
  const path = `keyRooms/${room.id}`;

  const patch: Record<string, unknown> = {
    updatedAtMs: now,
    updatedAt: serverTimestamp(),
  };
  if (role === 'creator') {
    if (!room.creatorVisitorId) patch.creatorVisitorId = visitorId;
    patch.turn1CreatorWord = cleanWord;
  } else {
    patch.turn1ChallengerWord = cleanWord;
  }

  try {
    await updateDoc(doc(db, 'keyRooms', room.id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitKeyRoomTurn2(
  room: KeyRoom,
  role: 'creator' | 'challenger',
  visitorId: string,
  rawLine: string,
): Promise<void> {
  if (room.status !== 'active') throw new Error('This room is not active.');
  const now = Date.now();
  if (now > room.expiresAtMs) throw new Error('This Table Key room expired after 24 hours.');

  const cleanLine = assertCleanTableText(rawLine, 'defense line', 120);
  if (cleanLine.length < 2) {
    throw new Error('Write a short line (2–120 chars) to defend your pick.');
  }
  const path = `keyRooms/${room.id}`;

  const patch: Record<string, unknown> = {
    updatedAtMs: now,
    updatedAt: serverTimestamp(),
  };
  if (role === 'creator') {
    if (!room.creatorVisitorId) patch.creatorVisitorId = visitorId;
    patch.turn2CreatorLine = cleanLine;
  } else {
    patch.turn2ChallengerLine = cleanLine;
  }

  try {
    await updateDoc(doc(db, 'keyRooms', room.id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitKeyRoomTurn3(
  room: KeyRoom,
  role: 'creator' | 'challenger',
  visitorId: string,
  stampId: string,
  rawLine: string,
): Promise<void> {
  if (room.status !== 'active') throw new Error('This room is not active.');
  const now = Date.now();
  if (now > room.expiresAtMs) throw new Error('This Table Key room expired after 24 hours.');

  const validStamp = PARTING_STAMPS.find((s) => s.id === stampId)?.id ?? '';
  if (!validStamp) {
    throw new Error('Pick a parting reaction stamp first.');
  }
  const cleanLine = rawLine.trim()
    ? assertCleanTableText(rawLine, 'parting note', 120)
    : '';
  const path = `keyRooms/${room.id}`;

  const creatorDone = role === 'creator' ? true : Boolean(room.turn3CreatorStamp);
  const challengerDone = role === 'challenger' ? true : Boolean(room.turn3ChallengerStamp);
  const nextStatus: KeyRoomStatus = creatorDone && challengerDone ? 'finished' : 'active';

  const patch: Record<string, unknown> = {
    status: nextStatus,
    updatedAtMs: now,
    updatedAt: serverTimestamp(),
  };
  if (role === 'creator') {
    if (!room.creatorVisitorId) patch.creatorVisitorId = visitorId;
    patch.turn3CreatorStamp = validStamp;
    patch.turn3CreatorLine = cleanLine;
  } else {
    patch.turn3ChallengerStamp = validStamp;
    patch.turn3ChallengerLine = cleanLine;
  }

  try {
    await updateDoc(doc(db, 'keyRooms', room.id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reportKeyRoom(room: KeyRoom): Promise<void> {
  markKeyRoomHiddenLocally(room.id);
  if (room.status === 'hidden') return;
  const path = `keyRooms/${room.id}`;
  try {
    await updateDoc(doc(db, 'keyRooms', room.id), {
      reported: true,
      reportedCount: (room.reportedCount ?? 0) + 1,
      status: 'hidden',
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
