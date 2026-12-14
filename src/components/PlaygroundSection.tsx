import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Cloud,
  Flame,
  Gamepad2,
  Globe,
  HeartHandshake,
  Home,
  Music,
  Radio,
  Rocket,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { ClassicVinylRecord, CozyRoomThemeId } from '../data/content';
import {
  CozyCornerRoom,
  DailyOverrideConfig,
  PlaygroundProgress,
  RoomPlacedItem,
  RoomWeather,
  SanctuaryStudioState,
  SavedSongProgress,
  saveArcadeRun,
  saveCozyCornerRoom,
  saveKindnessTotal,
  saveLanguageMastery,
} from '../services/sunbeamStore';
import {
  ArcadePersonalBestsState,
  DAILY_HIGH_SCORE_BONUS_SUN_DROPS,
  formatArcadePbValue,
  hasClaimedDailyHighScoreBonusToday,
  readArcadePersonalBests,
  seedArcadePersonalBest,
  subscribeArcadePersonalBests,
} from '../utils/arcadePersonalBests';
import { AsteroidSweeperGame } from './playground/AsteroidSweeperGame';
import { CloudHopGame } from './playground/CloudHopGame';
import { CozyCornerBuilder } from './playground/CozyCornerBuilder';
import { CozyMemoryRhythmGame } from './playground/CozyMemoryRhythmGame';
import { InternetRightNow } from './playground/InternetRightNow';
import { KindnessBudgetGame } from './playground/KindnessBudgetGame';
import { LanguageSongGame } from './playground/LanguageSongGame';
import { RetroRadioJukebox } from './playground/RetroRadioJukebox';
import { SpaceFidgetClicker } from './playground/SpaceFidgetClicker';
import { UnsentLetterFireplace } from './playground/UnsentLetterFireplace';

export type PlaygroundId =
  | 'internet'
  | 'radio'
  | 'fidget'
  | 'room'
  | 'cloudhop'
  | 'memory'
  | 'asteroids'
  | 'language'
  | 'kindness'
  | 'fireplace';

interface PlaygroundSectionProps {
  user: User | null;
  displayName: string;
  studio: SanctuaryStudioState;
  progress: PlaygroundProgress | null;
  savedRoom: CozyCornerRoom | null;
  savedSongs: SavedSongProgress[];
  savedJukeboxIds: string[];
  shareRoomUrl?: string;
  onPreviewMyRoom?: () => void;
  requestedTool?: PlaygroundId | null;
  requestedSongId?: string | null;
  requestedCustomSong?: { title: string; language: string; lines: string[]; key: number } | null;
  requestedVinylId?: string | null;
  dailyOverride?: DailyOverrideConfig | null;
  onSignIn: () => void;
  onLanguageProgress: (completedSongId?: string) => void;
  onSaveSongLock: (payload: {
    songId: string;
    title: string;
    artist: string;
    language: string;
    youtubeId: string;
    isCustom: boolean;
    customLines: string[];
    masteredLineIds: string[];
    isCompleted: boolean;
  }) => Promise<void>;
  onSaveJukeboxClassic: (vinyl: ClassicVinylRecord) => Promise<void>;
  onSupportUnlocked?: () => void;
  onAwardTriviaXp?: (xp: number) => void;
  onArcadeProgress: (cleared: number) => void;
  onCloudHopFinish: (score: number, sunDropsCollected: number, starShardsEarned?: number) => void;
  onDailyHighScoreBonus?: (summary: string) => void;
  onMemoryReward: (xpEarned: number, sunDropsEarned: number) => void;
  onRoomSaved: (weather: RoomWeather, items: RoomPlacedItem[], theme?: CozyRoomThemeId) => void;
  onOpenShareCard: (highlight: string) => void;
  onFireplaceReleased?: () => void;
  onOpenFlamingoGame?: () => void;
}

