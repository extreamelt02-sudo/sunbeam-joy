import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  CornerDownLeft,
  Flame,
  Gamepad2,
  Heart,
  Home,
  Music2,
  PawPrint,
  Radio,
  Search,
  Sparkles,
  Timer,
  Wind,
  X,
} from 'lucide-react';
import { WORLD_RADIO_PRESETS } from '../data/content';
import { SanctuaryStudioState, SavedSongProgress } from '../services/sunbeamStore';
import { PlaygroundId } from './PlaygroundSection';

export type CommandPaletteTabId =
  | 'today'
  | 'playground'
  | 'study'
  | 'lounge'
  | 'ecosystem'
  | 'myspace';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  studio: SanctuaryStudioState;
  savedSongs: SavedSongProgress[];
  onSelectTab: (tab: CommandPaletteTabId) => void;
  onLaunchPlayground: (tool: PlaygroundId) => void;
  onSelectRadioPreset: (presetId: string) => void;
  onOpenFlamingoGame: () => void;
  onOpenPetCare: () => void;
  onStartStudySprint: () => void;
  onOpenBreatheReset: () => void;
  onResumeSavedSong: (songId: string) => void;
}

interface CommandItem {
  id: string;
  category: 'Navigation' | 'World Radio' | 'Games & Activities' | 'Pet Care & Study' | 'Saved Songs';
  title: string;
  subtitle: string;
  keywords: string;
  icon: 'compass' | 'radio' | 'game' | 'paw' | 'study' | 'music' | 'wind';
  action: () => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  studio,
  savedSongs,
  onSelectTab,
  onLaunchPlayground,
  onSelectRadioPreset,
  onOpenFlamingoGame,
  onOpenPetCare,
  onStartStudySprint,
  onOpenBreatheReset,
  onResumeSavedSong,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const commands = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      {
        id: 'tab_today',
        category: 'Navigation',
        title: 'Today · Global Mascot & Check-In',
        subtitle: 'Jump to the live mascot stage, daily challenge, and joy feed',
        keywords: 'today home main mascot stage challenge check-in news',
        icon: 'compass',
        action: () => onSelectTab('today'),
      },
      {
        id: 'tab_myspace',
        category: 'Navigation',
        title: `My Space · ${studio.petName}'s Cozy Home`,
        subtitle: 'Pet studio, 12-week heatmap, park playdate & portable JSON backup',
        keywords: 'my space home pet sanctuary crystals study backup json',
        icon: 'paw',
        action: () => onSelectTab('myspace'),
      },
      {
        id: 'tab_study',
        category: 'Navigation',
        title: 'Study Room · Focus & Flashcards',
        subtitle: 'Goal clipboard, focus sprint timer, study packs & capsules',
        keywords: 'study room pomodoro timer notes flashcards markdown packs',
        icon: 'study',
        action: () => onSelectTab('study'),
      },
      {
        id: 'tab_playground',
        category: 'Navigation',
        title: 'Playground & Radio · Arcade & Map',
        subtitle: 'Cloud Hop, Asteroid Sweeper, Sing & Learn, Cozy Corner, World Map',
        keywords: 'playground radio arcade games fidget cozy room map',
        icon: 'game',
        action: () => onSelectTab('playground'),
      },
      {
        id: 'tab_lounge',
        category: 'Navigation',
        title: 'Lounge · Table Match & Pet Park',
        subtitle: 'Pair by country & pet for 3 fast rounds, collect passport stamps & visit the park',
        keywords: 'lounge table match country passport park community cafe bottles',
        icon: 'compass',
        action: () => onSelectTab('lounge'),
      },
      {
        id: 'tab_ecosystem',
        category: 'Navigation',
        title: 'Living Ecosystem · Sunshine Forest',
        subtitle: 'Interactive valley meadow, clouds, lanterns & shared plantings',
        keywords: 'living ecosystem forest meadow flowers trees clouds rain',
        icon: 'compass',
        action: () => onSelectTab('ecosystem'),
      },
      // World Radio Presets
      ...WORLD_RADIO_PRESETS.map((preset): CommandItem => ({
        id: `radio_${preset.id}`,
        category: 'World Radio',
        title: `${preset.emoji} Play ${preset.label}`,
        subtitle: `${preset.dialFreq} · ${preset.description}`,
        keywords: `radio music stream ${preset.label} ${preset.shortLabel} ${preset.searchTag} ${preset.countryName ?? ''}`,
        icon: 'radio',
        action: () => onSelectRadioPreset(preset.id),
      })),
      // Pet Care & Focus Sprints
      {
        id: 'study_sprint_start',
        category: 'Pet Care & Study',
        title: 'Launch Linked Focus Sprint (Study Room)',
        subtitle: 'Set Pomodoro sprint with linked radio/mixer & quiet game SFX',
        keywords: 'focus sprint pomodoro timer study session start',
        icon: 'study',
        action: onStartStudySprint,
      },
      {
        id: 'pet_care_ritual',
        category: 'Pet Care & Study',
        title: `Care for ${studio.petName} (Warm Bath, Feed & Customize)`,
        subtitle: 'Open companion studio, daily care rituals & park playdates',
        keywords: 'pet care bath feed groom lullaby studio companion',
        icon: 'paw',
        action: onOpenPetCare,
      },
      {
        id: 'breathe_reset',
        category: 'Pet Care & Study',
        title: '60-Second Calm Breathing Reset',
        subtitle: 'Guided somatic inhale-hold-exhale modal from anywhere',
        keywords: 'breathe calm anxiety panic reset 60s relax',
        icon: 'wind',
        action: onOpenBreatheReset,
      },
      // Games & Playground Activities
      {
        id: 'game_flamingo',
        category: 'Games & Activities',
        title: 'Catch the Flamingo (Milky Way Expedition)',
        subtitle: '3-stage boss & dodge flight for Star Shards and Cosmic palettes',
        keywords: 'catch flamingo game milky way expedition star shards',
        icon: 'game',
        action: onOpenFlamingoGame,
      },
      {
        id: 'game_cloudhop',
        category: 'Games & Activities',
        title: 'Cloud Hop (Endless Cozy Jumper)',
        subtitle: 'Bounce through changing sky biomes collecting Sun Drops & Star Shards',
        keywords: 'cloud hop jumper game arcade sky clouds',
        icon: 'game',
        action: () => onLaunchPlayground('cloudhop'),
      },
      {
        id: 'game_asteroids',
        category: 'Games & Activities',
        title: 'Asteroid Sweeper (Calm Wave Dodger)',
        subtitle: 'Nebula shields, gravity wells & progressive cozy space waves',
        keywords: 'asteroid sweeper space shield game arcade',
        icon: 'game',
        action: () => onLaunchPlayground('asteroids'),
      },
      {
        id: 'tool_language',
        category: 'Games & Activities',
        title: 'Sing & Learn Language Lab',
        subtitle: 'Practice Spanish, Japanese, French, Korean, Italian & Portuguese lyrics',
        keywords: 'sing learn language songs spanish japanese french korean italian portuguese',
        icon: 'music',
        action: () => onLaunchPlayground('language'),
      },
      {
        id: 'tool_room',
        category: 'Games & Activities',
        title: 'Build Your Cozy Corner (Room Decorator)',
        subtitle: 'Switch 4 room architectures, weather, furniture & shareable visit link',
        keywords: 'cozy corner room builder furniture greenhouse tram attic observatory',
        icon: 'compass',
        action: () => onLaunchPlayground('room'),
      },
      {
        id: 'tool_jukebox',
        category: 'Games & Activities',
        title: 'Retro Vinyl & Radio Deck',
        subtitle: 'Spin classic vinyl records & browse curated live world stations',
        keywords: 'retro vinyl radio jukebox classics',
        icon: 'radio',
        action: () => onLaunchPlayground('radio'),
      },
      {
        id: 'tool_internet',
        category: 'Games & Activities',
        title: 'Internet Right Now World Map',
        subtitle: 'Illustrated landmarks, sunrise field notes & optional ambient chords',
        keywords: 'internet map world landmarks weather thunder smash',
        icon: 'compass',
        action: () => onLaunchPlayground('internet'),
      },
      {
        id: 'tool_fidget',
        category: 'Games & Activities',
        title: 'Space Fidget Clicker',
        subtitle: 'Tactile anti-doomscroll popper & kinetic bubble board',
        keywords: 'fidget clicker tactile stress relief pop',
        icon: 'game',
        action: () => onLaunchPlayground('fidget'),
      },
      // User's Saved Songs
      ...savedSongs.map((song): CommandItem => ({
        id: `saved_song_${song.songId}`,
        category: 'Saved Songs',
        title: `${song.title} (${song.language})`,
        subtitle: `${song.masteredLineIds.length} mastered lines · Resume in Sing & Learn`,
        keywords: `saved song lyric ${song.title} ${song.language} ${song.artist ?? ''}`,
        icon: 'music',
        action: () => onResumeSavedSong(song.songId),
      })),
    ];

    return list;
  }, [
    studio.petName,
    savedSongs,
    onSelectTab,
    onSelectRadioPreset,
    onStartStudySprint,
    onOpenPetCare,
    onOpenBreatheReset,
    onOpenFlamingoGame,
    onLaunchPlayground,
    onResumeSavedSong,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    const tokens = q.split(/\s+/).filter(Boolean);
    return commands.filter((cmd) => {
      const haystack = `${cmd.category} ${cmd.title} ${cmd.subtitle} ${cmd.keywords}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const el = itemRefs.current[activeIndex];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!open) return null;

  const executeItem = (item: CommandItem) => {
    onClose();
    item.action();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filtered.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const picked = filtered[activeIndex];
      if (picked) executeItem(picked);
    }
  };

  const renderIcon = (icon: CommandItem['icon']) => {
    if (icon === 'radio') return <Radio className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />;
    if (icon === 'game') return <Gamepad2 className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />;
    if (icon === 'paw') return <PawPrint className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />;
    if (icon === 'study') return <Timer className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />;
    if (icon === 'music') return <Music2 className="w-4 h-4 text-[#7A5410]" aria-hidden="true" />;
    if (icon === 'wind') return <Wind className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />;
    return <Compass className="w-4 h-4 text-[#6B5E55]" aria-hidden="true" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sunbeam Quick Jump Command Palette"
      onKeyDown={handleKeyDown}
    >
      <div
        className="fixed inset-0 bg-[#2D2622]/45 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-[#DFD5C6] bg-[#FFFDF9] shadow-2xl overflow-hidden animate-gentle-appear">
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-[#E5DDD0] bg-[#FAF7F2]">
          <Search className="w-4 h-4 text-[#6B5E55] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to tabs, radio presets, games, pet care, study sprint, or saved songs..."
            className="flex-1 bg-transparent text-sm text-[#2D2622] placeholder:text-[#8E7F74] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick jump"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#6B5E55] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-2.5 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-1">
              <Sparkles className="w-5 h-5 text-[#AC5338] mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#2D2622]">
                No matching corner or track found
              </p>
              <p className="text-xs text-[#6B5E55]">
                Try typing “Japan”, “Cloud Hop”, “Piano”, “Study”, or “Bath”.
              </p>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#E3ECE4] border border-[#7D9B82]'
                      : 'border border-transparent hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg border border-[#E4DACE] bg-[#FFFDF9] flex items-center justify-center shrink-0">
                      {renderIcon(item.icon)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-[#2D2622] truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F2ECE1] text-[#6B5E55] shrink-0">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B5E55] truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-[#3A543D]' : 'text-[#A99B90]'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#E5DDD0] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B5E55]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" aria-hidden="true" /> Open
            </span>
            <span>Esc Close</span>
          </div>
          <span className="inline-flex items-center gap-1">
            <Home className="w-3 h-3 text-[#3A543D]" aria-hidden="true" />
            <Heart className="w-3 h-3 text-[#AC5338]" aria-hidden="true" />
            <Flame className="w-3 h-3 text-[#C28624]" aria-hidden="true" />
            <span>{filtered.length} quick actions</span>
          </span>
        </div>
      </div>
    </div>
  );
}
