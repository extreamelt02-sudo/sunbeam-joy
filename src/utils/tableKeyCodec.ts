import {
  SanctuaryAccessory,
  SanctuaryPattern,
  SanctuarySpecies,
  buildSunbeamShareUrl,
  getSunbeamOriginUrl,
} from '../data/content';
import { TABLE_KEY_PROMPT_BANK } from '../data/tableKeyData';
import { findTableMatchCountry } from '../data/tableMatchData';
import { PetGrowthStage } from '../services/sunbeamStore';
import type { KeyRoom, KeyRoomStatus } from '../services/tableKeyService';
import { TableMatchPet } from '../services/tableMatchService';
import { drawStudioAnimalOnCanvas } from './canvasPet';
import { containsInappropriateLanguage, containsUrlOrLink } from './moderation';
import {
  CANVAS_FONT_MONO,
  CANVAS_FONT_SANS,
  CANVAS_FONT_SERIF,
  drawCozyFramedBorder,
  drawCozyPaperTexture,
  drawOriginFooterBadge,
  setupHiDpiCanvas,
} from './studyAndLyricCards';

export interface TableKeyQuestion {
  bankId?: string;
  prompt: string;
  options: [string, string];
  creatorAnswer: 0 | 1;
}

export interface TableKeyPayload {
  version: 1;
  displayLabel: string;
  countryCode: string;
  pet: TableMatchPet;
  questions: TableKeyQuestion[];
  threshold: 3 | 4;
}

export interface TableKeyClashItem {
  index: number;
  prompt: string;
  creatorChoice: string;
  challengerChoice: string;
  matched: boolean;
}

const MAX_KEY_TOKEN_LEN = 2600;

const VALID_SPECIES: SanctuarySpecies[] = [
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
];

const VALID_PATTERNS: SanctuaryPattern[] = ['solid', 'speckles', 'stripes', 'heart', 'ombre'];

const VALID_ACCESSORIES: SanctuaryAccessory[] = [
  'none',
  'crown',
  'scarf',
  'glasses',
  'flower_crown',
  'wizard_hat',
];

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const padded =
    token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeHex(hex: unknown, fallback: string): string {
  return typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : fallback;
}

function sanitizePet(raw: unknown): TableMatchPet {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const species = VALID_SPECIES.includes(r.s as SanctuarySpecies)
    ? (r.s as SanctuarySpecies)
    : VALID_SPECIES.includes(r.species as SanctuarySpecies)
      ? (r.species as SanctuarySpecies)
      : 'flamingo';
  const rawName =
    typeof r.n === 'string' ? r.n : typeof r.petName === 'string' ? r.petName : 'Pippa';
  const cleanName =
    rawName.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 30) || 'Pippa';
  const pattern = VALID_PATTERNS.includes(r.pt as SanctuaryPattern)
    ? (r.pt as SanctuaryPattern)
    : VALID_PATTERNS.includes(r.pattern as SanctuaryPattern)
      ? (r.pattern as SanctuaryPattern)
      : 'solid';
  const accessory = VALID_ACCESSORIES.includes(r.a as SanctuaryAccessory)
    ? (r.a as SanctuaryAccessory)
    : VALID_ACCESSORIES.includes(r.accessory as SanctuaryAccessory)
      ? (r.accessory as SanctuaryAccessory)
      : 'none';

  return {
    species,
    petName:
      containsInappropriateLanguage(cleanName) || containsUrlOrLink(cleanName)
        ? 'Companion'
        : cleanName,
    primaryColor: sanitizeHex(r.p ?? r.primaryColor, '#F08B98'),
    secondaryColor: sanitizeHex(r.c ?? r.secondaryColor, '#FADCE0'),
    pattern,
    accessory,
  };
}

const SELF_CONTAINED_ROOM_PREFIX = 's_';

const KEY_BANK_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function findExactBankPromptIndex(item: TableKeyQuestion): number {
  const cleanPrompt = item.prompt.trim();
  const cleanA = item.options[0].trim();
  const cleanB = item.options[1].trim();
  return TABLE_KEY_PROMPT_BANK.findIndex(
    (b) => b.prompt === cleanPrompt && b.options[0] === cleanA && b.options[1] === cleanB,
  );
}

