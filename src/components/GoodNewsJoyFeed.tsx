import { FormEvent, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, Check, ExternalLink, Film, Globe2, Heart, Send, Sparkles } from 'lucide-react';
import {
  GOOD_NEWS_HEADLINES,
  GoodNewsCategory,
  TRENDING_JOY_MOMENTS,
  getDailyRotatedIndex,
} from '../data/content';
import { postGratitudeNote } from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';
import { useLocalDateKey } from '../utils/dailyRotation';
import { emitJoyPulse } from '../utils/joyPulseBus';
import { containsInappropriateLanguage } from '../utils/moderation';
import { normalizeArray, safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';

interface GoodNewsJoyFeedProps {
  user: User | null;
  displayName: string;
  onSignIn: () => void;
  onTrendReacted: (trendTitle: string) => void;
  onOpenGratitudeWall: () => void;
  embedded?: boolean;
}

const REACTED_TRENDS_STORAGE_KEY = 'sunbeam_reacted_trends_v1';

const CATEGORY_TABS: { id: 'all' | GoodNewsCategory; label: string }[] = [
  { id: 'all', label: 'All Stories' },
  { id: 'kindness', label: 'Kindness' },
  { id: 'animals', label: 'Animals' },
  { id: 'science', label: 'Science' },
  { id: 'culture', label: 'Cozy Culture' },
];

function loadReactedTrendIds(): string[] {
  return safeReadStorageJson<string[]>(REACTED_TRENDS_STORAGE_KEY, [], (raw) =>
    normalizeArray<string>(raw, 50).filter((x) => typeof x === 'string'),
  );
}

export function GoodNewsJoyFeed({
  user,
  displayName,
  onSignIn,
  onTrendReacted,
  onOpenGratitudeWall,
  embedded = false,
}: GoodNewsJoyFeedProps) {
  const [category, setCategory] = useState<'all' | GoodNewsCategory>('all');
  const todayKey = useLocalDateKey((newKey) => {
    setHeadlineIndex(getDailyRotatedIndex(newKey, GOOD_NEWS_HEADLINES.length, 'goodnews'));
    setTrendIndex(getDailyRotatedIndex(newKey, TRENDING_JOY_MOMENTS.length, 'trending'));
    setSeenHeadlineIds([]);
    setSeenTrendIds([]);
  });
  const [headlineIndex, setHeadlineIndex] = useState(() =>
    getDailyRotatedIndex(todayKey, GOOD_NEWS_HEADLINES.length, 'goodnews'),
  );
  const [trendIndex, setTrendIndex] = useState(() =>
    getDailyRotatedIndex(todayKey, TRENDING_JOY_MOMENTS.length, 'trending'),
  );
  const [seenHeadlineIds, setSeenHeadlineIds] = useState<string[]>([]);
  const [seenTrendIds, setSeenTrendIds] = useState<string[]>([]);
  const [reactedIds, setReactedIds] = useState<string[]>(() => loadReactedTrendIds());

  // Inline Gratitude Wall reaction composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [reactionDraft, setReactionDraft] = useState('');
  const [postingWall, setPostingWall] = useState(false);
  const [wallStatus, setWallStatus] = useState<string | null>(null);
  const [wallError, setWallError] = useState<string | null>(null);

  const filteredHeadlines = useMemo(() => {
    if (category === 'all') return GOOD_NEWS_HEADLINES;
    return GOOD_NEWS_HEADLINES.filter((h) => h.category === category);
  }, [category]);

  const activeHeadline =
    filteredHeadlines[headlineIndex % Math.max(1, filteredHeadlines.length)] ??
    GOOD_NEWS_HEADLINES[0];

  const activeTrend =
    TRENDING_JOY_MOMENTS[trendIndex % TRENDING_JOY_MOMENTS.length] ?? TRENDING_JOY_MOMENTS[0];

  const hasReacted = reactedIds.includes(activeTrend.id);

  const handleSelectCategory = (nextCat: 'all' | GoodNewsCategory) => {
    setCategory(nextCat);
    const nextPool =
      nextCat === 'all' ? GOOD_NEWS_HEADLINES : GOOD_NEWS_HEADLINES.filter((h) => h.category === nextCat);
    setHeadlineIndex(getDailyRotatedIndex(todayKey, nextPool.length, `goodnews_${nextCat}`));
  };

  const handleNextHeadline = () => {
    const pool = filteredHeadlines;
    const seen = seenHeadlineIds.includes(activeHeadline.id)
      ? seenHeadlineIds
      : [...seenHeadlineIds, activeHeadline.id];
    const unseenIdx = pool.findIndex((item) => !seen.includes(item.id));
    if (unseenIdx >= 0) {
      setSeenHeadlineIds([...seen, pool[unseenIdx].id]);
      setHeadlineIndex(unseenIdx);
    } else {
      const nextIdx = (headlineIndex + 1) % Math.max(1, pool.length);
      setSeenHeadlineIds([pool[nextIdx]?.id ?? activeHeadline.id]);
      setHeadlineIndex(nextIdx);
    }
  };

  const handleNextTrend = () => {
    const seen = seenTrendIds.includes(activeTrend.id)
      ? seenTrendIds
      : [...seenTrendIds, activeTrend.id];
    const unseenIdx = TRENDING_JOY_MOMENTS.findIndex((item) => !seen.includes(item.id));
    if (unseenIdx >= 0) {
      setSeenTrendIds([...seen, TRENDING_JOY_MOMENTS[unseenIdx].id]);
      setTrendIndex(unseenIdx);
    } else {
      const nextIdx = (trendIndex + 1) % TRENDING_JOY_MOMENTS.length;
      setSeenTrendIds([TRENDING_JOY_MOMENTS[nextIdx].id]);
      setTrendIndex(nextIdx);
    }
    setComposerOpen(false);
    setWallStatus(null);
    setWallError(null);
  };

  const handleReactToTrend = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);

    if (!hasReacted) {
      const next = [...reactedIds, activeTrend.id];
      setReactedIds(next);
      safeWriteStorageJson(REACTED_TRENDS_STORAGE_KEY, next);
      onTrendReacted(activeTrend.title);
      emitJoyPulse('ritual', `Joined ${activeTrend.trendTag}`);
    }

    setReactionDraft(
      `Tried "${activeTrend.title}" (${activeTrend.trendTag}) today and loved the calm boost!`,
    );
    setComposerOpen(true);
    setWallStatus(null);
    setWallError(null);
  };

  const handlePostReactionToWall = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = reactionDraft.trim();
    if (cleaned.length < 3) {
      setWallError('Write a few warm words before pinning to the wall.');
      return;
    }
    if (containsInappropriateLanguage(cleaned)) {
      setWallError('Please keep Gratitude Wall notes gentle and welcoming.');
      return;
    }
    if (!user) {
      onSignIn();
      return;
    }
    setWallError(null);
    setPostingWall(true);
    try {
      await postGratitudeNote(user, displayName || user.displayName || 'Sunbeam Neighbor', cleaned, 'cream');
      setWallStatus('Pinned to today’s Daily Gratitude Wall! Other visitors can heart it now.');
      emitJoyPulse('ritual', 'Shared a Trending Joy note to the Gratitude Wall');
    } catch (err) {
      setWallError(err instanceof Error ? err.message : 'Unable to post right now.');
    } finally {
      setPostingWall(false);
    }
  };

  const innerContent = (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#3A543D] mb-1.5">
            Good News &amp; Trending Joy Around the World
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
            Catch a bright headline or wholesome global moment
          </h2>
        </div>

        <p className="text-xs text-[#6B5E55] max-w-sm leading-relaxed">
          Curated, zero-clickbait stories of wildlife recovery, quiet science wins, and feel-good trends.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Card 1: Uplifting World Headlines */}
        <article className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D]">
                <Globe2 className="w-4 h-4" aria-hidden="true" />
                <span>Uplifting World Headlines</span>
              </span>
              <span className="text-xs text-[#6B5E55] tabular-nums">
                Story {(headlineIndex % filteredHeadlines.length) + 1} of {filteredHeadlines.length}
              </span>
            </div>

            {/* Interactive Category Filters */}
            <div
              className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F2ECE1]"
              role="tablist"
              aria-label="Good news categories"
            >
              {CATEGORY_TABS.map((tab) => {
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectCategory(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                        : 'text-[#6B5E55] hover:text-[#2D2622]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Story Body */}
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E8DFD1] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs text-[#6B5E55]">
                <span className="font-semibold text-[#AC5338]">{activeHeadline.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{activeHeadline.region}</span>
              </div>

              <h3 className="font-display text-xl font-semibold text-[#2D2622] leading-snug text-balance">
                {activeHeadline.title}
              </h3>

              <p className="text-sm text-[#574D46] leading-relaxed">{activeHeadline.summary}</p>

              <p className="pt-2 border-t border-[#EAE2D7] text-xs font-medium text-[#3A543D]">
                Takeaway: {activeHeadline.joyTakeaway}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-[#6B5E55]">100% uplifting · Zero doomscroll</span>
            <button
              type="button"
              onClick={handleNextHeadline}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Next Wholesome Headline ✨</span>
            </button>
          </div>
        </article>

        {/* Card 2: Trending Joy & Viral Moments */}
        <article className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#AC5338]">
                <Film className="w-4 h-4" aria-hidden="true" />
                <span>Trending Joy &amp; Viral Moments</span>
              </span>
              <span className="text-xs text-[#6B5E55] tabular-nums">
                Moment {(trendIndex % TRENDING_JOY_MOMENTS.length) + 1} of{' '}
                {TRENDING_JOY_MOMENTS.length}
              </span>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E8DFD1] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#6B5E55]">
                <span>{activeTrend.originLabel}</span>
                <span className="font-semibold text-[#AC5338]">{activeTrend.trendTag}</span>
              </div>

              <h3 className="font-display text-xl font-semibold text-[#2D2622] leading-snug text-balance">
                {activeTrend.title}
              </h3>

              <p className="text-sm text-[#574D46] leading-relaxed">{activeTrend.description}</p>

              <div className="rounded-xl bg-[#E3ECE4]/70 border border-[#C6D8C8] p-3.5">
                <p className="text-xs font-semibold text-[#3A543D] mb-1">Try this 30-second spark:</p>
                <p className="text-xs sm:text-sm text-[#2D2622] leading-relaxed">
                  {activeTrend.tryPrompt}
                </p>
              </div>
            </div>

            {/* Inline Reaction to Gratitude Wall Composer */}
            {composerOpen && (
              <form
                onSubmit={handlePostReactionToWall}
                className="rounded-2xl bg-[#F7E8E2]/60 border border-[#E4C2B7] p-4 space-y-2.5 animate-gentle-appear"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#AC5338]">
                    {hasReacted ? '+15 Sun Drops earned! ' : ''}Share your reaction to the Daily Gratitude Wall:
                  </p>
                </div>
                <textarea
                  rows={2}
                  maxLength={220}
                  value={reactionDraft}
                  onChange={(e) => setReactionDraft(e.target.value)}
                  aria-label="Reaction for the Daily Gratitude Wall"
                  className="w-full rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                />
                {wallError && <p className="text-xs text-[#AC5338]">{wallError}</p>}
                {wallStatus && (
                  <p className="text-xs font-medium text-[#3A543D] inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{wallStatus}</span>
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onOpenGratitudeWall}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#3A543D] hover:underline cursor-pointer"
                  >
                    <span>Open Lounge &amp; Gratitude Wall</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="submit"
                    disabled={postingWall}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {!user
                        ? 'Sign in to Pin Note'
                        : postingWall
                          ? 'Pinning...'
                          : 'Pin to Gratitude Wall'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleNextTrend}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Film className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                <span>Next Trending Moment 🎬</span>
              </button>

              {activeTrend.watchUrl && (
                <a
                  href={activeTrend.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4]/70 hover:bg-[#E3ECE4] text-[#3A543D] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{activeTrend.watchLabel}</span>
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={handleReactToTrend}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                hasReacted
                  ? 'bg-[#E3ECE4] border border-[#7D9B82] text-[#3A543D]'
                  : 'bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9]'
              }`}
            >
              <Heart className={`w-4 h-4 ${hasReacted ? 'fill-current' : ''}`} aria-hidden="true" />
              <span>
                {hasReacted
                  ? `Reacted (${activeTrend.baseReactions + 1}) · Share`
                  : 'Try This Trend / React ❤️ (+15 Drops)'}
              </span>
            </button>
          </div>
        </article>
      </div>
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <section
      id="good-news"
      className="border-t border-[#E5DDD0] bg-[#F4EFE6]/55 py-14 lg:py-18"
    >
      <div className="max-w-6xl mx-auto px-6">{innerContent}</div>
    </section>
  );
}
