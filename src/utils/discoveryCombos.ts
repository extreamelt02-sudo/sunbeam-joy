import { CozyRoomThemeId, SanctuarySpecies, WORLD_RADIO_PRESETS } from '../data/content';
import { RoomWeather } from '../services/sunbeamStore';
import { safeReadStorageJson, safeReadStorageString, safeWriteStorageJson, safeWriteStorageString } from './storage';

export const RADIO_MOOD_CHANGE_EVENT = 'sunbeam-radio-mood-change';
const ACTIVE_RADIO_MOOD_STORAGE_KEY = 'sunbeam_active_radio_mood_v1';
const DISCOVERED_COMBOS_STORAGE_KEY = 'sunbeam_discovery_combos_v1';

export interface ActiveRadioMoodSnapshot {
  presetId: string;
  label: string;
  shortLabel: string;
  isPlaying: boolean;
}

export function broadcastActiveRadioMood(snapshot: ActiveRadioMoodSnapshot): void {
  safeWriteStorageString(ACTIVE_RADIO_MOOD_STORAGE_KEY, JSON.stringify(snapshot));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(RADIO_MOOD_CHANGE_EVENT, { detail: snapshot }));
  }
}

export function readActiveRadioMood(): ActiveRadioMoodSnapshot {
  const fallbackPreset = WORLD_RADIO_PRESETS[0];
  const raw = safeReadStorageString(ACTIVE_RADIO_MOOD_STORAGE_KEY);
  if (!raw) {
    return {
      presetId: fallbackPreset.id,
      label: fallbackPreset.label,
      shortLabel: fallbackPreset.shortLabel,
      isPlaying: false,
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<ActiveRadioMoodSnapshot>;
    const matched =
      WORLD_RADIO_PRESETS.find((p) => p.id === parsed.presetId) ?? fallbackPreset;
    return {
      presetId: matched.id,
      label: parsed.label || matched.label,
      shortLabel: parsed.shortLabel || matched.shortLabel,
      isPlaying: Boolean(parsed.isPlaying),
    };
  } catch {
    return {
      presetId: fallbackPreset.id,
      label: fallbackPreset.label,
      shortLabel: fallbackPreset.shortLabel,
      isPlaying: false,
    };
  }
}

export interface DiscoveryComboDef {
  id: string;
  title: string;
  emoji: string;
  tagline: string;
  room?: CozyRoomThemeId;
  weather?: RoomWeather;
  species?: SanctuarySpecies[];
  radioMood?: string; // WORLD_RADIO_PRESETS id
  sunDropsBonus: number;
  clue: string;
}

export const DISCOVERY_COMBOS: DiscoveryComboDef[] = [
  {
    id: 'midnight_commuter',
    title: 'Midnight Commuter',
    emoji: '🚋',
    tagline: 'Neon puddles glimmer past brass windows while city pop hums softly.',
    room: 'rainy_tram',
    species: ['flamingo'],
    radioMood: 'japan_city_pop',
    sunDropsBonus: 3,
    clue: 'Rainy Tram + Flamingo + Tokyo City Pop',
  },
  {
    id: 'shibuya_glass_echo',
    title: 'Shibuya Glass Echo',
    emoji: '☔',
    tagline: 'Raindrops race across cedar tram glass to retro 80s synth chords.',
    room: 'rainy_tram',
    weather: 'rainy',
    radioMood: 'japan_city_pop',
    sunDropsBonus: 3,
    clue: 'Rainy Tram + Rainy + Tokyo City Pop',
  },
  {
    id: 'attic_catnap',
    title: 'Sunlit Dormer Nap',
    emoji: '🐱',
    tagline: 'Dust motes swirl through golden attic beams beside a purring cat.',
    room: 'attic_loft',
    weather: 'sunny',
    species: ['cat'],
    sunDropsBonus: 3,
    clue: 'Attic Loft + Sunny + Cat',
  },
  {
    id: 'kissaten_daydream',
    title: 'Kissaten Vinyl Daydream',
    emoji: '☕',
    tagline: 'Honey oak floorboards meet warm acoustic jazz chords.',
    room: 'attic_loft',
    weather: 'sunny',
    radioMood: 'late_night_jazz',
    sunDropsBonus: 3,
    clue: 'Attic Loft + Sunny + Jazz Lounge',
  },
  {
    id: 'monsoon_terrarium',
    title: 'Monsoon Terrarium',
    emoji: '🌿',
    tagline: 'Rain patters steadily on arched glass above thriving ferns.',
    room: 'greenhouse',
    weather: 'rainy',
    radioMood: 'rainy_lofi',
    sunDropsBonus: 3,
    clue: 'Greenhouse + Rainy + Rainy Lo-Fi',
  },
  {
    id: 'constellation_nocturne',
    title: 'Constellation Nocturne',
    emoji: '🔭',
    tagline: 'Snow drifts gently past the brass telescope to Chopin-like keys.',
    room: 'night_observatory',
    weather: 'snowy',
    radioMood: 'solo_piano',
    sunDropsBonus: 3,
    clue: 'Observatory + Snowy + Classical Piano',
  },
  {
    id: 'neon_winter_tram',
    title: 'Frosty Evening Tram',
    emoji: '❄️',
    tagline: 'Snowflakes melt on warm tram glass while midnight sax plays.',
    room: 'rainy_tram',
    weather: 'snowy',
    radioMood: 'late_night_jazz',
    sunDropsBonus: 3,
    clue: 'Rainy Tram + Snowy + Jazz Lounge',
  },
  {
    id: 'botanical_morning_dew',
    title: 'Botanical Morning Dew',
    emoji: '🌸',
    tagline: 'Morning sun warms terracotta tiles and gentle conservatory piano.',
    room: 'greenhouse',
    weather: 'sunny',
    radioMood: 'solo_piano',
    sunDropsBonus: 3,
    clue: 'Greenhouse + Sunny + Classical Piano',
  },
  {
    id: 'pink_solstice',
    title: 'Pink Solstice',
    emoji: '🦩',
    tagline: 'Flamingo feathers glow bright beneath coastal afternoon beats.',
    room: 'attic_loft',
    species: ['flamingo'],
    radioMood: 'west_coast_90s',
    sunDropsBonus: 3,
    clue: 'Attic Loft + Flamingo + West Coast Groove',
  },
  {
    id: 'rainy_attic_focus',
    title: 'Rainy Attic Desk',
    emoji: '🌧️',
    tagline: 'Rain taps the dormer roof in perfect time with mellow lo-fi beats.',
    room: 'attic_loft',
    weather: 'rainy',
    radioMood: 'rainy_lofi',
    sunDropsBonus: 3,
    clue: 'Attic Loft + Rainy + Rainy Lo-Fi',
  },
  {
    id: 'starlight_city_pop',
    title: 'Starlight Over Shibuya',
    emoji: '✨',
    tagline: 'A sparkling dome sky meets breezy 80s neon melodies.',
    room: 'night_observatory',
    weather: 'sunny',
    radioMood: 'japan_city_pop',
    sunDropsBonus: 3,
    clue: 'Observatory + Sunny + Tokyo City Pop',
  },
  {
    id: 'snow_globe_cat',
    title: 'Snow Globe Whiskers',
    emoji: '🧣',
    tagline: 'A cozy cat curls by frosted attic glass while snow blankets the sill.',
    room: 'attic_loft',
    weather: 'snowy',
    species: ['cat'],
    sunDropsBonus: 3,
    clue: 'Attic Loft + Snowy + Cat',
  },
  {
    id: 'orchard_sunbeam',
    title: 'Sunlit Tropical Canopy',
    emoji: '🦜',
    tagline: 'Bright beak & lush greenhouse palms sway in sunny city-pop warmth.',
    room: 'greenhouse',
    weather: 'sunny',
    radioMood: 'japan_city_pop',
    sunDropsBonus: 3,
    clue: 'Greenhouse + Sunny + Tokyo City Pop',
  },
  {
    id: 'aurora_lofi',
    title: 'Aurora Study Orbit',
    emoji: '🌌',
    tagline: 'Rain clouds clear into deep observatory indigo and study beats.',
    room: 'night_observatory',
    weather: 'rainy',
    radioMood: 'rainy_lofi',
    sunDropsBonus: 3,
    clue: 'Observatory + Rainy + Rainy Lo-Fi',
  },
  {
    id: 'winter_conservatory',
    title: 'Frost & Fern Tea',
    emoji: '🍵',
    tagline: 'Warm botanical steam fogs the glass while snow falls quietly outside.',
    room: 'greenhouse',
    weather: 'snowy',
    radioMood: 'rainy_lofi',
    sunDropsBonus: 3,
    clue: 'Greenhouse + Snowy + Rainy Lo-Fi',
  },
  {
    id: 'sunset_boulevard_tram',
    title: 'Golden Hour Streetcar',
    emoji: '🌅',
    tagline: 'Late sunbeams slant across cedar benches to laid-back 90s coastal bounce.',
    room: 'rainy_tram',
    weather: 'sunny',
    radioMood: 'west_coast_90s',
    sunDropsBonus: 3,
    clue: 'Rainy Tram + Sunny + West Coast Groove',
  },
  {
    id: 'celestial_jazz_club',
    title: 'Celestial Jazz Booth',
    emoji: '🎷',
    tagline: 'Midnight brass harmonies drift beneath twinkling observatory stars.',
    room: 'night_observatory',
    weather: 'rainy',
    radioMood: 'late_night_jazz',
    sunDropsBonus: 3,
    clue: 'Observatory + Rainy + Jazz Lounge',
  },
  {
    id: 'velvet_greenhouse_sax',
    title: 'Velvet Leaf Lounge',
    emoji: '🪴',
    tagline: 'Warm rain mists the skylight while acoustic bass fills the greenhouse.',
    room: 'greenhouse',
    weather: 'rainy',
    radioMood: 'late_night_jazz',
    sunDropsBonus: 3,
    clue: 'Greenhouse + Rainy + Jazz Lounge',
  },
  {
    id: 'moonbeam_flamingo',
    title: 'Moonbeam Flamingo',
    emoji: '🌙',
    tagline: 'Rose feathers shimmer beneath snowy twilight constellations.',
    room: 'night_observatory',
    weather: 'snowy',
    species: ['flamingo'],
    sunDropsBonus: 3,
    clue: 'Observatory + Snowy + Flamingo',
  },
  {
    id: 'bamboo_chimes',
    title: 'Red Panda Bamboo Waltz',
    emoji: '🐼',
    tagline: 'Playful paws pad softly across mossy greenhouse tiles.',
    room: 'greenhouse',
    species: ['redpanda', 'sprout', 'axolotl'],
    sunDropsBonus: 4,
    clue: 'Greenhouse + Red Panda, Sprout, or Axolotl',
  },
  {
    id: 'coastal_observatory',
    title: 'Comet Cruiser',
    emoji: '☄️',
    tagline: 'Crisp snow glitters above while warm bass grooves anchor the night.',
    room: 'night_observatory',
    weather: 'snowy',
    radioMood: 'west_coast_90s',
    sunDropsBonus: 3,
    clue: 'Observatory + Snowy + West Coast Groove',
  },
  {
    id: 'attic_piano_rain',
    title: 'Raindrop Etude',
    emoji: '🎹',
    tagline: 'Gentle piano arpeggios echo off wooden attic rafters.',
    room: 'attic_loft',
    weather: 'rainy',
    radioMood: 'solo_piano',
    sunDropsBonus: 3,
    clue: 'Attic Loft + Rainy + Classical Piano',
  },
  {
    id: 'espresso_express',
    title: 'Espresso Express',
    emoji: '🚋',
    tagline: 'Soft piano notes steady the tram ride through misty autumn streets.',
    room: 'rainy_tram',
    weather: 'rainy',
    radioMood: 'solo_piano',
    sunDropsBonus: 3,
    clue: 'Rainy Tram + Rainy + Classical Piano',
  },
  {
    id: 'winter_petal_salon',
    title: 'Winter Petal Salon',
    emoji: '🌺',
    tagline: 'Snowy stillness outside meets cozy classic piano inside the greenhouse.',
    room: 'greenhouse',
    weather: 'snowy',
    radioMood: 'solo_piano',
    sunDropsBonus: 3,
    clue: 'Greenhouse + Snowy + Classical Piano',
  },
];

export interface DiscoveryIngredients {
  room: CozyRoomThemeId;
  weather: RoomWeather;
  species: SanctuarySpecies;
  radioMood: string;
}

export function scoreComboSpecificity(
  combo: DiscoveryComboDef,
  ing: DiscoveryIngredients,
): number {
  if (combo.room && combo.room !== ing.room) return -1;
  if (combo.weather && combo.weather !== ing.weather) return -1;
  if (combo.species && !combo.species.includes(ing.species)) return -1;
  if (combo.radioMood && combo.radioMood !== ing.radioMood) return -1;

  let score = 0;
  if (combo.room) score += 1;
  if (combo.weather) score += 1;
  if (combo.species) score += 2; // prioritize species-themed matches like Midnight Commuter
  if (combo.radioMood) score += 2;
  return score;
}

export function resolveDiscoveryCombos(ing: DiscoveryIngredients): DiscoveryComboDef[] {
  return DISCOVERY_COMBOS.map((combo) => ({
    combo,
    score: scoreComboSpecificity(combo, ing),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.combo);
}

export interface DiscoveryMissFeedback {
  targetComboId: string;
  targetTitle: string;
  matchedRoom: boolean;
  matchedWeather: boolean;
  matchedSpecies: boolean;
  matchedRadio: boolean;
  hasRoomReq: boolean;
  hasWeatherReq: boolean;
  hasSpeciesReq: boolean;
  hasRadioReq: boolean;
  matchedCount: number;
  requiredCount: number;
  summaryText: string;
}

export function evaluateDiscoveryMissFeedback(
  ing: DiscoveryIngredients,
  discoveredIds: string[],
): DiscoveryMissFeedback | null {
  const discoveredSet = new Set(discoveredIds);
  const candidates = DISCOVERY_COMBOS.filter((c) => !discoveredSet.has(c.id));
  if (candidates.length === 0) return null;

  let best: DiscoveryMissFeedback | null = null;
  let bestRatio = -1;

  for (const combo of candidates) {
    const hasRoomReq = Boolean(combo.room);
    const hasWeatherReq = Boolean(combo.weather);
    const hasSpeciesReq = Boolean(combo.species && combo.species.length > 0);
    const hasRadioReq = Boolean(combo.radioMood);

    const matchedRoom = hasRoomReq && combo.room === ing.room;
    const matchedWeather = hasWeatherReq && combo.weather === ing.weather;
    const matchedSpecies = hasSpeciesReq && Boolean(combo.species?.includes(ing.species));
    const matchedRadio = hasRadioReq && combo.radioMood === ing.radioMood;

    const requiredCount =
      (hasRoomReq ? 1 : 0) +
      (hasWeatherReq ? 1 : 0) +
      (hasSpeciesReq ? 1 : 0) +
      (hasRadioReq ? 1 : 0);
    const matchedCount =
      (matchedRoom ? 1 : 0) +
      (matchedWeather ? 1 : 0) +
      (matchedSpecies ? 1 : 0) +
      (matchedRadio ? 1 : 0);

    const ratio = requiredCount > 0 ? matchedCount / requiredCount : 0;
    if (ratio > bestRatio || (ratio === bestRatio && matchedCount > (best?.matchedCount ?? -1))) {
      bestRatio = ratio;
      const matchedLabels: string[] = [];
      const missingLabels: string[] = [];
      if (hasRoomReq) (matchedRoom ? matchedLabels : missingLabels).push('Room');
      if (hasWeatherReq) (matchedWeather ? matchedLabels : missingLabels).push('Weather');
      if (hasSpeciesReq) (matchedSpecies ? matchedLabels : missingLabels).push('Species');
      if (hasRadioReq) (matchedRadio ? matchedLabels : missingLabels).push('Radio Mood');

      const summaryText =
        matchedLabels.length > 0
          ? `Matched ${matchedLabels.join(' + ')} (${matchedCount}/${requiredCount}) — try adjusting ${missingLabels.join(' or ')}.`
          : `No ingredients matched this undiscovered silhouette yet — try switching Room, Weather, or Radio Mood.`;

      best = {
        targetComboId: combo.id,
        targetTitle: combo.title,
        matchedRoom,
        matchedWeather,
        matchedSpecies,
        matchedRadio,
        hasRoomReq,
        hasWeatherReq,
        hasSpeciesReq,
        hasRadioReq,
        matchedCount,
        requiredCount,
        summaryText,
      };
    }
  }

  return best;
}

export interface SilhouetteHintItem {
  combo: DiscoveryComboDef;
  hintLines: [string, string, string];
}

const ROOM_HINT_TEXT: Record<CozyRoomThemeId, string> = {
  attic_loft: 'Wooden rafters & sunlit attic floorboards',
  greenhouse: 'Warm arched glass & thriving ferns',
  rainy_tram: 'Cedar streetcar booth & brass lamp',
  night_observatory: 'Indigo telescope dome under stars',
};

const WEATHER_HINT_TEXT: Record<RoomWeather, string> = {
  sunny: 'Golden afternoon sunlight outside',
  rainy: 'Steady raindrops tracing glass',
  snowy: 'Quiet winter snowfall by the sill',
};

const RADIO_HINT_TEXT: Record<string, string> = {
  japan_city_pop: 'Upbeat Tokyo 80s neon groove',
  rainy_lofi: 'Mellow dusty study lo-fi beats',
  late_night_jazz: 'Velvet upright bass & midnight sax',
  west_coast_90s: 'Laid-back sunset coastal funk',
  solo_piano: 'Gentle acoustic piano keys',
  golden_oldies: 'Warm vintage crooner vinyl',
  acoustic_latin: 'Sun-warmed acoustic strings',
  tokyo_night_synth: 'Soft neon synthwave pulse',
};

export function getSilhouetteClueForCombo(combo: DiscoveryComboDef): SilhouetteHintItem {
  const slots: string[] = [];
  if (combo.room) {
    slots.push(`Room silhouette: ${ROOM_HINT_TEXT[combo.room]}`);
  }
  if (combo.weather) {
    slots.push(`Sky silhouette: ${WEATHER_HINT_TEXT[combo.weather]}`);
  }
  if (combo.species && combo.species.length > 0) {
    slots.push(
      `Friend silhouette: Companion with ${
        combo.species.includes('flamingo')
          ? 'tall coral-pink plumage'
          : combo.species.includes('cat')
            ? 'soft whiskers & purring tail'
            : 'mossy or cozy sanctuary paws'
      }`,
    );
  }
  if (combo.radioMood) {
    slots.push(`Audio silhouette: ${RADIO_HINT_TEXT[combo.radioMood] || 'Match the right radio preset'}`);
  }
  while (slots.length < 3) {
    slots.push('Bonus clue: Blend inside My Living Room to unlock Sun Drops');
  }
  return {
    combo,
    hintLines: [slots[0], slots[1], slots[2]],
  };
}

export function readDiscoveredComboIds(): string[] {
  const raw = safeReadStorageJson<unknown>(DISCOVERED_COMBOS_STORAGE_KEY, []);
  if (!Array.isArray(raw)) return [];
  const validSet = new Set(DISCOVERY_COMBOS.map((c) => c.id));
  return raw.filter((id): id is string => typeof id === 'string' && validSet.has(id));
}

export function writeDiscoveredComboIds(ids: string[]): void {
  const validSet = new Set(DISCOVERY_COMBOS.map((c) => c.id));
  const unique = Array.from(new Set(ids)).filter((id) => validSet.has(id));
  safeWriteStorageJson(DISCOVERED_COMBOS_STORAGE_KEY, unique);
}