function encodeBankSlotChar(bankIdx: number, ans: 0 | 1): string | null {
  if (bankIdx < 0 || bankIdx >= TABLE_KEY_PROMPT_BANK.length) return null;
  const code = bankIdx * 2 + (ans === 1 ? 1 : 0);
  if (code < 0 || code >= KEY_BANK_ALPHABET.length) return null;
  return KEY_BANK_ALPHABET[code];
}

function decodeBankSlotChar(ch: string): TableKeyQuestion | null {
  if (typeof ch !== 'string' || ch.length !== 1) return null;
  const code = KEY_BANK_ALPHABET.indexOf(ch);
  if (code < 0) return null;
  const bankIdx = Math.floor(code / 2);
  const ans: 0 | 1 = code % 2 === 1 ? 1 : 0;
  const bankEntry = TABLE_KEY_PROMPT_BANK[bankIdx];
  if (!bankEntry) return null;
  return {
    bankId: bankEntry.id,
    prompt: bankEntry.prompt,
    options: [bankEntry.options[0], bankEntry.options[1]],
    creatorAnswer: ans,
  };
}

function compactPetPayload(pet: TableMatchPet) {
  const safe = sanitizePet(pet);
  return {
    s: safe.species,
    n: safe.petName,
    p: safe.primaryColor,
    c: safe.secondaryColor,
    pt: safe.pattern,
    a: safe.accessory,
  };
}

export function encodeTableKeyToken(payload: TableKeyPayload): string {
  const encodedQuestions = payload.questions.slice(0, 5).map((item) => {
    const ans: 0 | 1 = item.creatorAnswer === 1 ? 1 : 0;
    const bankIdx = findExactBankPromptIndex(item);
    if (bankIdx >= 0) {
      const compactChar = encodeBankSlotChar(bankIdx, ans);
      if (compactChar) return compactChar;
      return [TABLE_KEY_PROMPT_BANK[bankIdx].id, ans];
    }
    return [
      item.prompt.trim().slice(0, 80),
      item.options[0].trim().slice(0, 40),
      item.options[1].trim().slice(0, 40),
      ans,
    ];
  });

  const allSingleBankChars =
    encodedQuestions.length === 5 &&
    encodedQuestions.every((slot) => typeof slot === 'string' && slot.length === 1);

  const compact = {
    v: 1,
    n: payload.displayLabel.trim().slice(0, 20),
    c: findTableMatchCountry(payload.countryCode).code,
    p: compactPetPayload(payload.pet),
    q: allSingleBankChars ? (encodedQuestions as string[]).join('') : encodedQuestions,
    t: payload.threshold === 4 ? 4 : 3,
  };
  return toBase64Url(JSON.stringify(compact));
}

export function buildTableKeyShareUrl(payload: TableKeyPayload): string {
  const token = encodeTableKeyToken(payload);
  return buildSunbeamShareUrl(`#key=${token}`);
}

export function isSelfContainedKeyRoomToken(roomIdOrToken: string): boolean {
  return roomIdOrToken.startsWith(SELF_CONTAINED_ROOM_PREFIX) && roomIdOrToken.length > 6;
}

