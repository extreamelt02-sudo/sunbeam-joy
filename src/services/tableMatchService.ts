import {
  Unsubscribe,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { SanctuaryAccessory, SanctuaryPattern, SanctuarySpecies } from '../data/content';
import { TableMatchCountry } from '../data/tableMatchData';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { getDateKey } from './sunbeamStore';
import { assertCleanTableText } from '../utils/moderation';
import { normalizeArray, safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';

const VISITOR_SESSION_KEY = 'sunbeam_table_match_visitor_v1';
const HIDDEN_PROMPTS_KEY = 'sunbeam_table_match_hidden_prompts_v1';
const STALE_WAITING_MS = 35_000;

export interface TableMatchPet {
  species: SanctuarySpecies;
  petName: string;
  primaryColor: string;
  secondaryColor: string;
  pattern: SanctuaryPattern;
  accessory: SanctuaryAccessory;
}

export type TableMatchRoomStatus = 'waiting' | 'active' | 'finished' | 'skipped';
export type TableMatchRole = 'host' | 'guest';

export interface TableMatchRoom {
  id: string;
  status: TableMatchRoomStatus;
  hostVisitorId: string;
  hostCountryCode: string;
  hostCountryName: string;
  hostPet: TableMatchPet;
  guestVisitorId: string;
  guestCountryCode: string;
  guestCountryName: string;
  guestPet: TableMatchPet | Record<string, never>;
  wyrPromptId: string;
  meldPromptId: string;
  r1HostChoice: '' | 'a' | 'b';
  r1GuestChoice: '' | 'a' | 'b';
  r1HostLine: string;
  r1GuestLine: string;
  r2HostWord: string;
  r2GuestWord: string;
  r2HostLine: string;
  r2GuestLine: string;
  r3Board: string[];
  r3Turn: 'X' | 'O';
  r3Winner: '' | 'X' | 'O' | 'draw';
  r3HostLine: string;
  r3GuestLine: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TableMatchPrompt {
  id: string;
  visitorId: string;
  countryCode: string;
  countryName: string;
  petSpecies: SanctuarySpecies;
  petName: string;
  petPrimaryColor: string;
  petSecondaryColor: string;
  petAccessory: SanctuaryAccessory;
  wyrPromptId: string;
  wyrChoice: 'a' | 'b';
  wyrLine: string;
  meldPromptId: string;
  meldWord: string;
  meldLine: string;
  tttOpeningCell: number;
  tttLine: string;
  dateKey: string;
  reportedCount: number;
  status: 'active' | 'hidden';
  createdAtMs: number;
}

function makeRandomId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getOrCreateVisitorSessionId(): string {
  if (typeof window === 'undefined') return makeRandomId('tm');
  try {
    const existing = window.sessionStorage.getItem(VISITOR_SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const created = makeRandomId('tm');
    window.sessionStorage.setItem(VISITOR_SESSION_KEY, created);
    return created;
  } catch {
    return makeRandomId('tm');
  }
}

export function getHiddenAsyncPromptIds(): string[] {
  return normalizeArray<string>(safeReadStorageJson(HIDDEN_PROMPTS_KEY, []), 120).filter(
    (id) => typeof id === 'string',
  );
}

export function hideAsyncPromptLocally(promptId: string): string[] {
  const prev = getHiddenAsyncPromptIds();
  if (prev.includes(promptId)) return prev;
  const next = [promptId, ...prev].slice(0, 120);
  safeWriteStorageJson(HIDDEN_PROMPTS_KEY, next);
  return next;
}

export function sanitizePetForTableMatch(pet: TableMatchPet): TableMatchPet {
  let cleanName = 'Pippa';
  try {
    cleanName = assertCleanTableText(pet.petName || 'Pippa', 'pet name', 30) || 'Pippa';
  } catch {
    cleanName = 'Companion';
  }
  const hexOk = (c: string, fallback: string) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : fallback);
  return {
    species: pet.species,
    petName: cleanName.slice(0, 30),
    primaryColor: hexOk(pet.primaryColor, '#F08B98'),
    secondaryColor: hexOk(pet.secondaryColor, '#FADCE0'),
    pattern: pet.pattern,
    accessory: pet.accessory,
  };
}

export function evaluateTicTacToeWinner(board: string[]): '' | 'X' | 'O' | 'draw' {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a] as 'X' | 'O';
    }
  }
  if (board.every((cell) => cell === 'X' || cell === 'O')) {
    return 'draw';
  }
  return '';
}

