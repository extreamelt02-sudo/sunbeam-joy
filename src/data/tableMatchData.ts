export interface TableMatchCountry {
  code: string;
  name: string;
  flag: string;
}

export interface TableMatchWyrPrompt {
  id: string;
  prompt: string;
  optionA: string;
  optionB: string;
}

export interface TableMatchMeldPrompt {
  id: string;
  prompt: string;
  exampleHint: string;
}

export const WORLDWIDE_COUNTRY: TableMatchCountry = {
  code: 'WLD',
  name: 'Worldwide',
  flag: '🌍',
};

export const TABLE_MATCH_COUNTRIES: TableMatchCountry[] = [
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'LT', name: 'Lithuania', flag: '🇱🇹' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'PT', name: 'Portugal', flag: '🇵🇹' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽' },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'CO', name: 'Colombia', flag: '🇨🇴' },
  { code: 'PE', name: 'Peru', flag: '🇵🇪' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿' },
  { code: 'IS', name: 'Iceland', flag: '🇮🇸' },
  { code: 'NO', name: 'Norway', flag: '🇳🇴' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
  { code: 'FI', name: 'Finland', flag: '🇫🇮' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'PL', name: 'Poland', flag: '🇵🇱' },
  { code: 'GR', name: 'Greece', flag: '🇬🇷' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭' },
  { code: 'AT', name: 'Austria', flag: '🇦🇹' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷' },
  { code: 'EG', name: 'Egypt', flag: '🇪🇬' },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦' },
  { code: 'PH', name: 'Philippines', flag: '🇵🇭' },
  { code: 'ID', name: 'Indonesia', flag: '🇮🇩' },
  { code: 'TH', name: 'Thailand', flag: '🇹🇭' },
  { code: 'VN', name: 'Vietnam', flag: '🇻🇳' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'TW', name: 'Taiwan', flag: '🇹🇼' },
];

export function isSpecificCountryCode(code?: string | null): boolean {
  const upper = (code || '').trim().toUpperCase();
  return Boolean(upper && upper !== 'WLD' && TABLE_MATCH_COUNTRIES.some((c) => c.code === upper));
}

export function findTableMatchCountry(code?: string | null): TableMatchCountry {
  const upper = (code || '').trim().toUpperCase();
  if (!upper || upper === 'WLD') {
    return WORLDWIDE_COUNTRY;
  }
  return (
    TABLE_MATCH_COUNTRIES.find((c) => c.code === upper) ?? {
      code: upper.length >= 2 && upper.length <= 3 ? upper : WORLDWIDE_COUNTRY.code,
      name: WORLDWIDE_COUNTRY.name,
      flag: WORLDWIDE_COUNTRY.flag,
    }
  );
}

const TIMEZONE_COUNTRY_HINTS: Record<string, string> = {
  'Europe/Vilnius': 'LT',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Rome': 'IT',
  'Europe/Madrid': 'ES',
  'Europe/Lisbon': 'PT',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Amsterdam': 'NL',
  'Europe/Warsaw': 'PL',
  'Europe/Athens': 'GR',
  'Europe/Oslo': 'NO',
  'Europe/Stockholm': 'SE',
  'Europe/Helsinki': 'FI',
  'Atlantic/Reykjavik': 'IS',
  'Europe/Zurich': 'CH',
  'Europe/Vienna': 'AT',
  'Europe/Istanbul': 'TR',
  'America/Sao_Paulo': 'BR',
  'America/Mexico_City': 'MX',
  'America/Buenos_Aires': 'AR',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Montreal': 'CA',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Pacific/Auckland': 'NZ',
  'Africa/Cairo': 'EG',
  'Africa/Nairobi': 'KE',
  'Africa/Johannesburg': 'ZA',
  'Asia/Manila': 'PH',
  'Asia/Jakarta': 'ID',
  'Asia/Bangkok': 'TH',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Singapore': 'SG',
  'Asia/Taipei': 'TW',
};

export function guessVisitorCountry(): TableMatchCountry {
  if (typeof window !== 'undefined') {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && TIMEZONE_COUNTRY_HINTS[tz]) {
        return findTableMatchCountry(TIMEZONE_COUNTRY_HINTS[tz]);
      }
    } catch {
      // Ignore locale read failures
    }
  }
  return WORLDWIDE_COUNTRY;
}

export const WOULD_YOU_RATHER_PROMPTS: TableMatchWyrPrompt[] = [
  {
    id: 'wyr_rain_lantern',
    prompt: 'Which evening feels cozier right now?',
    optionA: 'Rain drumming softly on a greenhouse glass roof',
    optionB: 'Warm amber streetlights after a quiet snow',
  },
  {
    id: 'wyr_tea_bakery',
    prompt: 'You have 20 free minutes on a calm Sunday:',
    optionA: 'First warm pastry out of a corner bakery oven',
    optionB: 'Fresh pot of spiced tea beside a sunlit window',
  },
  {
    id: 'wyr_train_ferry',
    prompt: 'Pick a scenic 1-hour ride with headphones on:',
    optionA: 'Coastline train passing tiny seaside stations',
    optionB: 'Quiet wooden ferry across a misty mountain lake',
  },
  {
    id: 'wyr_bookshop_vinyl',
    prompt: 'Where do you wander into first?',
    optionA: 'Used bookshop with handwritten staff notes',
    optionB: 'Tiny vinyl café spinning acoustic classics',
  },
  {
    id: 'wyr_sunrise_night',
    prompt: 'Which sky resets your mood faster?',
    optionA: 'Peach-pink sunrise before anyone else wakes up',
    optionB: 'Clear midnight sky far away from city lights',
  },
  {
    id: 'wyr_soup_toast',
    prompt: 'Instant comfort food after a long day:',
    optionA: 'Simmering bowl of homemade soup & crusty bread',
    optionB: 'Honey butter toast with sliced fruit',
  },
  {
    id: 'wyr_garden_attic',
    prompt: 'Pick your dream study nook:',
    optionA: 'Slanted attic loft with fairy lights & cushions',
    optionB: 'Plant-filled sunroom overlooking a garden pond',
  },
  {
    id: 'wyr_cat_bird',
    prompt: 'You become friends with one neighborhood creature:',
    optionA: 'A sleepy orange cat who greets you at 5 p.m.',
    optionB: 'A bold little robin who visits your windowsill',
  },
  {
    id: 'wyr_postcard_mixtape',
    prompt: 'Receive one surprise in your mailbox:',
    optionA: 'A stamped handwritten postcard from abroad',
    optionB: 'A 5-song playlist made just for your week',
  },
  {
    id: 'wyr_market_museum',
    prompt: 'Quiet Saturday afternoon plan:',
    optionA: 'Browse a flower & fruit farmers market',
    optionB: 'Stroll through a sunlit natural history hall',
  },
  {
    id: 'wyr_piano_guitar',
    prompt: 'Pick the background instrument for your focus sprint:',
    optionA: 'Soft felt piano recorded in a wooden room',
    optionB: 'Gentle fingerpicked nylon-string guitar',
  },
  {
    id: 'wyr_fireplace_hammock',
    prompt: 'Best spot for an afternoon nap:',
    optionA: 'Woven hammock under swaying pine shade',
    optionB: 'Thick wool rug near a crackling hearth',
  },
];

export const MIND_MELD_PROMPTS: TableMatchMeldPrompt[] = [
  {
    id: 'meld_morning',
    prompt: 'One word for a peaceful morning',
    exampleHint: 'e.g., coffee, mist, toast, sunlight',
  },
  {
    id: 'meld_fruit',
    prompt: 'First fruit that pops into your head',
    exampleHint: 'e.g., mango, strawberry, peach',
  },
  {
    id: 'meld_sound',
    prompt: 'A comforting sound in nature',
    exampleHint: 'e.g., rain, waves, wind, birds',
  },
  {
    id: 'meld_color',
    prompt: 'A cozy color you love wearing',
    exampleHint: 'e.g., sage, terracotta, navy, cream',
  },
  {
    id: 'meld_drink',
    prompt: 'Warm drink in a favorite mug',
    exampleHint: 'e.g., matcha, chai, cocoa, espresso',
  },
  {
    id: 'meld_season',
    prompt: 'Favorite season in one word',
    exampleHint: 'e.g., autumn, spring, winter, summer',
  },
  {
    id: 'meld_travel',
    prompt: 'A place you want to visit calmly',
    exampleHint: 'e.g., kyoto, lisbon, oaxaca, banff',
  },
  {
    id: 'meld_smell',
    prompt: 'A scent that brings instant nostalgia',
    exampleHint: 'e.g., cinnamon, pine, rain, vanilla',
  },
  {
    id: 'meld_hobby',
    prompt: 'A screen-free hobby in one word',
    exampleHint: 'e.g., baking, sketching, gardening, reading',
  },
  {
    id: 'meld_sky',
    prompt: 'One word you associate with the sky',
    exampleHint: 'e.g., clouds, stars, sunset, horizon',
  },
  {
    id: 'meld_flower',
    prompt: 'First flower that comes to mind',
    exampleHint: 'e.g., sunflower, lavender, tulip, rose',
  },
  {
    id: 'meld_snack',
    prompt: 'Best late-night study snack',
    exampleHint: 'e.g., popcorn, grapes, cookies, almonds',
  },
];

export const HOT_TAKE_WYR_PROMPTS: TableMatchWyrPrompt[] = [
  {
    id: 'ht_pineapple_pizza',
    prompt: 'Hot Take: Pineapple on warm homemade pizza?',
    optionA: 'Yes — sweet & savory belongs together forever',
    optionB: 'Never — keep fruit far away from marinara',
  },
  {
    id: 'ht_subtitles',
    prompt: 'Subtitles while watching movies at home:',
    optionA: 'Always ON — even in my native language',
    optionB: 'Always OFF — I want clean cinema frames',
  },
  {
    id: 'ht_iced_winter',
    prompt: 'Iced coffee / cold drinks in freezing winter:',
    optionA: 'Iced drinks year-round, rain or snow',
    optionB: 'Cold weather strictly means steaming hot mugs',
  },
  {
    id: 'ht_morning_night_shower',
    prompt: 'Would you rather give up morning showers or night showers?',
    optionA: 'Keep morning showers to wake my brain up',
    optionB: 'Keep night showers so sheets stay pristine',
  },
  {
    id: 'ht_window_aisle',
    prompt: 'Long-haul flight or train seat choice:',
    optionA: 'Window seat — clouds, views & leaning wall',
    optionB: 'Aisle seat — easy stretches & quick exits',
  },
  {
    id: 'ht_voice_text',
    prompt: 'Catching up with a close friend across distance:',
    optionA: '3-minute cozy voice note while walking',
    optionB: 'A long thoughtful text message I can re-read',
  },
  {
    id: 'ht_sweet_savory',
    prompt: 'Sunday brunch forever choice:',
    optionA: 'Fluffy pancakes, fruit & maple syrup',
    optionB: 'Savory eggs, crispy potatoes & salty toast',
  },
  {
    id: 'ht_spoilers',
    prompt: 'Hot Take on TV & book spoilers:',
    optionA: 'Zero spoilers — protect the surprise at all costs',
    optionB: 'Tell me the ending so I can enjoy the ride calmly',
  },
  {
    id: 'ht_book_movie',
    prompt: 'A great story has both a novel and a film adaptation:',
    optionA: 'Read the book first to build my own world',
    optionB: 'Watch the movie first, then dive deeper in the book',
  },
  {
    id: 'ht_early_night',
    prompt: 'Your ideal peaceful hours with zero interruptions:',
    optionA: '6:30 a.m. golden silence with fresh tea',
    optionB: '1:00 a.m. cozy midnight glow & lo-fi beats',
  },
  {
    id: 'ht_socks_bed',
    prompt: 'Sleeping with socks on:',
    optionA: 'Cozy fuzzy socks under the blanket',
    optionB: 'Bare feet only — socks must come off',
  },
  {
    id: 'ht_ocean_mountains',
    prompt: 'Two-week escape ticket right now:',
    optionA: 'Misty pine cabin high in the mountains',
    optionB: 'Breezy sunlit cottage steps from ocean waves',
  },
  {
    id: 'ht_plan_spontaneous',
    prompt: 'Weekend trip style together:',
    optionA: 'Color-coded food & café map before we land',
    optionB: 'Pick a neighborhood and wander by vibes',
  },
  {
    id: 'ht_crunchy_chewy',
    prompt: 'Hot Take on fresh-baked cookies:',
    optionA: 'Soft, gooey & barely baked in the center',
    optionB: 'Golden crisp edges with a satisfying crunch',
  },
];

export function pickRandomWyrPrompt(): TableMatchWyrPrompt {
  return WOULD_YOU_RATHER_PROMPTS[Math.floor(Math.random() * WOULD_YOU_RATHER_PROMPTS.length)];
}

export function pickRandomMeldPrompt(): TableMatchMeldPrompt {
  return MIND_MELD_PROMPTS[Math.floor(Math.random() * MIND_MELD_PROMPTS.length)];
}

export function pickRandomHotTakePrompt(excludeId?: string): TableMatchWyrPrompt {
  const pool = excludeId
    ? HOT_TAKE_WYR_PROMPTS.filter((p) => p.id !== excludeId)
    : HOT_TAKE_WYR_PROMPTS;
  const list = pool.length > 0 ? pool : HOT_TAKE_WYR_PROMPTS;
  return list[Math.floor(Math.random() * list.length)];
}

export function getHotTakePromptById(id?: string): TableMatchWyrPrompt {
  const found = HOT_TAKE_WYR_PROMPTS.find((p) => p.id === id);
  if (found) return found;
  const fallbackWyr = WOULD_YOU_RATHER_PROMPTS.find((p) => p.id === id);
  return fallbackWyr ?? HOT_TAKE_WYR_PROMPTS[0];
}