export function encodeSelfContainedKeyRoomToken(room: KeyRoom): string {
  const compact: Record<string, unknown> = {
    v: 1,
    id: room.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `kr_${Date.now()}`,
    st: room.status === 'appeal_pending' || room.status === 'finished' ? room.status : 'active',
    sc: Math.max(0, Math.min(5, Math.round(room.score))),
    th: room.threshold === 4 ? 4 : 3,
    cl: room.creatorLabel.trim().slice(0, 20),
    cc: findTableMatchCountry(room.creatorCountryCode).code,
    cp: compactPetPayload(room.creatorPet),
    hl: room.challengerLabel.trim().slice(0, 20),
    hc: findTableMatchCountry(room.challengerCountryCode).code,
    hp: compactPetPayload(room.challengerPet),
    mp: room.meldPrompt.trim().slice(0, 120),
    qp: room.clashPrompt.trim().slice(0, 120),
    qc: room.clashCreatorChoice.trim().slice(0, 60),
    qh: room.clashChallengerChoice.trim().slice(0, 60),
    ex: room.expiresAtMs,
    cr: room.createdAtMs,
  };
  if (room.creatorVisitorId) compact.cv = room.creatorVisitorId.slice(0, 64);
  if (room.challengerVisitorId) compact.hv = room.challengerVisitorId.slice(0, 64);
  if (room.appealLine) compact.ap = room.appealLine.trim().slice(0, 100);
  if (room.turn1CreatorWord) compact.t1c = room.turn1CreatorWord.trim().slice(0, 24);
  if (room.turn1ChallengerWord) compact.t1h = room.turn1ChallengerWord.trim().slice(0, 24);
  if (room.turn2CreatorLine) compact.t2c = room.turn2CreatorLine.trim().slice(0, 120);
  if (room.turn2ChallengerLine) compact.t2h = room.turn2ChallengerLine.trim().slice(0, 120);
  if (room.turn3CreatorStamp) compact.t3cs = room.turn3CreatorStamp.trim().slice(0, 30);
  if (room.turn3CreatorLine) compact.t3c = room.turn3CreatorLine.trim().slice(0, 120);
  if (room.turn3ChallengerStamp) compact.t3hs = room.turn3ChallengerStamp.trim().slice(0, 30);
  if (room.turn3ChallengerLine) compact.t3h = room.turn3ChallengerLine.trim().slice(0, 120);

  return `${SELF_CONTAINED_ROOM_PREFIX}${toBase64Url(JSON.stringify(compact))}`;
}

export function buildSelfContainedKeyRoomUrl(room: KeyRoom): string {
  const token = encodeSelfContainedKeyRoomToken(room);
  return buildSunbeamShareUrl(`#keyroom=${token}`);
}

export function buildKeyRoomShareUrl(roomIdOrToken: string): string {
  const cleanId = roomIdOrToken.replace(/[^a-zA-Z0-9_-]/g, '');
  return buildSunbeamShareUrl(`#keyroom=${cleanId}`);
}

export type DecodeTableKeyResult =
  | { ok: true; payload: TableKeyPayload }
  | { ok: false; error: string };

export function decodeTableKeyToken(rawToken: string): DecodeTableKeyResult {
  const token = rawToken.trim();
  if (!token || token.length > MAX_KEY_TOKEN_LEN) {
    return {
      ok: false,
      error: 'This Table Key link looks incomplete or too long. Ask for a fresh link.',
    };
  }
  if (!/^[A-Za-z0-9\-_]+$/.test(token)) {
    return {
      ok: false,
      error: 'This Table Key link appears damaged or invalid.',
    };
  }

  try {
    const parsed = JSON.parse(fromBase64Url(token)) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) {
      return { ok: false, error: 'Unsupported Table Key format.' };
    }

    const threshold = parsed.t === 4 ? 4 : parsed.t === 3 ? 3 : null;
    if (!threshold) {
      return { ok: false, error: 'Invalid Table Key threshold.' };
    }

    const rawQ = parsed.q;
    const rows: unknown[] =
      typeof rawQ === 'string' && rawQ.length === 5
        ? rawQ.split('')
        : Array.isArray(rawQ) && rawQ.length === 5
          ? rawQ
          : [];
    if (rows.length !== 5) {
      return { ok: false, error: 'Table Key must contain 5 questions.' };
    }

    const questions: TableKeyQuestion[] = [];
    for (const row of rows) {
      if (typeof row === 'string') {
        const decodedBank = decodeBankSlotChar(row);
        if (!decodedBank) {
          return { ok: false, error: 'Unknown prompt inside Table Key link.' };
        }
        questions.push(decodedBank);
        continue;
      }

      if (!Array.isArray(row)) {
        return { ok: false, error: 'Malformed question inside Table Key link.' };
      }

      if (row.length === 2) {
        const ans = row[1] === 1 ? 1 : row[1] === 0 ? 0 : null;
        const bankEntry =
          typeof row[0] === 'number'
            ? TABLE_KEY_PROMPT_BANK[row[0]]
            : typeof row[0] === 'string'
              ? TABLE_KEY_PROMPT_BANK.find((b) => b.id === row[0])
              : undefined;
        if (!bankEntry || ans === null) {
          return { ok: false, error: 'Unknown prompt inside Table Key link.' };
        }
        questions.push({
          bankId: bankEntry.id,
          prompt: bankEntry.prompt,
          options: [bankEntry.options[0], bankEntry.options[1]],
          creatorAnswer: ans,
        });
        continue;
      }

      if (row.length !== 4) {
        return { ok: false, error: 'Malformed question inside Table Key link.' };
      }
      const prompt = typeof row[0] === 'string' ? row[0].trim().slice(0, 80) : '';
      const optA = typeof row[1] === 'string' ? row[1].trim().slice(0, 40) : '';
      const optB = typeof row[2] === 'string' ? row[2].trim().slice(0, 40) : '';
      const ans = row[3] === 1 ? 1 : row[3] === 0 ? 0 : null;
      if (!prompt || !optA || !optB || ans === null) {
        return { ok: false, error: 'A Table Key prompt is missing choices.' };
      }
      if (
        containsUrlOrLink(prompt) ||
        containsUrlOrLink(optA) ||
        containsUrlOrLink(optB) ||
        containsInappropriateLanguage(prompt) ||
        containsInappropriateLanguage(optA) ||
        containsInappropriateLanguage(optB)
      ) {
        return {
          ok: false,
          error: 'This Table Key contains text blocked by Sunbeam safety filters.',
        };
      }
      questions.push({
        prompt,
        options: [optA, optB],
        creatorAnswer: ans,
      });
    }

    const rawLabel = typeof parsed.n === 'string' ? parsed.n.trim().slice(0, 20) : '';
    const safeLabel =
      rawLabel && !containsUrlOrLink(rawLabel) && !containsInappropriateLanguage(rawLabel)
        ? rawLabel
        : '';

    const countryCode =
      typeof parsed.c === 'string' && /^[A-Za-z]{2,3}$/.test(parsed.c)
        ? parsed.c.toUpperCase()
        : 'WLD';

    return {
      ok: true,
      payload: {
        version: 1,
        displayLabel: safeLabel,
        countryCode: findTableMatchCountry(countryCode).code,
        pet: sanitizePet(parsed.p),
        questions,
        threshold,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Could not read this Table Key link. Check that the entire link was copied.',
    };
  }
}

