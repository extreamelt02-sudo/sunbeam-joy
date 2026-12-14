import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChefHat,
  Clock,
  Dumbbell,
  Film,
  Gift,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shuffle,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  COZY_KITCHEN_QUESTS,
  FITNESS_LEGEND_QUESTS,
  MOVIE_SHOW_MOODS,
  MOVIE_SHOW_RECOMMENDATIONS,
  MovieMoodId,
  REAL_WORLD_STAT_BENCHMARKS,
  SKILL_PLAY_QUESTS,
  TYPING_PROMPTS,
  getDailyRotatedIndex,
} from '../data/content';
import { DailyOverrideConfig } from '../services/sunbeamStore';
import {
  ArcadePersonalBestsState,
  DAILY_HIGH_SCORE_BONUS_SUN_DROPS,
  formatArcadePbValue,
  readArcadePersonalBests,
  recordArcadeScore,
  subscribeArcadePersonalBests,
} from '../utils/arcadePersonalBests';
import { triggerPastelConfetti } from '../utils/confetti';
import {
  formatDailyRefreshCountdown,
  formatFreshTodayBadge,
  useLocalDateKey,
} from '../utils/dailyRotation';
import { recordDailyStreakStep } from '../utils/dailyStreak';
import { normalizeArray, safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';

interface RealWorldSideQuestsProps {
  dailyOverride?: DailyOverrideConfig | null;
  onQuestCompleted: () => void;
  onStatChallengeWin?: (summary: string) => void;
  onDailyHighScoreBonus?: (summary: string) => void;
  onOpenRewardsCatalog: () => void;
  onOpenShareCard?: (highlight: string, statBadge?: string) => void;
}

const QUEST_STORAGE_KEY = 'sunbeam_daily_side_quests_v1';
const LEGEND_PB_KEY = 'sunbeam_legend_pbs_v1';
const WATCHLIST_KEY = 'sunbeam_movie_watchlist_v1';

function nextUnseenIndex(
  currentIdx: number,
  seenIndices: number[],
  total: number,
): { nextIdx: number; nextSeen: number[] } {
  if (total <= 1) return { nextIdx: 0, nextSeen: [0] };
  const pool = seenIndices.includes(currentIdx) ? seenIndices : [...seenIndices, currentIdx];
  const unseen = Array.from({ length: total }, (_, i) => i).filter((i) => !pool.includes(i));
  if (unseen.length > 0) {
    const picked = unseen[0];
    return { nextIdx: picked, nextSeen: [...pool, picked] };
  }
  const wrapped = (currentIdx + 1) % total;
  return { nextIdx: wrapped, nextSeen: [wrapped] };
}

function playQuestBell() {
  if (typeof window === 'undefined') return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      g.gain.setValueAtTime(0.001, now + i * 0.09);
      g.gain.linearRampToValueAtTime(0.06, now + i * 0.09 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0004, now + i * 0.09 + 0.65);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.7);
    });
    window.setTimeout(() => void ctx.close(), 1000);
  } catch {
    // Ignore audio context limits
  }
}

