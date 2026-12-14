import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Copy, Heart, Loader2, Sparkles, StickyNote, X } from 'lucide-react';
import { GuestbookColorTheme, buildSunbeamShareUrl } from '../data/content';
import {
  CozyCornerRoom,
  RoomGuestbookNote,
  SanctuaryStudioState,
  SharedCozyRoom,
  fetchSharedCozyRoom,
  petSharedRoomCompanion,
  postRoomGuestbookNote,
  subscribeRoomGuestbook,
} from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';
import {
  COZY_ROOM_H,
  COZY_ROOM_W,
  DEFAULT_ROOM_STARTER_ITEMS,
  createWeatherDrops,
  drawCozyRoomScene,
} from '../utils/cozyRoomCanvas';
import { ProceduralAnimalSvg } from './ProceduralAnimals';

interface CozyRoomVisitModalProps {
  roomOwnerUid: string | null;
  currentUser: User | null;
  currentUserName: string;
  localRoomFallback: CozyCornerRoom | null;
  localStudioFallback: SanctuaryStudioState;
  onSignIn: () => void;
  onClose: () => void;
}

interface FloatingHeart {
  id: number;
  xOffset: number;
}

const STICKY_COLORS: { id: GuestbookColorTheme; label: string; bg: string; border: string }[] = [
  { id: 'cream', label: 'Cream', bg: '#FFFDF9', border: '#DFD5C6' },
  { id: 'butter', label: 'Butter', bg: '#FBF2DC', border: '#E5D39E' },
  { id: 'sage', label: 'Sage', bg: '#E3ECE4', border: '#A7C3AA' },
  { id: 'terracotta', label: 'Peach', bg: '#F7E8E2', border: '#DFB2A3' },
];

function playPetChime() {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.05, now + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + idx * 0.06 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.4);
    });
    window.setTimeout(() => void ctx.close(), 700);
  } catch {
    // Ignore audio context restriction
  }
}