export type DecodeSelfContainedRoomResult =
  | { ok: true; room: KeyRoom }
  | { ok: false; error: string };

function safeRoomText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  if (!cleaned) return '';
  if (containsUrlOrLink(cleaned) || containsInappropriateLanguage(cleaned)) return '';
  return cleaned;
}

export function decodeSelfContainedKeyRoomToken(rawToken: string): DecodeSelfContainedRoomResult {
  const token = rawToken.trim();
  if (!isSelfContainedKeyRoomToken(token) || token.length > 2800) {
    return { ok: false, error: 'This Table Key room link looks incomplete or invalid.' };
  }
  const encodedBody = token.slice(SELF_CONTAINED_ROOM_PREFIX.length);
  if (!/^[A-Za-z0-9\-_]+$/.test(encodedBody)) {
    return { ok: false, error: 'This Table Key room link appears damaged.' };
  }
  try {
    const p = JSON.parse(fromBase64Url(encodedBody)) as Record<string, unknown>;
    if (!p || typeof p !== 'object' || p.v !== 1) {
      return { ok: false, error: 'Unsupported Table Key room link version.' };
    }
    const id =
      typeof p.id === 'string' && /^[a-zA-Z0-9_-]{3,120}$/.test(p.id)
        ? p.id
        : `kr_${Date.now()}_local`;
    const status: KeyRoomStatus =
      p.st === 'appeal_pending' || p.st === 'finished' || p.st === 'active' ? p.st : 'active';
    const score = typeof p.sc === 'number' && Number.isFinite(p.sc) ? Math.max(0, Math.min(5, Math.round(p.sc))) : 3;
    const threshold: 3 | 4 = p.th === 4 ? 4 : 3;
    const creatorCountry = findTableMatchCountry(typeof p.cc === 'string' ? p.cc : 'WLD');
    const challengerCountry = findTableMatchCountry(typeof p.hc === 'string' ? p.hc : 'WLD');
    const now = Date.now();
    const createdAtMs =
      typeof p.cr === 'number' && Number.isFinite(p.cr) && p.cr > 0 ? p.cr : now;
    const expiresAtMs =
      typeof p.ex === 'number' && Number.isFinite(p.ex) && p.ex > createdAtMs
        ? p.ex
        : createdAtMs + 24 * 60 * 60 * 1000;

    const meldPrompt = safeRoomText(p.mp, 120) || 'One cozy afternoon word:';
    const clashPrompt = safeRoomText(p.qp, 120) || 'Defend your biggest table split!';
    const clashCreatorChoice = safeRoomText(p.qc, 60) || 'Host pick';
    const clashChallengerChoice = safeRoomText(p.qh, 60) || 'Challenger pick';

    const room: KeyRoom = {
      id,
      status,
      score,
      threshold,
      creatorVisitorId:
        typeof p.cv === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(p.cv) ? p.cv : '',
      creatorLabel: safeRoomText(p.cl, 20),
      creatorCountryCode: creatorCountry.code,
      creatorCountryName: creatorCountry.name.slice(0, 48),
      creatorPet: sanitizePet(p.cp),
      challengerVisitorId:
        typeof p.hv === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(p.hv)
          ? p.hv
          : 'self_contained_challenger',
      challengerLabel: safeRoomText(p.hl, 20),
      challengerCountryCode: challengerCountry.code,
      challengerCountryName: challengerCountry.name.slice(0, 48),
      challengerPet: sanitizePet(p.hp),
      appealLine: safeRoomText(p.ap, 100),
      meldPrompt,
      clashPrompt,
      clashCreatorChoice,
      clashChallengerChoice,
      turn1CreatorWord: safeRoomText(p.t1c, 24).replace(/\s+/g, ''),
      turn1ChallengerWord: safeRoomText(p.t1h, 24).replace(/\s+/g, ''),
      turn2CreatorLine: safeRoomText(p.t2c, 120),
      turn2ChallengerLine: safeRoomText(p.t2h, 120),
      turn3CreatorStamp: safeRoomText(p.t3cs, 30),
      turn3CreatorLine: safeRoomText(p.t3c, 120),
      turn3ChallengerStamp: safeRoomText(p.t3hs, 30),
      turn3ChallengerLine: safeRoomText(p.t3h, 120),
      reportedCount: 0,
      reported: false,
      expiresAtMs,
      createdAtMs,
      updatedAtMs: now,
    };

    return { ok: true, room };
  } catch {
    return { ok: false, error: 'Could not read this Table Key room link.' };
  }
}