export function RealWorldSideQuests({
  dailyOverride,
  onQuestCompleted,
  onStatChallengeWin,
  onDailyHighScoreBonus,
  onOpenRewardsCatalog,
  onOpenShareCard,
}: RealWorldSideQuestsProps) {
  const dateKey = useLocalDateKey();
  const [refreshCountdown, setRefreshCountdown] = useState<string>(() =>
    formatDailyRefreshCountdown(),
  );
  const [arcadePbs, setArcadePbs] = useState<ArcadePersonalBestsState>(() =>
    readArcadePersonalBests(),
  );

  const [kitchenIdx, setKitchenIdx] = useState(() =>
    getDailyRotatedIndex(dateKey, COZY_KITCHEN_QUESTS.length, 'kitchen'),
  );
  const [skillIdx, setSkillIdx] = useState(() =>
    getDailyRotatedIndex(dateKey, SKILL_PLAY_QUESTS.length, 'skill'),
  );
  const [legendIdx, setLegendIdx] = useState(() =>
    getDailyRotatedIndex(dateKey, FITNESS_LEGEND_QUESTS.length, 'legend'),
  );
  const [seenLegendIdx, setSeenLegendIdx] = useState<number[]>(() => [
    getDailyRotatedIndex(dateKey, FITNESS_LEGEND_QUESTS.length, 'legend'),
  ]);
  const [seenKitchenIdx, setSeenKitchenIdx] = useState<number[]>(() => [
    getDailyRotatedIndex(dateKey, COZY_KITCHEN_QUESTS.length, 'kitchen'),
  ]);
  const [seenSkillIdx, setSeenSkillIdx] = useState<number[]>(() => [
    getDailyRotatedIndex(dateKey, SKILL_PLAY_QUESTS.length, 'skill'),
  ]);
  const [card4Mode, setCard4Mode] = useState<'kitchen' | 'skill'>('kitchen');

  const kitchenQuest = COZY_KITCHEN_QUESTS[kitchenIdx % COZY_KITCHEN_QUESTS.length];
  const skillQuest = SKILL_PLAY_QUESTS[skillIdx % SKILL_PLAY_QUESTS.length];
  const legendQuest = FITNESS_LEGEND_QUESTS[legendIdx % FITNESS_LEGEND_QUESTS.length];

  // Persisted daily completion state
  const [completedQuests, setCompletedQuests] = useState<string[]>(() => {
    const parsed = safeReadStorageJson<{ dateKey?: string; done?: string[] }>(
      QUEST_STORAGE_KEY,
      {},
    );
    return parsed?.dateKey === dateKey ? normalizeArray<string>(parsed.done, 20) : [];
  });

  // Card 1: Beat the Real-World Stat
  const activeStatOverride =
    dailyOverride && dailyOverride.dateKey === dateKey && dailyOverride.statMode
      ? dailyOverride.statMode
      : null;
  const [statMode, setStatMode] = useState<'wpm' | 'reaction' | 'memory'>(
    () =>
      activeStatOverride ??
      REAL_WORLD_STAT_BENCHMARKS[
        getDailyRotatedIndex(dateKey, REAL_WORLD_STAT_BENCHMARKS.length, 'stat_mode')
      ].id,
  );
  const [statResult, setStatResult] = useState<{
    headline: string;
    percentile: string;
    won: boolean;
    isNewBest?: boolean;
    earnedDailyBonus?: boolean;
  } | null>(null);
  const [statClaimedSession, setStatClaimedSession] = useState(false);

  // Typing Test state
  const [typingPromptIdx, setTypingPromptIdx] = useState(() =>
    getDailyRotatedIndex(dateKey, TYPING_PROMPTS.length, 'typing'),
  );
  const [typingRunning, setTypingRunning] = useState(false);
  const [typingSecondsLeft, setTypingSecondsLeft] = useState(15);
  const [typingInput, setTypingInput] = useState('');
  const typingInputRef = useRef<HTMLInputElement | null>(null);
  const typingFocusTimerRef = useRef<number | null>(null);

  // Visual Reflex state
  const [reflexPhase, setReflexPhase] = useState<'idle' | 'waiting' | 'ready' | 'early' | 'done'>('idle');
  const reflexTimerRef = useRef<number | null>(null);
  const reflexStartRef = useRef<number>(0);

  // 7-Digit Memory state
  const [memoryPhase, setMemoryPhase] = useState<'idle' | 'showing' | 'input' | 'done'>('idle');
  const [memoryDigits, setMemoryDigits] = useState('4829175');
  const [memoryGuess, setMemoryGuess] = useState('');
  const memoryTimerRef = useRef<number | null>(null);

  // Card 2: Legend & Athlete PB state
  const [repCount, setRepCount] = useState<number>(0);
  const [legendPbs, setLegendPbs] = useState<Record<string, number>>(() =>
    safeReadStorageJson<Record<string, number>>(LEGEND_PB_KEY, {}, (raw) =>
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<string, number>)
        : {},
    ),
  );

  // Card 3: Movie / Show Mood Recommender (seeded by local calendar date)
  const [movieMood, setMovieMood] = useState<MovieMoodId>(
    () => MOVIE_SHOW_MOODS[getDailyRotatedIndex(dateKey, MOVIE_SHOW_MOODS.length, 'movie_mood')].id,
  );
  const [movieCursor, setMovieCursor] = useState(() =>
    getDailyRotatedIndex(dateKey, 7, 'movie_cursor'),
  );
  const [seenMovieIds, setSeenMovieIds] = useState<string[]>([]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setRefreshCountdown(formatDailyRefreshCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setArcadePbs(readArcadePersonalBests());
    return subscribeArcadePersonalBests(setArcadePbs);
  }, []);

  // Apply Admin Featured Benchmark Stat override cleanly when active for today
  useEffect(() => {
    if (!activeStatOverride) return;
    setStatMode(activeStatOverride);
    setStatResult(null);
  }, [activeStatOverride]);

  // Automatically roll over daily side quests, stat mode, typing prompt, and cache when YYYY-MM-DD changes
  const prevDateKeyRef = useRef(dateKey);
  useEffect(() => {
    if (prevDateKeyRef.current === dateKey) return;
    prevDateKeyRef.current = dateKey;
    const nextKitchen = getDailyRotatedIndex(dateKey, COZY_KITCHEN_QUESTS.length, 'kitchen');
    const nextSkill = getDailyRotatedIndex(dateKey, SKILL_PLAY_QUESTS.length, 'skill');
    const nextLegend = getDailyRotatedIndex(dateKey, FITNESS_LEGEND_QUESTS.length, 'legend');
    setKitchenIdx(nextKitchen);
    setSeenKitchenIdx([nextKitchen]);
    setSkillIdx(nextSkill);
    setSeenSkillIdx([nextSkill]);
    setLegendIdx(nextLegend);
    setSeenLegendIdx([nextLegend]);
    setTypingPromptIdx(getDailyRotatedIndex(dateKey, TYPING_PROMPTS.length, 'typing'));
    setStatMode(
      activeStatOverride ??
        REAL_WORLD_STAT_BENCHMARKS[
          getDailyRotatedIndex(dateKey, REAL_WORLD_STAT_BENCHMARKS.length, 'stat_mode')
        ].id,
    );
    setMovieMood(
      MOVIE_SHOW_MOODS[getDailyRotatedIndex(dateKey, MOVIE_SHOW_MOODS.length, 'movie_mood')].id,
    );
    setMovieCursor(getDailyRotatedIndex(dateKey, 7, 'movie_cursor'));
    setSeenMovieIds([]);
    setStatResult(null);
    setStatClaimedSession(false);
    setCompletedQuests([]);
  }, [dateKey, activeStatOverride]);
  const [watchlistIds, setWatchlistIds] = useState<string[]>(() =>
    safeReadStorageJson<string[]>(WATCHLIST_KEY, [], (raw) =>
      normalizeArray<string>(raw, 20).filter((id) => typeof id === 'string'),
    ),
  );

  // Card 4: Cozy Kitchen & Creative Skill
  const [secondsLeft, setSecondsLeft] = useState<number>(kitchenQuest.timerSeconds);
  const [timerRunning, setTimerRunning] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);

  useEffect(() => {
    setSecondsLeft(kitchenQuest.timerSeconds);
    setTimerRunning(false);
  }, [kitchenQuest]);

  useEffect(() => {
    setCheckedSteps([]);
  }, [skillQuest.id]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      playQuestBell();
      return undefined;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, secondsLeft]);

  useEffect(() => {
    if (!typingRunning) return undefined;
    if (typingSecondsLeft <= 0) {
      setTypingRunning(false);
      const words = typingInput
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      const wpm = Math.round((words / 15) * 60);
      const won = wpm >= 50;
      const pct = wpm >= 80 ? 'Top 8%' : wpm >= 65 ? 'Top 16%' : wpm >= 50 ? 'Top 32%' : 'Top 58%';
      const pbRes =
        wpm > 0 ? recordArcadeScore('stat_wpm', wpm, dateKey) : null;
      setStatResult({
        headline: `${wpm} WPM vs. 50 WPM Global Benchmark`,
        percentile: won ? `${pct} fastest! (+35 Sun Drops)` : `${pct} — Warm up & retry anytime!`,
        won,
        isNewBest: pbRes?.isNewBest,
        earnedDailyBonus: pbRes?.earnedDailyBonus,
      });
      if (pbRes?.earnedDailyBonus) {
        onDailyHighScoreBonus?.(`Typing Sprint (${wpm} WPM)`);
      }
      if (won && !statClaimedSession) {
        setStatClaimedSession(true);
        playQuestBell();
        triggerPastelConfetti();
        recordDailyStreakStep('challenge');
        onStatChallengeWin?.(`Beat 50 WPM Typing Benchmark (${wpm} WPM)`);
      }
      return undefined;
    }
    const id = window.setInterval(() => {
      setTypingSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [typingRunning, typingSecondsLeft, typingInput, statClaimedSession, dateKey, onDailyHighScoreBonus, onStatChallengeWin]);

  useEffect(() => {
    return () => {
      if (reflexTimerRef.current) window.clearTimeout(reflexTimerRef.current);
      if (memoryTimerRef.current) window.clearTimeout(memoryTimerRef.current);
      if (typingFocusTimerRef.current) window.clearTimeout(typingFocusTimerRef.current);
    };
  }, []);

  const markQuestDone = (questKey: string) => {
    if (completedQuests.includes(questKey)) return;
    const next = [...completedQuests, questKey];
    setCompletedQuests(next);
    safeWriteStorageJson(QUEST_STORAGE_KEY, { dateKey, done: next });
    playQuestBell();
    triggerPastelConfetti();
    recordDailyStreakStep('challenge');
    onQuestCompleted();
  };

  const handleLogReps = (amount: number) => {
    const next = repCount + amount;
    setRepCount(next);
    const prevBest = legendPbs[legendQuest.id] ?? 0;
    if (next > prevBest) {
      const updated = { ...legendPbs, [legendQuest.id]: next };
      setLegendPbs(updated);
      safeWriteStorageJson(LEGEND_PB_KEY, updated);
    }
  };

  const handleNextLegend = () => {
    const { nextIdx, nextSeen } = nextUnseenIndex(legendIdx, seenLegendIdx, FITNESS_LEGEND_QUESTS.length);
    setLegendIdx(nextIdx);
    setSeenLegendIdx(nextSeen);
    setRepCount(0);
  };

  const handleNextKitchen = () => {
    const { nextIdx, nextSeen } = nextUnseenIndex(kitchenIdx, seenKitchenIdx, COZY_KITCHEN_QUESTS.length);
    setKitchenIdx(nextIdx);
    setSeenKitchenIdx(nextSeen);
  };

  const handleNextSkill = () => {
    const { nextIdx, nextSeen } = nextUnseenIndex(skillIdx, seenSkillIdx, SKILL_PLAY_QUESTS.length);
    setSkillIdx(nextIdx);
    setSeenSkillIdx(nextSeen);
  };

  const handleNextMovie = () => {
    const currentMoodMovies = MOVIE_SHOW_RECOMMENDATIONS.filter((m) => m.mood === movieMood);
    const currentMovie =
      currentMoodMovies[movieCursor % Math.max(1, currentMoodMovies.length)] ??
      MOVIE_SHOW_RECOMMENDATIONS[0];
    const seenWithCurrent = seenMovieIds.includes(currentMovie.id)
      ? seenMovieIds
      : [...seenMovieIds, currentMovie.id];
    const unseenIdx = currentMoodMovies.findIndex((m) => !seenWithCurrent.includes(m.id));
    if (unseenIdx >= 0) {
      setSeenMovieIds([...seenWithCurrent, currentMoodMovies[unseenIdx].id]);
      setMovieCursor(unseenIdx);
    } else {
      const nextPos = (movieCursor + 1) % Math.max(1, currentMoodMovies.length);
      setSeenMovieIds([currentMoodMovies[nextPos]?.id ?? currentMovie.id]);
      setMovieCursor(nextPos);
    }
  };

  const handleShuffleFreshPicks = () => {
    handleNextKitchen();
    handleNextSkill();
    handleNextLegend();
    handleNextMovie();
    setTypingPromptIdx((i) => (i + 1) % TYPING_PROMPTS.length);
    playQuestBell();
  };

  const startTypingChallenge = () => {
    setStatResult(null);
    setTypingInput('');
    setTypingSecondsLeft(15);
    setTypingRunning(true);
    if (typingFocusTimerRef.current) window.clearTimeout(typingFocusTimerRef.current);
    typingFocusTimerRef.current = window.setTimeout(() => typingInputRef.current?.focus(), 40);
  };

  const startReflexChallenge = () => {
    if (reflexTimerRef.current) window.clearTimeout(reflexTimerRef.current);
    setStatResult(null);
    setReflexPhase('waiting');
    const delay = 1400 + Math.round(Math.random() * 2100);
    reflexTimerRef.current = window.setTimeout(() => {
      reflexStartRef.current = performance.now();
      setReflexPhase('ready');
    }, delay);
  };

  const handleReflexTap = () => {
    if (reflexPhase === 'waiting') {
      if (reflexTimerRef.current) window.clearTimeout(reflexTimerRef.current);
      setReflexPhase('early');
      return;
    }
    if (reflexPhase === 'ready') {
      const ms = Math.max(85, Math.round(performance.now() - reflexStartRef.current));
      setReflexPhase('done');
      const won = ms <= 250;
      const pct = ms <= 185 ? 'Top 6%' : ms <= 225 ? 'Top 15%' : ms <= 250 ? 'Top 28%' : 'Top 55%';
      const pbRes = recordArcadeScore('stat_reaction', ms, dateKey);
      setStatResult({
        headline: `${ms} ms vs. 250 ms Human Average`,
        percentile: won ? `${pct} reflexes! (+35 Sun Drops)` : `${pct} — Close! Tap again to beat 250 ms.`,
        won,
        isNewBest: pbRes.isNewBest,
        earnedDailyBonus: pbRes.earnedDailyBonus,
      });
      if (pbRes.earnedDailyBonus) {
        onDailyHighScoreBonus?.(`250ms Reflex Tap (${ms} ms)`);
      }
      if (won && !statClaimedSession) {
        setStatClaimedSession(true);
        playQuestBell();
        triggerPastelConfetti();
        recordDailyStreakStep('challenge');
        onStatChallengeWin?.(`Beat 250ms Reflex Benchmark (${ms} ms)`);
      }
    }
  };

  const startMemoryChallenge = () => {
    if (memoryTimerRef.current) window.clearTimeout(memoryTimerRef.current);
    const code = Array.from({ length: 7 }, () => Math.floor(Math.random() * 10)).join('');
    setMemoryDigits(code);
    setMemoryGuess('');
    setStatResult(null);
    setMemoryPhase('showing');
    memoryTimerRef.current = window.setTimeout(() => {
      setMemoryPhase('input');
    }, 3000);
  };

  const checkMemoryGuess = () => {
    const clean = memoryGuess.replace(/\D/g, '');
    let correctPositions = 0;
    for (let i = 0; i < 7; i++) {
      if (clean[i] === memoryDigits[i]) correctPositions++;
    }
    const won = clean === memoryDigits;
    const pbRes =
      correctPositions > 0 ? recordArcadeScore('stat_memory', correctPositions, dateKey) : null;
    setMemoryPhase('done');
    setStatResult({
      headline: won
        ? `7/7 Digits Exact (${memoryDigits})`
        : `${correctPositions}/7 Digits Matched (Code: ${memoryDigits})`,
      percentile: won ? 'Top 14% working memory! (+35 Sun Drops)' : 'Top 52% — Try another 7-digit burst!',
      won,
      isNewBest: pbRes?.isNewBest,
      earnedDailyBonus: pbRes?.earnedDailyBonus,
    });
    if (pbRes?.earnedDailyBonus) {
      onDailyHighScoreBonus?.(`7-Digit Memory (${correctPositions}/7)`);
    }
    if (won && !statClaimedSession) {
      setStatClaimedSession(true);
      playQuestBell();
      triggerPastelConfetti();
      recordDailyStreakStep('challenge');
      onStatChallengeWin?.('Beat 7-Digit Working Memory Benchmark');
    }
  };

  const moodMovies = MOVIE_SHOW_RECOMMENDATIONS.filter((m) => m.mood === movieMood);
  const activeMovie = moodMovies[movieCursor % Math.max(1, moodMovies.length)] ?? MOVIE_SHOW_RECOMMENDATIONS[0];
  const isMovieSaved = watchlistIds.includes(activeMovie.id);

  const toggleWatchlist = (movieId: string) => {
    const next = watchlistIds.includes(movieId)
      ? watchlistIds.filter((id) => id !== movieId)
      : [movieId, ...watchlistIds].slice(0, 12);
    setWatchlistIds(next);
    safeWriteStorageJson(WATCHLIST_KEY, next);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const kitchenDone = completedQuests.includes(kitchenQuest.id);
  const skillDone = completedQuests.includes(skillQuest.id);
  const legendDone = completedQuests.includes(legendQuest.id);
  const currentStatMeta =
    REAL_WORLD_STAT_BENCHMARKS.find((b) => b.id === statMode) ?? REAL_WORLD_STAT_BENCHMARKS[0];
  const currentBestReps = legendPbs[legendQuest.id] ?? 0;

  return (
    <section
      id="rewards"
      className="border-t border-[#E5DDD0] bg-[#FAF7F2] py-16 lg:py-20"
    >
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#E3ECE4] border border-[#C6D8C8] text-[11px] font-semibold text-[#3A543D]">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>{formatFreshTodayBadge(dateKey)}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3A543D] tabular-nums">
                <Clock className="w-3 h-3 text-[#AC5338]" aria-hidden="true" />
                <span>Next Daily Refresh in {refreshCountdown}</span>
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
              Explore, Challenge &amp; Discover
            </h2>
            <p className="text-sm text-[#6B5E55] mt-1 max-w-2xl">
              Beat a real-world human benchmark, log an athlete challenge, uncover tonight’s feel-good
              movie pairing, or step offline for a 5-minute recipe or craft.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShuffleFreshPicks}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Shuffle Fresh Picks 🎲</span>
            </button>
            <button
              type="button"
              onClick={onOpenRewardsCatalog}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>Keepsake Library</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Beat the Real-World Stat */}
          <article className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D]">
                  <Zap className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                  <span>Beat the Real-World Stat · +35 Sun Drops</span>
                </span>
                <span className="text-[11px] font-medium text-[#6B5E55]">
                  {currentStatMeta.benchmarkLabel}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {REAL_WORLD_STAT_BENCHMARKS.map((item) => {
                  const pbKey =
                    item.id === 'wpm'
                      ? 'stat_wpm'
                      : item.id === 'reaction'
                        ? 'stat_reaction'
                        : 'stat_memory';
                  const pbVal = arcadePbs.bests[pbKey];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setStatMode(item.id);
                        setStatResult(null);
                        setTypingRunning(false);
                        setReflexPhase('idle');
                        setMemoryPhase('idle');
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                        statMode === item.id
                          ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                          : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                      }`}
                    >
                      <span>
                        {item.id === 'wpm'
                          ? 'Typing WPM'
                          : item.id === 'reaction'
                            ? '250ms Reflex'
                            : '7-Digit Memory'}
                      </span>
                      {pbVal !== null && (
                        <span
                          className={`text-[10px] font-semibold tabular-nums ${
                            statMode === item.id ? 'text-[#E3ECE4]' : 'text-[#AC5338]'
                          }`}
                        >
                          · PB {formatArcadePbValue(pbKey, pbVal)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div>
                <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                  {currentStatMeta.title}
                </h3>
                <p className="text-xs text-[#6B5E55] mt-0.5">{currentStatMeta.subtitle}</p>
              </div>

              {statMode === 'wpm' && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-3.5 space-y-2.5">
                  <p className="text-xs font-medium text-[#2D2622] leading-relaxed select-none">
                    “{TYPING_PROMPTS[typingPromptIdx]}”
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      ref={typingInputRef}
                      type="text"
                      value={typingInput}
                      disabled={!typingRunning}
                      onChange={(e) => setTypingInput(e.target.value)}
                      placeholder={typingRunning ? 'Type fast here...' : 'Press Start 15s Sprint below'}
                      className="flex-1 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs text-[#2D2622]"
                    />
                    <span className="font-mono text-xs font-semibold text-[#AC5338] tabular-nums shrink-0">
                      {typingSecondsLeft}s
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={startTypingChallenge}
                    className="w-full py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    {typingRunning ? 'Restart 15s Typing Sprint' : 'Start 15s Typing Sprint'}
                  </button>
                </div>
              )}

              {statMode === 'reaction' && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-3.5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (reflexPhase === 'waiting' || reflexPhase === 'ready') {
                        handleReflexTap();
                      } else {
                        startReflexChallenge();
                      }
                    }}
                    className={`w-full py-7 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                      reflexPhase === 'ready'
                        ? 'bg-[#3A543D] border-[#2E4431] text-[#FFFDF9]'
                        : reflexPhase === 'waiting'
                          ? 'bg-[#FBF2DC] border-[#E6CA82] text-[#7A5612]'
                          : reflexPhase === 'early'
                            ? 'bg-[#F7E8E2] border-[#AC5338] text-[#AC5338]'
                            : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
                    }`}
                  >
                    {reflexPhase === 'idle' && 'Click Here to Start Reflex Test'}
                    {reflexPhase === 'waiting' && 'Wait for Sunlit Green...'}
                    {reflexPhase === 'ready' && 'TAP NOW! ⚡'}
                    {reflexPhase === 'early' && 'Too early! Click to retry'}
                    {reflexPhase === 'done' && 'Click to Test Reflex Again'}
                  </button>
                </div>
              )}

              {statMode === 'memory' && (
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-3.5 space-y-2.5">
                  {memoryPhase === 'idle' && (
                    <button
                      type="button"
                      onClick={startMemoryChallenge}
                      className="w-full py-5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      Flash 7-Digit Code (3 Seconds)
                    </button>
                  )}
                  {memoryPhase === 'showing' && (
                    <div className="py-4 rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] text-center">
                      <p className="text-[11px] font-medium text-[#3A543D] mb-1">Memorize now:</p>
                      <p className="font-mono text-2xl font-bold tracking-[0.22em] text-[#2D2622] tabular-nums">
                        {memoryDigits}
                      </p>
                    </div>
                  )}
                  {memoryPhase === 'input' && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={7}
                        value={memoryGuess}
                        onChange={(e) => setMemoryGuess(e.target.value)}
                        placeholder="Enter the 7 digits..."
                        className="flex-1 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-sm font-mono tracking-widest text-[#2D2622]"
                      />
                      <button
                        type="button"
                        onClick={checkMemoryGuess}
                        className="px-4 py-2 rounded-xl bg-[#AC5338] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                      >
                        Check
                      </button>
                    </div>
                  )}
                  {memoryPhase === 'done' && (
                    <button
                      type="button"
                      onClick={startMemoryChallenge}
                      className="w-full py-2.5 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      Try New 7-Digit Sequence
                    </button>
                  )}
                </div>
              )}
            </div>

            {statResult && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs space-y-2 ${
                  statResult.won
                    ? 'bg-[#E3ECE4] border-[#C6D8C8] text-[#3A543D]'
                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                    <p className="font-semibold text-[#2D2622]">{statResult.headline}</p>
                    {statResult.isNewBest && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBF2DC] border border-[#E5C67E] text-[10px] font-semibold text-[#7A5901]">
                        <Trophy className="w-3 h-3" aria-hidden="true" />
                        <span>New Personal Best!</span>
                      </span>
                    )}
                    {statResult.earnedDailyBonus && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] border border-[#C6D8C8] text-[10px] font-semibold text-[#3A543D]">
                        +{DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Sun Drops Daily Bonus!
                      </span>
                    )}
                  </div>
                  <p>{statResult.percentile}</p>
                </div>
                {onOpenShareCard && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenShareCard(
                        statResult.won
                          ? `Crushed ${statResult.headline} on Sunbeam!`
                          : `Practicing ${statResult.headline} in Sunbeam’s Challenge Hub.`,
                        statResult.headline,
                      )
                    }
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Share 9:16 Story Card 📱</span>
                  </button>
                )}
              </div>
            )}
          </article>

          {/* Card 2: Legend & Athlete Challenge */}
          <article className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#AC5338]">
                  <Dumbbell className="w-4 h-4" aria-hidden="true" />
                  <span>Legend &amp; Athlete Challenge</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3A543D] tabular-nums">
                  <Trophy className="w-3.5 h-3.5 text-[#E5AE58]" aria-hidden="true" />
                  <span>PB: {currentBestReps} {legendQuest.unitLabel}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                  {legendQuest.title}
                </h3>
                <button
                  type="button"
                  onClick={handleNextLegend}
                  className="px-2.5 py-1 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[11px] font-medium text-[#2D2622] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Next Legend
                </button>
              </div>

              <p className="text-xs sm:text-sm text-[#6B5E55] leading-relaxed">
                {legendQuest.legendFact}
              </p>

              <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#2D2622] tabular-nums">
                  <span>
                    Live counter: {repCount} / {legendQuest.targetReps} {legendQuest.unitLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRepCount(0)}
                    className="text-[11px] font-medium text-[#6B5E55] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                </div>

                <div className="h-2 rounded-full bg-[#E6DDD0] overflow-hidden">
                  <div
                    className="h-full bg-[#AC5338] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((repCount / legendQuest.targetReps) * 100))}%`,
                    }}
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleLogReps(legendQuest.stepIncrement)}
                    className="flex-1 py-2 rounded-lg bg-[#FFFDF9] hover:bg-[#F2ECE1] border border-[#DFD5C6] text-xs font-semibold text-[#2D2622] cursor-pointer tabular-nums"
                  >
                    +{legendQuest.stepIncrement} {legendQuest.unitLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLogReps(10)}
                    className="px-3 py-2 rounded-lg bg-[#FFFDF9] hover:bg-[#F2ECE1] border border-[#DFD5C6] text-xs font-semibold text-[#2D2622] cursor-pointer"
                  >
                    +10
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLogReps(1)}
                    className="px-3 py-2 rounded-lg bg-[#FFFDF9] hover:bg-[#F2ECE1] border border-[#DFD5C6] text-xs font-semibold text-[#2D2622] cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={legendDone}
              onClick={() => markQuestDone(legendQuest.id)}
              className="w-full py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:bg-[#E3ECE4] disabled:text-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
            >
              {legendDone
                ? 'Legend Challenge Claimed (+10 Sun Drops)'
                : repCount >= legendQuest.targetReps
                  ? 'Target Reached! Claim Challenge ✓'
                  : 'Log & Claim Movement Challenge ✓'}
            </button>
          </article>

          {/* Card 3: Suggest Me a Movie / Show */}
          <article className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D]">
                  <Film className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                  <span>Suggest Me a Movie / Show</span>
                </span>
                <span className="text-[11px] font-medium text-[#6B5E55] tabular-nums">
                  Watchlist: {watchlistIds.length} saved
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {MOVIE_SHOW_MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMovieMood(m.id);
                      setMovieCursor(0);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      movieMood === m.id
                        ? 'bg-[#AC5338] border-[#AC5338] text-[#FFFDF9]'
                        : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                    }`}
                  >
                    {m.emoji} {m.label}
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-[#AC5338] tabular-nums">
                      {activeMovie.format} · {activeMovie.year} · {activeMovie.runtimeOrSeasons}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      {activeMovie.title}
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-[#5C5047] leading-relaxed">{activeMovie.whyWatch}</p>
                <p className="text-[11px] text-[#3A543D] bg-[#E3ECE4]/70 rounded-lg px-2.5 py-1.5">
                  <strong>Cozy Snack Pairing:</strong> {activeMovie.cozyPairing}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleNextMovie}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Recommend Tonight’s Watch 🎬
              </button>
              <button
                type="button"
                onClick={() => toggleWatchlist(activeMovie.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  isMovieSaved
                    ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                    : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#2D2622]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isMovieSaved ? 'Saved ✓' : 'Save Watchlist'}</span>
              </button>
            </div>
          </article>

          {/* Card 4: Rotating Cozy Kitchen & 5-Min Creative Skill */}
          <article className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2ECE1]">
                  <button
                    type="button"
                    onClick={() => setCard4Mode('kitchen')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      card4Mode === 'kitchen' ? 'bg-[#FFFDF9] text-[#AC5338]' : 'text-[#6B5E55]'
                    }`}
                  >
                    <ChefHat className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cozy Recipe ({COZY_KITCHEN_QUESTS.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCard4Mode('skill')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      card4Mode === 'skill' ? 'bg-[#FFFDF9] text-[#3A543D]' : 'text-[#6B5E55]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>5-Min Skill ({SKILL_PLAY_QUESTS.length})</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    card4Mode === 'kitchen' ? handleNextKitchen() : handleNextSkill()
                  }
                  className="px-2.5 py-1 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[11px] font-medium text-[#2D2622] cursor-pointer"
                >
                  Next Pick
                </button>
              </div>

              {card4Mode === 'kitchen' ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      {kitchenQuest.title}
                    </h3>
                    {kitchenDone && (
                      <CheckCircle2 className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                    )}
                  </div>

                  <ul className="space-y-1 text-xs text-[#6B5E55]">
                    {kitchenQuest.ingredients.map((ing) => (
                      <li key={ing} className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#AC5338] shrink-0" />
                        <span>{ing}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="text-xs text-[#2D2622] leading-relaxed bg-[#FAF7F2] rounded-xl border border-[#EDE6DA] p-3">
                    {kitchenQuest.stepNote}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      {skillQuest.title}
                    </h3>
                    {skillDone && (
                      <CheckCircle2 className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {skillQuest.steps.map((step, idx) => {
                      const isChecked = checkedSteps.includes(idx);
                      return (
                        <button
                          key={step}
                          type="button"
                          onClick={() =>
                            setCheckedSteps((prev) =>
                              prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx],
                            )
                          }
                          className={`w-full text-left rounded-xl border p-2.5 text-xs leading-relaxed transition-colors flex items-start gap-2 cursor-pointer ${
                            isChecked
                              ? 'bg-[#E3ECE4]/70 border-[#7D9B82] text-[#2D2622]'
                              : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                          }`}
                        >
                          <span className="font-semibold text-[#3A543D] shrink-0">
                            {isChecked ? '✓' : `${idx + 1}.`}
                          </span>
                          <span>{step}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {card4Mode === 'kitchen' ? (
              <div className="space-y-2.5 pt-2 border-t border-[#F2ECE1]">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-display text-xl font-semibold text-[#2D2622] tabular-nums">
                    <Clock className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />
                    <span>
                      {mins}:{secs}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer"
                    >
                      {timerRunning ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Start</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setSecondsLeft(kitchenQuest.timerSeconds);
                      }}
                      className="p-1.5 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] text-[#6B5E55] cursor-pointer"
                      aria-label="Reset recipe timer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={kitchenDone}
                  onClick={() => markQuestDone(kitchenQuest.id)}
                  className="w-full py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:bg-[#E3ECE4] disabled:text-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  {kitchenDone ? 'Recipe Enjoyed (+10 Sun Drops)' : 'Mark Brewed & Enjoyed ✓'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={skillDone}
                onClick={() => markQuestDone(skillQuest.id)}
                className="w-full py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:bg-[#E3ECE4] disabled:text-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                {skillDone ? 'Skill Drill Practiced (+10 Sun Drops)' : 'I Practiced This Drill ✓'}
              </button>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
