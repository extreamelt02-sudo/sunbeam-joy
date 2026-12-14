import { TABLE_KEY_PROMPT_BANK } from '../data/tableKeyData';
import { findTableMatchCountry } from '../data/tableMatchData';
import { TableMatchPet } from '../services/tableMatchService';
import { safeReadStorageJson, safeWriteStorageJson, normalizeArray } from './storage';
import type { TableKeyPayload, TableKeyQuestion } from './tableKeyCodec';

export interface VibeArchetype {
  id: string;
  title: string;
  tagline: string;
}

export interface CompatibilityResult {
  title: string;
  subtitle: string;
}

export interface TableKeyVibeSummary {
  creator: VibeArchetype;
  challenger: VibeArchetype;
  compatibility: CompatibilityResult;
}

export interface SuddenDeathPrompt {
  prompt: string;
  options: [string, string];
  hostPick: 0 | 1;
}

export interface SavedCreatedKeyEntry {
  id: string;
  token: string;
  url: string;
  displayLabel: string;
  countryCode: string;
  petName: string;
  threshold: 3 | 4;
  createdAtMs: number;
}

const CREATED_KEYS_STORAGE_KEY = 'sunbeam_created_table_keys_v1';

interface TraitScores {
  nightVsDay: number; // + night/cozy late, - morning/solar
  chaosVsOrder: number; // + spontaneous/chaos, - structured/tidy
  cozyVsBold: number; // + soft/tea/rain/sweet, - bold/savory/energetic
  dreamerVsPragmatist: number; // + creative/indie, - steady/reliable
}

const ARCHETYPES: VibeArchetype[] = [
  {
    id: 'midnight_overthinker',
    title: 'Midnight Overthinker',
    tagline: 'Deep late-night tabs over warm mugs & quiet rain.',
  },
  {
    id: 'chaotic_optimist',
    title: 'Chaotic Optimist',
    tagline: 'Last-minute sprints, snack detours & effortless laughs.',
  },
  {
    id: 'cozy_strategist',
    title: 'Cozy Strategist',
    tagline: 'Color-coded calm with reliable tea & corner seats.',
  },
  {
    id: 'nostalgic_night_owl',
    title: 'Nostalgic Night Owl',
    tagline: 'Mellow city pop, five snoozes & misty midnight walks.',
  },
  {
    id: 'solar_pragmatist',
    title: 'Solar Pragmatist',
    tagline: 'First-ring mornings, crisp desks & clean checklists.',
  },
  {
    id: 'rainy_day_romantic',
    title: 'Rainy-Day Romantic',
    tagline: 'Stormy playlists, autumn scarves & window-watching.',
  },
  {
    id: 'hyperfocus_alchemist',
    title: 'Hyperfocus Alchemist',
    tagline: 'Iced fuel, creative polish & 11 PM kitchen raids.',
  },
  {
    id: 'caffeine_tactician',
    title: 'Caffeine Tactician',
    tagline: 'Measured tempo, sharp choices & outlet-row precision.',
  },
];

// [nightVsDay, chaosVsOrder, cozyVsBold, dreamerVsPragmatist] when option 0 is picked (option 1 applies negated weights)
const BANK_TRAIT_WEIGHTS: Record<string, [number, number, number, number]> = {
  tk_study_drink: [0, 1, -2, 0], // A: iced coffee (bold/chaos) vs B: hot tea (cozy)
  tk_group_project: [-1, -3, -1, -2], // A: organizer vs B: creative polisher
  tk_focus_audio: [1, 0, 2, 2], // A: rain lofi vs B: dead silence
  tk_notes_style: [-1, -3, 0, -2], // A: color-coded vs B: doodles
  tk_text_reply: [-1, -1, -1, -1], // A: 10s vs B: 6h later
  tk_friday_night: [1, -1, 2, 1], // A: couch vs B: late diner walk
  tk_playlist_aux: [1, -1, 2, 2], // A: city pop vs B: throwbacks
  tk_morning_alarm: [-3, -2, -1, -2], // A: first ring vs B: five snoozes
  tk_desk_state: [-1, -3, -1, -2], // A: aligned pens vs B: three mugs
  tk_bookstore_stop: [1, 1, 0, 2], // A: fiction vs B: essays/cookbooks
  tk_movie_snack: [0, 0, -2, -1], // A: popcorn vs B: sweet candy
  tk_weekend_chore: [-2, -2, -1, -2], // A: Sat morning vs B: Sun 10pm
  tk_weather_mood: [-2, 0, -2, -1], // A: crisp sun vs B: cozy storm
  tk_cafe_seat: [1, 0, 2, 2], // A: corner window vs B: outlet table
  tk_tab_count: [-1, -3, 0, -2], // A: 3-5 tabs vs B: 40 icons
  tk_food_order: [0, -2, 1, -2], // A: reliable vs B: brand new
  tk_season_pick: [1, 0, 2, 1], // A: autumn vs B: golden summer
  tk_deadline_pace: [-2, -3, 0, -2], // A: 25m daily vs B: final-night sprint
  tk_park_bench: [0, 1, 1, 1], // A: people-watch vs B: sketch/read
  tk_midnight_craving: [2, 1, -2, 0], // A: savory ramen vs B: ice cream/cereal
};

