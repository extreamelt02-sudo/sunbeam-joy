export interface SketchGuessPrompt {
  id: string;
  prompt: string;
  category: string;
  acceptAliases: string[];
}

export const SKETCH_GUESS_ROUND_SECONDS = 60;

export const SKETCH_GUESS_PROMPTS: SketchGuessPrompt[] = [
  {
    id: 'flamingo_skateboard',
    prompt: 'Flamingo on a skateboard',
    category: 'Cozy Wild',
    acceptAliases: ['flamingo on a skateboard', 'flamingo skateboard', 'skateboarding flamingo'],
  },
  {
    id: 'midnight_ramen',
    prompt: 'Midnight ramen',
    category: 'Late-Night Food',
    acceptAliases: ['midnight ramen', 'ramen', 'ramen bowl', 'noodle soup'],
  },
  {
    id: 'rainy_tokyo_tram',
    prompt: 'Rainy Tokyo tram',
    category: 'City Rain',
    acceptAliases: ['rainy tokyo tram', 'tokyo tram', 'rainy tram', 'rainy train'],
  },
  {
    id: 'sleeping_tiger',
    prompt: 'Sleeping tiger',
    category: 'Cozy Wild',
    acceptAliases: ['sleeping tiger', 'napping tiger', 'tiger sleeping'],
  },
  {
    id: 'teacup_steam',
    prompt: 'Teacup with steam',
    category: 'Café',
    acceptAliases: ['teacup with steam', 'steaming teacup', 'hot tea', 'teacup', 'tea cup', 'mug of tea'],
  },
  {
    id: 'red_panda_headphones',
    prompt: 'Red panda with headphones',
    category: 'Music',
    acceptAliases: ['red panda with headphones', 'red panda headphones', 'panda headphones'],
  },
  {
    id: 'sunflower_rain_boot',
    prompt: 'Sunflower in a rain boot',
    category: 'Garden',
    acceptAliases: ['sunflower in a rain boot', 'sunflower rain boot', 'flower in boot'],
  },
  {
    id: 'cat_cardboard_box',
    prompt: 'Cat in a cardboard box',
    category: 'Home',
    acceptAliases: ['cat in a cardboard box', 'cat in a box', 'cat box'],
  },
  {
    id: 'campfire_stars',
    prompt: 'Campfire under the stars',
    category: 'Outdoors',
    acceptAliases: ['campfire under the stars', 'campfire stars', 'campfire'],
  },
  {
    id: 'frog_crown',
    prompt: 'Frog wearing a crown',
    category: 'Whimsy',
    acceptAliases: ['frog wearing a crown', 'frog crown', 'king frog', 'frog with crown'],
  },
  {
    id: 'croissant_espresso',
    prompt: 'Croissant and espresso',
    category: 'Café',
    acceptAliases: ['croissant and espresso', 'croissant espresso', 'croissant and coffee', 'croissant'],
  },
  {
    id: 'hot_air_balloon',
    prompt: 'Hot air balloon at sunrise',
    category: 'Travel',
    acceptAliases: ['hot air balloon at sunrise', 'hot air balloon', 'air balloon'],
  },
  {
    id: 'duck_raincoat',
    prompt: 'Duck in a raincoat',
    category: 'City Rain',
    acceptAliases: ['duck in a raincoat', 'duck raincoat', 'duck in yellow raincoat'],
  },
  {
    id: 'vinyl_record_player',
    prompt: 'Vinyl record player',
    category: 'Music',
    acceptAliases: ['vinyl record player', 'record player', 'turntable', 'vinyl player'],
  },
  {
    id: 'paper_boat_puddle',
    prompt: 'Paper boat in a puddle',
    category: 'City Rain',
    acceptAliases: ['paper boat in a puddle', 'paper boat', 'origami boat'],
  },
  {
    id: 'fox_fireplace',
    prompt: 'Fox by a fireplace',
    category: 'Home',
    acceptAliases: ['fox by a fireplace', 'fox fireplace', 'sleeping fox'],
  },
  {
    id: 'glowing_mushroom',
    prompt: 'Glowing forest mushroom',
    category: 'Garden',
    acceptAliases: ['glowing forest mushroom', 'glowing mushroom', 'mushroom'],
  },
  {
    id: 'moon_rooftops',
    prompt: 'Crescent moon over rooftops',
    category: 'Night Sky',
    acceptAliases: ['crescent moon over rooftops', 'moon over rooftops', 'crescent moon'],
  },
  {
    id: 'bicycle_ocean',
    prompt: 'Bicycle by the ocean',
    category: 'Travel',
    acceptAliases: ['bicycle by the ocean', 'bike by the ocean', 'bicycle beach'],
  },
  {
    id: 'penguin_scarf',
    prompt: 'Penguin wearing a scarf',
    category: 'Cozy Wild',
    acceptAliases: ['penguin wearing a scarf', 'penguin scarf', 'penguin with scarf'],
  },
  {
    id: 'boba_umbrella',
    prompt: 'Boba tea with tiny umbrella',
    category: 'Café',
    acceptAliases: ['boba tea with tiny umbrella', 'boba tea', 'bubble tea'],
  },
  {
    id: 'axolotl_lilypad',
    prompt: 'Axolotl on a lily pad',
    category: 'Garden',
    acceptAliases: ['axolotl on a lily pad', 'axolotl lily pad', 'axolotl'],
  },
  {
    id: 'bookshelf_cat',
    prompt: 'Sleeping cat on books',
    category: 'Study',
    acceptAliases: ['sleeping cat on books', 'cat on books', 'cat on bookshelf'],
  },
  {
    id: 'kite_windy_hill',
    prompt: 'Kite on a windy hill',
    category: 'Outdoors',
    acceptAliases: ['kite on a windy hill', 'flying a kite', 'kite on hill', 'kite'],
  },
];

