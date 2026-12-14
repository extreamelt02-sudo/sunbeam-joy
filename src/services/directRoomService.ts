import {
  Unsubscribe,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  SanctuaryAccessory,
  SanctuaryPattern,
  SanctuarySpecies,
  buildSunbeamShareUrl,
} from '../data/content';
import {
  SKETCH_GUESS_ROUND_SECONDS,
  getSketchGuessPromptById,
  pickRandomSketchGuessPrompt,
} from '../data/sketchGuessPrompts';
import { findTableMatchCountry, pickRandomHotTakePrompt } from '../data/tableMatchData';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { assertCleanTableText, containsInappropriateLanguage, containsUrlOrLink } from '../utils/moderation';
import { MAX_DIRECT_ROOM_PHOTO_CHARS } from '../utils/canvasPhoto';
import { extractFirstHttpsUrlFromText, validateSafeHttpsLink } from '../utils/safeLinks';
import { normalizeArray, safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';
import { TableMatchPet } from './tableMatchService';

const RECENT_DIRECT_ROOMS_STORAGE = 'sunbeam_recent_direct_rooms_v1';
const DIRECT_ROOM_REACTIONS_STORAGE = 'sunbeam_direct_msg_reactions_v1';
export const DIRECT_ROOM_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_DIRECT_ROOM_TEXT_CHARS = 400;

export type DirectRoomStatus = 'active' | 'cleared';
export type DirectRoomMode = 'direct' | 'group';

export const MAX_GROUP_ROOM_PARTICIPANTS = 8;

export interface RoomSeatColorTheme {
  borderClass: string;
  bgClass: string;
  avatarBgClass: string;
  badgeClass: string;
  accentHex: string;
}

export const ROOM_SEAT_PALETTE: readonly RoomSeatColorTheme[] = [
  {
    borderClass: 'border-[#B9CEBC]',
    bgClass: 'bg-[#FFFDF9]',
    avatarBgClass: 'bg-[#E3ECE4]',
    badgeClass: 'bg-[#E3ECE4] text-[#29422C] border-[#C6D8C8]',
    accentHex: '#3A543D',
  },
  {
    borderClass: 'border-[#E2C2B6]',
    bgClass: 'bg-[#FFFBF9]',
    avatarBgClass: 'bg-[#F7E8E2]',
    badgeClass: 'bg-[#F7E8E2] text-[#8F3F28] border-[#E2B7A9]',
    accentHex: '#AC5338',
  },
  {
    borderClass: 'border-[#DFCC9F]',
    bgClass: 'bg-[#FFFDF8]',
    avatarBgClass: 'bg-[#FBF2DC]',
    badgeClass: 'bg-[#FBF2DC] text-[#7A5410] border-[#DFCC9F]',
    accentHex: '#B68222',
  },
  {
    borderClass: 'border-[#BCCEDF]',
    bgClass: 'bg-[#FAFCFF]',
    avatarBgClass: 'bg-[#E6EFF7]',
    badgeClass: 'bg-[#E6EFF7] text-[#2D5070] border-[#BCCEDF]',
    accentHex: '#3B6A94',
  },
  {
    borderClass: 'border-[#CFC1DF]',
    bgClass: 'bg-[#FDFBFF]',
    avatarBgClass: 'bg-[#EFE8F7]',
    badgeClass: 'bg-[#EFE8F7] text-[#533D70] border-[#CFC1DF]',
    accentHex: '#6F5296',
  },
  {
    borderClass: 'border-[#E3BFC8]',
    bgClass: 'bg-[#FFFAFC]',
    avatarBgClass: 'bg-[#F9E7EC]',
    badgeClass: 'bg-[#F9E7EC] text-[#7F3448] border-[#E3BFC8]',
    accentHex: '#A64660',
  },
  {
    borderClass: 'border-[#B6D4CE]',
    bgClass: 'bg-[#FAFFFE]',
    avatarBgClass: 'bg-[#E3F2EF]',
    badgeClass: 'bg-[#E3F2EF] text-[#285B52] border-[#B6D4CE]',
    accentHex: '#367A6E',
  },
  {
    borderClass: 'border-[#D9C7B4]',
    bgClass: 'bg-[#FFFDF9]',
    avatarBgClass: 'bg-[#F3ECE3]',
    badgeClass: 'bg-[#F3ECE3] text-[#5B442E] border-[#D9C7B4]',
    accentHex: '#7D5E40',
  },
];

export function getRoomSeatTheme(colorIndex: number): RoomSeatColorTheme {
  const safe = Math.abs(Math.floor(colorIndex)) % ROOM_SEAT_PALETTE.length;
  return ROOM_SEAT_PALETTE[safe] ?? ROOM_SEAT_PALETTE[0];
}

export function getParticipantColorIndex(
  visitorId: string,
  creatorVisitorId: string,
): number {
  if (!visitorId || visitorId === creatorVisitorId) return 0;
  let hash = 0;
  for (let i = 0; i < visitorId.length; i += 1) {
    hash = (hash * 31 + visitorId.charCodeAt(i)) >>> 0;
  }
  return 1 + (hash % (ROOM_SEAT_PALETTE.length - 1));
}

export type DirectRoomStationId =
  | 'japan_city_pop'
  | 'solo_piano'
  | 'rainy_lofi'
  | 'late_night_jazz'
  | 'west_coast_90s';

export interface LiveRoomStationOption {
  id: DirectRoomStationId;
  label: string;
  emoji: string;
  dialFreq: string;
}

export const LIVE_ROOM_STATIONS: LiveRoomStationOption[] = [
  { id: 'japan_city_pop', label: 'Tokyo City Pop', emoji: '🇯🇵', dialFreq: '84.7 FM' },
  { id: 'solo_piano', label: 'Classical Piano', emoji: '🎹', dialFreq: '89.1 FM' },
  { id: 'rainy_lofi', label: 'Rainy Lo-Fi', emoji: '🌧️', dialFreq: '94.5 FM' },
  { id: 'late_night_jazz', label: 'Late-Night Jazz', emoji: '🎷', dialFreq: '103.3 FM' },
  { id: 'west_coast_90s', label: '90s West Coast', emoji: '📻', dialFreq: '98.9 FM' },
];

export type DirectMessageReactionKey = 'cheers' | 'love' | 'cozy' | 'haha';

export type DirectMessageReactions = Record<DirectMessageReactionKey, number>;

export const DIRECT_MESSAGE_REACTION_OPTIONS: {
  key: DirectMessageReactionKey;
  emoji: string;
  label: string;
}[] = [
  { key: 'cheers', emoji: '☕', label: 'Cheers' },
  { key: 'love', emoji: '✨', label: 'Love this' },
  { key: 'cozy', emoji: '🌧️', label: 'Cozy' },
  { key: 'haha', emoji: '😂', label: 'Haha' },
];

export function createEmptyDirectReactions(): DirectMessageReactions {
  return { cheers: 0, love: 0, cozy: 0, haha: 0 };
}

export type TttMark = 'X' | 'O';
export type TttCellValue = '' | TttMark;
export type TttWinnerValue = '' | TttMark | 'draw';
export type HotTakeChoice = '' | 'a' | 'b';
export type SketchGuessMode = 'free' | 'guess';
export type SketchGuessStatus = 'idle' | 'drawing' | 'won' | 'timeout';
export type GroupTimerMode = 'off' | 'focus' | 'break';

export interface DirectRoom {
  id: string;
  status: DirectRoomStatus;
  roomMode: DirectRoomMode;
  maxParticipants: number;
  creatorVisitorId: string;
  creatorLabel: string;
  creatorCountryCode: string;
  creatorCountryName: string;
  creatorPet: TableMatchPet;
  clearedAtMs: number;
  sketchClearedAtMs: number;
  expiresAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
  radioStationId: '' | DirectRoomStationId;
  radioPlaying: boolean;
  radioUpdatedBy: string;
  radioUpdatedAtMs: number;
  waveId: string;
  waveSenderVisitorId: string;
  waveSenderLabel: string;
  wavePet: TableMatchPet | null;
  waveSentAtMs: number;
  typingVisitorId: string;
  typingLabel: string;
  typingUntilMs: number;
  hostLastSeenMs: number;
  guestVisitorId: string;
  guestLabel: string;
  guestLastSeenMs: number;
  tttBoard: TttCellValue[];
  tttTurn: TttMark;
  tttWinner: TttWinnerValue;
  tttHostScore: number;
  tttGuestScore: number;
  tttRound: number;
  tttUpdatedAtMs: number;
  hotTakePromptId: string;
  hotTakeHostChoice: HotTakeChoice;
  hotTakeGuestChoice: HotTakeChoice;
  hotTakeUpdatedAtMs: number;
  sketchGuessMode: SketchGuessMode;
  sketchGuessStatus: SketchGuessStatus;
  sketchGuessDrawerId: string;
  sketchGuessDrawerLabel: string;
  sketchGuessNextDrawerId: string;
  sketchGuessPromptId: string;
  sketchGuessEndsAtMs: number;
  sketchGuessRound: number;
  sketchGuessWinnerId: string;
  sketchGuessWinnerLabel: string;
  sketchGuessWinnerWord: string;
  sketchGuessScores: Record<string, number>;
  groupTimerMode: GroupTimerMode;
  groupTimerSessionId: string;
  groupTimerDurationSec: number;
  groupTimerStartedAtMs: number;
  groupTimerEndsAtMs: number;
  groupTimerUpdatedBy: string;
}

export interface DirectRoomMessage {
  id: string;
  roomId: string;
  senderVisitorId: string;
  senderLabel: string;
  senderCountryCode: string;
  senderCountryName: string;
  senderPet: TableMatchPet;
  text: string;
  linkUrl: string;
  linkDomain: string;
  linkTitle: string;
  photoDataUrl: string;
  reactions: DirectMessageReactions;
  expiresAtMs: number;
  createdAtMs: number;
}

export interface DirectRoomParticipant {
  id: string;
  roomId: string;
  label: string;
  countryCode: string;
  countryName: string;
  pet: TableMatchPet;
  colorIndex: number;
  joinedAtMs: number;
  lastSeenMs: number;
  active: boolean;
  expiresAtMs: number;
  updatedAtMs: number;
}

export interface DirectRoomStroke {
  id: string;
  roomId: string;
  authorVisitorId: string;
  authorLabel: string;
  color: string;
  width: number;
  points: number[];
  expiresAtMs: number;
  createdAtMs: number;
}

export interface RecentDirectRoomBookmark {
  roomId: string;
  roomMode?: DirectRoomMode;
  creatorLabel: string;
  creatorCountryName: string;
  creatorPetName: string;
  expiresAtMs: number;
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

function buildStrictDirectPet(pet: TableMatchPet, fallbackName = 'Pippa'): TableMatchPet {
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

function makeDirectRoomId(roomMode: DirectRoomMode = 'direct'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const prefix = roomMode === 'group' ? 'gr' : 'dr';
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeDirectMessageId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `msg_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function inferRoomModeFromId(roomId: string): DirectRoomMode {
  return roomId.startsWith('gr_') ? 'group' : 'direct';
}

export function buildDirectRoomShareUrl(roomId: string, roomMode?: DirectRoomMode): string {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  const resolvedMode = roomMode ?? inferRoomModeFromId(cleanId);
  const hashKey = resolvedMode === 'group' ? 'grouproom' : 'chatroom';
  return buildSunbeamShareUrl(`#${hashKey}=${cleanId}`);
}

export function parseChatroomLinkInput(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/#(?:chatroom|grouproom)=([^&\s]+)/i);
  if (match && match[1]) {
    try {
      const decoded = decodeURIComponent(match[1]).replace(/[^a-zA-Z0-9_-]/g, '');
      return /^[a-zA-Z0-9_-]{4,128}$/.test(decoded) ? decoded : null;
    } catch {
      return null;
    }
  }
  if (/^(?:dr|gr)_[a-zA-Z0-9_-]{4,120}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function formatFriendlyDirectRoomError(
  err: unknown,
  fallback = 'Could not reach the Cozy Room right now. Please try again.',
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
    return 'Room storage could not save right now. Check connection or retry in a moment.';
  }

  if (
    lower.includes('client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('failed to fetch')
  ) {
    return 'You appear to be offline or the connection dropped. Reconnect and try again.';
  }

  return raw;
}

function notifyRecentRoomsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sunbeam-recent-rooms-changed'));
  }
}

export function getRecentDirectRooms(): RecentDirectRoomBookmark[] {
  const now = Date.now();
  return safeReadStorageJson<RecentDirectRoomBookmark[]>(RECENT_DIRECT_ROOMS_STORAGE, [], (v) =>
    normalizeArray<RecentDirectRoomBookmark>(v, 24).filter(
      (item) =>
        Boolean(item) &&
        typeof item.roomId === 'string' &&
        typeof item.expiresAtMs === 'number' &&
        item.expiresAtMs > now,
    ),
  );
}

export function rememberRecentDirectRoom(entry: RecentDirectRoomBookmark): void {
  const normalized: RecentDirectRoomBookmark = {
    ...entry,
    roomMode: entry.roomMode ?? inferRoomModeFromId(entry.roomId),
  };
  const filtered = getRecentDirectRooms().filter((r) => r.roomId !== normalized.roomId);
  safeWriteStorageJson(RECENT_DIRECT_ROOMS_STORAGE, [normalized, ...filtered].slice(0, 24));
  notifyRecentRoomsChanged();
}

export function forgetRecentDirectRoom(roomId: string): void {
  const filtered = getRecentDirectRooms().filter((r) => r.roomId !== roomId);
  safeWriteStorageJson(RECENT_DIRECT_ROOMS_STORAGE, filtered);
  notifyRecentRoomsChanged();
}

export function clearAllRecentDirectRooms(): void {
  safeWriteStorageJson(RECENT_DIRECT_ROOMS_STORAGE, []);
  notifyRecentRoomsChanged();
}

export function isDirectRoomExpired(room: DirectRoom, nowMs = Date.now()): boolean {
  return nowMs > room.expiresAtMs;
}

const VALID_STATION_IDS = new Set<DirectRoomStationId>([
  'japan_city_pop',
  'solo_piano',
  'rainy_lofi',
  'late_night_jazz',
  'west_coast_90s',
]);

function sanitizeDirectReactions(raw: unknown): DirectMessageReactions {
  const base = createEmptyDirectReactions();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const clampCount = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(10000, Math.floor(v)) : 0;
  return {
    cheers: clampCount(obj.cheers),
    love: clampCount(obj.love),
    cozy: clampCount(obj.cozy),
    haha: clampCount(obj.haha),
  };
}

export function createEmptyTttBoard(): TttCellValue[] {
  return ['', '', '', '', '', '', '', '', ''];
}

export const TTT_WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function evaluateTttBoard(board: TttCellValue[]): {
  winner: TttWinnerValue;
  line: [number, number, number] | null;
} {
  for (const line of TTT_WIN_LINES) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) {
      return { winner: mark, line };
    }
  }
  if (board.every((cell) => cell === 'X' || cell === 'O')) {
    return { winner: 'draw', line: null };
  }
  return { winner: '', line: null };
}

function sanitizeTttBoard(raw: unknown): TttCellValue[] {
  if (!Array.isArray(raw) || raw.length !== 9) return createEmptyTttBoard();
  return raw.map((cell) => (cell === 'X' || cell === 'O' ? cell : ''));
}

export function sanitizeDirectRoomDoc(raw: unknown, idFallback: string): DirectRoom | null {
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
      : createdAtMs + DIRECT_ROOM_TTL_MS;
  const updatedAtMs =
    typeof r.updatedAtMs === 'number' && Number.isFinite(r.updatedAtMs) && r.updatedAtMs > 0
      ? r.updatedAtMs
      : createdAtMs;
  const clearedAtMs =
    typeof r.clearedAtMs === 'number' && Number.isFinite(r.clearedAtMs) && r.clearedAtMs >= 0
      ? r.clearedAtMs
      : 0;

  const creatorCountry = findTableMatchCountry(
    typeof r.creatorCountryCode === 'string' ? r.creatorCountryCode : 'WLD',
  );
  const safeStr = (val: unknown, maxLen: number, fallback = ''): string =>
    typeof val === 'string' ? val.trim().slice(0, maxLen) : fallback;
  const safeMs = (val: unknown): number =>
    typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0;
  const clampInt = (val: unknown, min: number, max: number, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(min, Math.min(max, Math.floor(val)))
      : fallback;

  const rawStation = safeStr(r.radioStationId, 40) as DirectRoomStationId;
  const radioStationId = VALID_STATION_IDS.has(rawStation) ? rawStation : '';

  const hasWavePet =
    r.wavePet &&
    typeof r.wavePet === 'object' &&
    Object.keys(r.wavePet as Record<string, unknown>).length > 0;

  const tttWinner: TttWinnerValue =
    r.tttWinner === 'X' || r.tttWinner === 'O' || r.tttWinner === 'draw' ? r.tttWinner : '';
  const hotTakeHostChoice: HotTakeChoice =
    r.hotTakeHostChoice === 'a' || r.hotTakeHostChoice === 'b' ? r.hotTakeHostChoice : '';
  const hotTakeGuestChoice: HotTakeChoice =
    r.hotTakeGuestChoice === 'a' || r.hotTakeGuestChoice === 'b' ? r.hotTakeGuestChoice : '';

  const resolvedId = safeStr(r.id, 120, idFallback) || idFallback;
  const resolvedMode: DirectRoomMode =
    r.roomMode === 'group' || r.roomMode === 'direct'
      ? r.roomMode
      : inferRoomModeFromId(resolvedId);
  const resolvedMax =
    typeof r.maxParticipants === 'number' && Number.isFinite(r.maxParticipants)
      ? Math.max(2, Math.min(MAX_GROUP_ROOM_PARTICIPANTS, Math.round(r.maxParticipants)))
      : resolvedMode === 'group'
        ? MAX_GROUP_ROOM_PARTICIPANTS
        : 2;

  const sanitizeSketchScores = (rawScores: unknown): Record<string, number> => {
    const out: Record<string, number> = {};
    if (!rawScores || typeof rawScores !== 'object' || Array.isArray(rawScores)) return out;
    for (const [k, val] of Object.entries(rawScores as Record<string, unknown>).slice(0, 16)) {
      const cleanKey = k.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
      if (!cleanKey) continue;
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        out[cleanKey] = Math.min(999, Math.floor(val));
      }
    }
    return out;
  };

  const sketchGuessMode: SketchGuessMode = r.sketchGuessMode === 'guess' ? 'guess' : 'free';
  const sketchGuessStatus: SketchGuessStatus =
    r.sketchGuessStatus === 'drawing' ||
    r.sketchGuessStatus === 'won' ||
    r.sketchGuessStatus === 'timeout'
      ? r.sketchGuessStatus
      : 'idle';
  const groupTimerMode: GroupTimerMode =
    r.groupTimerMode === 'focus' || r.groupTimerMode === 'break' ? r.groupTimerMode : 'off';

  return {
    id: resolvedId,
    status: r.status === 'cleared' ? 'cleared' : 'active',
    roomMode: resolvedMode,
    maxParticipants: resolvedMax,
    creatorVisitorId: safeStr(r.creatorVisitorId, 120, 'creator'),
    creatorLabel: safeStr(r.creatorLabel, 24),
    creatorCountryCode: creatorCountry.code,
    creatorCountryName: creatorCountry.name.slice(0, 48),
    creatorPet: buildStrictDirectPet(
      (r.creatorPet && typeof r.creatorPet === 'object' ? r.creatorPet : {}) as TableMatchPet,
      'Pippa',
    ),
    clearedAtMs,
    sketchClearedAtMs: safeMs(r.sketchClearedAtMs),
    expiresAtMs,
    createdAtMs,
    updatedAtMs,
    radioStationId,
    radioPlaying: Boolean(r.radioPlaying),
    radioUpdatedBy: safeStr(r.radioUpdatedBy, 24),
    radioUpdatedAtMs: safeMs(r.radioUpdatedAtMs),
    waveId: safeStr(r.waveId, 64).replace(/[^a-zA-Z0-9_-]/g, ''),
    waveSenderVisitorId: safeStr(r.waveSenderVisitorId, 120),
    waveSenderLabel: safeStr(r.waveSenderLabel, 24),
    wavePet: hasWavePet ? buildStrictDirectPet(r.wavePet as TableMatchPet, 'Pippa') : null,
    waveSentAtMs: safeMs(r.waveSentAtMs),
    typingVisitorId: safeStr(r.typingVisitorId, 120),
    typingLabel: safeStr(r.typingLabel, 24),
    typingUntilMs: safeMs(r.typingUntilMs),
    hostLastSeenMs: safeMs(r.hostLastSeenMs),
    guestVisitorId: safeStr(r.guestVisitorId, 120),
    guestLabel: safeStr(r.guestLabel, 24),
    guestLastSeenMs: safeMs(r.guestLastSeenMs),
    tttBoard: sanitizeTttBoard(r.tttBoard),
    tttTurn: r.tttTurn === 'O' ? 'O' : 'X',
    tttWinner,
    tttHostScore: clampInt(r.tttHostScore, 0, 10, 0),
    tttGuestScore: clampInt(r.tttGuestScore, 0, 10, 0),
    tttRound: clampInt(r.tttRound, 1, 20, 1),
    tttUpdatedAtMs: safeMs(r.tttUpdatedAtMs),
    hotTakePromptId: safeStr(r.hotTakePromptId, 48).replace(/[^a-zA-Z0-9_-]/g, ''),
    hotTakeHostChoice,
    hotTakeGuestChoice,
    hotTakeUpdatedAtMs: safeMs(r.hotTakeUpdatedAtMs),
    sketchGuessMode,
    sketchGuessStatus,
    sketchGuessDrawerId: safeStr(r.sketchGuessDrawerId, 120).replace(/[^a-zA-Z0-9_-]/g, ''),
    sketchGuessDrawerLabel: safeStr(r.sketchGuessDrawerLabel, 24),
    sketchGuessNextDrawerId: safeStr(r.sketchGuessNextDrawerId, 120).replace(/[^a-zA-Z0-9_-]/g, ''),
    sketchGuessPromptId: safeStr(r.sketchGuessPromptId, 48).replace(/[^a-zA-Z0-9_-]/g, ''),
    sketchGuessEndsAtMs: safeMs(r.sketchGuessEndsAtMs),
    sketchGuessRound: clampInt(r.sketchGuessRound, 0, 500, 0),
    sketchGuessWinnerId: safeStr(r.sketchGuessWinnerId, 120).replace(/[^a-zA-Z0-9_-]/g, ''),
    sketchGuessWinnerLabel: safeStr(r.sketchGuessWinnerLabel, 24),
    sketchGuessWinnerWord: safeStr(r.sketchGuessWinnerWord, 64),
    sketchGuessScores: sanitizeSketchScores(r.sketchGuessScores),
    groupTimerMode,
    groupTimerSessionId: safeStr(r.groupTimerSessionId, 64).replace(/[^a-zA-Z0-9_-]/g, ''),
    groupTimerDurationSec: clampInt(r.groupTimerDurationSec, 0, 3600, 0),
    groupTimerStartedAtMs: safeMs(r.groupTimerStartedAtMs),
    groupTimerEndsAtMs: safeMs(r.groupTimerEndsAtMs),
    groupTimerUpdatedBy: safeStr(r.groupTimerUpdatedBy, 24),
  };
}

export function sanitizeDirectRoomMessageDoc(
  raw: unknown,
  idFallback: string,
  roomIdFallback: string,
): DirectRoomMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const now = Date.now();
  const timestampFallback =
    r.createdAt && typeof (r.createdAt as { toMillis?: unknown }).toMillis === 'function'
      ? (r.createdAt as { toMillis: () => number }).toMillis()
      : now;
  const createdAtMs =
    typeof r.createdAtMs === 'number' && Number.isFinite(r.createdAtMs) && r.createdAtMs > 0
      ? r.createdAtMs
      : Number.isFinite(timestampFallback) && timestampFallback > 0
        ? timestampFallback
        : now;
  const expiresAtMs =
    typeof r.expiresAtMs === 'number' && Number.isFinite(r.expiresAtMs) && r.expiresAtMs > 0
      ? r.expiresAtMs
      : createdAtMs + DIRECT_ROOM_TTL_MS;

  const senderCountry = findTableMatchCountry(
    typeof r.senderCountryCode === 'string' ? r.senderCountryCode : 'WLD',
  );
  const safeStr = (val: unknown, maxLen: number, fallback = ''): string =>
    typeof val === 'string' ? val.trim().slice(0, maxLen) : fallback;

  const rawPhoto = typeof r.photoDataUrl === 'string' ? r.photoDataUrl.trim() : '';
  const safePhoto =
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawPhoto) &&
    rawPhoto.length <= MAX_DIRECT_ROOM_PHOTO_CHARS + 4400
      ? rawPhoto
      : '';

  const rawLinkUrl = safeStr(r.linkUrl, 260);
  const safeLinkUrl = /^https:\/\/[^\s<>"'`]+$/i.test(rawLinkUrl) ? rawLinkUrl : '';

  return {
    id: safeStr(r.id, 120, idFallback) || idFallback,
    roomId: safeStr(r.roomId, 120, roomIdFallback) || roomIdFallback,
    senderVisitorId: safeStr(r.senderVisitorId, 120, 'friend'),
    senderLabel: safeStr(r.senderLabel, 24) || 'Cozy Friend',
    senderCountryCode: senderCountry.code,
    senderCountryName: senderCountry.name.slice(0, 48),
    senderPet: buildStrictDirectPet(
      (r.senderPet && typeof r.senderPet === 'object' ? r.senderPet : {}) as TableMatchPet,
      'Pippa',
    ),
    text: safeStr(r.text, MAX_DIRECT_ROOM_TEXT_CHARS),
    linkUrl: safeLinkUrl,
    linkDomain: safeLinkUrl ? safeStr(r.linkDomain, 100) : '',
    linkTitle: safeLinkUrl ? safeStr(r.linkTitle, 120) : '',
    photoDataUrl: safePhoto,
    reactions: sanitizeDirectReactions(r.reactions),
    expiresAtMs,
    createdAtMs,
  };
}