export function PlaygroundSection({
  user,
  displayName,
  studio,
  progress,
  savedRoom,
  savedSongs,
  savedJukeboxIds,
  shareRoomUrl,
  onPreviewMyRoom,
  requestedTool,
  requestedSongId,
  requestedCustomSong,
  requestedVinylId,
  dailyOverride,
  onSignIn,
  onLanguageProgress,
  onSaveSongLock,
  onSaveJukeboxClassic,
  onSupportUnlocked,
  onAwardTriviaXp,
  onArcadeProgress,
  onCloudHopFinish,
  onDailyHighScoreBonus,
  onMemoryReward,
  onRoomSaved,
  onOpenShareCard,
  onFireplaceReleased,
  onOpenFlamingoGame,
}: PlaygroundSectionProps) {
  const [activeTool, setActiveTool] = useState<PlaygroundId>(requestedTool ?? 'radio');
  const [arcadePbs, setArcadePbs] = useState<ArcadePersonalBestsState>(() =>
    readArcadePersonalBests(),
  );

  useEffect(() => {
    if (requestedTool) {
      setActiveTool(requestedTool);
    }
  }, [requestedTool]);
  const [guestBest, setGuestBest] = useState(0);
  const [guestCleared, setGuestCleared] = useState(0);
  const [guestXp, setGuestXp] = useState(0);
  const [guestPhrases, setGuestPhrases] = useState<string[]>([]);
  const [guestCompletedSongs, setGuestCompletedSongs] = useState<string[]>([]);
  const [guestKindness, setGuestKindness] = useState(0);

  const bestScore = user ? (progress?.arcadeBestScore ?? 0) : guestBest;
  const totalCleared = user ? (progress?.asteroidsCleared ?? 0) : guestCleared;
  const languageXp = user ? (progress?.languageXp ?? 0) : guestXp;
  const masteredPhrases = user ? (progress?.masteredPhraseIds ?? []) : guestPhrases;
  const completedSongs = user ? (progress?.completedSongIds ?? []) : guestCompletedSongs;
  const kindnessTotal = user ? (progress?.kindnessAllocated ?? 0) : guestKindness;

  useEffect(() => {
    setArcadePbs(readArcadePersonalBests());
    return subscribeArcadePersonalBests(setArcadePbs);
  }, []);

  useEffect(() => {
    if (bestScore > 0) seedArcadePersonalBest('asteroids', bestScore);
    if (studio.flamingoBestScore > 0) seedArcadePersonalBest('flamingo', studio.flamingoBestScore);
  }, [bestScore, studio.flamingoBestScore]);

  const asteroidsPb = Math.max(bestScore, arcadePbs.bests.asteroids ?? 0);
  const cloudHopPb = arcadePbs.bests.cloudhop ?? 0;
  const flamingoPb = Math.max(studio.flamingoBestScore, arcadePbs.bests.flamingo ?? 0);
  const dailyBonusClaimed = hasClaimedDailyHighScoreBonusToday(arcadePbs);

  const handleArcadeFinish = async (score: number, cleared: number) => {
    if (user) {
      await saveArcadeRun(user.uid, progress, score, cleared);
    } else {
      setGuestBest((prev) => Math.max(prev, score));
      setGuestCleared((prev) => prev + cleared);
    }
    onArcadeProgress(cleared);
  };

  const handlePhraseMastered = async (
    phraseId: string,
    xpEarned: number,
    completedSongId?: string,
  ) => {
    if (user) {
      await saveLanguageMastery(user.uid, progress, phraseId, xpEarned, completedSongId);
    } else {
      setGuestXp((prev) => prev + xpEarned);
      setGuestPhrases((prev) => Array.from(new Set([...prev, phraseId])));
      if (completedSongId) {
        setGuestCompletedSongs((prev) => Array.from(new Set([...prev, completedSongId])));
      }
    }
    onLanguageProgress(completedSongId);
  };

  const handleKindnessSave = async (amount: number) => {
    if (user) {
      await saveKindnessTotal(user.uid, progress, amount);
    } else {
      setGuestKindness((prev) => Math.max(prev, amount));
    }
  };

  const handleSaveRoom = async (
    weather: RoomWeather,
    items: RoomPlacedItem[],
    theme: CozyRoomThemeId = 'attic_loft',
  ) => {
    if (!user) return;
    await saveCozyCornerRoom(user.uid, weather, items, theme);
    onRoomSaved(weather, items, theme);
  };

  return (
    <section id="playground" className="border-t border-[#E5DDD0] bg-[#FAF7F2] py-16 lg:py-20">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#3A543D] mb-1.5">
              Curiosity Lab · Play, Build &amp; Learn
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
              Interactive experiments &amp; cozy sandboxes
            </h2>
          </div>

          {!user && (
            <button
              type="button"
              onClick={onSignIn}
              className="text-xs font-medium text-[#AC5338] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              Sign in to save rooms, scores &amp; XP
            </button>
          )}
        </div>

        {/* Expedition Spotlight & Radio Quick Launch */}
        <div className="mb-6 rounded-2xl border border-[#DFD5C6] bg-[#FFFDF9] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F7E8E2] text-[#AC5338] flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <p className="text-xs font-semibold text-[#AC5338]">
                  Milky Way Expedition · +50 Sun Drops &amp; Cosmic Colors
                </p>
                {flamingoPb > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBF2DC] border border-[#E5C67E] text-[10px] font-semibold text-[#7A5901] tabular-nums">
                    <Trophy className="w-3 h-3" aria-hidden="true" />
                    <span>PB: {formatArcadePbValue('flamingo', flamingoPb)}</span>
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                    dailyBonusClaimed
                      ? 'bg-[#E3ECE4] border-[#C6D8C8] text-[#3A543D]'
                      : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                  }`}
                >
                  {dailyBonusClaimed
                    ? `PB Bonus Claimed Today ✓ (+${DAILY_HIGH_SCORE_BONUS_SUN_DROPS})`
                    : `Daily PB Bonus Ready (+${DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Drops)`}
                </span>
              </div>
              <h3 className="text-base font-semibold text-[#2D2622]">
                Catch the Flamingo (3-Stage Space Rescue)
              </h3>
              <p className="text-xs text-[#6B5E55]">
                Team up with your Sanctuary pet to unlock star-gates, sprint comets, and rescue the flamingo.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenFlamingoGame && (
              <button
                type="button"
                onClick={onOpenFlamingoGame}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play Expedition</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTool('radio')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>GTA Retro Radio</span>
            </button>
          </div>
        </div>

        {/* 7 Experiment Selector Cards */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6"
          role="tablist"
          aria-label="Curiosity playground experiments"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'radio'}
            onClick={() => setActiveTool('radio')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'radio'
                ? 'bg-[#FFFDF9] border-[#AC5338] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#AC5338]">
                <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retro FM</span>
              </span>
              <span>{savedJukeboxIds.length} vinyls</span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">Retro Radio &amp; Jukebox</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Rotary dial, random vinyls &amp; trivia.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'internet'}
            onClick={() => setActiveTool('internet')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'internet'
                ? 'bg-[#FFFDF9] border-[#3A543D] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#3A543D] mb-1.5">
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>World Sandbox</span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">World &amp; Thunder Map</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Thunder stress-smash &amp; landmarks.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'room'}
            onClick={() => setActiveTool('room')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'room'
                ? 'bg-[#FFFDF9] border-[#3A543D] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#AC5338]">
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sandbox</span>
              </span>
              <span>{savedRoom ? `${savedRoom.items.length} items` : 'Audio'}</span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">Build Your Cozy Corner</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Drag pets, weather &amp; lo-fi sound.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'asteroids'}
            onClick={() => setActiveTool('asteroids')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'asteroids'
                ? 'bg-[#FFFDF9] border-[#3A543D] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#3A543D]">
                <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Arcade</span>
              </span>
              <span className="font-semibold text-[#7A5901]">
                PB: {asteroidsPb}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">Asteroid Sweeper</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Blast worry-rocks with arrow keys.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'language'}
            onClick={() => setActiveTool('language')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'language'
                ? 'bg-[#FFFDF9] border-[#3A543D] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#AC5338]">
                <Music className="w-3.5 h-3.5" aria-hidden="true" />
                <span>YouTube Lab</span>
              </span>
              <span>{languageXp} XP</span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">Sing &amp; Learn Lab</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              5 languages + paste any link.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'kindness'}
            onClick={() => setActiveTool('kindness')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'kindness'
                ? 'bg-[#FFFDF9] border-[#3A543D] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#3A543D]">
                <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Impact</span>
              </span>
              <span>${kindnessTotal}</span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">$100 of Kindness</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Allocate real-world warmth.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'cloudhop'}
            onClick={() => setActiveTool('cloudhop')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'cloudhop'
                ? 'bg-[#FFFDF9] border-[#AC5338] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5 tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#AC5338]">
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Arcade Co-Op</span>
              </span>
              <span className={cloudHopPb > 0 ? 'font-semibold text-[#7A5901]' : ''}>
                {cloudHopPb > 0 ? `PB: ${cloudHopPb}` : 'Top 10'}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">Cloud Hop Jumper</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Hop clouds with {studio.petName} &amp; collect drops.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'memory'}
            onClick={() => setActiveTool('memory')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'memory'
                ? 'bg-[#FFFDF9] border-[#3A543D] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#3A543D]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cozy Arcade</span>
              </span>
              <span>2 Modes</span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">Cozy Memory &amp; Rhythm</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Card flip pairs &amp; lo-fi marimba echo.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'fireplace'}
            onClick={() => setActiveTool('fireplace')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'fireplace'
                ? 'bg-[#FFFDF9] border-[#AC5338] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#AC5338]">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Fireside</span>
              </span>
              <span>Ash Archive</span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">Unsent Letter Fireplace</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Burn privately or archive anonymously.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTool === 'fidget'}
            onClick={() => setActiveTool('fidget')}
            className={`text-left rounded-2xl p-4 border transition-all duration-200 cursor-pointer ${
              activeTool === 'fidget'
                ? 'bg-[#FFFDF9] border-[#AC5338] shadow-xs'
                : 'bg-[#F4EFE6]/70 border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#6B5E55] mb-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#AC5338]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Anti-Doomscroll</span>
              </span>
              <span>Zero Stress</span>
            </div>
            <h3 className="text-sm font-semibold text-[#2D2622] mb-1">Space Fidget Clicker</h3>
            <p className="text-xs text-[#6B5E55] leading-snug">
              Pop stardust bubbles &amp; drift calmly.
            </p>
          </button>

        </div>

        {/* Active Playground Stage */}
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8">
          {activeTool === 'radio' && (
            <RetroRadioJukebox
              savedJukeboxIds={savedJukeboxIds}
              requestedVinylId={requestedVinylId}
              onSaveClassic={onSaveJukeboxClassic}
              onOpenFlamingoGame={onOpenFlamingoGame}
              onAwardTriviaXp={onAwardTriviaXp}
            />
          )}
          {activeTool === 'fidget' && <SpaceFidgetClicker />}
          {activeTool === 'internet' && <InternetRightNow />}
          {activeTool === 'room' && (
            <CozyCornerBuilder
              initialWeather={savedRoom?.weather}
              initialItems={savedRoom?.items}
              initialTheme={savedRoom?.theme}
              isSignedIn={Boolean(user)}
              shareRoomUrl={shareRoomUrl}
              onPreviewMyRoom={onPreviewMyRoom}
              onSaveRoom={handleSaveRoom}
              onOpenShareCard={onOpenShareCard}
              onSignIn={onSignIn}
            />
          )}
          {activeTool === 'cloudhop' && (
            <CloudHopGame
              studio={studio}
              playerName={displayName}
              userId={user?.uid ?? null}
              isSignedIn={Boolean(user)}
              onSignIn={onSignIn}
              onRunFinished={onCloudHopFinish}
              onDailyHighScoreBonus={onDailyHighScoreBonus}
            />
          )}
          {activeTool === 'memory' && (
            <CozyMemoryRhythmGame onRewardEarned={onMemoryReward} />
          )}
          {activeTool === 'asteroids' && (
            <AsteroidSweeperGame
              bestScore={bestScore}
              totalCleared={totalCleared}
              onRunFinished={handleArcadeFinish}
              onDailyHighScoreBonus={onDailyHighScoreBonus}
            />
          )}
          {activeTool === 'language' && (
            <LanguageSongGame
              isSignedIn={Boolean(user)}
              languageXp={languageXp}
              masteredPhraseIds={masteredPhrases}
              completedSongIds={completedSongs}
              savedSongs={savedSongs}
              requestedSongId={requestedSongId}
              requestedCustomSong={requestedCustomSong}
              dailyOverride={dailyOverride}
              onSignIn={onSignIn}
              onPhraseMastered={handlePhraseMastered}
              onSaveSongLock={onSaveSongLock}
              onSupportUnlocked={onSupportUnlocked}
            />
          )}
          {activeTool === 'kindness' && (
            <KindnessBudgetGame
              totalSavedAllocated={kindnessTotal}
              onSaveImpact={handleKindnessSave}
            />
          )}
          {activeTool === 'fireplace' && (
            <UnsentLetterFireplace onReleased={onFireplaceReleased} />
          )}
        </div>
      </div>
    </section>
  );
}
