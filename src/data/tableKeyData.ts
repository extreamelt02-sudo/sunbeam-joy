export interface TableKeyBankPrompt {
  id: string;
  category: 'habits' | 'study' | 'taste' | 'scenario';
  prompt: string;
  options: [string, string];
}

export interface TableKeyWildcardDilemma {
  id: string;
  prompt: string;
  stanceA: string;
  stanceB: string;
}

export interface PartingStampOption {
  id: string;
  emoji: string;
  label: string;
}

export const TABLE_KEY_PROMPT_BANK: TableKeyBankPrompt[] = [
  {
    id: 'tk_study_drink',
    category: 'study',
    prompt: 'Go-to study session fuel:',
    options: ['Iced coffee or matcha', 'Hot tea or cocoa'],
  },
  {
    id: 'tk_group_project',
    category: 'habits',
    prompt: 'In a group project, you naturally become:',
    options: ['The outline & deadline organizer', 'The slide & creative polisher'],
  },
  {
    id: 'tk_focus_audio',
    category: 'study',
    prompt: 'Best background sound while locking in:',
    options: ['Rain + instrumental lo-fi', 'Dead silence, no headphones'],
  },
  {
    id: 'tk_notes_style',
    category: 'study',
    prompt: 'How do your notes look mid-semester?',
    options: ['Color-coded & tidy headings', 'Chaotic arrows & margin doodles'],
  },
  {
    id: 'tk_text_reply',
    category: 'habits',
    prompt: 'Honest texting style with friends:',
    options: ['Replies in 10 seconds flat', 'Reads it, answers 6 hours later'],
  },
  {
    id: 'tk_friday_night',
    category: 'scenario',
    prompt: 'Ideal Friday night after an exhausting week:',
    options: ['Couch, snacks, and zero plans', 'Late-night diner & long walk'],
  },
  {
    id: 'tk_playlist_aux',
    category: 'taste',
    prompt: 'You get the car aux on a rainy drive:',
    options: ['City pop & mellow acoustic', 'High-energy sing-along throwbacks'],
  },
  {
    id: 'tk_morning_alarm',
    category: 'habits',
    prompt: 'Morning alarm reality check:',
    options: ['Up on the very first ring', 'Five snoozes minimum'],
  },
  {
    id: 'tk_desk_state',
    category: 'habits',
    prompt: 'What does your desk look like right now?',
    options: ['Clear space & aligned pens', 'Three mugs & five open notebooks'],
  },
  {
    id: 'tk_bookstore_stop',
    category: 'taste',
    prompt: 'First aisle you walk toward in a bookstore:',
    options: ['Fiction, sci-fi, or comics', 'Essays, art, or cookbooks'],
  },
  {
    id: 'tk_movie_snack',
    category: 'taste',
    prompt: 'Mandatory movie snack priority:',
    options: ['Salty buttered popcorn', 'Sweet candy or sour gummies'],
  },
  {
    id: 'tk_weekend_chore',
    category: 'habits',
    prompt: 'Errands & laundry get done:',
    options: ['First thing Saturday morning', 'Sunday night at 10 PM'],
  },
  {
    id: 'tk_weather_mood',
    category: 'scenario',
    prompt: 'Weather that instantly lifts your mood:',
    options: ['Crisp sunny breeze', 'Heavy cozy thunderstorm'],
  },
  {
    id: 'tk_cafe_seat',
    category: 'scenario',
    prompt: 'Picking a seat in a crowded café:',
    options: ['Corner window facing the street', 'Big wooden table near outlets'],
  },
  {
    id: 'tk_tab_count',
    category: 'study',
    prompt: 'Browser tab discipline check:',
    options: ['Clean 3–5 tabs max', '40 tiny icons & zero regrets'],
  },
  {
    id: 'tk_food_order',
    category: 'taste',
    prompt: 'Ordering at your favorite spot:',
    options: ['Same reliable order every time', 'Always try something brand new'],
  },
  {
    id: 'tk_season_pick',
    category: 'taste',
    prompt: 'Superior season for outfits & walks:',
    options: ['Autumn layers & crunchy leaves', 'Warm summer golden hour'],
  },
  {
    id: 'tk_deadline_pace',
    category: 'study',
    prompt: 'Paper or project due in five days:',
    options: ['Steady 25-minute chunks daily', 'One heroic final-night sprint'],
  },
  {
    id: 'tk_park_bench',
    category: 'scenario',
    prompt: '20 free minutes on a sunny bench:',
    options: ['People-watch & listen to music', 'Sketch or read a chapter'],
  },
  {
    id: 'tk_midnight_craving',
    category: 'taste',
    prompt: '11:30 PM kitchen raid pick:',
    options: ['Savory ramen or grilled toast', 'Cereal, fruit, or ice cream'],
  },
];

