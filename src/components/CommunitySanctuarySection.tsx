import { FormEvent, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import {
  Coffee,
  Flag,
  Heart,
  RefreshCw,
  Send,
  Sun,
  Trash2,
  Waves,
} from 'lucide-react';
import { getDailyPrompt } from '../data/content';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  GratitudeNote,
  KindnessBottle,
  NoteColorTheme,
  UserBookmark,
  UserProfile,
  castKindnessBottle,
  deleteGratitudeNote,
  fetchRandomShoreBottle,
  heartAndSaveBottle,
  postGratitudeNote,
  reactToGratitudeNote,
  reportBottle,
  reportGratitudeNote,
} from '../services/sunbeamStore';
import { emitJoyPulse } from '../utils/joyPulseBus';
import { containsInappropriateLanguage } from '../utils/moderation';

interface CommunitySanctuarySectionProps {
  user: User | null;
  profile: UserProfile | null;
  bookmarks: UserBookmark[];
  onSignIn: () => void;
  onBottleSent?: () => void;
  signingIn: boolean;
}

export function CommunitySanctuarySection({
  user,
  profile,
  bookmarks,
  onSignIn,
  onBottleSent,
  signingIn,
}: CommunitySanctuarySectionProps) {
  const [activeTab, setActiveTab] = useState<'bottles' | 'wall'>('bottles');

  // Kindness Bottles state
  const [bottleText, setBottleText] = useState('');
  const [bottleError, setBottleError] = useState<string | null>(null);
  const [casting, setCasting] = useState(false);
  const [shoreBottle, setShoreBottle] = useState<KindnessBottle | null>(null);
  const [shoreLoading, setShoreLoading] = useState(false);
  const [bottleFeedback, setBottleFeedback] = useState<string | null>(null);

  // Daily Gratitude Wall state
  const [notes, setNotes] = useState<GratitudeNote[]>([]);
  const [noteText, setNoteText] = useState('');
  const [noteTheme, setNoteTheme] = useState<NoteColorTheme>('cream');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [postingNote, setPostingNote] = useState(false);
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});

  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;
  const dailyPrompt = getDailyPrompt();

  // Load initial shore bottle when authenticated
  useEffect(() => {
    if (!uid || !emailVerified) {
      setShoreBottle(null);
      return;
    }
    let cancelled = false;
    void fetchRandomShoreBottle(uid).then((bottle) => {
      if (!cancelled) setShoreBottle(bottle);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, emailVerified]);

  // Live subscription to active Gratitude Wall notes
  useEffect(() => {
    if (!uid || !emailVerified) {
      setNotes([]);
      return;
    }

    const q = query(
      collection(db, 'gratitudeNotes'),
      where('status', '==', 'active'),
      orderBy('createdAt', 'desc'),
      limit(36),
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setNotes(snap.docs.map((d) => d.data() as GratitudeNote));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'gratitudeNotes');
      },
    );

    return unsubscribe;
  }, [uid, emailVerified]);

  const handleCastBottle = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || casting) return;

    const trimmed = bottleText.trim();
    if (trimmed.length < 2) {
      setBottleError('Write at least a few warm words before casting your bottle.');
      return;
    }
    if (containsInappropriateLanguage(trimmed)) {
      setBottleError('Please keep Kindness Bottles warm, gentle, and free of harsh language.');
      return;
    }

    setBottleError(null);
    setBottleFeedback(null);
    setCasting(true);
    try {
      const washed = await castKindnessBottle(
        user,
        profile?.displayName || user.displayName || 'Kind Stranger',
        trimmed,
      );
      setBottleText('');
      emitJoyPulse('bottle', 'Cast a Kindness Bottle to sea');
      onBottleSent?.();
      window.setTimeout(() => {
        setCasting(false);
        if (washed) {
          setShoreBottle(washed);
          setBottleFeedback('Your bottle drifted out to sea, and a note washed ashore for you!');
        }
      }, 1150);
    } catch (err) {
      setBottleError(
        err instanceof Error ? err.message : 'Unable to send bottle right now.',
      );
      setCasting(false);
    }
  };

  const handlePickShoreBottle = async () => {
    if (!user || shoreLoading) return;
    setShoreLoading(true);
    setBottleFeedback(null);
    try {
      const next = await fetchRandomShoreBottle(user.uid);
      setShoreBottle(next);
    } finally {
      setShoreLoading(false);
    }
  };

  const handleHeartBottle = async () => {
    if (!user || !shoreBottle) return;
    const existing = bookmarks.find((b) => b.itemId === shoreBottle.id.slice(0, 64));
    await heartAndSaveBottle(user.uid, shoreBottle, existing);
    setShoreBottle((prev) =>
      prev ? { ...prev, heartsCount: prev.heartsCount + 1 } : prev,
    );
    setBottleFeedback('Saved to your My Space bookmarks!');
  };

  const handleReportBottle = async () => {
    if (!shoreBottle) return;
    await reportBottle(shoreBottle);
    setBottleFeedback('Thank you—this bottle has been flagged for review.');
    await handlePickShoreBottle();
  };

  const handlePostNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || postingNote) return;

    const trimmed = noteText.trim();
    if (trimmed.length < 2) {
      setNoteError('Write a short gratitude reply first.');
      return;
    }
    if (containsInappropriateLanguage(trimmed)) {
      setNoteError('Please keep the Gratitude Wall kind and welcoming.');
      return;
    }

    setNoteError(null);
    setPostingNote(true);
    try {
      await postGratitudeNote(
        user,
        profile?.displayName || user.displayName || 'Sunbeam Friend',
        trimmed,
        noteTheme,
      );
      setNoteText('');
      emitJoyPulse('ritual', 'Pinned a note to the Daily Gratitude Wall');
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Unable to pin note right now.');
    } finally {
      setPostingNote(false);
    }
  };

  const handleReportNote = async (note: GratitudeNote) => {
    if (reportedIds[note.id]) return;
    setReportedIds((prev) => ({ ...prev, [note.id]: true }));
    await reportGratitudeNote(note);
  };

  if (!user) {
    return (
      <section id="community" className="border-t border-[#E5DDD0] bg-[#F4EFE6]/70 py-16 lg:py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <p className="text-xs font-medium text-[#3A543D] mb-2">
                Moderated Kindness Community
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] mb-3 text-balance">
                Cast a Kindness Bottle or join the Daily Gratitude Wall
              </h2>
              <p className="text-sm sm:text-base text-[#6B5E55] leading-relaxed">
                Sign in with Google to send an uplifting message in a bottle across the digital sea,
                receive a note from a fellow visitor, and pin sticky notes to today’s gratitude
                prompt.
              </p>
            </div>

            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-60 text-[#FFFDF9] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Waves className="w-4 h-4" aria-hidden="true" />
              <span>{signingIn ? 'Signing in...' : 'Sign in to participate'}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const savedShoreBottle = shoreBottle
    ? bookmarks.some((b) => b.itemId === shoreBottle.id.slice(0, 64))
    : false;

  return (
    <section id="community" className="border-t border-[#E5DDD0] bg-[#F4EFE6]/70 py-16 lg:py-20">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#3A543D] mb-1.5">
              Safe &amp; Curated Community
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
              Kindness Bottles &amp; Gratitude Wall
            </h2>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#E9E1D4]"
            role="tablist"
            aria-label="Community spaces"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bottles'}
              onClick={() => setActiveTab('bottles')}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'bottles'
                  ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                  : 'text-[#6B5E55] hover:text-[#2D2622]'
              }`}
            >
              Message in a Bottle
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'wall'}
              onClick={() => setActiveTab('wall')}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'wall'
                  ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                  : 'text-[#6B5E55] hover:text-[#2D2622]'
              }`}
            >
              Daily Gratitude Wall
            </button>
          </div>
        </div>

        {/* Tab 1: Kindness Bottles */}
        {activeTab === 'bottles' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Cast a Bottle */}
            <form
              onSubmit={handleCastBottle}
              className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8 flex flex-col justify-between"
            >
              <div>
                <p className="text-xs text-[#6B5E55] mb-1">
                  Filtered &amp; gentle · {bottleText.length}/200 characters
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] mb-2">
                  Cast a kindness bottle
                </h3>
                <p className="text-sm text-[#6B5E55] mb-5 leading-relaxed">
                  Write a short uplifting note for a stranger. The moment yours drifts out, another
                  visitor’s bottle washes ashore for you.
                </p>

                {/* Animated Digital Ocean */}
                <div className="relative h-24 rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] overflow-hidden mb-5 flex items-center px-5">
                  <svg
                    viewBox="0 0 400 80"
                    className="absolute inset-x-0 bottom-0 w-full h-14 text-[#7D9B82]/35"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0,40 Q50,15 100,40 T200,40 T300,40 T400,40 L400,80 L0,80 Z"
                      fill="currentColor"
                    />
                  </svg>

                  {casting ? (
                    <div className="animate-bottle-cast inline-flex items-center gap-2 rounded-xl bg-[#FFFDF9] border border-[#7D9B82] px-3.5 py-2 text-xs font-medium text-[#3A543D] z-10">
                      <Waves className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Drifting out to sea...</span>
                    </div>
                  ) : (
                    <p className="text-xs text-[#3A543D] font-medium z-10">
                      Calm waters ready for your note
                    </p>
                  )}
                </div>

                <textarea
                  rows={3}
                  maxLength={200}
                  value={bottleText}
                  onChange={(e) => {
                    setBottleText(e.target.value);
                    if (bottleError) setBottleError(null);
                  }}
                  placeholder="e.g., Whatever you are carrying today, you do not have to solve it all before sunset."
                  aria-label="Kindness bottle message"
                  className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-4 py-3 text-sm text-[#2D2622] placeholder:text-[#9A8E84] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                />

                {bottleError && (
                  <p className="mt-2 text-xs text-[#AC5338] font-medium">{bottleError}</p>
                )}
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  disabled={casting || !bottleText.trim()}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{casting ? 'Casting...' : 'Cast into the ocean'}</span>
                </button>
              </div>
            </form>

            {/* Washed Ashore Bottle */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <p className="text-xs font-medium text-[#3A543D]">Washed Ashore</p>
                  <button
                    type="button"
                    onClick={handlePickShoreBottle}
                    disabled={shoreLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5E55] hover:text-[#2D2622] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{shoreLoading ? 'Searching shore...' : 'Find another bottle'}</span>
                  </button>
                </div>

                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] mb-5">
                  A message waiting on the sand
                </h3>

                {shoreBottle ? (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-6 mb-5">
                    <p className="font-display text-xl text-[#2D2622] leading-relaxed mb-4 text-balance">
                      “{shoreBottle.message}”
                    </p>
                    <p className="text-xs text-[#6B5E55] tabular-nums">
                      From {shoreBottle.authorName} · {shoreBottle.heartsCount} hearts
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-8 text-center mb-5">
                    <p className="text-sm text-[#6B5E55]">
                      No bottles on the shore yet—cast the first uplifting message to start the wave!
                    </p>
                  </div>
                )}

                {bottleFeedback && (
                  <p className="text-xs font-medium text-[#3A543D] mb-3" aria-live="polite">
                    {bottleFeedback}
                  </p>
                )}
              </div>

              {shoreBottle && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE2D7]">
                  <button
                    type="button"
                    onClick={handleHeartBottle}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      savedShoreBottle
                        ? 'bg-[#F7E8E2] border border-[#D9A797] text-[#AC5338]'
                        : 'bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${savedShoreBottle ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      {savedShoreBottle ? 'Saved to My Space' : 'Heart & save to My Space'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReportBottle}
                    className="inline-flex items-center gap-1.5 text-xs text-[#6B5E55] hover:text-[#AC5338] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Report</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Daily Gratitude Wall */}
        {activeTab === 'wall' && (
          <div>
            {/* Prompt & Sticky Note Composer */}
            <form
              onSubmit={handlePostNote}
              className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8 mb-8"
            >
              <p className="text-xs font-medium text-[#3A543D] mb-1">Today’s Gratitude Prompt</p>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] mb-5 text-balance">
                {dailyPrompt}
              </h3>

              <div className="flex flex-col sm:flex-row gap-3 mb-4">
                <input
                  type="text"
                  maxLength={220}
                  value={noteText}
                  onChange={(e) => {
                    setNoteText(e.target.value);
                    if (noteError) setNoteError(null);
                  }}
                  placeholder="Pin a warm sticky note to today’s wall..."
                  aria-label="Gratitude wall sticky note"
                  className="flex-1 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-4 py-3 text-sm text-[#2D2622] placeholder:text-[#9A8E84] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                />
                <button
                  type="submit"
                  disabled={postingNote || !noteText.trim()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{postingNote ? 'Pinning...' : 'Pin sticky note'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#6B5E55]">
                  <span>Paper shade:</span>
                  {(['cream', 'sage', 'terracotta'] as const).map((shade) => (
                    <button
                      key={shade}
                      type="button"
                      onClick={() => setNoteTheme(shade)}
                      className={`px-3 py-1 rounded-lg border capitalize cursor-pointer ${
                        noteTheme === shade
                          ? 'border-[#2D2622] font-semibold text-[#2D2622]'
                          : 'border-[#E4DACE] text-[#6B5E55]'
                      } ${
                        shade === 'cream'
                          ? 'bg-[#FFFDF9]'
                          : shade === 'sage'
                            ? 'bg-[#E3ECE4]'
                            : 'bg-[#F7E8E2]'
                      }`}
                    >
                      {shade}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-[#6B5E55] tabular-nums">{noteText.length}/220</span>
              </div>

              {noteError && <p className="mt-2 text-xs text-[#AC5338] font-medium">{noteError}</p>}
            </form>

            {/* Sticky Notes Grid */}
            {notes.length === 0 ? (
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-10 text-center">
                <p className="text-sm text-[#6B5E55]">
                  The Gratitude Wall is ready for today’s first sticky note!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[...notes]
                  .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
                  .map((note) => {
                  const bgClass =
                    note.colorTheme === 'sage'
                      ? 'bg-[#E3ECE4] border-[#C6D8C8]'
                      : note.colorTheme === 'terracotta'
                        ? 'bg-[#F7E8E2] border-[#E4C2B7]'
                        : 'bg-[#FFFDF9] border-[#E4DACE]';
                  const isOwn = note.authorId === user.uid;

                  return (
                    <div
                      key={note.id}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 ${bgClass}`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <p className="text-xs text-[#6B5E55]">
                            {note.authorName} · {note.dateKey}
                          </p>
                          {note.featured && (
                            <span className="px-2 py-0.5 rounded-md bg-[#FBF2DC] text-[#8F6518] text-[11px] font-semibold">
                              Featured
                            </span>
                          )}
                        </div>
                        <p className="text-sm sm:text-base text-[#2D2622] leading-relaxed break-words">
                          {note.message}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/10">
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <button
                            type="button"
                            onClick={() => reactToGratitudeNote(note.id, 'reactHeart')}
                            aria-label="React with heart"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/75 hover:bg-white text-xs text-[#2D2622] cursor-pointer"
                          >
                            <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                            <span>{note.reactHeart}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => reactToGratitudeNote(note.id, 'reactTea')}
                            aria-label="React with warm tea"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/75 hover:bg-white text-xs text-[#2D2622] cursor-pointer"
                          >
                            <Coffee className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                            <span>{note.reactTea}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => reactToGratitudeNote(note.id, 'reactSun')}
                            aria-label="React with sunshine"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/75 hover:bg-white text-xs text-[#2D2622] cursor-pointer"
                          >
                            <Sun className="w-3.5 h-3.5 text-[#B8862D]" aria-hidden="true" />
                            <span>{note.reactSun}</span>
                          </button>
                        </div>

                        {isOwn ? (
                          <button
                            type="button"
                            onClick={() => deleteGratitudeNote(note.id)}
                            aria-label="Delete your sticky note"
                            className="inline-flex items-center gap-1 text-xs text-[#6B5E55] hover:text-[#AC5338] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={reportedIds[note.id]}
                            onClick={() => handleReportNote(note)}
                            className="inline-flex items-center gap-1 text-xs text-[#6B5E55] hover:text-[#AC5338] disabled:opacity-50 cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{reportedIds[note.id] ? 'Reported' : 'Report'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