function findBankIdForQuestion(question: TableKeyQuestion): string | null {
  if (question.bankId && BANK_TRAIT_WEIGHTS[question.bankId]) {
    return question.bankId;
  }
  const cleanPrompt = question.prompt.trim().toLowerCase();
  const matched = TABLE_KEY_PROMPT_BANK.find((b) => b.prompt.toLowerCase() === cleanPrompt);
  return matched ? matched.id : null;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function computeTraitVector(questions: TableKeyQuestion[], answers: (0 | 1)[]): TraitScores {
  const scores: TraitScores = {
    nightVsDay: 0,
    chaosVsOrder: 0,
    cozyVsBold: 0,
    dreamerVsPragmatist: 0,
  };

  questions.slice(0, 5).forEach((q, idx) => {
    const pick = answers[idx] === 1 ? 1 : 0;
    const sign = pick === 0 ? 1 : -1;
    const bankId = findBankIdForQuestion(q);
    if (bankId && BANK_TRAIT_WEIGHTS[bankId]) {
      const [n, c, z, d] = BANK_TRAIT_WEIGHTS[bankId];
      scores.nightVsDay += n * sign;
      scores.chaosVsOrder += c * sign;
      scores.cozyVsBold += z * sign;
      scores.dreamerVsPragmatist += d * sign;
      return;
    }

    // Fallback keyword + deterministic tie scoring for edited custom prompts
    const chosenText = (q.options[pick] ?? '').toLowerCase();
    if (/(night|late|midnight|rain|tea|cocoa|snooze|window|dream|autumn|lofi)/.test(chosenText)) {
      scores.nightVsDay += 2;
      scores.cozyVsBold += 1;
    }
    if (/(morning|plan|tidy|list|clean|steady|first|silence|order|reliable)/.test(chosenText)) {
      scores.chaosVsOrder -= 2;
      scores.dreamerVsPragmatist -= 1;
    }
    if (/(chaos|sprint|40|iced|matcha|coffee|new|doodle|throwback|ramen)/.test(chosenText)) {
      scores.chaosVsOrder += 2;
      scores.cozyVsBold -= 1;
    }
    const h = hashString(`${q.prompt}:${chosenText}`);
    scores.nightVsDay += h % 2 === 0 ? 1 : -1;
    scores.dreamerVsPragmatist += (h >> 2) % 2 === 0 ? 1 : -1;
  });

  return scores;
}

function selectArchetypeFromTraits(
  traits: TraitScores,
  seedKey: string,
): VibeArchetype {
  // Deterministic scoring across the 8 archetypes so even identical traits break ties smoothly
  const candidateScores: Array<{ archetype: VibeArchetype; score: number }> = [
    {
      archetype: ARCHETYPES[0], // Midnight Overthinker
      score: traits.nightVsDay * 1.6 + traits.cozyVsBold * 0.9 + traits.dreamerVsPragmatist * 1.1,
    },
    {
      archetype: ARCHETYPES[1], // Chaotic Optimist
      score: traits.chaosVsOrder * 1.8 - traits.cozyVsBold * 0.7 + traits.dreamerVsPragmatist * 0.9,
    },
    {
      archetype: ARCHETYPES[2], // Cozy Strategist
      score: -traits.chaosVsOrder * 1.7 + traits.cozyVsBold * 1.5 - traits.dreamerVsPragmatist * 0.5,
    },
    {
      archetype: ARCHETYPES[3], // Nostalgic Night Owl
      score: traits.nightVsDay * 1.7 + traits.cozyVsBold * 1.2 + traits.chaosVsOrder * 0.5,
    },
    {
      archetype: ARCHETYPES[4], // Solar Pragmatist
      score: -traits.nightVsDay * 1.8 - traits.chaosVsOrder * 1.3 - traits.dreamerVsPragmatist * 1.0,
    },
    {
      archetype: ARCHETYPES[5], // Rainy-Day Romantic
      score: traits.cozyVsBold * 1.8 + traits.dreamerVsPragmatist * 1.4 + traits.nightVsDay * 0.6,
    },
    {
      archetype: ARCHETYPES[6], // Hyperfocus Alchemist
      score: traits.chaosVsOrder * 1.4 + traits.nightVsDay * 1.2 - traits.cozyVsBold * 1.1,
    },
    {
      archetype: ARCHETYPES[7], // Caffeine Tactician
      score: -traits.chaosVsOrder * 1.4 - traits.cozyVsBold * 1.5 - traits.nightVsDay * 0.6,
    },
  ];

  const hashBias = hashString(seedKey);
  let best = candidateScores[0];
  let bestTotal = -Infinity;
  candidateScores.forEach((entry, idx) => {
    const jitter = ((hashBias >> (idx * 3)) & 3) * 0.08;
    const total = entry.score + jitter;
    if (total > bestTotal) {
      bestTotal = total;
      best = entry;
    }
  });
  return best.archetype;
}

export function computeSingleParticipantArchetype(
  questions: TableKeyQuestion[],
  answers: (0 | 1)[],
  labelSeed = '',
): VibeArchetype {
  const traits = computeTraitVector(questions, answers);
  const seed = `${labelSeed}:${answers.join('')}`;
  return selectArchetypeFromTraits(traits, seed);
}

export function computeTableKeyVibes(params: {
  questions: TableKeyQuestion[];
  challengerAnswers: (0 | 1)[];
  score: number;
  threshold: number;
  creatorSeed?: string;
  challengerSeed?: string;
}): TableKeyVibeSummary {
  const creatorAnswers = params.questions.map((q) => q.creatorAnswer);
  const creatorTraits = computeTraitVector(params.questions, creatorAnswers);
  const challengerTraits = computeTraitVector(params.questions, params.challengerAnswers);

  const creator = selectArchetypeFromTraits(
    creatorTraits,
    `c:${params.creatorSeed ?? ''}:${creatorAnswers.join('')}`,
  );
  const challenger = selectArchetypeFromTraits(
    challengerTraits,
    `h:${params.challengerSeed ?? ''}:${params.challengerAnswers.join('')}`,
  );

  const sameVibe = creator.id === challenger.id;
  const chaosSplit = Math.abs(creatorTraits.chaosVsOrder - challengerTraits.chaosVsOrder) >= 6;

  let compatibility: CompatibilityResult;
  if (params.score === 5) {
    compatibility = {
      title: 'Twin Wavelengths',
      subtitle: '5/5 frequency lock—scarily synced from sip to midnight.',
    };
  } else if (params.score >= 4) {
    compatibility = sameVibe
      ? {
          title: 'Twin Wavelengths',
          subtitle: 'Almost spooky how fast you share the same table rhythm.',
        }
      : {
          title: 'Cozy Co-Pilots',
          subtitle: 'Same destination, slightly different snack budgets.',
        };
  } else if (params.score === 3) {
    compatibility = chaosSplit
      ? {
          title: 'Plot-Twist Alliance',
          subtitle: 'One brings the checklist, the other brings pure momentum.',
        }
      : {
          title: 'Friendly Rivals',
          subtitle: 'Aligned where it counts, spicy enough to debate.',
        };
  } else if (params.score === 2) {
    compatibility = {
      title: 'Friendly Rivals',
      subtitle: 'Two strong opinions sharing one table without blinking.',
    };
  } else {
    compatibility = {
      title: 'Chaos Duo',
      subtitle: 'Total plot-twist pairing—zero overlap, maximum debate energy.',
    };
  }

  return { creator, challenger, compatibility };
}

export function computeRoomVibeFallback(params: {
  score: number;
  creatorPetName: string;
  challengerPetName: string;
}): TableKeyVibeSummary {
  const cIdx = hashString(params.creatorPetName || 'Host') % ARCHETYPES.length;
  let hIdx = hashString(params.challengerPetName || 'Challenger') % ARCHETYPES.length;
  if (params.score <= 2 && hIdx === cIdx) {
    hIdx = (cIdx + 3) % ARCHETYPES.length;
  }
  const creator = ARCHETYPES[cIdx];
  const challenger = ARCHETYPES[hIdx];
  const title =
    params.score >= 4
      ? 'Twin Wavelengths'
      : params.score >= 2
        ? 'Friendly Rivals'
        : 'Chaos Duo';
  return {
    creator,
    challenger,
    compatibility: {
      title,
      subtitle: `${params.score}/5 Table Key pairing`,
    },
  };
}

export function buildReverseTableKeyPayload(params: {
  sourcePayload: TableKeyPayload;
  challengerAnswers: (0 | 1)[];
  challengerLabel: string;
  challengerCountryCode: string;
  challengerPet: TableMatchPet;
}): TableKeyPayload {
  const safeLabel = params.challengerLabel.replace(/\s+/g, ' ').trim().slice(0, 20);
  const country = findTableMatchCountry(params.challengerCountryCode);

  const reversedQuestions: TableKeyQuestion[] = params.sourcePayload.questions
    .slice(0, 5)
    .map((q, idx) => ({
      bankId: q.bankId,
      prompt: q.prompt,
      options: [q.options[0], q.options[1]],
      creatorAnswer: params.challengerAnswers[idx] === 1 ? 1 : 0,
    }));

  return {
    version: 1,
    displayLabel: safeLabel,
    countryCode: country.code,
    pet: {
      ...params.challengerPet,
    },
    questions: reversedQuestions,
    threshold: params.sourcePayload.threshold,
  };
}

export function pickSuddenDeathQuestion(payload: TableKeyPayload): SuddenDeathPrompt {
  const usedPrompts = new Set(payload.questions.map((q) => q.prompt.trim().toLowerCase()));
  const candidates = TABLE_KEY_PROMPT_BANK.filter(
    (item) => !usedPrompts.has(item.prompt.trim().toLowerCase()),
  );
  const pool = candidates.length > 0 ? candidates : TABLE_KEY_PROMPT_BANK;
  const seed = `${payload.pet.petName}:${payload.countryCode}:${payload.questions.map((q) => `${q.creatorAnswer}`).join('')}`;
  const hash = hashString(seed);
  const picked = pool[hash % pool.length] ?? TABLE_KEY_PROMPT_BANK[0];

  // Align deterministic tie-breaker stance with the creator's trait vector on this key
  const creatorTraits = computeTraitVector(
    payload.questions,
    payload.questions.map((q) => q.creatorAnswer),
  );
  const weights = BANK_TRAIT_WEIGHTS[picked.id] ?? [1, 1, 1, 1];
  const dot =
    creatorTraits.nightVsDay * weights[0] +
    creatorTraits.chaosVsOrder * weights[1] +
    creatorTraits.cozyVsBold * weights[2] +
    creatorTraits.dreamerVsPragmatist * weights[3];

  const hostPick: 0 | 1 = dot === 0 ? (hash % 2 === 0 ? 0 : 1) : dot > 0 ? 0 : 1;
  return {
    prompt: picked.prompt,
    options: [picked.options[0], picked.options[1]],
    hostPick,
  };
}

export function readCreatedTableKeys(): SavedCreatedKeyEntry[] {
  return safeReadStorageJson<SavedCreatedKeyEntry[]>(CREATED_KEYS_STORAGE_KEY, [], (raw) =>
    normalizeArray<SavedCreatedKeyEntry>(raw, 20).filter(
      (item) =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.token === 'string' &&
        typeof item.url === 'string' &&
        item.url.includes('#key=') &&
        typeof item.createdAtMs === 'number',
    ),
  );
}

export function saveCreatedTableKey(payload: TableKeyPayload, shareUrl: string): SavedCreatedKeyEntry[] {
  const hashIdx = shareUrl.indexOf('#key=');
  const token = hashIdx >= 0 ? shareUrl.slice(hashIdx + 5).split('&')[0] : shareUrl;
  const existing = readCreatedTableKeys().filter((entry) => entry.token !== token);
  const entry: SavedCreatedKeyEntry = {
    id: `tk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    token,
    url: shareUrl,
    displayLabel: payload.displayLabel.trim().slice(0, 20) || 'My Table Key',
    countryCode: findTableMatchCountry(payload.countryCode).code,
    petName: payload.pet.petName.trim().slice(0, 30) || 'Pippa',
    threshold: payload.threshold === 4 ? 4 : 3,
    createdAtMs: Date.now(),
  };
  const next = [entry, ...existing].slice(0, 15);
  safeWriteStorageJson(CREATED_KEYS_STORAGE_KEY, next);
  return next;
}

export function removeCreatedTableKey(id: string): SavedCreatedKeyEntry[] {
  const next = readCreatedTableKeys().filter((entry) => entry.id !== id);
  safeWriteStorageJson(CREATED_KEYS_STORAGE_KEY, next);
  return next;
}

export function parseKeyRoomLinkInput(
  rawInput: string,
): { ok: true; roomId: string } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a #keyroom= link or room ID first.' };
  }

  if (/(?:^|[#&?])key=/.test(trimmed) && !trimmed.includes('keyroom=')) {
    return {
      ok: false,
      error: 'That looks like a #key= quiz invite. Paste a #keyroom=... return link from a friend.',
    };
  }

  const roomMatch = trimmed.match(/(?:^|[#&])keyroom=([a-zA-Z0-9_-]{4,2800})/);
  if (roomMatch && roomMatch[1]) {
    return { ok: true, roomId: roomMatch[1] };
  }

  if (/^(?:kr_|s_)[a-zA-Z0-9_-]{4,2800}$/.test(trimmed)) {
    return { ok: true, roomId: trimmed };
  }

  return {
    ok: false,
    error: 'Could not find a valid #keyroom=... code in that link.',
  };
}
