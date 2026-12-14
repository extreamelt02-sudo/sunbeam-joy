import { FormEvent, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  Check,
  Clock,
  Gift,
  HelpCircle,
  LockOpen,
  Music,
  Share2,
  Shuffle,
  Sparkles,
  Vote,
} from 'lucide-react';
import {
  DAILY_COZY_RIDDLES,
  DAILY_GLOBAL_POLLS,
  DAILY_LYRIC_MYSTERIES,
  RewardKind,
  getDailyIndex,
  getDailyRotatedIndex,
} from '../data/content';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  DailyOverrideConfig,
  DailyPoll,
  DailyPollVote,
  SunbeamCompanionState,
  castDailyPollVote,
} from '../services/sunbeamStore';
import {
  formatDailyRefreshCountdown,
  formatFreshTodayBadge,
  readDailyRotationCache,
  subscribeDailyRotationCache,
  useBonusChallengeReroll,
  useLocalDateKey,
} from '../utils/dailyRotation';
import { recordDailyStreakStep } from '../utils/dailyStreak';
import { safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';

const DAILY_HUB_UI_STORAGE_KEY = 'sunbeam_daily_hub_ui_v1';

interface StoredDailyHubUi {
  lastDate: string;
  rerollOffset: number;
  lyricId?: string;
  riddleId?: string;
  lyricGuesses: string[];
  lyricShowHint: boolean;
  lyricSolvedLocal: boolean;
  riddleFeedback: 'idle' | 'wrong' | 'solved';
  riddleHintStep: 0 | 1 | 2 | 3;
  riddleSolvedLocal: boolean;
  guestChoice: 'a' | 'b' | null;
}

function readDailyHubUi(
  todayKey: string,
  rerollOffset: number,
  lyricId: string,
  riddleId: string,
): StoredDailyHubUi {
  const parsed = safeReadStorageJson<Partial<StoredDailyHubUi>>(DAILY_HUB_UI_STORAGE_KEY, {});
  if (parsed.lastDate === todayKey && parsed.rerollOffset === rerollOffset) {
    const lyricMatches = !parsed.lyricId || parsed.lyricId === lyricId;
    const riddleMatches = !parsed.riddleId || parsed.riddleId === riddleId;
    return {
      lastDate: todayKey,
      rerollOffset,
      lyricId,
      riddleId,
      lyricGuesses:
        lyricMatches && Array.isArray(parsed.lyricGuesses)
          ? parsed.lyricGuesses.filter((x): x is string => typeof x === 'string').slice(0, 3)
          : [],
      lyricShowHint: lyricMatches ? Boolean(parsed.lyricShowHint) : false,
      lyricSolvedLocal: lyricMatches ? Boolean(parsed.lyricSolvedLocal) : false,
      riddleFeedback:
        riddleMatches &&
        (parsed.riddleFeedback === 'wrong' || parsed.riddleFeedback === 'solved')
          ? parsed.riddleFeedback
          : 'idle',
      riddleHintStep:
        riddleMatches &&
        (parsed.riddleHintStep === 1 ||
          parsed.riddleHintStep === 2 ||
          parsed.riddleHintStep === 3)
          ? parsed.riddleHintStep
          : 0,
      riddleSolvedLocal: riddleMatches ? Boolean(parsed.riddleSolvedLocal) : false,
      guestChoice: parsed.guestChoice === 'a' || parsed.guestChoice === 'b' ? parsed.guestChoice : null,
    };
  }
  return {
    lastDate: todayKey,
    rerollOffset,
    lyricId,
    riddleId,
    lyricGuesses: [],
    lyricShowHint: false,
    lyricSolvedLocal: false,
    riddleFeedback: 'idle',
    riddleHintStep: 0,
    riddleSolvedLocal: false,
    guestChoice: null,
  };
}

function normalizeWord(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export type MoodConciergeChoice = 'stressed' | 'bored' | 'focus' | 'social';

interface TodaysSunbeamHubProps {
  user: User | null;
  companionState: SunbeamCompanionState;
  dailyOverride?: DailyOverrideConfig | null;
  onSignIn: () => void;
  onLyricMysterySolved: () => void;
  onRiddleSolved: () => void;
  onPollVoted?: () => void;
  onOpenSecretReward: (kind: RewardKind) => void;
  onOpenShareCard: (highlight: string) => void;
  onMoodAction: (mood: MoodConciergeChoice) => void;
}

export function TodaysSunbeamHub({
  user,
  companionState,
  dailyOverride,
  onSignIn,
  onLyricMysterySolved,
  onRiddleSolved,
  onPollVoted,
  onOpenSecretReward,
  onOpenShareCard,
  onMoodAction,
}: TodaysSunbeamHubProps) {
  const todayKey = useLocalDateKey();
  const [countdown, setCountdown] = useState<string>(() => formatDailyRefreshCountdown());
  const [rotationCache, setRotationCache] = useState(() => readDailyRotationCache(todayKey));
  const [rerollFeedback, setRerollFeedback] = useState<string | null>(null);

  const rerollOffset =
    rotationCache.lastDate === todayKey ? rotationCache.challengeRerollOffset : 0;
  const rerollUsedToday =
    rotationCache.lastDate === todayKey && rotationCache.challengeRerollUsed;

  const activeOverride =
    dailyOverride && dailyOverride.dateKey === todayKey && rerollOffset === 0
      ? dailyOverride
      : null;

  const rotatedMystery =
    DAILY_LYRIC_MYSTERIES[
      (getDailyRotatedIndex(todayKey, DAILY_LYRIC_MYSTERIES.length, 'lyric') + rerollOffset) %
        DAILY_LYRIC_MYSTERIES.length
    ];
  const overriddenMystery = activeOverride?.lyricId
    ? DAILY_LYRIC_MYSTERIES.find((m) => m.id === activeOverride.lyricId)
    : undefined;
  const dailyMystery = overriddenMystery ?? rotatedMystery;

  const rotatedRiddle =
    DAILY_COZY_RIDDLES[
      (getDailyRotatedIndex(todayKey, DAILY_COZY_RIDDLES.length, 'riddle') + rerollOffset) %
        DAILY_COZY_RIDDLES.length
    ];
  const overriddenRiddle = activeOverride?.riddleId
    ? DAILY_COZY_RIDDLES.find((r) => r.id === activeOverride.riddleId)
    : undefined;
  const dailyRiddle = overriddenRiddle ?? rotatedRiddle;

  const rotatedPoll =
    DAILY_GLOBAL_POLLS[
      (getDailyRotatedIndex(todayKey, DAILY_GLOBAL_POLLS.length, 'poll') + rerollOffset) %
        DAILY_GLOBAL_POLLS.length
    ];
  const overriddenPoll = activeOverride?.pollId
    ? DAILY_GLOBAL_POLLS.find((p) => p.id === activeOverride.pollId)
    : undefined;
  const dailyPollQuestion = overriddenPoll ?? rotatedPoll;

  const hasAnyOverrideActive = Boolean(
    overriddenMystery || overriddenRiddle || overriddenPoll || activeOverride?.note,
  );

  const initialUi = readDailyHubUi(todayKey, rerollOffset, dailyMystery.id, dailyRiddle.id);

  // 1. Daily Lyric Mystery state
  const [lyricGuess, setLyricGuess] = useState('');
  const [lyricGuesses, setLyricGuesses] = useState<string[]>(initialUi.lyricGuesses);
  const [lyricShowHint, setLyricShowHint] = useState(initialUi.lyricShowHint);
  const [lyricSolvedLocal, setLyricSolvedLocal] = useState(initialUi.lyricSolvedLocal);

  // 2. Daily Cozy Riddle state (progressive 3-step hints)
  const [riddleGuess, setRiddleGuess] = useState('');
  const [riddleFeedback, setRiddleFeedback] = useState<'idle' | 'wrong' | 'solved'>(
    initialUi.riddleFeedback,
  );
  const [riddleHintStep, setRiddleHintStep] = useState<0 | 1 | 2 | 3>(initialUi.riddleHintStep);
  const [riddleSolvedLocal, setRiddleSolvedLocal] = useState(initialUi.riddleSolvedLocal);

  // 3. Daily Global Poll state (Firestore synced when signed in)
  const [pollDoc, setPollDoc] = useState<DailyPoll | null>(null);
  const [userVote, setUserVote] = useState<DailyPollVote | null>(null);
  const [guestChoice, setGuestChoice] = useState<'a' | 'b' | null>(initialUi.guestChoice);
  const [voting, setVoting] = useState(false);

  useEffect(() => {
    setRotationCache(readDailyRotationCache(todayKey));
    return subscribeDailyRotationCache(setRotationCache);
  }, [todayKey]);

  // Automatically clear stale daily challenge progress on midnight rollover, bonus reroll, or admin override update
  useEffect(() => {
    const fresh = readDailyHubUi(todayKey, rerollOffset, dailyMystery.id, dailyRiddle.id);
    setLyricGuess('');
    setLyricGuesses(fresh.lyricGuesses);
    setLyricShowHint(fresh.lyricShowHint);
    setLyricSolvedLocal(fresh.lyricSolvedLocal);
    setRiddleGuess('');
    setRiddleFeedback(fresh.riddleFeedback);
    setRiddleHintStep(fresh.riddleHintStep);
    setRiddleSolvedLocal(fresh.riddleSolvedLocal);
    setGuestChoice(fresh.guestChoice);
    setRerollFeedback(null);
  }, [todayKey, rerollOffset, dailyMystery.id, dailyRiddle.id]);

  // Persist today's puzzle progress cleanly against YYYY-MM-DD and active puzzle IDs
  useEffect(() => {
    safeWriteStorageJson(DAILY_HUB_UI_STORAGE_KEY, {
      lastDate: todayKey,
      rerollOffset,
      lyricId: dailyMystery.id,
      riddleId: dailyRiddle.id,
      lyricGuesses,
      lyricShowHint,
      lyricSolvedLocal,
      riddleFeedback,
      riddleHintStep,
      riddleSolvedLocal,
      guestChoice,
    } satisfies StoredDailyHubUi);
  }, [
    todayKey,
    rerollOffset,
    dailyMystery.id,
    dailyRiddle.id,
    lyricGuesses,
    lyricShowHint,
    lyricSolvedLocal,
    riddleFeedback,
    riddleHintStep,
    riddleSolvedLocal,
    guestChoice,
  ]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(formatDailyRefreshCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;

  useEffect(() => {
    if (!uid || !emailVerified) {
      setPollDoc(null);
      setUserVote(null);
      return;
    }

    const pollRef = doc(db, 'dailyPolls', todayKey);
    const unsubPoll = onSnapshot(
      pollRef,
      (snap) => {
        setPollDoc(snap.exists() ? (snap.data() as DailyPoll) : null);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `dailyPolls/${todayKey}`);
      },
    );

    const voteRef = doc(db, 'dailyPolls', todayKey, 'votes', uid);
    const unsubVote = onSnapshot(
      voteRef,
      (snap) => {
        setUserVote(snap.exists() ? (snap.data() as DailyPollVote) : null);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `dailyPolls/${todayKey}/votes/${uid}`);
      },
    );

    return () => {
      unsubPoll();
      unsubVote();
    };
  }, [uid, emailVerified, todayKey]);

  const isLyricSolved =
    lyricSolvedLocal ||
    (rerollOffset === 0 &&
      companionState.ritualDateKey === todayKey &&
      companionState.lyricMysterySolved);
  const isLyricFinished = isLyricSolved || lyricGuesses.length >= 3;

  const isRiddleSolved =
    riddleSolvedLocal ||
    (rerollOffset === 0 &&
      companionState.ritualDateKey === todayKey &&
      companionState.riddleSolved);

  const handleBonusShuffle = () => {
    if (rerollUsedToday) return;
    const result = useBonusChallengeReroll(todayKey);
    if (result.applied) {
      setRotationCache(result.cache);
      setRerollFeedback('Bonus Shuffle applied! Fresh daily puzzles dealt for today.');
    }
  };

  const handleLyricSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeWord(lyricGuess);
    if (!cleaned || isLyricFinished) return;

    const nextGuesses = [...lyricGuesses, cleaned];
    setLyricGuesses(nextGuesses);
    setLyricGuess('');

    if (cleaned === normalizeWord(dailyMystery.missingWord)) {
      setLyricSolvedLocal(true);
      recordDailyStreakStep('challenge');
      onLyricMysterySolved();
    }
  };

  const handleRiddleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeWord(riddleGuess);
    if (!cleaned || isRiddleSolved) return;

    if (cleaned === normalizeWord(dailyRiddle.answer)) {
      setRiddleFeedback('solved');
      setRiddleSolvedLocal(true);
      recordDailyStreakStep('challenge');
      onRiddleSolved();
    } else {
      setRiddleFeedback('wrong');
    }
  };

  const handleVote = async (choice: 'a' | 'b') => {
    if (voting) return;
    if (!user) {
      if (guestChoice) return;
      setGuestChoice(choice);
      recordDailyStreakStep('challenge');
      onPollVoted?.();
      return;
    }
    if (userVote) return;
    setVoting(true);
    try {
      await castDailyPollVote(user.uid, todayKey, choice, Boolean(pollDoc));
      recordDailyStreakStep('challenge');
      onPollVoted?.();
    } finally {
      setVoting(false);
    }
  };

  const baseA = 14 + getDailyIndex(`${todayKey}a`, 11);
  const baseB = 12 + getDailyIndex(`${todayKey}b`, 11);
  const countA = (pollDoc?.optionACount ?? 0) + baseA + (guestChoice === 'a' && !user ? 1 : 0);
  const countB = (pollDoc?.optionBCount ?? 0) + baseB + (guestChoice === 'b' && !user ? 1 : 0);
  const totalVotes = Math.max(1, countA + countB);
  const pctA = Math.round((countA / totalVotes) * 100);
  const pctB = 100 - pctA;
  const votedChoice = user ? userVote?.choice ?? null : guestChoice;

  return (
    <section id="today" className="border-t border-[#E5DDD0] bg-[#FAF7F2] py-14 lg:py-16">
      <div className="max-w-6xl mx-auto px-6">
        {/* Compact Welcome Strip & 'How Is Your Heart Feeling?' Mood Concierge */}
        <div className="mb-10 rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#3A543D] mb-1">
              How is your heart feeling?
            </p>
            <p className="font-display text-lg sm:text-xl font-semibold text-[#2D2622] text-balance">
              Your cozy, 100% ad-free corner of the internet to breathe, play, and smile
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0" role="group" aria-label="Mood concierge">
            <button
              type="button"
              onClick={() => onMoodAction('stressed')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              Stressed 🌧️
            </button>
            <button
              type="button"
              onClick={() => onMoodAction('bored')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E4C2B7] bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              Bored 🌤️
            </button>
            <button
              type="button"
              onClick={() => onMoodAction('focus')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              Need Focus 🎧
            </button>
            <button
              type="button"
              onClick={() => onMoodAction('social')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#E5D39E] bg-[#FBF2DC] hover:bg-[#F5E8C6] text-[#7A5410] text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              Feeling Social ☀️
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#E3ECE4] border border-[#C6D8C8] text-[11px] font-semibold text-[#3A543D]">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>{formatFreshTodayBadge(todayKey)}</span>
              </span>
              <span className="text-xs font-medium text-[#AC5338]">
                Refreshes Every 24 Hours
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
              Daily Lyric Mystery, Cozy Riddle &amp; World Poll
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] text-xs text-[#3A543D] font-medium tabular-nums shrink-0">
              <Clock className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>Next Daily Refresh in {countdown}</span>
            </div>

            <button
              type="button"
              disabled={rerollUsedToday}
              onClick={handleBonusShuffle}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                rerollUsedToday
                  ? 'border-[#C6D8C8] bg-[#E3ECE4] text-[#3A543D] cursor-default'
                  : 'border-[#D9A797] bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] cursor-pointer'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {rerollUsedToday
                  ? 'Bonus Shuffle Used Today ✓'
                  : 'Bonus Shuffle (1 Free Reroll/Day)'}
              </span>
            </button>
          </div>
        </div>

        {rerollFeedback && (
          <p className="mb-5 text-xs font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-4 py-2">
            {rerollFeedback}
          </p>
        )}

        {hasAnyOverrideActive && (
          <div className="mb-5 rounded-xl bg-[#FBF2DC]/80 border border-[#E5D39E] px-4 py-2.5 flex flex-wrap items-center gap-2 text-xs text-[#7A5410]">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>Featured Today Spotlight</span>
            </span>
            {activeOverride?.note && (
              <span className="text-[#2D2622]">— {activeOverride.note}</span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* Card 1: Daily Lyric Mystery */}
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2 text-xs text-[#6B5E55]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#AC5338]">
                  <Music className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Daily Lyric Mystery</span>
                </span>
                <span className="tabular-nums">{dailyMystery.language} · 3 tries</span>
              </div>

              <h3 className="font-display text-xl font-semibold text-[#2D2622] mb-2">
                {dailyMystery.songTitle}
              </h3>

              <div className="aspect-video w-full rounded-xl overflow-hidden bg-[#232B24] border border-[#E4DACE] mb-4">
                <iframe
                  className="w-full h-full"
                  src={`https://www.youtube-nocookie.com/embed/${dailyMystery.youtubeId}?start=${dailyMystery.startSec}`}
                  title={`Daily Lyric Mystery: ${dailyMystery.songTitle}`}
                  allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                />
              </div>

              <p className="font-display text-lg text-[#2D2622] mb-1">
                “{dailyMystery.promptLine}”
              </p>
              <p className="text-xs text-[#6B5E55] mb-3">
                Meaning: “{dailyMystery.translation}”
              </p>

              {/* 3-Try Attempt Dots */}
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5" aria-label="Attempts">
                  {[0, 1, 2].map((slot) => {
                    const attempt = lyricGuesses[slot];
                    const isMatch =
                      attempt && attempt === normalizeWord(dailyMystery.missingWord);
                    return (
                      <div
                        key={slot}
                        className={`h-2.5 w-8 rounded-sm border ${
                          isMatch || (isLyricSolved && slot === 0 && lyricGuesses.length === 0)
                            ? 'bg-[#3A543D] border-[#3A543D]'
                            : attempt
                              ? 'bg-[#AC5338]/40 border-[#AC5338]'
                              : 'bg-[#FAF7F2] border-[#E4DACE]'
                        }`}
                      />
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setLyricShowHint((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs text-[#6B5E55] hover:text-[#2D2622] cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lyricShowHint ? 'Hide hint' : 'Hint'}</span>
                </button>
              </div>

              {lyricShowHint && (
                <p className="text-xs text-[#3A543D] bg-[#E3ECE4]/70 rounded-xl p-2.5 mb-3">
                  {dailyMystery.hint}
                </p>
              )}
            </div>

            <div>
              {isLyricFinished ? (
                <div className="rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-[#3A543D]">
                    {isLyricSolved
                      ? `Solved! Answer: “${dailyMystery.missingWord}” (+2 Sun Drops)`
                      : `Today’s word was “${dailyMystery.missingWord}”`}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenShareCard(`Solved Today’s ${dailyMystery.language} Lyric Mystery`)
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D2622] hover:text-[#AC5338] cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Share My Card</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleLyricSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={lyricGuess}
                    onChange={(e) => setLyricGuess(e.target.value)}
                    placeholder="Missing word..."
                    aria-label="Guess the missing lyric word"
                    className="flex-1 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2.5 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Guess
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Card 2: Daily Cozy Riddle */}
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2 text-xs text-[#6B5E55]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#3A543D]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Daily Cozy Riddle</span>
                </span>
                <span className="tabular-nums">{dailyRiddle.letterCount} letters</span>
              </div>

              <h3 className="font-display text-xl font-semibold text-[#2D2622] mb-3">
                {dailyRiddle.category} Mystery
              </h3>

              <p className="text-sm sm:text-base text-[#2D2622] leading-relaxed mb-5">
                “{dailyRiddle.clue}”
              </p>

              {/* Visual Letter Tiles */}
              <div className="flex flex-wrap gap-1.5 mb-4" aria-label="Word length">
                {dailyRiddle.answer.split('').map((ch, idx) => {
                  const revealTile =
                    isRiddleSolved ||
                    (riddleHintStep >= 2 && idx === 0) ||
                    (riddleHintStep >= 3 && idx === 2);
                  return (
                    <div
                      key={`${ch}-${idx}`}
                      className={`w-8 h-9 rounded-lg border flex items-center justify-center font-display text-base font-semibold uppercase ${
                        isRiddleSolved
                          ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                          : revealTile
                            ? 'bg-[#FBF2DC] border-[#E5D39E] text-[#7A5410]'
                            : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                      }`}
                    >
                      {revealTile ? ch : ''}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs text-[#6B5E55]">
                  Unlocks today’s secret{' '}
                  {dailyRiddle.unlockKind === 'recipe' ? 'comfort recipe' : 'animal clip'}
                </span>
                <button
                  type="button"
                  disabled={riddleHintStep >= 3 || isRiddleSolved}
                  onClick={() =>
                    setRiddleHintStep((prev) => (prev < 3 ? ((prev + 1) as 0 | 1 | 2 | 3) : 3))
                  }
                  className="text-xs font-semibold text-[#AC5338] hover:text-[#96442B] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {riddleHintStep === 0
                    ? 'Need a Hint? (0/3)'
                    : riddleHintStep < 3
                      ? `Need Another Hint? (${riddleHintStep}/3)`
                      : 'All Hints Revealed (3/3)'}
                </button>
              </div>

              {riddleHintStep > 0 && (
                <div className="space-y-1.5 mb-3">
                  {dailyRiddle.hints.slice(0, riddleHintStep).map((hintLine, hIdx) => (
                    <p
                      key={hIdx}
                      className="text-xs text-[#3A543D] bg-[#E3ECE4]/75 rounded-xl px-3 py-2"
                    >
                      <strong className="font-semibold">Hint {hIdx + 1}:</strong> {hintLine}
                    </p>
                  ))}
                </div>
              )}
            </div>

            <div>
              {isRiddleSolved ? (
                <div className="rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#3A543D] flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Solved! Today’s secret reward is open.</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenSecretReward(dailyRiddle.unlockKind)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Open {dailyRiddle.unlockKind === 'recipe' ? 'secret recipe' : 'animal clip'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenShareCard('Solved Today’s Cozy Riddle')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#7D9B82] bg-[#FFFDF9] text-[#2D2622] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRiddleSubmit}>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={riddleGuess}
                      onChange={(e) => {
                        setRiddleGuess(e.target.value);
                        if (riddleFeedback === 'wrong') setRiddleFeedback('idle');
                      }}
                      placeholder="One-word answer..."
                      aria-label="Answer to today's cozy riddle"
                      className="flex-1 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2.5 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <LockOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Unlock</span>
                    </button>
                  </div>
                  {riddleFeedback === 'wrong' && (
                    <p className="mt-2 text-xs text-[#AC5338]">
                      Not quite—try the first-letter hint above!
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>

          {/* Card 3: Daily Global Poll */}
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2 text-xs text-[#6B5E55]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#AC5338]">
                  <Vote className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Would You Rather: Cozy Edition</span>
                </span>
                <span className="tabular-nums">{totalVotes} votes</span>
              </div>

              <h3 className="font-display text-xl font-semibold text-[#2D2622] mb-5 text-balance">
                {dailyPollQuestion.question}
              </h3>

              <div className="space-y-3 mb-4">
                {(
                  [
                    { key: 'a' as const, label: dailyPollQuestion.optionA, pct: pctA },
                    { key: 'b' as const, label: dailyPollQuestion.optionB, pct: pctB },
                  ] as const
                ).map((opt) => {
                  const isPicked = votedChoice === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={Boolean(votedChoice) || voting}
                      onClick={() => handleVote(opt.key)}
                      className={`w-full text-left rounded-xl border p-4 transition-all duration-150 relative overflow-hidden ${
                        votedChoice
                          ? isPicked
                            ? 'border-[#3A543D] bg-[#E3ECE4]/60'
                            : 'border-[#E4DACE] bg-[#FAF7F2]'
                          : 'border-[#E4DACE] bg-[#FAF7F2] hover:border-[#AC5338] hover:bg-[#FFFDF9] hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer'
                      }`}
                    >
                      {votedChoice && (
                        <div
                          className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                            isPicked ? 'bg-[#7D9B82]/25' : 'bg-[#E4DACE]/45'
                          }`}
                          style={{ width: `${opt.pct}%` }}
                          aria-hidden="true"
                        />
                      )}
                      <div className="relative flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-[#2D2622]">{opt.label}</span>
                        {votedChoice && (
                          <span className="text-xs font-semibold text-[#3A543D] tabular-nums shrink-0">
                            {opt.pct}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[#EAE2D7] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5E55]">
              {votedChoice ? (
                <>
                  <span>
                    {user
                      ? 'Your vote is live in today’s global tally.'
                      : 'Preview vote counted locally.'}
                  </span>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenShareCard('Voted in Today’s Sunbeam World Poll')}
                      className="inline-flex items-center gap-1 min-h-[36px] font-semibold text-[#3A543D] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Share</span>
                    </button>
                    {!user && (
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="min-h-[36px] font-semibold text-[#AC5338] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Sign in to save
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <span>Tap a side to see today’s live community split.</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