export function extractHashRouteFromLocation():
  | { kind: 'key'; token: string }
  | { kind: 'keyroom'; roomId: string }
  | { kind: 'chatroom'; roomId: string }
  | { kind: 'grouproom'; roomId: string }
  | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  if (!hash) return null;

  const keyMatch = hash.match(/(?:^|[#&])key(?:=([^&]*))?(?:&|$)/);
  if (keyMatch) {
    const rawKey = keyMatch[1] ?? '';
    try {
      return { kind: 'key', token: decodeURIComponent(rawKey) };
    } catch {
      return { kind: 'key', token: rawKey };
    }
  }

  const roomMatch = hash.match(/(?:^|[#&])keyroom(?:=([^&]*))?(?:&|$)/);
  if (roomMatch) {
    const rawRoom = roomMatch[1] ?? '';
    try {
      return { kind: 'keyroom', roomId: decodeURIComponent(rawRoom) };
    } catch {
      return { kind: 'keyroom', roomId: rawRoom };
    }
  }

  const chatMatch = hash.match(/(?:^|[#&])chatroom(?:=([^&]*))?(?:&|$)/);
  if (chatMatch) {
    const rawChat = chatMatch[1] ?? '';
    try {
      return { kind: 'chatroom', roomId: decodeURIComponent(rawChat) };
    } catch {
      return { kind: 'chatroom', roomId: rawChat };
    }
  }

  const groupMatch = hash.match(/(?:^|[#&])grouproom(?:=([^&]*))?(?:&|$)/);
  if (groupMatch) {
    const rawGroup = groupMatch[1] ?? '';
    try {
      return { kind: 'grouproom', roomId: decodeURIComponent(rawGroup) };
    } catch {
      return { kind: 'grouproom', roomId: rawGroup };
    }
  }

  return null;
}

export function clearKeyHashFromLocation(): void {
  if (typeof window === 'undefined') return;
  try {
    const hash = window.location.hash || '';
    if (
      !/(?:^|[#&])(?:key|keyroom|chatroom|grouproom)(?:=|&|$)/.test(hash)
    ) {
      return;
    }
    const url = new URL(window.location.href);
    url.hash = '';
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignore history restrictions
  }
}

function sliceCanvasTokenToWidth(
  ctx: CanvasRenderingContext2D,
  token: string,
  maxWidth: number,
): [string, string] {
  if (ctx.measureText(token).width <= maxWidth) return [token, ''];
  let cut = token.length;
  while (cut > 1 && ctx.measureText(token.slice(0, cut)).width > maxWidth) {
    cut -= 1;
  }
  return [token.slice(0, cut), token.slice(cut)];
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  let truncated = false;

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    }

    let remaining = word;
    while (remaining && lines.length < maxLines) {
      const [head, rest] = sliceCanvasTokenToWidth(ctx, remaining, maxWidth);
      if (!rest) {
        current = head;
        break;
      }
      lines.push(head);
      remaining = rest;
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    }
    if (truncated) break;
  }

  if (!truncated && current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      truncated = true;
    }
  }

  if (truncated && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[lines.length - 1] = `${last.replace(/[.,;:\s]+$/, '')}…`;
  }

  return lines.slice(0, maxLines);
}

function fitSingleCanvasLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let clipped = clean;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped.trimEnd()}…`;
}

export function renderTableKeyResultCanvas(
  canvas: HTMLCanvasElement,
  params: {
    score: number;
    threshold: number;
    unlocked: boolean;
    creatorLabel: string;
    creatorCountryCode: string;
    creatorPet: TableMatchPet;
    creatorArchetype?: string;
    challengerLabel: string;
    challengerCountryCode: string;
    challengerPet: TableMatchPet;
    challengerArchetype?: string;
    compatibilityTitle?: string;
    suddenDeathClutched?: boolean;
    biggestClashPrompt: string;
    biggestClashCreatorChoice: string;
    biggestClashChallengerChoice: string;
    growthStage?: PetGrowthStage;
  },
): void {
  const w = 1080;
  const h = 1350;
  const ctx = setupHiDpiCanvas(canvas, w, h, 2);
  if (!ctx) return;

  const creatorCountry = findTableMatchCountry(params.creatorCountryCode);
  const challengerCountry = findTableMatchCountry(params.challengerCountryCode);
  const stage: PetGrowthStage = params.growthStage ?? 'adult';
  const compatibilityTitle =
    params.compatibilityTitle?.trim() ||
    (params.score >= 4 ? 'Twin Wavelengths' : params.score >= 2 ? 'Friendly Rivals' : 'Chaos Duo');
  const creatorArchetype = params.creatorArchetype?.trim() || 'Cozy Strategist';
  const challengerArchetype = params.challengerArchetype?.trim() || 'Chaotic Optimist';

  // Textured warm parchment canvas
  drawCozyPaperTexture(ctx, w, h, {
    baseColor: '#F5EFE3',
    glowColor: params.unlocked ? 'rgba(125, 155, 130, 0.25)' : 'rgba(196, 118, 92, 0.22)',
  });

  // Top Header Band with high-contrast sage/terracotta wash
  ctx.fillStyle = params.unlocked ? '#D2E2D4' : '#F2D8CE';
  ctx.fillRect(46, 46, w - 92, 260);

  // Double-framed editorial border
  drawCozyFramedBorder(ctx, 36, 36, w - 72, h - 72, {
    radius: 30,
    outerColor: '#231D19',
    stitchColor: params.unlocked ? '#7E9882' : '#C48A77',
  });

  // Top-right bold status stamp pill
  const pillBg = params.unlocked ? '#1F3B24' : '#8C341B';
  const pillLabel = params.suddenDeathClutched
    ? 'CLUTCH TIE-BREAKER ⚡'
    : params.unlocked
      ? 'TABLE UNLOCKED ✓'
      : 'APPEAL SENT ✉️';
  ctx.save();
  ctx.fillStyle = pillBg;
  ctx.beginPath();
  ctx.roundRect(w - 376, 80, 290, 44, 14);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFDF9';
  ctx.font = `800 18px ${CANVAS_FONT_MONO}`;
  ctx.fillText(pillLabel, w - 231, 103);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = params.unlocked ? '#1F3B24' : '#8C341B';
  ctx.font = `800 20px ${CANVAS_FONT_MONO}`;
  ctx.fillText('SUNBEAM LOUNGE  ·  TABLE KEY CLASH', 88, 102);

  ctx.fillStyle = '#1C1714';
  ctx.font = `700 72px ${CANVAS_FONT_SERIF}`;
  ctx.fillText(`${params.score} / 5 Match`, 88, 180);

  ctx.fillStyle = params.unlocked ? '#1F3B24' : '#8C341B';
  ctx.font = `700 32px ${CANVAS_FONT_SERIF}`;
  ctx.fillText(
    fitSingleCanvasLine(ctx, `Pairing: ${compatibilityTitle}`, w - 180),
    88,
    228,
  );

  ctx.fillStyle = '#332B26';
  ctx.font = `700 22px ${CANVAS_FONT_SANS}`;
  const subStatus = params.suddenDeathClutched
    ? `Clutched via Sudden-Death Tie-Breaker · unlocked ${params.threshold}/5 gate`
    : params.unlocked
      ? `Unlocked the table · needed ${params.threshold}/5`
      : `Needed ${params.threshold}/5 · Sent a cozy 1-line appeal`;
  ctx.fillText(fitSingleCanvasLine(ctx, subStatus, w - 180), 88, 272);

  // Both companions side-by-side
  const cardTop = 326;
  const cardH = 420;
  const cardW = (w - 208) / 2;
  const petCardInnerMax = cardW - 44;

  // Creator pet box
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#2D2622';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(88, cardTop, cardW, cardH, 28);
  ctx.fill();
  ctx.stroke();

  drawStudioAnimalOnCanvas(
    ctx,
    params.creatorPet.species,
    params.creatorPet.primaryColor,
    params.creatorPet.secondaryColor,
    params.creatorPet.pattern,
    params.creatorPet.accessory,
    stage,
    88 + cardW / 2,
    cardTop + 132,
    0.76,
  );

  const creatorMeta =
    creatorCountry.code !== 'WLD'
      ? `${params.creatorLabel || 'Host'} · ${creatorCountry.name}`
      : params.creatorLabel || 'Host';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1F3B24';
  ctx.font = `800 19px ${CANVAS_FONT_SANS}`;
  ctx.fillText(fitSingleCanvasLine(ctx, creatorMeta, petCardInnerMax), 88 + cardW / 2, cardTop + 264);
  ctx.fillStyle = '#1C1714';
  ctx.font = `700 34px ${CANVAS_FONT_SERIF}`;
  ctx.fillText(
    fitSingleCanvasLine(ctx, params.creatorPet.petName || 'Pippa', petCardInnerMax),
    88 + cardW / 2,
    cardTop + 306,
  );

  // Creator Vibe Archetype inset block
  ctx.fillStyle = '#D2E2D4';
  ctx.strokeStyle = '#6D8C71';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(110, cardTop + 328, cardW - 44, 70, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1F3B24';
  ctx.font = `800 13px ${CANVAS_FONT_MONO}`;
  ctx.fillText('VIBE ARCHETYPE', 88 + cardW / 2, cardTop + 352);
  ctx.fillStyle = '#1C1714';
  ctx.font = `700 22px ${CANVAS_FONT_SERIF}`;
  ctx.fillText(
    fitSingleCanvasLine(ctx, creatorArchetype, petCardInnerMax - 24),
    88 + cardW / 2,
    cardTop + 382,
  );

  // Challenger pet box
  const rightX = 88 + cardW + 32;
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#2D2622';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(rightX, cardTop, cardW, cardH, 28);
  ctx.fill();
  ctx.stroke();

  drawStudioAnimalOnCanvas(
    ctx,
    params.challengerPet.species,
    params.challengerPet.primaryColor,
    params.challengerPet.secondaryColor,
    params.challengerPet.pattern,
    params.challengerPet.accessory,
    stage,
    rightX + cardW / 2,
    cardTop + 132,
    0.76,
  );

  const challengerMeta =
    challengerCountry.code !== 'WLD'
      ? `${params.challengerLabel || 'You'} · ${challengerCountry.name}`
      : params.challengerLabel || 'Challenger';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8C341B';
  ctx.font = `800 19px ${CANVAS_FONT_SANS}`;
  ctx.fillText(
    fitSingleCanvasLine(ctx, challengerMeta, petCardInnerMax),
    rightX + cardW / 2,
    cardTop + 264,
  );
  ctx.fillStyle = '#1C1714';
  ctx.font = `700 34px ${CANVAS_FONT_SERIF}`;
  ctx.fillText(
    fitSingleCanvasLine(ctx, params.challengerPet.petName || 'Companion', petCardInnerMax),
    rightX + cardW / 2,
    cardTop + 306,
  );

  // Challenger Vibe Archetype inset block
  ctx.fillStyle = '#F2D8CE';
  ctx.strokeStyle = '#C48A77';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rightX + 22, cardTop + 328, cardW - 44, 70, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8C341B';
  ctx.font = `800 13px ${CANVAS_FONT_MONO}`;
  ctx.fillText('VIBE ARCHETYPE', rightX + cardW / 2, cardTop + 352);
  ctx.fillStyle = '#1C1714';
  ctx.font = `700 22px ${CANVAS_FONT_SERIF}`;
  ctx.fillText(
    fitSingleCanvasLine(ctx, challengerArchetype, petCardInnerMax - 24),
    rightX + cardW / 2,
    cardTop + 382,
  );

  // Biggest clash card
  const clashCardTop = 768;
  const clashCardH = 428;
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#2D2622';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(88, clashCardTop, w - 176, clashCardH, 28);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8C341B';
  ctx.font = `800 20px ${CANVAS_FONT_MONO}`;
  ctx.fillText(
    params.score === 5 ? '5/5 PERFECT ALIGNMENT  ·  TIE-BREAKER' : 'BIGGEST CLASH TO SETTLE',
    126,
    clashCardTop + 52,
  );

  ctx.fillStyle = '#1C1714';
  ctx.font = `700 34px ${CANVAS_FONT_SERIF}`;
  const promptLines = wrapCanvasLines(ctx, params.biggestClashPrompt, w - 252, 3);
  promptLines.forEach((pLine, idx) => {
    ctx.fillText(pLine, 126, clashCardTop + 102 + idx * 42);
  });

  // Split comparison boxes safely positioned below prompt lines
  const splitY = clashCardTop + 230;
  const splitH = 172;
  const splitW = (w - 280) / 2;
  const splitInnerW = splitW - 44;

  ctx.fillStyle = '#D2E2D4';
  ctx.strokeStyle = '#6D8C71';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(126, splitY, splitW, splitH, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1F3B24';
  ctx.font = `800 17px ${CANVAS_FONT_MONO}`;
  ctx.fillText(
    fitSingleCanvasLine(ctx, `HOST · ${creatorCountry.name.toUpperCase()}`, splitInnerW),
    148,
    splitY + 36,
  );
  ctx.fillStyle = '#1C1714';
  ctx.font = `700 24px ${CANVAS_FONT_SANS}`;
  const hostChoiceLines = wrapCanvasLines(ctx, params.biggestClashCreatorChoice || '—', splitInnerW, 3);
  hostChoiceLines.forEach((cLine, idx) => {
    ctx.fillText(cLine, 148, splitY + 76 + idx * 32);
  });

  const splitRightX = 126 + splitW + 28;
  ctx.fillStyle = '#F2D8CE';
  ctx.strokeStyle = '#C48A77';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(splitRightX, splitY, splitW, splitH, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8C341B';
  ctx.font = `800 17px ${CANVAS_FONT_MONO}`;
  ctx.fillText(
    fitSingleCanvasLine(ctx, `YOU · ${challengerCountry.name.toUpperCase()}`, splitInnerW),
    splitRightX + 22,
    splitY + 36,
  );
  ctx.fillStyle = '#1C1714';
  ctx.font = `700 24px ${CANVAS_FONT_SANS}`;
  const challengerChoiceLines = wrapCanvasLines(
    ctx,
    params.biggestClashChallengerChoice || '—',
    splitInnerW,
    3,
  );
  challengerChoiceLines.forEach((cLine, idx) => {
    ctx.fillText(cLine, splitRightX + 22, splitY + 76 + idx * 32);
  });

  // High-contrast dynamic window.location.origin footer badge
  drawOriginFooterBadge(
    ctx,
    w / 2,
    1248,
    `${getSunbeamOriginUrl()}  ·  Table Key`,
    w - 176,
    { bg: '#231D19', fg: '#FFFDF9', fontSize: 22, height: 50 },
  );
}
