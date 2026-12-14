import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Bookmark, ChevronLeft, ChevronRight, ExternalLink, Heart, PawPrint, Share2, Sparkles, X } from 'lucide-react';
import {
  CuratedRewardItem,
  QUOTE_REWARDS,
  RECIPE_REWARDS,
  RewardKind,
  SUPPORT_CONFIG,
  VIDEO_REWARDS,
  getDailyRotatedIndex,
} from '../data/content';
import { UserBookmark, toggleRewardBookmark } from '../services/sunbeamStore';
import { formatFreshTodayBadge, useLocalDateKey } from '../utils/dailyRotation';
import { SupportTipBar } from './SupportTipBar';

interface RewardModalProps {
  isOpen: boolean;
  initialReward: RewardKind;
  initialItemId?: string | null;
  focusSupportOnly?: boolean;
  user: User | null;
  bookmarks: UserBookmark[];
  onSignIn: () => void;
  onOpenShareCard?: (highlight: string) => void;
  onVisitMySpace?: () => void;
  onClose: () => void;
}

export function RewardModal({
  isOpen,
  initialReward,
  initialItemId,
  focusSupportOnly = false,
  user,
  bookmarks,
  onSignIn,
  onOpenShareCard,
  onVisitMySpace,
  onClose,
}: RewardModalProps) {
  const todayKey = useLocalDateKey();
  const dailyVideoIdx = getDailyRotatedIndex(todayKey, VIDEO_REWARDS.length, 'reward_video');
  const dailyRecipeIdx = getDailyRotatedIndex(todayKey, RECIPE_REWARDS.length, 'reward_recipe');
  const dailyQuoteIdx = getDailyRotatedIndex(todayKey, QUOTE_REWARDS.length, 'reward_quote');

  const [activeTab, setActiveTab] = useState<RewardKind>(initialReward);
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(() => dailyVideoIdx);
  const [selectedRecipeIdx, setSelectedRecipeIdx] = useState(() => dailyRecipeIdx);
  const [selectedQuoteIdx, setSelectedQuoteIdx] = useState(() => dailyQuoteIdx);
  const [videoImgError, setVideoImgError] = useState(false);
  const [recipeImgError, setRecipeImgError] = useState(false);
  const [authPromptMessage, setAuthPromptMessage] = useState(false);

  useEffect(() => {
    setActiveTab(initialReward);
    setAuthPromptMessage(false);
    setVideoImgError(false);
    setRecipeImgError(false);
    if (initialItemId) {
      const vIdx = VIDEO_REWARDS.findIndex((v) => v.id === initialItemId);
      if (vIdx >= 0) setSelectedVideoIdx(vIdx);
      const rIdx = RECIPE_REWARDS.findIndex((r) => r.id === initialItemId);
      if (rIdx >= 0) setSelectedRecipeIdx(rIdx);
      const qIdx = QUOTE_REWARDS.findIndex((q) => q.id === initialItemId);
      if (qIdx >= 0) setSelectedQuoteIdx(qIdx);
    } else if (isOpen) {
      setSelectedVideoIdx(dailyVideoIdx);
      setSelectedRecipeIdx(dailyRecipeIdx);
      setSelectedQuoteIdx(dailyQuoteIdx);
    }
  }, [initialReward, initialItemId, isOpen, dailyVideoIdx, dailyRecipeIdx, dailyQuoteIdx]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeVideo = VIDEO_REWARDS[selectedVideoIdx] ?? VIDEO_REWARDS[0];
  const activeRecipe = RECIPE_REWARDS[selectedRecipeIdx] ?? RECIPE_REWARDS[0];
  const activeQuote = QUOTE_REWARDS[selectedQuoteIdx] ?? QUOTE_REWARDS[0];

  const currentItem: CuratedRewardItem =
    activeTab === 'video'
      ? {
          id: activeVideo.id,
          kind: 'video',
          title: activeVideo.title,
          subtitle: activeVideo.subtitle,
        }
      : activeTab === 'recipe'
        ? {
            id: activeRecipe.id,
            kind: 'recipe',
            title: activeRecipe.title,
            subtitle: activeRecipe.subtitle,
          }
        : {
            id: activeQuote.id,
            kind: 'quote',
            title: activeQuote.title,
            subtitle: activeQuote.author,
          };

  const currentSaved = bookmarks.find((b) => b.itemId === currentItem.id);
  const isLiked = currentSaved?.liked ?? false;
  const isBookmarked = currentSaved?.bookmarked ?? false;

  const hasRealYoutubeId =
    activeVideo.youtubeVideoId &&
    activeVideo.youtubeVideoId !== 'YOUR_YOUTUBE_VIDEO_ID' &&
    activeVideo.youtubeVideoId.trim().length >= 6;

  const handleToggle = async (action: 'like' | 'bookmark') => {
    if (!user) {
      setAuthPromptMessage(true);
      return;
    }
    setAuthPromptMessage(false);
    await toggleRewardBookmark(user.uid, currentItem, action, currentSaved);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/45 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-modal-title"
    >
      <div
        className="animate-gentle-appear relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] shadow-xl p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <p className="text-xs font-medium text-[#3A543D]">
                {focusSupportOnly ? 'Support Sunbeam' : 'Wholesome Reward Unlocked'}
              </p>
              {!focusSupportOnly && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] border border-[#C6D8C8] text-[11px] font-semibold text-[#3A543D]">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  <span>{formatFreshTodayBadge(todayKey)}</span>
                </span>
              )}
            </div>
            <h2 id="reward-modal-title" className="text-2xl sm:text-3xl font-semibold text-[#2D2622]">
              {focusSupportOnly
                ? 'Keep this cozy corner warm & ad-free'
                : 'A little treat for taking a breath'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {!focusSupportOnly && (
          <>
            {/* Reward Switcher + Like/Bookmark Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F2ECE1]"
                role="tablist"
                aria-label="Choose reward view"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'video'}
                  onClick={() => setActiveTab('video')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'video'
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  Animal Video
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'recipe'}
                  onClick={() => setActiveTab('recipe')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'recipe'
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  Cozy Recipes
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'quote'}
                  onClick={() => setActiveTab('quote')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'quote'
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  Uplifting Quotes
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggle('like')}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isLiked
                      ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                      : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} aria-hidden="true" />
                  <span>{isLiked ? 'Liked' : 'Like'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggle('bookmark')}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isBookmarked
                      ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                      : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isBookmarked ? 'Saved' : 'Bookmark'}</span>
                </button>

                {onOpenShareCard && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenShareCard(`Unlocked ${currentItem.title}`);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Share My Card</span>
                  </button>
                )}

                {onVisitMySpace && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onVisitMySpace();
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PawPrint className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>My Space</span>
                  </button>
                )}
              </div>
            </div>

            {authPromptMessage && !user && (
              <div className="mb-5 rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#2D2622]">
                  Sign in with Google to save liked and bookmarked treats to your personal page.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2 rounded-lg bg-[#3A543D] text-[#FFFDF9] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign in
                </button>
              </div>
            )}

            {/* Reward Body */}
            {activeTab === 'video' && (
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 mb-7">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs">
                  <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVideoIdx((prev) => (prev - 1 + VIDEO_REWARDS.length) % VIDEO_REWARDS.length);
                        setVideoImgError(false);
                      }}
                      aria-label="Previous video clip"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <select
                      aria-label="Choose curated animal video"
                      value={selectedVideoIdx}
                      onChange={(e) => {
                        setSelectedVideoIdx(Number(e.target.value));
                        setVideoImgError(false);
                      }}
                      className="flex-1 min-w-0 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#2D2622] cursor-pointer"
                    >
                      {VIDEO_REWARDS.map((v, idx) => (
                        <option key={v.id} value={idx}>
                          {idx === dailyVideoIdx ? `★ Today’s Pick: ${v.title}` : `${idx + 1}. ${v.title}`}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVideoIdx((prev) => (prev + 1) % VIDEO_REWARDS.length);
                        setVideoImgError(false);
                      }}
                      aria-label="Next video clip"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {selectedVideoIdx !== dailyVideoIdx && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVideoIdx(dailyVideoIdx);
                        setVideoImgError(false);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#E3ECE4] text-[#3A543D] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Today’s Pick
                    </button>
                  )}
                </div>

                <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#E3ECE4] mb-4">
                  {hasRealYoutubeId ? (
                    <iframe
                      className="w-full h-full"
                      src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeVideoId}`}
                      title={activeVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <>
                      {!videoImgError ? (
                        <img
                          src={activeVideo.imageUrl}
                          alt={activeVideo.title}
                          referrerPolicy="no-referrer"
                          onError={() => setVideoImgError(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-[#E3ECE4] text-[#3A543D] p-6 text-center">
                          <Heart className="w-8 h-8 mb-2" aria-hidden="true" />
                          <p className="font-display text-lg font-semibold">{activeVideo.title}</p>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#2D2622]/75 via-[#2D2622]/20 to-transparent flex items-end justify-between p-4 gap-4">
                        <div className="text-[#FFFDF9]">
                          <p className="text-xs opacity-90">{activeVideo.subtitle}</p>
                          <p className="font-display text-lg font-semibold">{activeVideo.title}</p>
                        </div>
                        {activeVideo.watchUrl && (
                          <a
                            href={activeVideo.watchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFFDF9] text-[#2D2622] text-xs font-semibold hover:bg-[#FAF7F2] transition-colors whitespace-nowrap shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Watch Clip</span>
                          </a>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[#6B5E55] leading-relaxed flex-1">{activeVideo.caption}</p>
                  {activeVideo.watchUrl && hasRealYoutubeId && (
                    <a
                      href={activeVideo.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] text-xs font-medium text-[#3A543D] hover:bg-[#F2ECE1] whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open on YouTube</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'recipe' && (
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 sm:p-6 mb-7">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs">
                  <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRecipeIdx((prev) => (prev - 1 + RECIPE_REWARDS.length) % RECIPE_REWARDS.length);
                        setRecipeImgError(false);
                      }}
                      aria-label="Previous recipe"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <select
                      aria-label="Choose curated cozy recipe"
                      value={selectedRecipeIdx}
                      onChange={(e) => {
                        setSelectedRecipeIdx(Number(e.target.value));
                        setRecipeImgError(false);
                      }}
                      className="flex-1 min-w-0 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#2D2622] cursor-pointer"
                    >
                      {RECIPE_REWARDS.map((r, idx) => (
                        <option key={r.id} value={idx}>
                          {idx === dailyRecipeIdx ? `★ Today’s Pick: ${r.title}` : `${idx + 1}. ${r.title}`}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRecipeIdx((prev) => (prev + 1) % RECIPE_REWARDS.length);
                        setRecipeImgError(false);
                      }}
                      aria-label="Next recipe"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {selectedRecipeIdx !== dailyRecipeIdx && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRecipeIdx(dailyRecipeIdx);
                        setRecipeImgError(false);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#E3ECE4] text-[#3A543D] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Today’s Pick
                    </button>
                  )}
                </div>

                <div className="grid sm:grid-cols-[180px_1fr] gap-5 items-start mb-5">
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F2ECE1]">
                    {!recipeImgError ? (
                      <img
                        src={activeRecipe.imageUrl}
                        alt={activeRecipe.title}
                        referrerPolicy="no-referrer"
                        onError={() => setRecipeImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#F2ECE1] text-[#6B5E55] text-xs p-3 text-center">
                        {activeRecipe.title}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-[#6B5E55] mb-1">
                      {activeRecipe.subtitle} · {activeRecipe.prepTime} · {activeRecipe.servings}
                    </p>
                    <h3 className="text-xl font-semibold text-[#2D2622] mb-3">{activeRecipe.title}</h3>
                    <ul className="space-y-1 text-sm text-[#2D2622]">
                      {activeRecipe.ingredients.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="text-[#AC5338]" aria-hidden="true">
                            •
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="border-t border-[#EAE2D7] pt-4">
                  <p className="text-xs font-semibold text-[#3A543D] mb-2">Simple steps</p>
                  <ol className="space-y-2 text-sm text-[#6B5E55] leading-relaxed">
                    {activeRecipe.steps.map((step, i) => (
                      <li key={step} className="flex gap-2.5">
                        <span className="font-semibold text-[#2D2622] tabular-nums">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}

            {activeTab === 'quote' && (
              <div className="rounded-2xl bg-[#E3ECE4] border border-[#C6D8C8] p-6 sm:p-8 mb-7">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs">
                  <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedQuoteIdx((prev) => (prev - 1 + QUOTE_REWARDS.length) % QUOTE_REWARDS.length)
                      }
                      aria-label="Previous quote"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#C6D8C8] bg-[#FFFDF9] hover:bg-[#FAF7F2] text-[#2D2622] cursor-pointer shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <select
                      aria-label="Choose uplifting quote"
                      value={selectedQuoteIdx}
                      onChange={(e) => setSelectedQuoteIdx(Number(e.target.value))}
                      className="flex-1 min-w-0 rounded-lg border border-[#C6D8C8] bg-[#FFFDF9] px-2.5 py-1.5 text-xs font-medium text-[#2D2622] cursor-pointer"
                    >
                      {QUOTE_REWARDS.map((q, idx) => (
                        <option key={q.id} value={idx}>
                          {idx === dailyQuoteIdx ? `★ Today’s Pick: ${q.title}` : `${idx + 1}. ${q.title}`}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedQuoteIdx((prev) => (prev + 1) % QUOTE_REWARDS.length)
                      }
                      aria-label="Next quote"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#C6D8C8] bg-[#FFFDF9] hover:bg-[#FAF7F2] text-[#2D2622] cursor-pointer shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {selectedQuoteIdx !== dailyQuoteIdx && (
                    <button
                      type="button"
                      onClick={() => setSelectedQuoteIdx(dailyQuoteIdx)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#3A543D] text-[#FFFDF9] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Today’s Pick
                    </button>
                  )}
                </div>

                <p className="font-display text-2xl text-[#2D2622] leading-snug mb-3 text-balance">
                  “{activeQuote.quote}”
                </p>
                <p className="text-xs font-semibold text-[#3A543D] mb-5">— {activeQuote.author}</p>
                <p className="text-sm text-[#2D2622] leading-relaxed border-t border-[#C6D8C8] pt-4">
                  {activeQuote.reflection}
                </p>
              </div>
            )}
          </>
        )}

        {/* Dual-Option Tip Bar */}
        <div className={focusSupportOnly ? '' : 'border-t border-[#E4DACE] pt-6'}>
          <p className="text-sm font-semibold text-[#2D2622] mb-1">
            Pay it forward, only if you’d like
          </p>
          <p className="text-xs sm:text-sm text-[#6B5E55] leading-relaxed mb-4">
            {SUPPORT_CONFIG.tipMessage}
          </p>
          <SupportTipBar compact />
        </div>
      </div>
    </div>
  );
}