export function pickAsyncBoardReply(board: string[], aiSymbol: 'X' | 'O'): number | null {
  const humanSymbol = aiSymbol === 'X' ? 'O' : 'X';
  const emptyIndices = board
    .map((val, idx) => (val === '' ? idx : -1))
    .filter((idx) => idx >= 0);
  if (emptyIndices.length === 0) return null;

  // Win if possible
  for (const idx of emptyIndices) {
    const test = [...board];
    test[idx] = aiSymbol;
    if (evaluateTicTacToeWinner(test) === aiSymbol) return idx;
  }
  // Block human win
  for (const idx of emptyIndices) {
    const test = [...board];
    test[idx] = humanSymbol;
    if (evaluateTicTacToeWinner(test) === humanSymbol) return idx;
  }
  // Center or corners preference
  if (board[4] === '') return 4;
  const corners = [0, 2, 6, 8].filter((c) => board[c] === '');
  if (corners.length > 0) return corners[0];
  return emptyIndices[0];
}

export async function findOrCreateTableMatch(params: {
  visitorId: string;
  country: TableMatchCountry;
  pet: TableMatchPet;
  wyrPromptId: string;
  meldPromptId: string;
}): Promise<{ room: TableMatchRoom; role: TableMatchRole }> {
  const safePet = sanitizePetForTableMatch(params.pet);
  const now = Date.now();

  // Step 1: look for a waiting visitor room
  try {
    const q = query(
      collection(db, 'tableMatchRooms'),
      where('status', '==', 'waiting'),
      limit(12),
    );
    const snap = await getDocs(q);
    const candidates = snap.docs
      .map((d) => d.data() as TableMatchRoom)
      .filter(
        (r) =>
          r.status === 'waiting' &&
          r.hostVisitorId !== params.visitorId &&
          now - (r.updatedAtMs || r.createdAtMs || 0) < STALE_WAITING_MS,
      )
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

    for (const candidate of candidates) {
      const roomRef = doc(db, 'tableMatchRooms', candidate.id);
      try {
        const joinedRoom = await runTransaction(db, async (tx) => {
          const latestSnap = await tx.get(roomRef);
          if (!latestSnap.exists()) return null;
          const latest = latestSnap.data() as TableMatchRoom;
          if (latest.status !== 'waiting' || latest.hostVisitorId === params.visitorId) {
            return null;
          }
          const updateMs = Date.now();
          const updated: TableMatchRoom = {
            ...latest,
            status: 'active',
            guestVisitorId: params.visitorId,
            guestCountryCode: params.country.code,
            guestCountryName: params.country.name.slice(0, 48),
            guestPet: safePet,
            updatedAtMs: updateMs,
          };
          tx.update(roomRef, {
            status: 'active',
            guestVisitorId: params.visitorId,
            guestCountryCode: params.country.code,
            guestCountryName: params.country.name.slice(0, 48),
            guestPet: safePet,
            updatedAtMs: updateMs,
            updatedAt: serverTimestamp(),
          });
          return updated;
        });

        if (joinedRoom) {
          return { room: joinedRoom, role: 'guest' };
        }
      } catch {
        // Race condition or invalid candidate; try next waiting room
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tableMatchRooms');
  }

  // Step 2: create a new waiting room
  const roomId = makeRandomId('tmr');
  const createdMs = Date.now();
  const newRoom: TableMatchRoom = {
    id: roomId,
    status: 'waiting',
    hostVisitorId: params.visitorId,
    hostCountryCode: params.country.code,
    hostCountryName: params.country.name.slice(0, 48),
    hostPet: safePet,
    guestVisitorId: '',
    guestCountryCode: '',
    guestCountryName: '',
    guestPet: {},
    wyrPromptId: params.wyrPromptId,
    meldPromptId: params.meldPromptId,
    r1HostChoice: '',
    r1GuestChoice: '',
    r1HostLine: '',
    r1GuestLine: '',
    r2HostWord: '',
    r2GuestWord: '',
    r2HostLine: '',
    r2GuestLine: '',
    r3Board: ['', '', '', '', '', '', '', '', ''],
    r3Turn: 'X',
    r3Winner: '',
    r3HostLine: '',
    r3GuestLine: '',
    createdAtMs: createdMs,
    updatedAtMs: createdMs,
  };

  try {
    await setDoc(doc(db, 'tableMatchRooms', roomId), {
      ...newRoom,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tableMatchRooms/${roomId}`);
  }

  return { room: newRoom, role: 'host' };
}

export function subscribeTableMatchRoom(
  roomId: string,
  onUpdate: (room: TableMatchRoom | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const roomRef = doc(db, 'tableMatchRooms', roomId);
  return onSnapshot(
    roomRef,
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as TableMatchRoom) : null);
    },
    (err) => {
      onError?.(err);
    },
  );
}

export async function submitRound1Answer(
  roomId: string,
  role: TableMatchRole,
  choice: 'a' | 'b',
  rawLine: string,
): Promise<void> {
  const cleanLine = rawLine.trim()
    ? assertCleanTableText(rawLine, 'your Round 1 line', 100)
    : '';
  const roomRef = doc(db, 'tableMatchRooms', roomId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as TableMatchRoom;
      if (data.status !== 'active') return;
      const patch =
        role === 'host'
          ? { r1HostChoice: choice, r1HostLine: cleanLine }
          : { r1GuestChoice: choice, r1GuestLine: cleanLine };
      tx.update(roomRef, {
        ...patch,
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tableMatchRooms/${roomId}`);
  }
}

export async function submitRound2Answer(
  roomId: string,
  role: TableMatchRole,
  rawWord: string,
  rawLine: string,
): Promise<void> {
  const singleWord = rawWord.trim().split(/\s+/)[0] ?? '';
  const cleanWord = assertCleanTableText(singleWord, 'your Mind Meld word', 24);
  if (!cleanWord) {
    throw new Error('Enter 1 word for Mind Meld.');
  }
  const cleanLine = rawLine.trim()
    ? assertCleanTableText(rawLine, 'your Round 2 line', 100)
    : '';

  const roomRef = doc(db, 'tableMatchRooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as TableMatchRoom;
      if (data.status !== 'active') return;
      const patch =
        role === 'host'
          ? { r2HostWord: cleanWord, r2HostLine: cleanLine }
          : { r2GuestWord: cleanWord, r2GuestLine: cleanLine };
      tx.update(roomRef, {
        ...patch,
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tableMatchRooms/${roomId}`);
  }
}

export async function playLiveTicTacToeMove(
  roomId: string,
  role: TableMatchRole,
  cellIndex: number,
): Promise<void> {
  if (cellIndex < 0 || cellIndex > 8) return;
  const mySymbol: 'X' | 'O' = role === 'host' ? 'X' : 'O';
  const roomRef = doc(db, 'tableMatchRooms', roomId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as TableMatchRoom;
      if (data.status !== 'active') return;
      if (data.r3Winner !== '' || data.r3Turn !== mySymbol) return;
      if (!Array.isArray(data.r3Board) || data.r3Board.length !== 9) return;
      if (data.r3Board[cellIndex] !== '') return;

      const nextBoard = [...data.r3Board];
      nextBoard[cellIndex] = mySymbol;
      const winner = evaluateTicTacToeWinner(nextBoard);
      const nextTurn: 'X' | 'O' = mySymbol === 'X' ? 'O' : 'X';
      const nextStatus: TableMatchRoomStatus = winner !== '' ? 'finished' : 'active';

      tx.update(roomRef, {
        r3Board: nextBoard,
        r3Turn: nextTurn,
        r3Winner: winner,
        status: nextStatus,
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tableMatchRooms/${roomId}`);
  }
}

export async function submitRound3Line(
  roomId: string,
  role: TableMatchRole,
  rawLine: string,
): Promise<void> {
  const cleanLine = rawLine.trim()
    ? assertCleanTableText(rawLine, 'your Round 3 line', 100)
    : '';
  if (!cleanLine) return;
  const roomRef = doc(db, 'tableMatchRooms', roomId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as TableMatchRoom;
      if (data.status !== 'active') return;
      tx.update(roomRef, {
        ...(role === 'host' ? { r3HostLine: cleanLine } : { r3GuestLine: cleanLine }),
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tableMatchRooms/${roomId}`);
  }
}

export async function skipOrLeaveTableRoom(roomId: string): Promise<void> {
  const roomRef = doc(db, 'tableMatchRooms', roomId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as TableMatchRoom;
      if (data.status === 'waiting') {
        tx.delete(roomRef);
      } else if (data.status === 'active') {
        tx.update(roomRef, {
          status: 'skipped',
          updatedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch {
    // Fallback delete attempt if room was waiting
    try {
      await deleteDoc(roomRef);
    } catch {
      // Best-effort cleanup on unmount/skip
    }
  }
}

export async function fetchAsyncTablePrompt(
  excludeVisitorId: string,
  preferredDifferentCountryCode?: string,
): Promise<TableMatchPrompt | null> {
  const hiddenIds = new Set(getHiddenAsyncPromptIds());
  try {
    const q = query(
      collection(db, 'tableMatchPrompts'),
      where('status', '==', 'active'),
      limit(30),
    );
    const snap = await getDocs(q);
    const eligible = snap.docs
      .map((d) => d.data() as TableMatchPrompt)
      .filter(
        (p) =>
          p.status === 'active' &&
          !hiddenIds.has(p.id) &&
          p.visitorId !== excludeVisitorId,
      );

    if (eligible.length === 0) return null;

    const differentCountry = preferredDifferentCountryCode
      ? eligible.filter((p) => p.countryCode !== preferredDifferentCountryCode)
      : [];
    const pool = differentCountry.length > 0 ? differentCountry : eligible;
    return pool[Math.floor(Math.random() * pool.length)];
  } catch {
    return null;
  }
}

export async function publishAsyncTablePrompt(params: {
  visitorId: string;
  country: TableMatchCountry;
  pet: TableMatchPet;
  wyrPromptId: string;
  wyrChoice: 'a' | 'b';
  wyrLine: string;
  meldPromptId: string;
  meldWord: string;
  meldLine: string;
  tttOpeningCell: number;
  tttLine: string;
}): Promise<void> {
  const safePet = sanitizePetForTableMatch(params.pet);
  const cleanWyrLine = params.wyrLine.trim()
    ? assertCleanTableText(params.wyrLine, 'Round 1 note', 100)
    : '';
  const singleMeld = params.meldWord.trim().split(/\s+/)[0] || 'cozy';
  const cleanMeldWord = assertCleanTableText(singleMeld, 'Mind Meld word', 24) || 'cozy';
  const cleanMeldLine = params.meldLine.trim()
    ? assertCleanTableText(params.meldLine, 'Round 2 note', 100)
    : '';
  const cleanTttLine = params.tttLine.trim()
    ? assertCleanTableText(params.tttLine, 'Round 3 note', 100)
    : '';

  const promptId = makeRandomId('tmp');
  const payload: TableMatchPrompt = {
    id: promptId,
    visitorId: params.visitorId,
    countryCode: params.country.code,
    countryName: params.country.name.slice(0, 48),
    petSpecies: safePet.species,
    petName: safePet.petName,
    petPrimaryColor: safePet.primaryColor,
    petSecondaryColor: safePet.secondaryColor,
    petAccessory: safePet.accessory,
    wyrPromptId: params.wyrPromptId.slice(0, 40),
    wyrChoice: params.wyrChoice,
    wyrLine: cleanWyrLine,
    meldPromptId: params.meldPromptId.slice(0, 40),
    meldWord: cleanMeldWord,
    meldLine: cleanMeldLine,
    tttOpeningCell: Math.max(0, Math.min(8, Math.round(params.tttOpeningCell))),
    tttLine: cleanTttLine,
    dateKey: getDateKey(),
    reportedCount: 0,
    status: 'active',
    createdAtMs: Date.now(),
  };

  try {
    await setDoc(doc(db, 'tableMatchPrompts', promptId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if offline or quota-constrained; never blocks game finish
  }
}

export async function reportAsyncTablePrompt(promptId: string): Promise<void> {
  hideAsyncPromptLocally(promptId);
  const promptRef = doc(db, 'tableMatchPrompts', promptId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(promptRef);
      if (!snap.exists()) return;
      const data = snap.data() as TableMatchPrompt;
      if (data.status !== 'active') return;
      const nextCount = (data.reportedCount || 0) + 1;
      tx.update(promptRef, {
        reportedCount: nextCount,
        status: nextCount >= 1 ? 'hidden' : 'active',
      });
    });
  } catch {
    // Local hide already applied immediately
  }
}