export const WILDCARD_DILEMMAS: TableKeyWildcardDilemma[] = [
  {
    id: 'wc_5_5_time',
    prompt: '5/5 match! Settle one tie-breaker: wait 15 min for a great window seat or grab the first open table?',
    stanceA: 'Wait for the window seat',
    stanceB: 'First open table wins',
  },
  {
    id: 'wc_5_5_rain',
    prompt: '5/5 match! Quick tie-breaker: carry an umbrella everywhere or gamble and sprint through light rain?',
    stanceA: 'Always pack an umbrella',
    stanceB: 'Sprint & hope for the best',
  },
  {
    id: 'wc_5_5_music',
    prompt: '5/5 match! Tie-breaker: discover 10 new songs a week or replay the same 5 comfort tracks forever?',
    stanceA: 'Always hunting new tracks',
    stanceB: 'Same 5 comfort songs',
  },
];

export const PARTING_STAMPS: PartingStampOption[] = [
  { id: 'coffee_break', emoji: '☕', label: 'Coffee Break' },
  { id: 'study_buddy', emoji: '📚', label: 'Study Buddy' },
  { id: 'playlist_twin', emoji: '🎧', label: 'Playlist Twin' },
  { id: 'calm_vibe', emoji: '🌿', label: 'Calm Vibe' },
  { id: 'chaos_energy', emoji: '⚡', label: 'Fun Clash' },
  { id: 'pet_fan', emoji: '🐾', label: 'Pet Fan' },
];

export const DEFAULT_KEY_PROMPT_IDS: [string, string, string, string, string] = [
  'tk_study_drink',
  'tk_group_project',
  'tk_focus_audio',
  'tk_text_reply',
  'tk_midnight_craving',
];

export function findPartingStamp(id: string): PartingStampOption | null {
  return PARTING_STAMPS.find((s) => s.id === id) ?? null;
}

export function pickWildcardDilemma(seedText: string): TableKeyWildcardDilemma {
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  return WILDCARD_DILEMMAS[hash % WILDCARD_DILEMMAS.length] ?? WILDCARD_DILEMMAS[0];
}

export const SAMPLE_TABLE_KEY_PAYLOAD = {
  version: 1 as const,
  displayLabel: 'Mochi · Study Club',
  countryCode: 'JP',
  pet: {
    species: 'redpanda' as const,
    petName: 'Mochi',
    primaryColor: '#D96B43',
    secondaryColor: '#F7E7CE',
    pattern: 'solid' as const,
    accessory: 'scarf' as const,
  },
  questions: [
    {
      prompt: 'Go-to study session fuel:',
      options: ['Iced coffee or matcha', 'Hot tea or cocoa'] as [string, string],
      creatorAnswer: 0 as const,
    },
    {
      prompt: 'Best background sound while locking in:',
      options: ['Rain + instrumental lo-fi', 'Dead silence, no headphones'] as [string, string],
      creatorAnswer: 0 as const,
    },
    {
      prompt: 'You get the car aux on a rainy drive:',
      options: ['City pop & mellow acoustic', 'High-energy sing-along throwbacks'] as [string, string],
      creatorAnswer: 0 as const,
    },
    {
      prompt: 'Picking a seat in a crowded café:',
      options: ['Corner window facing the street', 'Big wooden table near outlets'] as [string, string],
      creatorAnswer: 1 as const,
    },
    {
      prompt: '11:30 PM kitchen raid pick:',
      options: ['Savory ramen or grilled toast', 'Cereal, fruit, or ice cream'] as [string, string],
      creatorAnswer: 1 as const,
    },
  ],
  threshold: 3 as const,
};