export async function createDirectRoom(params: {
  visitorId: string;
  label: string;
  countryCode: string;
  pet: TableMatchPet;
  roomMode?: DirectRoomMode;
}): Promise<DirectRoom> {
  const roomMode: DirectRoomMode = params.roomMode === 'group' ? 'group' : 'direct';
  const maxParticipants = roomMode === 'group' ? MAX_GROUP_ROOM_PARTICIPANTS : 2;
  const roomId = makeDirectRoomId(roomMode);
  const now = Date.now();
  const expiresAtMs = now + DIRECT_ROOM_TTL_MS;
  const country = findTableMatchCountry(params.countryCode);

  const safeVisitorId =
    params.visitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) ||
    `v_${now}_${Math.random().toString(36).slice(2, 8)}`;

  const cleanLabel = params.label.trim()
    ? assertCleanTableText(params.label, 'your display name', 24)
    : params.pet.petName.slice(0, 24) || 'Host';

  const strictPet = buildStrictDirectPet(params.pet, 'Pippa');

  const initialHotTake = pickRandomHotTakePrompt();

  const record: DirectRoom = {
    id: roomId,
    status: 'active',
    roomMode,
    maxParticipants,
    creatorVisitorId: safeVisitorId,
    creatorLabel: cleanLabel,
    creatorCountryCode: country.code,
    creatorCountryName: country.name.slice(0, 48),
    creatorPet: strictPet,
    clearedAtMs: 0,
    sketchClearedAtMs: 0,
    expiresAtMs,
    createdAtMs: now,
    updatedAtMs: now,
    radioStationId: '',
    radioPlaying: false,
    radioUpdatedBy: '',
    radioUpdatedAtMs: 0,
    waveId: '',
    waveSenderVisitorId: '',
    waveSenderLabel: '',
    wavePet: null,
    waveSentAtMs: 0,
    typingVisitorId: '',
    typingLabel: '',
    typingUntilMs: 0,
    hostLastSeenMs: now,
    guestVisitorId: '',
    guestLabel: '',
    guestLastSeenMs: 0,
    tttBoard: createEmptyTttBoard(),
    tttTurn: 'X',
    tttWinner: '',
    tttHostScore: 0,
    tttGuestScore: 0,
    tttRound: 1,
    tttUpdatedAtMs: 0,
    hotTakePromptId: initialHotTake.id,
    hotTakeHostChoice: '',
    hotTakeGuestChoice: '',
    hotTakeUpdatedAtMs: 0,
    sketchGuessMode: 'free',
    sketchGuessStatus: 'idle',
    sketchGuessDrawerId: '',
    sketchGuessDrawerLabel: '',
    sketchGuessNextDrawerId: '',
    sketchGuessPromptId: '',
    sketchGuessEndsAtMs: 0,
    sketchGuessRound: 0,
    sketchGuessWinnerId: '',
    sketchGuessWinnerLabel: '',
    sketchGuessWinnerWord: '',
    sketchGuessScores: {},
    groupTimerMode: 'off',
    groupTimerSessionId: '',
    groupTimerDurationSec: 0,
    groupTimerStartedAtMs: 0,
    groupTimerEndsAtMs: 0,
    groupTimerUpdatedBy: '',
  };

  const path = `directRooms/${roomId}`;
  try {
    await setDoc(doc(db, 'directRooms', roomId), {
      ...record,
      wavePet: {},
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    rememberRecentDirectRoom({
      roomId,
      roomMode,
      creatorLabel: record.creatorLabel,
      creatorCountryName: record.creatorCountryName,
      creatorPetName: record.creatorPet.petName,
      expiresAtMs,
    });
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchDirectRoom(roomId: string): Promise<DirectRoom | null> {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return null;
  const path = `directRooms/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'directRooms', cleanId));
    if (!snap.exists()) return null;
    return sanitizeDirectRoomDoc(snap.data(), cleanId);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeDirectRoom(
  roomId: string,
  onRoom: (room: DirectRoom | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `directRooms/${cleanId}`;
  return onSnapshot(
    doc(db, 'directRooms', cleanId),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(sanitizeDirectRoomDoc(snap.data(), cleanId));
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export function subscribeDirectRoomMessages(
  roomId: string,
  clearedAtMs: number,
  onMessages: (messages: DirectRoomMessage[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `directRooms/${cleanId}/messages`;
  const q = query(
    collection(db, 'directRooms', cleanId, 'messages'),
    orderBy('createdAtMs', 'desc'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const parsed: DirectRoomMessage[] = [];
      for (const docSnap of snapshot.docs) {
        const msg = sanitizeDirectRoomMessageDoc(docSnap.data(), docSnap.id, cleanId);
        if (!msg) continue;
        if (clearedAtMs > 0 && msg.createdAtMs <= clearedAtMs) continue;
        if (now > msg.expiresAtMs) continue;
        parsed.push(msg);
      }
      parsed.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onMessages(parsed);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export interface SendDirectRoomMessageParams {
  room: DirectRoom;
  senderVisitorId: string;
  senderLabel: string;
  senderCountryCode: string;
  senderPet: TableMatchPet;
  rawText: string;
  rawLinkUrl?: string;
  photoDataUrl?: string;
}

export function prepareDirectRoomMessage(
  params: SendDirectRoomMessageParams,
): DirectRoomMessage {
  const now = Date.now();
  if (params.room.status !== 'active') {
    throw new Error('This 1-on-1 room was closed and cleared.');
  }
  if (now > params.room.expiresAtMs) {
    throw new Error('This 1-on-1 room expired after 24 hours.');
  }

  let workingText = params.rawText.replace(/\s+/g, ' ').trim();
  let candidateLink = (params.rawLinkUrl ?? '').trim();

  // Auto-promote an https:// link pasted directly inside the message field into a safe link preview card
  if (!candidateLink) {
    const inlineHttps = extractFirstHttpsUrlFromText(workingText);
    if (inlineHttps) {
      candidateLink = inlineHttps;
      workingText = workingText.replace(inlineHttps, '').replace(/\s+/g, ' ').trim();
    }
  }

  let linkUrl = '';
  let linkDomain = '';
  let linkTitle = '';

  if (candidateLink) {
    const validated = validateSafeHttpsLink(candidateLink);
    linkUrl = validated.url;
    linkDomain = validated.domain;
    linkTitle = validated.title;
  }

  // Remaining text must be clean (links go strictly in the validated https:// preview card fields)
  const cleanText = workingText
    ? assertCleanTableText(workingText, 'your note', MAX_DIRECT_ROOM_TEXT_CHARS)
    : '';

  const photoDataUrl = (params.photoDataUrl ?? '').trim();
  if (photoDataUrl) {
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photoDataUrl)) {
      throw new Error('Snapshots must be compressed Canvas JPEG, PNG, or WebP photos.');
    }
    if (photoDataUrl.length > MAX_DIRECT_ROOM_PHOTO_CHARS + 4400) {
      throw new Error('Compressed snapshot exceeded the 100 KB room cap.');
    }
  }

  if (!cleanText && !linkUrl && !photoDataUrl) {
    throw new Error('Write a note, attach an https:// link, or pick a photo snapshot first.');
  }

  const safeVisitorId =
    params.senderVisitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) ||
    `v_${now}_${Math.random().toString(36).slice(2, 8)}`;

  const cleanSenderLabel = params.senderLabel.trim()
    ? assertCleanTableText(params.senderLabel, 'your display name', 24)
    : params.senderPet.petName.slice(0, 24) || 'Cozy Friend';

  const senderCountry = findTableMatchCountry(params.senderCountryCode);
  const messageId = makeDirectMessageId();
  const expiresAtMs = Math.min(params.room.expiresAtMs, now + DIRECT_ROOM_TTL_MS);

  return {
    id: messageId,
    roomId: params.room.id,
    senderVisitorId: safeVisitorId,
    senderLabel: cleanSenderLabel,
    senderCountryCode: senderCountry.code,
    senderCountryName: senderCountry.name.slice(0, 48),
    senderPet: buildStrictDirectPet(params.senderPet, 'Pippa'),
    text: cleanText,
    linkUrl,
    linkDomain,
    linkTitle,
    photoDataUrl,
    reactions: createEmptyDirectReactions(),
    expiresAtMs,
    createdAtMs: now,
  };
}

export async function commitDirectRoomMessage(record: DirectRoomMessage): Promise<DirectRoomMessage> {
  const path = `directRooms/${record.roomId}/messages/${record.id}`;
  try {
    await setDoc(doc(db, 'directRooms', record.roomId, 'messages', record.id), {
      ...record,
      createdAt: serverTimestamp(),
    });
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function sendDirectRoomMessage(
  params: SendDirectRoomMessageParams,
): Promise<DirectRoomMessage> {
  const record = prepareDirectRoomMessage(params);
  return commitDirectRoomMessage(record);
}

export async function syncDirectRoomRadio(
  room: DirectRoom,
  params: {
    stationId: '' | DirectRoomStationId;
    playing: boolean;
    updatedBy: string;
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const rawLabel = params.updatedBy.replace(/\s+/g, ' ').trim().slice(0, 24);
  const safeUpdatedBy =
    rawLabel && !containsUrlOrLink(rawLabel) && !containsInappropriateLanguage(rawLabel)
      ? rawLabel
      : 'Friend';
  const stationId = params.stationId && VALID_STATION_IDS.has(params.stationId) ? params.stationId : '';
  const path = `directRooms/${room.id}`;
  try {
    await updateDoc(doc(db, 'directRooms', room.id), {
      radioStationId: stationId,
      radioPlaying: Boolean(params.playing && stationId),
      radioUpdatedBy: safeUpdatedBy,
      radioUpdatedAtMs: now,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendDirectRoomPetWave(
  room: DirectRoom,
  params: {
    visitorId: string;
    label: string;
    pet: TableMatchPet;
  },
): Promise<{
  waveId: string;
  waveSenderVisitorId: string;
  waveSenderLabel: string;
  wavePet: TableMatchPet;
  waveSentAtMs: number;
} | null> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return null;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const safeVisitorId =
    params.visitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) ||
    `v_${now}_${Math.random().toString(36).slice(2, 8)}`;
  const rawLabel = params.label.replace(/\s+/g, ' ').trim().slice(0, 24);
  const strictPet = buildStrictDirectPet(params.pet, 'Pippa');
  const safeLabel =
    rawLabel && !containsUrlOrLink(rawLabel) && !containsInappropriateLanguage(rawLabel)
      ? rawLabel
      : strictPet.petName.slice(0, 24) || 'Friend';
  const waveId = `wave_${now}_${Math.random().toString(36).slice(2, 7)}`.replace(/[^a-zA-Z0-9_-]/g, '');

  const path = `directRooms/${room.id}`;
  try {
    await updateDoc(doc(db, 'directRooms', room.id), {
      waveId,
      waveSenderVisitorId: safeVisitorId,
      waveSenderLabel: safeLabel,
      wavePet: strictPet,
      waveSentAtMs: now,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
    return {
      waveId,
      waveSenderVisitorId: safeVisitorId,
      waveSenderLabel: safeLabel,
      wavePet: strictPet,
      waveSentAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDirectRoomTyping(
  room: DirectRoom,
  params: {
    visitorId: string;
    label: string;
    isTyping: boolean;
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const safeVisitorId = params.visitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  const rawLabel = params.label.replace(/\s+/g, ' ').trim().slice(0, 24);
  const safeLabel =
    rawLabel && !containsUrlOrLink(rawLabel) && !containsInappropriateLanguage(rawLabel)
      ? rawLabel
      : 'Friend';
  try {
    await updateDoc(doc(db, 'directRooms', room.id), {
      typingVisitorId: params.isTyping ? safeVisitorId : '',
      typingLabel: params.isTyping ? safeLabel : '',
      typingUntilMs: params.isTyping ? now + 4800 : 0,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking soft status; silently ignore transient offline/typing failures
  }
}

export function readStoredDirectReactions(): Record<string, DirectMessageReactionKey[]> {
  return safeReadStorageJson<Record<string, DirectMessageReactionKey[]>>(
    DIRECT_ROOM_REACTIONS_STORAGE,
    {},
    (val) => {
      if (!val || typeof val !== 'object' || Array.isArray(val)) return {};
      const out: Record<string, DirectMessageReactionKey[]> = {};
      const validKeys = new Set<DirectMessageReactionKey>(['cheers', 'love', 'cozy', 'haha']);
      for (const [k, list] of Object.entries(val as Record<string, unknown>).slice(0, 150)) {
        if (Array.isArray(list)) {
          out[k] = list.filter(
            (item): item is DirectMessageReactionKey =>
              typeof item === 'string' && validKeys.has(item as DirectMessageReactionKey),
          );
        }
      }
      return out;
    },
  );
}

export function writeStoredDirectReactions(map: Record<string, DirectMessageReactionKey[]>): void {
  const entries = Object.entries(map).slice(-120);
  safeWriteStorageJson(DIRECT_ROOM_REACTIONS_STORAGE, Object.fromEntries(entries));
}

export async function toggleDirectMessageReaction(
  roomId: string,
  messageId: string,
  reactionKey: DirectMessageReactionKey,
  delta: 1 | -1,
): Promise<void> {
  const cleanRoomId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanMsgId = messageId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanRoomId || !cleanMsgId) return;
  const ref = doc(db, 'directRooms', cleanRoomId, 'messages', cleanMsgId);
  const path = `directRooms/${cleanRoomId}/messages/${cleanMsgId}`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const current = sanitizeDirectReactions((snap.data() as Record<string, unknown>).reactions);
      const nextVal = Math.max(0, Math.min(10000, current[reactionKey] + delta));
      tx.update(ref, {
        reactions: {
          ...current,
          [reactionKey]: nextVal,
        },
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDirectRoomDoc(roomId: string): Promise<void> {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  forgetRecentDirectRoom(roomId);
  if (!cleanId) return;
  try {
    await deleteDoc(doc(db, 'directRooms', cleanId));
  } catch {
    // Fallback: mark cleared if delete failed due to transient issue
    try {
      const now = Date.now();
      await updateDoc(doc(db, 'directRooms', cleanId), {
        status: 'cleared',
        clearedAtMs: now,
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Room may already be deleted or offline; localStorage entry is cleared
    }
  }
}

export async function leaveAndClearDirectRoom(room: DirectRoom): Promise<void> {
  forgetRecentDirectRoom(room.id);
  const path = `directRooms/${room.id}`;
  try {
    await deleteDoc(doc(db, 'directRooms', room.id));
  } catch (error) {
    if (room.status === 'cleared') return;
    const now = Date.now();
    try {
      await updateDoc(doc(db, 'directRooms', room.id), {
        status: 'cleared',
        clearedAtMs: Math.max(now, room.createdAtMs),
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
    } catch {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

function sanitizeDirectVisitorLabel(rawLabel: string, fallback = 'Friend'): string {
  const cleaned = rawLabel.replace(/\s+/g, ' ').trim().slice(0, 24);
  return cleaned && !containsUrlOrLink(cleaned) && !containsInappropriateLanguage(cleaned)
    ? cleaned
    : fallback;
}

export async function heartbeatDirectRoomPresence(
  room: DirectRoom,
  params: {
    visitorId: string;
    label: string;
    leaving?: boolean;
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const safeVisitorId = params.visitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (!safeVisitorId) return;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const isHost = safeVisitorId === room.creatorVisitorId;
  const safeLabel = sanitizeDirectVisitorLabel(params.label, isHost ? 'Host' : 'Partner');

  try {
    if (isHost) {
      await updateDoc(doc(db, 'directRooms', room.id), {
        hostLastSeenMs: params.leaving ? 0 : now,
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'directRooms', room.id), {
        guestVisitorId: safeVisitorId,
        guestLabel: safeLabel,
        guestLastSeenMs: params.leaving ? 0 : now,
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking presence indicator; silently ignore transient offline errors
  }
}

export async function playDirectRoomTttMove(
  room: DirectRoom,
  params: {
    visitorId: string;
    cellIndex: number;
  },
): Promise<{
  winner: TttWinnerValue;
  hostScore: number;
  guestScore: number;
}> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) {
    throw new Error('This 1-on-1 room is no longer active.');
  }
  if (params.cellIndex < 0 || params.cellIndex > 8) {
    throw new Error('Invalid board square.');
  }

  const ref = doc(db, 'directRooms', room.id);
  const path = `directRooms/${room.id}`;

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('This 1-on-1 room was not found.');
      }
      const current = sanitizeDirectRoomDoc(snap.data(), room.id);
      if (!current || current.status !== 'active' || isDirectRoomExpired(current)) {
        throw new Error('This 1-on-1 room is no longer active.');
      }

      const myMark: TttMark = params.visitorId === current.creatorVisitorId ? 'X' : 'O';
      if (current.tttHostScore >= 2 || current.tttGuestScore >= 2) {
        throw new Error('This Best of 3 match already finished — click Play Again!');
      }
      if (current.tttWinner) {
        throw new Error('This round finished — click Next Round to keep playing.');
      }
      if (current.tttTurn !== myMark) {
        throw new Error(`Waiting for ${myMark === 'X' ? 'Guest (O)' : 'Host (X)'} to place their mark.`);
      }
      if (current.tttBoard[params.cellIndex] !== '') {
        return {
          winner: current.tttWinner,
          hostScore: current.tttHostScore,
          guestScore: current.tttGuestScore,
        };
      }

      const nextBoard = [...current.tttBoard];
      nextBoard[params.cellIndex] = myMark;
      const evaluated = evaluateTttBoard(nextBoard);
      const nextHostScore =
        evaluated.winner === 'X' ? Math.min(10, current.tttHostScore + 1) : current.tttHostScore;
      const nextGuestScore =
        evaluated.winner === 'O' ? Math.min(10, current.tttGuestScore + 1) : current.tttGuestScore;
      const nextTurn: TttMark = myMark === 'X' ? 'O' : 'X';
      const now = Math.min(Date.now(), current.expiresAtMs);

      tx.update(ref, {
        tttBoard: nextBoard,
        tttTurn: nextTurn,
        tttWinner: evaluated.winner,
        tttHostScore: nextHostScore,
        tttGuestScore: nextGuestScore,
        tttUpdatedAtMs: now,
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });

      return {
        winner: evaluated.winner,
        hostScore: nextHostScore,
        guestScore: nextGuestScore,
      };
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Waiting for') || error.message.includes('Best of 3') || error.message.includes('Next Round'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetDirectRoomTtt(
  room: DirectRoom,
  mode: 'next_round' | 'new_match',
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const ref = doc(db, 'directRooms', room.id);
  const path = `directRooms/${room.id}`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const current = sanitizeDirectRoomDoc(snap.data(), room.id);
      if (!current || current.status !== 'active' || isDirectRoomExpired(current)) return;

      const matchFinished = current.tttHostScore >= 2 || current.tttGuestScore >= 2;
      const startFresh = mode === 'new_match' || matchFinished || current.tttRound >= 20;
      const nextRound = startFresh ? 1 : current.tttRound + 1;
      const nextTurn: TttMark = startFresh ? 'X' : nextRound % 2 === 1 ? 'X' : 'O';
      const now = Math.min(Date.now(), current.expiresAtMs);

      tx.update(ref, {
        tttBoard: createEmptyTttBoard(),
        tttTurn: nextTurn,
        tttWinner: '',
        tttHostScore: startFresh ? 0 : current.tttHostScore,
        tttGuestScore: startFresh ? 0 : current.tttGuestScore,
        tttRound: nextRound,
        tttUpdatedAtMs: now,
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function dealDirectRoomHotTake(
  room: DirectRoom,
  excludePromptId?: string,
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const nextCard = pickRandomHotTakePrompt(excludePromptId || room.hotTakePromptId);
  const now = Math.min(Date.now(), room.expiresAtMs);
  const path = `directRooms/${room.id}`;
  try {
    await updateDoc(doc(db, 'directRooms', room.id), {
      hotTakePromptId: nextCard.id,
      hotTakeHostChoice: '',
      hotTakeGuestChoice: '',
      hotTakeUpdatedAtMs: now,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pickDirectRoomHotTake(
  room: DirectRoom,
  params: {
    visitorId: string;
    choice: 'a' | 'b';
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const ref = doc(db, 'directRooms', room.id);
  const path = `directRooms/${room.id}`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const current = sanitizeDirectRoomDoc(snap.data(), room.id);
      if (!current || current.status !== 'active' || isDirectRoomExpired(current)) return;

      const isHost = params.visitorId === current.creatorVisitorId;
      const promptId = current.hotTakePromptId || pickRandomHotTakePrompt().id;
      const now = Math.min(Date.now(), current.expiresAtMs);

      tx.update(ref, {
        hotTakePromptId: promptId,
        ...(isHost
          ? { hotTakeHostChoice: params.choice }
          : { hotTakeGuestChoice: params.choice }),
        hotTakeUpdatedAtMs: now,
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function sanitizeDirectParticipantDoc(
  raw: unknown,
  idFallback: string,
  roomIdFallback: string,
): DirectRoomParticipant | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const now = Date.now();
  const safeStr = (val: unknown, maxLen: number, fallback = ''): string =>
    typeof val === 'string' ? val.trim().slice(0, maxLen) : fallback;
  const safeNum = (val: unknown, fallback = 0): number =>
    typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  const country = findTableMatchCountry(
    typeof r.countryCode === 'string' ? r.countryCode : 'WLD',
  );
  return {
    id: safeStr(r.id, 120, idFallback) || idFallback,
    roomId: safeStr(r.roomId, 120, roomIdFallback) || roomIdFallback,
    label: safeStr(r.label, 24) || 'Cozy Friend',
    countryCode: country.code,
    countryName: country.name.slice(0, 48),
    pet: buildStrictDirectPet(
      (r.pet && typeof r.pet === 'object' ? r.pet : {}) as TableMatchPet,
      'Pippa',
    ),
    colorIndex: Math.max(0, Math.min(7, Math.floor(safeNum(r.colorIndex, 0)))),
    joinedAtMs: Math.max(1, safeNum(r.joinedAtMs, now)),
    lastSeenMs: Math.max(0, safeNum(r.lastSeenMs, 0)),
    active: r.active !== false,
    expiresAtMs: Math.max(1, safeNum(r.expiresAtMs, now + DIRECT_ROOM_TTL_MS)),
    updatedAtMs: Math.max(1, safeNum(r.updatedAtMs, now)),
  };
}

export async function upsertDirectRoomParticipant(
  room: DirectRoom,
  params: {
    visitorId: string;
    label: string;
    countryCode: string;
    pet: TableMatchPet;
    joinedAtMs?: number;
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const safeVisitorId = params.visitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (!safeVisitorId) return;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const country = findTableMatchCountry(params.countryCode);
  const strictPet = buildStrictDirectPet(params.pet, 'Pippa');
  const safeLabel = sanitizeDirectVisitorLabel(params.label, strictPet.petName.slice(0, 24) || 'Friend');
  const colorIndex = getParticipantColorIndex(safeVisitorId, room.creatorVisitorId);

  try {
    await setDoc(doc(db, 'directRooms', room.id, 'participants', safeVisitorId), {
      id: safeVisitorId,
      roomId: room.id,
      label: safeLabel,
      countryCode: country.code,
      countryName: country.name.slice(0, 48),
      pet: strictPet,
      colorIndex,
      joinedAtMs: Math.min(now, params.joinedAtMs ?? now),
      lastSeenMs: now,
      active: true,
      expiresAtMs: room.expiresAtMs,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking soft presence update
  }
}

export async function leaveDirectRoomParticipant(
  room: DirectRoom,
  params: {
    visitorId: string;
    label: string;
    countryCode: string;
    pet: TableMatchPet;
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const safeVisitorId = params.visitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (!safeVisitorId) return;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const country = findTableMatchCountry(params.countryCode);
  const strictPet = buildStrictDirectPet(params.pet, 'Pippa');
  const safeLabel = sanitizeDirectVisitorLabel(params.label, strictPet.petName.slice(0, 24) || 'Friend');
  const colorIndex = getParticipantColorIndex(safeVisitorId, room.creatorVisitorId);

  try {
    await setDoc(doc(db, 'directRooms', room.id, 'participants', safeVisitorId), {
      id: safeVisitorId,
      roomId: room.id,
      label: safeLabel,
      countryCode: country.code,
      countryName: country.name.slice(0, 48),
      pet: strictPet,
      colorIndex,
      joinedAtMs: now,
      lastSeenMs: 0,
      active: false,
      expiresAtMs: room.expiresAtMs,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking leave cleanup
  }
}

export function subscribeDirectRoomParticipants(
  roomId: string,
  onParticipants: (participants: DirectRoomParticipant[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `directRooms/${cleanId}/participants`;
  const q = query(
    collection(db, 'directRooms', cleanId, 'participants'),
    orderBy('joinedAtMs', 'asc'),
    limit(16),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: DirectRoomParticipant[] = [];
      for (const docSnap of snapshot.docs) {
        const p = sanitizeDirectParticipantDoc(docSnap.data(), docSnap.id, cleanId);
        if (p) parsed.push(p);
      }
      parsed.sort((a, b) => a.joinedAtMs - b.joinedAtMs);
      onParticipants(parsed);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

function sanitizeDirectStrokeDoc(
  raw: unknown,
  idFallback: string,
  roomIdFallback: string,
): DirectRoomStroke | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const safeStr = (val: unknown, maxLen: number, fallback = ''): string =>
    typeof val === 'string' ? val.trim().slice(0, maxLen) : fallback;
  const now = Date.now();
  const createdAtMs =
    typeof r.createdAtMs === 'number' && Number.isFinite(r.createdAtMs) && r.createdAtMs > 0
      ? r.createdAtMs
      : now;
  const expiresAtMs =
    typeof r.expiresAtMs === 'number' && Number.isFinite(r.expiresAtMs) && r.expiresAtMs > 0
      ? r.expiresAtMs
      : createdAtMs + DIRECT_ROOM_TTL_MS;
  const rawPoints = Array.isArray(r.points) ? r.points : [];
  const points: number[] = [];
  for (let i = 0; i < Math.min(rawPoints.length, 160); i += 1) {
    const val = rawPoints[i];
    if (typeof val === 'number' && Number.isFinite(val)) {
      points.push(Math.max(0, Math.min(1000, Math.round(val))));
    }
  }
  if (points.length < 2) return null;

  return {
    id: safeStr(r.id, 120, idFallback) || idFallback,
    roomId: safeStr(r.roomId, 120, roomIdFallback) || roomIdFallback,
    authorVisitorId: safeStr(r.authorVisitorId, 120, 'friend'),
    authorLabel: safeStr(r.authorLabel, 24) || 'Friend',
    color: sanitizeHexColor(r.color, '#2D2622'),
    width:
      typeof r.width === 'number' && Number.isFinite(r.width)
        ? Math.max(1, Math.min(24, Math.round(r.width)))
        : 6,
    points,
    expiresAtMs,
    createdAtMs,
  };
}

export async function sendDirectRoomStrokeBatch(
  room: DirectRoom,
  params: {
    strokeId: string;
    authorVisitorId: string;
    authorLabel: string;
    color: string;
    width: number;
    points: number[];
    createdAtMs?: number;
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  if (params.points.length < 2) return;
  const now = Math.min(params.createdAtMs ?? Date.now(), room.expiresAtMs - 1);
  const safeId = params.strokeId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  const safeVisitorId = params.authorVisitorId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || 'friend';
  if (!safeId) return;

  const cleanPoints = params.points
    .slice(0, 160)
    .map((n) => Math.max(0, Math.min(1000, Math.round(n))));
  if (cleanPoints.length < 2) return;

  const path = `directRooms/${room.id}/strokes/${safeId}`;
  try {
    await setDoc(doc(db, 'directRooms', room.id, 'strokes', safeId), {
      id: safeId,
      roomId: room.id,
      authorVisitorId: safeVisitorId,
      authorLabel: sanitizeDirectVisitorLabel(params.authorLabel, 'Friend'),
      color: sanitizeHexColor(params.color, '#2D2622'),
      width: Math.max(1, Math.min(24, Math.round(params.width))),
      points: cleanPoints,
      expiresAtMs: room.expiresAtMs,
      createdAtMs: Math.max(1, now),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeDirectRoomStrokes(
  roomId: string,
  sketchClearedAtMs: number,
  onStrokes: (strokes: DirectRoomStroke[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `directRooms/${cleanId}/strokes`;
  const q = query(
    collection(db, 'directRooms', cleanId, 'strokes'),
    orderBy('createdAtMs', 'desc'),
    limit(220),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const parsed: DirectRoomStroke[] = [];
      for (const docSnap of snapshot.docs) {
        const stroke = sanitizeDirectStrokeDoc(docSnap.data(), docSnap.id, cleanId);
        if (!stroke) continue;
        if (sketchClearedAtMs > 0 && stroke.createdAtMs <= sketchClearedAtMs) continue;
        if (now > stroke.expiresAtMs) continue;
        parsed.push(stroke);
      }
      parsed.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onStrokes(parsed);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function clearDirectRoomSketchpad(room: DirectRoom): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const path = `directRooms/${room.id}`;
  try {
    await updateDoc(doc(db, 'directRooms', room.id), {
      sketchClearedAtMs: Math.max(now, room.createdAtMs),
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchRecentDirectRoomStrokes(
  roomId: string,
  sketchClearedAtMs = 0,
): Promise<DirectRoomStroke[]> {
  const cleanId = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return [];
  const q = query(
    collection(db, 'directRooms', cleanId, 'strokes'),
    orderBy('createdAtMs', 'desc'),
    limit(140),
  );
  try {
    const snapshot = await getDocs(q);
    const now = Date.now();
    const parsed: DirectRoomStroke[] = [];
    for (const docSnap of snapshot.docs) {
      const stroke = sanitizeDirectStrokeDoc(docSnap.data(), docSnap.id, cleanId);
      if (!stroke) continue;
      if (sketchClearedAtMs > 0 && stroke.createdAtMs <= sketchClearedAtMs) continue;
      if (now > stroke.expiresAtMs) continue;
      parsed.push(stroke);
    }
    parsed.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return parsed;
  } catch {
    return [];
  }
}

function pickNextDrawerFromSeats(currentDrawerId: string, seatIds: string[], fallbackId = ''): string {
  const unique = Array.from(new Set(seatIds.filter(Boolean)));
  if (unique.length === 0) return fallbackId;
  const idx = unique.indexOf(currentDrawerId);
  if (idx === -1) return fallbackId || unique[0];
  if (unique.length === 1) return unique[0];
  return unique[(idx + 1) % unique.length];
}

export async function setDirectRoomSketchMode(
  room: DirectRoom,
  mode: SketchGuessMode,
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const path = `directRooms/${room.id}`;
  try {
    await updateDoc(doc(db, 'directRooms', room.id), {
      sketchGuessMode: mode,
      ...(mode === 'free'
        ? {
            sketchGuessStatus: 'idle',
            sketchGuessEndsAtMs: 0,
          }
        : {}),
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function startSketchGuessTurn(
  room: DirectRoom,
  params: {
    drawerId: string;
    drawerLabel: string;
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const safeDrawerId = params.drawerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (!safeDrawerId) return;
  const safeDrawerLabel = sanitizeDirectVisitorLabel(params.drawerLabel, 'Artist');
  const ref = doc(db, 'directRooms', room.id);
  const path = `directRooms/${room.id}`;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const current = sanitizeDirectRoomDoc(snap.data(), room.id);
      if (!current || current.status !== 'active' || isDirectRoomExpired(current)) return;

      const now = Math.min(Date.now(), current.expiresAtMs);
      const nextPrompt = pickRandomSketchGuessPrompt(current.sketchGuessPromptId);
      const endsAtMs = now + SKETCH_GUESS_ROUND_SECONDS * 1000;

      tx.update(ref, {
        sketchGuessMode: 'guess',
        sketchGuessStatus: 'drawing',
        sketchGuessDrawerId: safeDrawerId,
        sketchGuessDrawerLabel: safeDrawerLabel,
        sketchGuessNextDrawerId: '',
        sketchGuessPromptId: nextPrompt.id,
        sketchGuessEndsAtMs: endsAtMs,
        sketchGuessRound: Math.min(500, current.sketchGuessRound + 1),
        sketchGuessWinnerId: '',
        sketchGuessWinnerLabel: '',
        sketchGuessWinnerWord: '',
        sketchClearedAtMs: Math.max(1, Math.min(now - 5, current.expiresAtMs)),
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimSketchGuessCorrect(
  room: DirectRoom,
  params: {
    guesserId: string;
    guesserLabel: string;
    activeSeatIds?: string[];
  },
): Promise<{
  won: boolean;
  word: string;
  nextDrawerId: string;
}> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) {
    return { won: false, word: '', nextDrawerId: '' };
  }
  const safeGuesserId = params.guesserId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  if (!safeGuesserId) return { won: false, word: '', nextDrawerId: '' };
  const safeGuesserLabel = sanitizeDirectVisitorLabel(params.guesserLabel, 'Friend');

  const ref = doc(db, 'directRooms', room.id);
  const path = `directRooms/${room.id}`;

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { won: false, word: '', nextDrawerId: '' };
      const current = sanitizeDirectRoomDoc(snap.data(), room.id);
      if (
        !current ||
        current.status !== 'active' ||
        isDirectRoomExpired(current) ||
        current.sketchGuessMode !== 'guess' ||
        current.sketchGuessStatus !== 'drawing' ||
        current.sketchGuessDrawerId === safeGuesserId
      ) {
        return { won: false, word: '', nextDrawerId: '' };
      }

      const now = Math.min(Date.now(), current.expiresAtMs);
      const word = getSketchGuessPromptById(current.sketchGuessPromptId).prompt.slice(0, 64);

      const nextScores: Record<string, number> = { ...current.sketchGuessScores };
      if (Object.keys(nextScores).length < 16 || safeGuesserId in nextScores) {
        nextScores[safeGuesserId] = Math.min(999, (nextScores[safeGuesserId] ?? 0) + 2);
      }
      if (
        current.sketchGuessDrawerId &&
        (Object.keys(nextScores).length < 16 || current.sketchGuessDrawerId in nextScores)
      ) {
        nextScores[current.sketchGuessDrawerId] = Math.min(
          999,
          (nextScores[current.sketchGuessDrawerId] ?? 0) + 1,
        );
      }

      const nextDrawerId = pickNextDrawerFromSeats(
        current.sketchGuessDrawerId,
        params.activeSeatIds ?? [],
        safeGuesserId,
      );

      tx.update(ref, {
        sketchGuessStatus: 'won',
        sketchGuessWinnerId: safeGuesserId,
        sketchGuessWinnerLabel: safeGuesserLabel,
        sketchGuessWinnerWord: word,
        sketchGuessNextDrawerId: nextDrawerId,
        sketchGuessEndsAtMs: now,
        sketchGuessScores: nextScores,
        updatedAtMs: now,
        updatedAt: serverTimestamp(),
      });

      return { won: true, word, nextDrawerId };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function finishSketchGuessTimeout(
  room: DirectRoom,
  params?: { activeSeatIds?: string[] },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const ref = doc(db, 'directRooms', room.id);
  const path = `directRooms/${room.id}`;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const current = sanitizeDirectRoomDoc(snap.data(), room.id);
      if (
        !current ||
        current.status !== 'active' ||
        isDirectRoomExpired(current) ||
        current.sketchGuessStatus !== 'drawing'
      ) {
        return;
      }
      const now = Date.now();
      if (current.sketchGuessEndsAtMs > now + 500) return;

      const word = getSketchGuessPromptById(current.sketchGuessPromptId).prompt.slice(0, 64);
      const nextDrawerId = pickNextDrawerFromSeats(
        current.sketchGuessDrawerId,
        params?.activeSeatIds ?? [],
        current.creatorVisitorId,
      );
      const safeNow = Math.min(now, current.expiresAtMs);

      tx.update(ref, {
        sketchGuessStatus: 'timeout',
        sketchGuessWinnerId: '',
        sketchGuessWinnerLabel: '',
        sketchGuessWinnerWord: word,
        sketchGuessNextDrawerId: nextDrawerId,
        updatedAtMs: safeNow,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncDirectRoomGroupTimer(
  room: DirectRoom,
  params: {
    mode: GroupTimerMode;
    updatedBy: string;
  },
): Promise<void> {
  if (room.status !== 'active' || isDirectRoomExpired(room)) return;
  const now = Math.min(Date.now(), room.expiresAtMs);
  const durationSec = params.mode === 'focus' ? 25 * 60 : params.mode === 'break' ? 5 * 60 : 0;
  const sessionId =
    params.mode === 'off'
      ? ''
      : `tm_${params.mode}_${now}_${Math.random().toString(36).slice(2, 6)}`.replace(
          /[^a-zA-Z0-9_-]/g,
          '',
        );
  const safeUpdatedBy = sanitizeDirectVisitorLabel(params.updatedBy, 'Friend');
  const path = `directRooms/${room.id}`;

  try {
    await updateDoc(doc(db, 'directRooms', room.id), {
      groupTimerMode: params.mode,
      groupTimerSessionId: sessionId,
      groupTimerDurationSec: durationSec,
      groupTimerStartedAtMs: params.mode === 'off' ? 0 : now,
      groupTimerEndsAtMs: params.mode === 'off' ? 0 : now + durationSec * 1000,
      groupTimerUpdatedBy: safeUpdatedBy,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