export function getSketchGuessPromptById(promptId: string): SketchGuessPrompt {
  return (
    SKETCH_GUESS_PROMPTS.find((item) => item.id === promptId) ?? SKETCH_GUESS_PROMPTS[0]
  );
}

export function pickRandomSketchGuessPrompt(excludeId?: string): SketchGuessPrompt {
  const pool =
    excludeId && SKETCH_GUESS_PROMPTS.length > 1
      ? SKETCH_GUESS_PROMPTS.filter((item) => item.id !== excludeId)
      : SKETCH_GUESS_PROMPTS;
  return pool[Math.floor(Math.random() * pool.length)] ?? SKETCH_GUESS_PROMPTS[0];
}

export function normalizeSketchGuessText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSketchGuessHintMask(
  promptText: string,
  revealFirstLetters = false,
): { wordCount: number; letterHint: string; blankPattern: string } {
  const words = promptText.trim().split(/\s+/).filter(Boolean);
  const wordLengths = words.map((w) => w.length).join(' · ');
  const blankPattern = words
    .map((w) => {
      if (w.length <= 1) return '_';
      const first = revealFirstLetters ? w[0] : '_';
      return `${first}${' _'.repeat(Math.max(0, w.length - 1))}`;
    })
    .join('   ');
  return {
    wordCount: words.length,
    letterHint: `${words.length} ${words.length === 1 ? 'word' : 'words'} (${wordLengths})`,
    blankPattern,
  };
}

export function doesCandidateMatchSketchPrompt(
  prompt: SketchGuessPrompt,
  candidates: string[],
  extraAcceptedTargets: string[] = [],
): boolean {
  const accepted = new Set<string>([
    normalizeSketchGuessText(prompt.prompt),
    ...prompt.acceptAliases.map((a) => normalizeSketchGuessText(a)),
    ...extraAcceptedTargets.map((t) => normalizeSketchGuessText(t)),
  ]);
  accepted.delete('');

  for (const rawCandidate of candidates) {
    const clean = normalizeSketchGuessText(rawCandidate);
    if (!clean) continue;
    if (accepted.has(clean)) return true;

    // Also accept natural chat guesses like "is it a flamingo on a skateboard?"
    for (const phrase of accepted) {
      if (phrase.length >= 4 && clean.includes(phrase)) {
        return true;
      }
    }
  }
  return false;
}