export function CozyRoomVisitModal({
  roomOwnerUid,
  currentUser,
  currentUserName,
  localRoomFallback,
  localStudioFallback,
  onSignIn,
  onClose,
}: CozyRoomVisitModalProps) {
  const [loading, setLoading] = useState(false);
  const [remoteRoom, setRemoteRoom] = useState<SharedCozyRoom | null>(null);
  const [missingRoom, setMissingRoom] = useState(false);
  const [guestbookNotes, setGuestbookNotes] = useState<RoomGuestbookNote[]>([]);
  const [localPreviewNotes, setLocalPreviewNotes] = useState<RoomGuestbookNote[]>([]);

  const [petCountBoost, setPetCountBoost] = useState(0);
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const [petMessage, setPetMessage] = useState<string | null>(null);

  const [noteMessage, setNoteMessage] = useState('');
  const [noteColor, setNoteColor] = useState<GuestbookColorTheme>('butter');
  const [postingNote, setPostingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isLocalPreview =
    roomOwnerUid === 'local_preview' ||
    (Boolean(currentUser?.uid) && roomOwnerUid === currentUser?.uid && !remoteRoom);

  useEffect(() => {
    if (!roomOwnerUid) return;
    setMissingRoom(false);
    setRemoteRoom(null);
    setPetCountBoost(0);
    setPetMessage(null);
    setNoteError(null);

    if (roomOwnerUid === 'local_preview') {
      return;
    }

    let cancelled = false;
    setLoading(true);
    void fetchSharedCozyRoom(roomOwnerUid)
      .then((found) => {
        if (cancelled) return;
        if (found) {
          setRemoteRoom(found);
        } else if (roomOwnerUid !== currentUser?.uid) {
          setMissingRoom(true);
        }
      })
      .catch(() => {
        if (!cancelled && roomOwnerUid !== currentUser?.uid) {
          setMissingRoom(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const unsubNotes = subscribeRoomGuestbook(roomOwnerUid, setGuestbookNotes);
    return () => {
      cancelled = true;
      unsubNotes();
    };
  }, [roomOwnerUid, currentUser?.uid]);

  const activeRoom: SharedCozyRoom | null = useMemo(() => {
    if (!roomOwnerUid) return null;
    if (remoteRoom) {
      return {
        ...remoteRoom,
        petsCount: remoteRoom.petsCount + petCountBoost,
      };
    }
    if (isLocalPreview) {
      return {
        ownerUid: currentUser?.uid ?? 'guest',
        ownerName: currentUserName || 'Cozy Host',
        weather: localRoomFallback?.weather ?? 'rainy',
        items:
          localRoomFallback?.items && localRoomFallback.items.length > 0
            ? localRoomFallback.items
            : DEFAULT_ROOM_STARTER_ITEMS,
        petSpecies: localStudioFallback.species,
        petName: localStudioFallback.petName,
        petPrimaryColor: localStudioFallback.primaryColor,
        petSecondaryColor: localStudioFallback.secondaryColor,
        petPattern: localStudioFallback.pattern,
        petAccessory: localStudioFallback.accessory,
        petsCount: petCountBoost,
      };
    }
    return null;
  }, [
    roomOwnerUid,
    remoteRoom,
    isLocalPreview,
    currentUser?.uid,
    currentUserName,
    localRoomFallback,
    localStudioFallback,
    petCountBoost,
  ]);

  useEffect(() => {
    if (!activeRoom) return;
    let rafId = 0;
    const drops = createWeatherDrops(40);
    const activeTheme = activeRoom.theme ?? localRoomFallback?.theme ?? 'attic_loft';

    const render = (now: number) => {
      if (typeof document === 'undefined' || !document.hidden) {
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            drawCozyRoomScene(
              ctx,
              activeRoom.weather,
              activeRoom.items,
              drops,
              now,
              null,
              activeTheme,
            );
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [activeRoom, localRoomFallback?.theme]);

  if (!roomOwnerUid) return null;

  const handlePetCompanion = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!activeRoom) return;
    const rect = e.currentTarget.getBoundingClientRect();
    playPetChime();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
    const id = Date.now() + Math.random();
    setHearts((prev) => [...prev.slice(-6), { id, xOffset: (Math.random() - 0.5) * 44 }]);
    window.setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id !== id));
    }, 950);

    setPetCountBoost((c) => c + 1);
    setPetMessage(`${activeRoom.petName} wags happily at your gentle pat!`);

    if (remoteRoom && currentUser?.emailVerified) {
      try {
        await petSharedRoomCompanion(remoteRoom.ownerUid);
      } catch {
        // Optimistic UI already updated
      }
    }
  };

  const handleSubmitNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    setNoteError(null);
    const trimmed = noteMessage.trim();
    if (trimmed.length < 2) {
      setNoteError('Write a cozy note of at least 2 characters.');
      return;
    }

    if (!remoteRoom || !currentUser) {
      const previewNote: RoomGuestbookNote = {
        id: `preview_${Date.now()}`,
        ownerUid: activeRoom.ownerUid,
        authorId: currentUser?.uid ?? 'guest',
        authorName: currentUserName || 'Visiting Friend',
        colorTheme: noteColor,
        message: trimmed.slice(0, 180),
        status: 'active',
        createdAtMs: Date.now(),
      };
      setLocalPreviewNotes((prev) => [previewNote, ...prev].slice(0, 20));
      setNoteMessage('');
      return;
    }

    setPostingNote(true);
    try {
      await postRoomGuestbookNote({
        ownerUid: remoteRoom.ownerUid,
        authorId: currentUser.uid,
        authorName: currentUserName || currentUser.displayName || 'Sunbeam Friend',
        colorTheme: noteColor,
        message: trimmed,
      });
      setNoteMessage('');
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Unable to post sticky note right now.');
    } finally {
      setPostingNote(false);
    }
  };

  const shareableUrl = buildSunbeamShareUrl(
    `/?room=${roomOwnerUid === 'local_preview' ? currentUser?.uid ?? 'guest' : roomOwnerUid}`,
  );

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareableUrl);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      // Clipboard optional
    }
  };

  const visibleNotes = [...localPreviewNotes, ...guestbookNotes];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Visit Cozy Room"
    >
      <div className="relative w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#FAF7F2] border border-[#DFD5C6] shadow-2xl p-4 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#3A543D] mb-1">
              Cozy Room Visit &amp; Wall Guestbook
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622]">
              {activeRoom ? `${activeRoom.ownerName}’s Cozy Corner` : 'Stepping inside...'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeRoom && (
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copiedLink ? 'Link Copied!' : 'Copy Room Link'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Cozy Room visit"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {loading && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#6B5E55]">
            <Loader2 className="w-6 h-6 animate-spin text-[#3A543D]" aria-hidden="true" />
            <span>Opening your friend’s cozy door...</span>
          </div>
        )}

        {!loading && missingRoom && (
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-8 text-center space-y-3">
            <p className="font-display text-xl font-semibold text-[#2D2622]">
              This Cozy Room hasn’t been published yet
            </p>
            <p className="text-sm text-[#6B5E55] max-w-md mx-auto">
              Ask your friend to save their Cozy Corner in Playground &amp; Radio, or step into the
              main Sunbeam Sanctuary to build your own!
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
            >
              Explore Sunbeam
            </button>
          </div>
        )}

        {!loading && activeRoom && (
          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-5 items-start">
            {/* Left: Interactive Room Scene + Custom Sanctuary Animal */}
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden border border-[#DFD5C6] bg-[#FAF7F2]">
                <canvas
                  ref={canvasRef}
                  width={COZY_ROOM_W}
                  height={COZY_ROOM_H}
                  className="w-full h-auto block touch-none select-none"
                />

                {/* Custom Sanctuary Companion Overlay on the Woven Rug */}
                <button
                  type="button"
                  onClick={(e) => void handlePetCompanion(e)}
                  aria-label={`Pet ${activeRoom.petName}`}
                  className="group absolute bottom-[6%] left-1/2 -translate-x-1/2 w-[124px] sm:w-[152px] cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                >
                  {hearts.map((h) => (
                    <span
                      key={h.id}
                      style={{ transform: `translateX(${h.xOffset}px)` }}
                      className="pointer-events-none absolute -top-4 left-1/2 animate-bounce text-[#AC5338]"
                    >
                      <Heart className="w-5 h-5 fill-[#E58A9C]" aria-hidden="true" />
                    </span>
                  ))}
                  <svg viewBox="0 0 210 210" className="w-full h-auto drop-shadow-sm">
                    <ProceduralAnimalSvg
                      species={activeRoom.petSpecies}
                      primaryColor={activeRoom.petPrimaryColor}
                      secondaryColor={activeRoom.petSecondaryColor}
                      pattern={activeRoom.petPattern}
                      accessory={activeRoom.petAccessory}
                      mood="happy"
                    />
                  </svg>
                </button>
              </div>

              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#2D2622]">
                    {activeRoom.petName} · Custom Sanctuary Companion
                  </p>
                  <p className="text-xs text-[#6B5E55]">
                    {petMessage ||
                      `Received ${activeRoom.petsCount} gentle ${
                        activeRoom.petsCount === 1 ? 'pet' : 'pets'
                      } from visiting friends`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => void handlePetCompanion(e)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Pet {activeRoom.petName}</span>
                </button>
              </div>
            </div>

            {/* Right: Corkboard Sticky-Note Guestbook */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#2D2622] inline-flex items-center gap-1.5">
                  <StickyNote className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                  <span>Wall Sticky-Note Guestbook</span>
                </h3>
                <span className="text-xs text-[#6B5E55] tabular-nums">
                  {visibleNotes.length} {visibleNotes.length === 1 ? 'note' : 'notes'}
                </span>
              </div>

              {/* Sticky note form */}
              <form onSubmit={handleSubmitNote} className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#6B5E55] mr-1">Paper:</span>
                  {STICKY_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setNoteColor(c.id)}
                      aria-label={`${c.label} sticky note`}
                      style={{ backgroundColor: c.bg, borderColor: c.border }}
                      className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                        noteColor === c.id ? 'ring-2 ring-[#3A543D] ring-offset-1' : ''
                      }`}
                    />
                  ))}
                </div>

                <textarea
                  rows={2}
                  maxLength={180}
                  value={noteMessage}
                  onChange={(e) => setNoteMessage(e.target.value)}
                  placeholder={`Leave a warm sticky note on ${activeRoom.ownerName}'s wall...`}
                  className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3 py-2 text-xs sm:text-sm text-[#2D2622] placeholder:text-[#8A7D73] focus:outline-none focus:border-[#3A543D]"
                />

                {noteError && <p className="text-xs text-[#AC5338]">{noteError}</p>}

                <div className="flex items-center justify-between gap-2">
                  {!currentUser && remoteRoom ? (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="text-xs font-semibold text-[#AC5338] hover:underline cursor-pointer"
                    >
                      Sign in with Google to pin permanently
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#6B5E55]">
                      Kind words moderated automatically
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={postingNote}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{postingNote ? 'Pinning...' : 'Pin Sticky Note'}</span>
                  </button>
                </div>
              </form>

              {/* Pinned Wall Notes */}
              <div className="max-h-[260px] overflow-y-auto space-y-2.5 pr-1">
                {visibleNotes.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#DFD5C6] bg-[#FAF7F2] p-4 text-center text-xs text-[#6B5E55]">
                    No wall notes yet—be the first friend to stick a warm note here!
                  </div>
                ) : (
                  visibleNotes.map((n, idx) => {
                    const theme =
                      STICKY_COLORS.find((c) => c.id === n.colorTheme) ?? STICKY_COLORS[0];
                    return (
                      <div
                        key={n.id}
                        style={{
                          backgroundColor: theme.bg,
                          borderColor: theme.border,
                          transform: idx % 2 === 0 ? 'rotate(-0.6deg)' : 'rotate(0.6deg)',
                        }}
                        className="rounded-xl border p-3 shadow-xs"
                      >
                        <p className="text-xs sm:text-sm text-[#2D2622] leading-snug mb-1.5">
                          “{n.message}”
                        </p>
                        <p className="text-[11px] font-semibold text-[#6B5E55]">
                          — {n.authorName}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
