import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ChevronDown,
  ChevronUp,
  CloudRain,
  Coffee,
  Disc3,
  Flag,
  Hand,
  LampDesk,
  LogIn,
  MessageSquare,
  PawPrint,
  Send,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import {
  CAFE_STATUS_BADGES,
  CafeStatusBadge,
  CompanionSpecies,
  SIMULATED_CAFE_REGULARS,
  SanctuaryAccessory,
  SanctuarySpecies,
} from '../data/content';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  CafeGesture,
  CafeGestureKind,
  CafePetSnapshot,
  CafePresence,
  CafeTableEvent,
  CafeTableEventKind,
  CafeTableNote,
  SanctuaryStudioState,
  consumeCafeGesture,
  leaveCafePresence,
  postCafeTableNote,
  reportCafeTableNote,
  sendCafeGesture,
  sendCafeTableEvent,
  subscribeCafeTableNotes,
  upsertCafePresence,
} from '../services/sunbeamStore';
import { playSfx } from '../utils/sfx';
import { ProceduralAnimalSvg } from './ProceduralAnimals';
import { spawnScreenVisitor } from './ScreenVisitorRunner';
import { CompanionIllustration } from './SunbeamCompanionCard';

interface LiveCozyCafeSectionProps {
  user: User | null;
  displayName: string;
  avatarKind: CompanionSpecies;
  studio?: SanctuaryStudioState | null;
  onSignIn: () => void;
  signingIn: boolean;
}

interface FloatingBanner {
  id: string;
  fromName: string;
  text: string;
  emoji: string;
}

const TABLE_NUMBERS = [1, 2, 3, 4, 5, 6] as const;
const TABLE_COOLDOWN_MS = 15000;

function playSoftChime() {
  if (typeof window === 'undefined') return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [523.25, 659.25, 783.99];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.08 + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.8);
    });
    window.setTimeout(() => {
      void ctx.close();
    }, 1100);
  } catch {
    // Ignore audio context restrictions
  }
}

const GESTURE_META: Record<CafeGestureKind, { label: string; emoji: string; actionText: string }> = {
  mug: { label: 'Slide a warm mug ☕', emoji: '☕', actionText: 'slid a warm mug your way' },
  spark: {
    label: 'Send a spark of encouragement ✨',
    emoji: '✨',
    actionText: 'sent a spark of encouragement',
  },
  wave: { label: 'Wave 👋', emoji: '👋', actionText: 'gave you a gentle wave' },
};

const REGULAR_PET_DEFAULTS: Record<CompanionSpecies, { species: SanctuarySpecies; primary: string; secondary: string; accessory: SanctuaryAccessory }> = {
  cat: { species: 'cat', primary: '#E5A163', secondary: '#FFFDF9', accessory: 'scarf' },
  fox: { species: 'fox', primary: '#D97B4F', secondary: '#FAF0E6', accessory: 'glasses' },
  sprout: { species: 'sprout', primary: '#78A87E', secondary: '#E7DAC6', accessory: 'flower_crown' },
};

export function LiveCozyCafeSection({
  user,
  displayName,
  avatarKind,
  studio,
  onSignIn,
  signingIn,
}: LiveCozyCafeSectionProps) {
  const [cafeExpanded, setCafeExpanded] = useState(false);
  const [statusBadge, setStatusBadge] = useState<CafeStatusBadge>('Studying with rain');
  const [seated, setSeated] = useState(false);
  const [activeTable, setActiveTable] = useState<number>(1);
  const [livePresence, setLivePresence] = useState<CafePresence[]>([]);
  const [selectedVisitorId, setSelectedVisitorId] = useState<string>(
    SIMULATED_CAFE_REGULARS[0].visitorId,
  );
  const [floatingBanners, setFloatingBanners] = useState<FloatingBanner[]>([]);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  // Strict 15-second cooldown timer for Shared Table Actions
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number>(0);
  const [cooldownLeftMs, setCooldownLeftMs] = useState<number>(0);

  // Interactive Café Corner Props state
  const [espressoSteamCount, setEspressoSteamCount] = useState(0);
  const [vinylNotesCount, setVinylNotesCount] = useState(0);
  const [rainWindowOn, setRainWindowOn] = useState(true);
  const [lampDimmed, setLampDimmed] = useState(false);

  // Moderated Public Table Note Feed (120 chars max, 20s cooldown, zero private DMs)
  const [tableNotes, setTableNotes] = useState<CafeTableNote[]>([]);
  const [tableNoteDraft, setTableNoteDraft] = useState('');
  const [postingTableNote, setPostingTableNote] = useState(false);
  const [tableNoteError, setTableNoteError] = useState<string | null>(null);
  const [noteCooldownUntil, setNoteCooldownUntil] = useState(0);
  const [noteCooldownLeftSec, setNoteCooldownLeftSec] = useState(0);

  const seenGestureIdsRef = useRef<Set<string>>(new Set());
  const seenTableEventIdsRef = useRef<Set<string>>(new Set());
  const sessionStartedMsRef = useRef<number>(Date.now());

  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;

  const myPetSnapshot: CafePetSnapshot = useMemo(
    () => ({
      petSpecies: studio?.species ?? (avatarKind === 'cat' ? 'cat' : avatarKind === 'fox' ? 'fox' : 'flamingo'),
      petName: studio?.petName ?? 'Pippa',
      petPrimaryColor: studio?.primaryColor ?? '#F08B98',
      petSecondaryColor: studio?.secondaryColor ?? '#FADCE0',
      petAccessory: studio?.accessory ?? 'flower_crown',
    }),
    [studio, avatarKind],
  );

  // Tick 15-second table action cooldown bar smoothly
  useEffect(() => {
    if (cooldownUntilMs <= Date.now()) {
      setCooldownLeftMs(0);
      return;
    }
    const tick = () => {
      const remaining = Math.max(0, cooldownUntilMs - Date.now());
      setCooldownLeftMs(remaining);
    };
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [cooldownUntilMs]);

  const pushBanner = (id: string, fromName: string, text: string, emoji: string) => {
    setFloatingBanners((prev) => [...prev.slice(-2), { id, fromName, text, emoji }]);
    window.setTimeout(() => {
      setFloatingBanners((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  };

  // Subscribe to real Firestore café presence & incoming direct gestures
  useEffect(() => {
    if (!uid || !emailVerified) {
      setLivePresence([]);
      return;
    }

    const presenceQuery = query(
      collection(db, 'cafePresence'),
      where('avatarKind', 'in', ['cat', 'sprout', 'fox']),
      limit(30),
    );
    const unsubPresence = onSnapshot(
      presenceQuery,
      (snap) => {
        const cutoff = Date.now() - 10 * 60 * 1000;
        const active = snap.docs
          .map((d) => d.data() as CafePresence)
          .filter((p) => p.lastSeenMs >= cutoff)
          .sort((a, b) => b.lastSeenMs - a.lastSeenMs);
        setLivePresence(active);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'cafePresence');
      },
    );

    const gestureQuery = query(
      collection(db, 'cafeGestures'),
      where('toUserId', '==', uid),
      limit(10),
    );
    const unsubGestures = onSnapshot(
      gestureQuery,
      (snap) => {
        const sortedGestures = snap.docs
          .map((d) => d.data() as CafeGesture)
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        sortedGestures.forEach((g) => {
          if (!seenGestureIdsRef.current.has(g.id)) {
            seenGestureIdsRef.current.add(g.id);
            playSoftChime();
            pushBanner(g.id, g.fromName, GESTURE_META[g.gesture].actionText, GESTURE_META[g.gesture].emoji);
            void consumeCafeGesture(g.id);
          }
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'cafeGestures');
      },
    );

    return () => {
      unsubPresence();
      unsubGestures();
    };
  }, [uid, emailVerified]);

  // Subscribe to live Shared Table Events for the currently selected table (#1-#6)
  useEffect(() => {
    const tableQuery = query(
      collection(db, 'cafeTableEvents'),
      where('tableNumber', '==', activeTable),
      limit(15),
    );
    const unsub = onSnapshot(
      tableQuery,
      (snap) => {
        const recent = snap.docs
          .map((d) => d.data() as CafeTableEvent)
          .filter((evt) => evt.createdAtMs >= sessionStartedMsRef.current - 5000)
          .sort((a, b) => b.createdAtMs - a.createdAtMs);

        for (const evt of recent) {
          if (seenTableEventIdsRef.current.has(evt.id)) continue;
          seenTableEventIdsRef.current.add(evt.id);
          if (uid && evt.fromUserId === uid) continue; // Local click already animated immediately

          playSoftChime();
          if (evt.eventKind === 'pet_visit') {
            spawnScreenVisitor({
              kind: 'pet_visit',
              label: `${evt.petName || 'A friendly pet'} (from ${evt.fromName}) hopped over to Table #${evt.tableNumber}!`,
              species: evt.petSpecies ?? 'flamingo',
              primaryColor: evt.petPrimaryColor ?? '#F08B98',
              secondaryColor: evt.petSecondaryColor ?? '#FADCE0',
              accessory: evt.petAccessory ?? 'flower_crown',
            });
          } else if (evt.eventKind === 'confetti') {
            spawnScreenVisitor({ kind: 'confetti' });
            pushBanner(evt.id, evt.fromName, `tossed warm confetti at Table #${evt.tableNumber}`, '✨');
          } else if (evt.eventKind === 'clink') {
            pushBanner(evt.id, evt.fromName, `clinked mugs with Table #${evt.tableNumber}`, '☕');
          } else {
            pushBanner(evt.id, evt.fromName, `poked Table #${evt.tableNumber} with friendly energy`, '👉');
          }
        }
      },
      () => {},
    );
    return () => unsub();
  }, [activeTable, uid]);

  // Subscribe to moderated public Table Note Feed for the active table
  useEffect(() => {
    return subscribeCafeTableNotes(activeTable, setTableNotes);
  }, [activeTable]);

  // 20-second cooldown counter for public table notes
  useEffect(() => {
    if (noteCooldownUntil <= Date.now()) {
      setNoteCooldownLeftSec(0);
      return;
    }
    const tick = () => {
      setNoteCooldownLeftSec(Math.max(0, Math.ceil((noteCooldownUntil - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 300);
    return () => window.clearInterval(id);
  }, [noteCooldownUntil]);

  // Keep presence heartbeat refreshed once every 60s while seated
  useEffect(() => {
    if (!seated || !uid || !emailVerified) return;

    const seatIdx = (activeTable - 1) * 2;
    void upsertCafePresence(
      uid,
      displayName,
      avatarKind,
      statusBadge,
      seatIdx,
      activeTable,
      myPetSnapshot,
    );
    const heartbeat = window.setInterval(() => {
      void upsertCafePresence(
        uid,
        displayName,
        avatarKind,
        statusBadge,
        seatIdx,
        activeTable,
        myPetSnapshot,
      );
    }, 60000);

    return () => {
      window.clearInterval(heartbeat);
    };
  }, [seated, uid, emailVerified, displayName, avatarKind, statusBadge, activeTable, myPetSnapshot]);

  // Clean up Firestore seat if user leaves page
  useEffect(() => {
    return () => {
      if (uid && seated) {
        void leaveCafePresence(uid);
      }
    };
  }, [uid, seated]);

  const handleToggleSeat = async () => {
    if (seated) {
      setSeated(false);
      if (uid && emailVerified) {
        await leaveCafePresence(uid);
      }
      return;
    }
    setSeated(true);
    if (uid && emailVerified) {
      await upsertCafePresence(
        uid,
        displayName,
        avatarKind,
        statusBadge,
        (activeTable - 1) * 2,
        activeTable,
        myPetSnapshot,
      );
    }
  };

  // Group real + demo sample regulars across Tables #1..#6
  const allGuests = useMemo(() => {
    const map = new Map<
      string,
      {
        visitorId: string;
        displayName: string;
        avatarKind: CompanionSpecies;
        statusBadge: CafeStatusBadge;
        tableNumber: number;
        petSpecies: SanctuarySpecies;
        petName: string;
        petPrimaryColor: string;
        petSecondaryColor: string;
        petAccessory: SanctuaryAccessory;
        isSelf: boolean;
        isRealUser: boolean;
        lastSeenMs: number | null;
      }
    >();

    for (const p of livePresence) {
      const def = REGULAR_PET_DEFAULTS[p.avatarKind];
      const tbl = p.tableNumber ?? ((p.seatIndex % 6) + 1);
      map.set(p.visitorId, {
        visitorId: p.visitorId,
        displayName: p.displayName,
        avatarKind: p.avatarKind,
        statusBadge: p.statusBadge,
        tableNumber: tbl,
        petSpecies: p.petSpecies ?? def.species,
        petName: p.petName ?? 'Companion',
        petPrimaryColor: p.petPrimaryColor ?? def.primary,
        petSecondaryColor: p.petSecondaryColor ?? def.secondary,
        petAccessory: p.petAccessory ?? def.accessory,
        isSelf: Boolean(uid && p.visitorId === uid),
        isRealUser: true,
        lastSeenMs: p.lastSeenMs ?? Date.now(),
      });
    }

    if (seated && (!uid || !map.has(uid))) {
      map.set('self_guest', {
        visitorId: uid ?? 'self_guest',
        displayName: displayName || 'You',
        avatarKind,
        statusBadge,
        tableNumber: activeTable,
        petSpecies: myPetSnapshot.petSpecies ?? 'flamingo',
        petName: myPetSnapshot.petName ?? 'Pippa',
        petPrimaryColor: myPetSnapshot.petPrimaryColor ?? '#F08B98',
        petSecondaryColor: myPetSnapshot.petSecondaryColor ?? '#FADCE0',
        petAccessory: myPetSnapshot.petAccessory ?? 'flower_crown',
        isSelf: true,
        isRealUser: Boolean(uid),
        lastSeenMs: Date.now(),
      });
    }

    SIMULATED_CAFE_REGULARS.forEach((reg, idx) => {
      const tbl = (idx % 6) + 1;
      const def = REGULAR_PET_DEFAULTS[reg.avatarKind];
      map.set(reg.visitorId, {
        visitorId: reg.visitorId,
        displayName: reg.displayName,
        avatarKind: reg.avatarKind,
        statusBadge: reg.statusBadge,
        tableNumber: tbl,
        petSpecies: def.species,
        petName: reg.avatarKind === 'cat' ? 'Nori' : reg.avatarKind === 'fox' ? 'Rusty' : 'Clover',
        petPrimaryColor: def.primary,
        petSecondaryColor: def.secondary,
        petAccessory: def.accessory,
        isSelf: false,
        isRealUser: false,
        lastSeenMs: null,
      });
    });

    return Array.from(map.values());
  }, [livePresence, seated, uid, displayName, avatarKind, statusBadge, activeTable, myPetSnapshot]);

  const realGuestCount = useMemo(
    () => allGuests.filter((g) => g.isRealUser || g.isSelf).length,
    [allGuests],
  );

  const activeTableGuests = useMemo(
    () => allGuests.filter((g) => g.tableNumber === activeTable),
    [allGuests, activeTable],
  );

  const selectedGuest =
    activeTableGuests.find((g) => g.visitorId === selectedVisitorId && !g.isSelf) ??
    activeTableGuests.find((g) => !g.isSelf) ??
    allGuests.find((g) => !g.isSelf) ??
    activeTableGuests[0];

  const handleSendGesture = async (gesture: CafeGestureKind) => {
    if (!selectedGuest || selectedGuest.isSelf) return;

    playSoftChime();
    setSentNotice(`You sent ${GESTURE_META[gesture].emoji} to ${selectedGuest.displayName}!`);
    window.setTimeout(() => setSentNotice(null), 3200);

    if (selectedGuest.isRealUser && uid && emailVerified) {
      await sendCafeGesture(uid, displayName, selectedGuest.visitorId, gesture);
    } else {
      const replyId = `sim_reply_${Date.now()}`;
      const replyName = selectedGuest.displayName;
      const replyKind: CafeGestureKind = gesture === 'wave' ? 'wave' : 'spark';
      window.setTimeout(() => {
        playSoftChime();
        pushBanner(replyId, replyName, GESTURE_META[replyKind].actionText, GESTURE_META[replyKind].emoji);
      }, 1100);
    }
  };

  const handleSharedTableAction = async (eventKind: CafeTableEventKind) => {
    if (cooldownLeftMs > 0) return;

    setCooldownUntilMs(Date.now() + TABLE_COOLDOWN_MS);
    playSoftChime();

    const senderName = displayName || 'Cozy Guest';
    if (eventKind === 'pet_visit') {
      spawnScreenVisitor({
        kind: 'pet_visit',
        label: `${myPetSnapshot.petName} ran across Table #${activeTable} to say hi!`,
        species: myPetSnapshot.petSpecies,
        primaryColor: myPetSnapshot.petPrimaryColor,
        secondaryColor: myPetSnapshot.petSecondaryColor,
        accessory: myPetSnapshot.petAccessory,
      });
      setSentNotice(`${myPetSnapshot.petName} visited everyone at Table #${activeTable}!`);
    } else if (eventKind === 'confetti') {
      spawnScreenVisitor({ kind: 'confetti' });
      setSentNotice(`You tossed celebratory confetti across Table #${activeTable}!`);
    } else if (eventKind === 'clink') {
      pushBanner(`local_${Date.now()}`, senderName, `clinked warm mugs with Table #${activeTable}`, '☕');
      setSentNotice(`Clinked tea mugs with Table #${activeTable}!`);
    } else {
      pushBanner(`local_${Date.now()}`, senderName, `poked Table #${activeTable} for a gentle focus boost`, '👉');
      setSentNotice(`Sent a friendly tablemate poke to Table #${activeTable}!`);
    }

    window.setTimeout(() => setSentNotice(null), 3500);

    if (uid && emailVerified) {
      await sendCafeTableEvent({
        tableNumber: activeTable,
        fromUserId: uid,
        fromName: senderName,
        eventKind,
        petSpecies: myPetSnapshot.petSpecies,
        petName: myPetSnapshot.petName,
        petPrimaryColor: myPetSnapshot.petPrimaryColor,
        petSecondaryColor: myPetSnapshot.petSecondaryColor,
        petAccessory: myPetSnapshot.petAccessory,
      });
    }
  };

  const handleTriggerEspresso = () => {
    playSfx('espresso');
    setEspressoSteamCount((c) => c + 1);
    setSentNotice('Steaming espresso brewed for the café corner!');
    window.setTimeout(() => setSentNotice(null), 2600);
  };

  const handleSpinTableVinyl = () => {
    playSfx('vinyl');
    setVinylNotesCount((c) => c + 1);
    setSentNotice('Tabletop vinyl gently spinning warm chords!');
    window.setTimeout(() => setSentNotice(null), 2600);
  };

  const handlePostTableNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (noteCooldownLeftSec > 0 || postingTableNote) return;
    const cleaned = tableNoteDraft.trim();
    if (cleaned.length < 2) {
      setTableNoteError('Write a short warm note for this table.');
      return;
    }
    setPostingTableNote(true);
    setTableNoteError(null);
    try {
      await postCafeTableNote({
        tableNumber: activeTable,
        authorId: user.uid,
        authorName: displayName || 'Sunbeam Neighbor',
        message: cleaned,
      });
      setTableNoteDraft('');
      setNoteCooldownUntil(Date.now() + 20000);
    } catch (err) {
      setTableNoteError(err instanceof Error ? err.message : 'Unable to post table note.');
    } finally {
      setPostingTableNote(false);
    }
  };

  const cooldownSeconds = Math.ceil(cooldownLeftMs / 1000);
  const cooldownProgressPct = Math.round((cooldownLeftMs / TABLE_COOLDOWN_MS) * 100);

  return (
    <section
      id="cafe"
      className={`border-t border-[#E5DDD0] py-16 lg:py-20 relative transition-colors duration-500 ${
        lampDimmed ? 'bg-[#EFE6D8]' : 'bg-[#FAF7F2]'
      }`}
    >
      {/* Floating Incoming Warm Gestures Overlay */}
      {floatingBanners.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-20 right-4 sm:right-6 z-40 flex flex-col gap-2 pointer-events-none"
        >
          {floatingBanners.map((b) => (
            <div
              key={b.id}
              className="animate-gentle-appear rounded-2xl bg-[#FFFDF9] border border-[#C6D8C8] shadow-lg px-4 py-3 flex items-center gap-3 max-w-xs"
            >
              <span className="text-xl" aria-hidden="true">
                {b.emoji}
              </span>
              <p className="text-xs font-medium text-[#2D2622]">
                <span className="font-semibold text-[#3A543D]">{b.fromName}</span> {b.text}!
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="max-w-6xl mx-auto px-6">
        <div className="rounded-2xl border border-[#E4DACE] bg-[#FFFDF9] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#3A543D] mb-1">
              Optional Room · Shared Tables #1–#6 &amp; Café Props
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622]">
              Quiet Co-Working Café Tables
            </h2>
            <p className="text-xs text-[#6B5E55] mt-0.5">
              Pull up a chair at Tables #1–#6, adjust the rain window or lamp, or send silent mug clinks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3A543D] tabular-nums">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {realGuestCount} live {realGuestCount === 1 ? 'neighbor' : 'neighbors'}
              </span>
            </span>

            <button
              type="button"
              aria-expanded={cafeExpanded}
              onClick={() => setCafeExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Coffee className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>{cafeExpanded ? 'Collapse Café Tables' : 'Open Tables #1–#6 & Props'}</span>
              {cafeExpanded ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {cafeExpanded && (
          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-end gap-3 mb-4">
              <button
                type="button"
                onClick={handleToggleSeat}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  seated
                    ? 'bg-[#E3ECE4] border border-[#7D9B82] text-[#3A543D]'
                    : 'bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9]'
                }`}
              >
                <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {seated
                    ? `Seated at Table #${activeTable} (Leave)`
                    : `Take a Seat at Table #${activeTable}`}
                </span>
              </button>
            </div>

        {/* Tables #1 - #6 Room Switcher */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {TABLE_NUMBERS.map((num) => {
            const count = allGuests.filter((g) => g.tableNumber === num).length;
            const isSelected = activeTable === num;
            return (
              <button
                key={num}
                type="button"
                onClick={() => setActiveTable(num)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  isSelected
                    ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                    : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
                }`}
              >
                <span>Table #{num}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-[#F2ECE1] text-[#6B5E55]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Status Picker + Sign-in nudge */}
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 sm:p-6 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#2D2622] mb-2">
              Your quiet table status &amp; pet badge ({myPetSnapshot.petName}):
            </p>
            <div className="flex flex-wrap gap-2">
              {CAFE_STATUS_BADGES.map((badge) => (
                <button
                  key={badge}
                  type="button"
                  onClick={() => setStatusBadge(badge)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusBadge === badge
                      ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                      : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  {badge}
                </button>
              ))}
            </div>
          </div>

          {!user && (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{signingIn ? 'Signing in...' : 'Sign in to sit live with real visitors'}</span>
            </button>
          )}
        </div>

        {/* Interactive Cozy Café Corner Props Bar */}
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 sm:p-5 mb-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#3A543D] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>Interactive Café Room Props</span>
            </p>
            {rainWindowOn && (
              <span className="text-[11px] font-medium text-[#5E85D6] inline-flex items-center gap-1">
                <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rain tapping softly on window glass</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={handleTriggerEspresso}
              className="relative overflow-hidden flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
            >
              <Coffee className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
              <span>Steam Espresso {espressoSteamCount > 0 ? `(${espressoSteamCount})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={handleSpinTableVinyl}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
            >
              <Disc3
                className={`w-4 h-4 text-[#3A543D] ${vinylNotesCount > 0 ? 'animate-spin' : ''}`}
                style={{ animationDuration: '4s' }}
                aria-hidden="true"
              />
              <span>Vinyl Chords {vinylNotesCount > 0 ? '♪' : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => setRainWindowOn((r) => !r)}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                rainWindowOn
                  ? 'bg-[#EAF0F6] border-[#9EB7D0] text-[#355270]'
                  : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#6B5E55]'
              }`}
            >
              <CloudRain className="w-4 h-4" aria-hidden="true" />
              <span>{rainWindowOn ? 'Rain Window: On' : 'Rain Window: Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => setLampDimmed((d) => !d)}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                lampDimmed
                  ? 'bg-[#FBF2DC] border-[#E5AE58] text-[#8F6518]'
                  : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#6B5E55]'
              }`}
            >
              <LampDesk className="w-4 h-4" aria-hidden="true" />
              <span>{lampDimmed ? 'Lamp: Warm Amber' : 'Lamp: Daylight'}</span>
            </button>
          </div>
        </div>

        {/* Café Floor Grid & Table Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.65fr] gap-6 items-start">
          {/* Active Shared Table */}
          <div
            className={`rounded-2xl border p-5 sm:p-6 space-y-5 transition-colors ${
              lampDimmed
                ? 'bg-[#EAE0D0]/95 border-[#D5C3AA]'
                : 'bg-[#F2ECE1]/85 border-[#E4DACE]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-[#2D2622]">
                Shared Table #{activeTable}
              </h3>
              <span className="text-xs text-[#6B5E55] tabular-nums">
                {activeTableGuests.filter((g) => g.isRealUser || g.isSelf).length} live ·{' '}
                {activeTableGuests.filter((g) => !g.isRealUser && !g.isSelf).length} demo
              </span>
            </div>

            {/* Seated Cozy Café Table Visual Scene (Animated Steam, Book Pages & Headphones) */}
            <div
              className={`relative rounded-2xl border overflow-hidden p-4 min-h-[210px] flex flex-col justify-between transition-colors ${
                lampDimmed
                  ? 'bg-gradient-to-b from-[#3E312B] via-[#534237] to-[#7A5D45] border-[#69503E] text-[#FFFDF9]'
                  : 'bg-gradient-to-b from-[#DFECEF] via-[#F4ECDF] to-[#C8A47E] border-[#DFD5C6] text-[#2D2622]'
              }`}
            >
              {/* Warm Pendant Lamp & Frosted Café Window Backdrop */}
              <div className="flex items-start justify-between gap-3 relative z-10">
                <div
                  className={`w-28 h-16 rounded-xl border-2 p-1.5 flex flex-col justify-between overflow-hidden ${
                    rainWindowOn
                      ? 'bg-[#C9DDE8]/75 border-[#95826F]'
                      : 'bg-[#F8F3E8]/80 border-[#B7A691]'
                  }`}
                  aria-hidden="true"
                >
                  <div className="h-full w-full grid grid-cols-2 gap-1 opacity-75">
                    <div className={`border-r border-[#8D7B68]/40 ${rainWindowOn ? 'animate-pulse' : ''}`} />
                    <div className={rainWindowOn ? 'animate-pulse' : ''} />
                  </div>
                </div>

                {/* Brass Hanging Lamp Glow */}
                <div className="flex flex-col items-center" aria-hidden="true">
                  <div className="w-0.5 h-3 bg-[#4A3E35]" />
                  <div className="w-10 h-4 rounded-t-full bg-[#D29B49] border border-[#2D2622]" />
                  <div
                    className={`w-16 h-6 -mt-1 rounded-full blur-md ${
                      lampDimmed ? 'bg-[#F7C96B]/70' : 'bg-[#FDE5A4]/45'
                    }`}
                  />
                </div>

                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                    lampDimmed
                      ? 'bg-[#2D2622]/70 text-[#FCE5B4]'
                      : 'bg-[#FFFDF9]/85 text-[#3A543D]'
                  }`}
                >
                  {vinylNotesCount > 0 ? '♪ Lo-Fi Vinyl Spinning' : 'Warm Kettle & Study'}
                </span>
              </div>

              {/* Seated People Around the Oak Café Table */}
              <div className="relative z-10 mt-3 flex flex-wrap items-end justify-around gap-3 px-2">
                {activeTableGuests.length === 0 ? (
                  <p className="text-xs font-medium py-4 px-3 rounded-xl bg-[#FFFDF9]/85 text-[#2D2622]">
                    No one is seated at Table #{activeTable} yet — pull up a chair above!
                  </p>
                ) : (
                  activeTableGuests.slice(0, 4).map((guest, seatIdx) => {
                    const hasHeadphones =
                      guest.statusBadge.toLowerCase().includes('lofi') ||
                      guest.statusBadge.toLowerCase().includes('study') ||
                      seatIdx % 2 === 0;
                    const seatLabel = guest.isSelf
                      ? 'You'
                      : guest.isRealUser
                        ? 'Live guest'
                        : 'Demo seat';
                    const coatColors = ['#7D9B82', '#AC5338', '#5E85D6', '#C98F49'];
                    const coat = coatColors[seatIdx % coatColors.length];
                    return (
                      <button
                        key={guest.visitorId}
                        type="button"
                        onClick={() => {
                          if (!guest.isSelf) setSelectedVisitorId(guest.visitorId);
                        }}
                        className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
                        aria-label={`Select ${guest.displayName} (${seatLabel}) at table`}
                      >
                        {/* Seated Companion Pet perched next to guest */}
                        <div className="flex items-end gap-1">
                          {/* Illustrated Person sitting at café chair */}
                          <div className="relative flex flex-col items-center">
                            {/* Headphones / Listening Bob or Gentle Reading Tilt */}
                            <div
                              className={`relative w-12 h-14 transition-transform ${
                                hasHeadphones ? 'animate-pulse' : ''
                              }`}
                            >
                              <svg viewBox="0 0 60 66" className="w-full h-full drop-shadow-xs">
                                {/* Chair back */}
                                <rect x="10" y="26" width="40" height="30" rx="6" fill="#7D5B42" stroke="#2D2622" strokeWidth="1.5" />
                                {/* Torso / sweater */}
                                <path d="M12 58 Q14 38 30 38 Q46 38 48 58 Z" fill={coat} stroke="#2D2622" strokeWidth="1.5" />
                                {/* Head */}
                                <circle cx="30" cy="24" r="11" fill="#F2D2B6" stroke="#2D2622" strokeWidth="1.5" />
                                {/* Hair */}
                                <path d="M19 22 Q20 10 30 11 Q41 11 41 22 Q36 16 30 17 Q24 16 19 22 Z" fill="#4A3931" />
                                {/* Headphones arc */}
                                {hasHeadphones && (
                                  <g>
                                    <path d="M17 24 A13 13 0 0 1 43 24" fill="none" stroke="#2D2622" strokeWidth="2.4" />
                                    <rect x="15" y="20" width="4" height="8" rx="2" fill="#AC5338" />
                                    <rect x="41" y="20" width="4" height="8" rx="2" fill="#AC5338" />
                                  </g>
                                )}
                                {/* Calm eyes */}
                                <circle cx="26" cy="25" r="1.3" fill="#2D2622" />
                                <circle cx="34" cy="25" r="1.3" fill="#2D2622" />
                              </svg>
                            </div>
                          </div>

                          <div className="w-10 h-10 mb-0.5">
                            <ProceduralAnimalSvg
                              species={guest.petSpecies}
                              primaryColor={guest.petPrimaryColor}
                              secondaryColor={guest.petSecondaryColor}
                              accessory={guest.petAccessory}
                              mood="sipping"
                              className="w-full h-full drop-shadow-2xs"
                            />
                          </div>
                        </div>

                        <span className="mt-0.5 px-2 py-0.5 rounded-full bg-[#FFFDF9]/92 border border-[#DFD5C6] text-[10px] font-semibold text-[#2D2622] whitespace-nowrap shadow-2xs">
                          {guest.displayName} ·{' '}
                          <span className={guest.isRealUser || guest.isSelf ? 'text-[#3A543D]' : 'text-[#8C7F75]'}>
                            {seatLabel}
                          </span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Café Table Surface with Steaming Cups & Open Book */}
              <div className="relative z-20 mt-2 rounded-xl bg-[#9F6F49] border-2 border-[#4E3524] px-4 py-2 shadow-sm flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-[#FFFDF9]">
                  <span className="inline-block animate-bounce">☕</span>
                  <span className="text-[11px] font-medium text-[#FCE5B4]">
                    {espressoSteamCount > 0 ? 'Warm steam rising' : 'Fresh pot brewed'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#FFFDF9]">
                  <span className="animate-pulse">📖</span>
                  <span className="text-[11px] text-[#F5E6D0] hidden sm:inline">Pages turning gently</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#FFFDF9]">
                  <span>🫖</span>
                  <span className="text-[11px] text-[#FCE5B4]">Table #{activeTable}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeTableGuests.map((guest) => {
                const isSelected = selectedGuest?.visitorId === guest.visitorId && !guest.isSelf;
                const timeLabel = guest.isRealUser && guest.lastSeenMs
                  ? `Live · ${new Date(guest.lastSeenMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : guest.isSelf
                    ? 'You (Preview seat)'
                    : 'Demo seat';
                return (
                  <button
                    key={guest.visitorId}
                    type="button"
                    onClick={() => {
                      if (!guest.isSelf) setSelectedVisitorId(guest.visitorId);
                    }}
                    className={`text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                      guest.isSelf
                        ? 'bg-[#E3ECE4] border-[#7D9B82]'
                        : isSelected
                          ? 'bg-[#FFFDF9] border-[#AC5338] shadow-sm'
                          : 'bg-[#FFFDF9] border-[#E4DACE] hover:border-[#C9BCAE]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-[#FAF7F2] border border-[#E4DACE] flex items-center justify-center shrink-0">
                          <CompanionIllustration
                            species={guest.avatarKind}
                            accessory="teacup"
                            className="w-10 h-10"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#2D2622] truncate">
                            {guest.displayName} {guest.isSelf ? '(You)' : ''}
                          </p>
                          <p className="text-xs text-[#3A543D] truncate">{guest.statusBadge}</p>
                        </div>
                      </div>

                      {/* Sanctuary Companion Pet Snapshot */}
                      <div
                        className="w-11 h-11 rounded-xl bg-[#FAF7F2] border border-[#E4DACE] flex items-center justify-center shrink-0"
                        title={`${guest.petName} (${guest.petSpecies})`}
                      >
                        <ProceduralAnimalSvg
                          species={guest.petSpecies}
                          primaryColor={guest.petPrimaryColor}
                          secondaryColor={guest.petSecondaryColor}
                          accessory={guest.petAccessory}
                          mood="sipping"
                          className="w-10 h-10"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#F2ECE1] flex items-center justify-between gap-2 text-xs text-[#6B5E55]">
                      <span className="truncate">Pet: {guest.petName}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                          guest.isRealUser
                            ? 'bg-[#E3ECE4] text-[#3A543D]'
                            : 'bg-[#F2ECE1] text-[#6B5E55]'
                        }`}
                      >
                        {timeLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Shared Table Co-Op Toy Buttons + 15s Cooldown Bar */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#2D2622]">
                  Send across Shared Table #{activeTable}:
                </p>
                {cooldownLeftMs > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#AC5338] tabular-nums">
                    <Timer className="w-3 h-3" aria-hidden="true" />
                    <span>Cooldown {cooldownSeconds}s</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-[#3A543D] font-medium">Ready to send</span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  disabled={cooldownLeftMs > 0}
                  onClick={() => void handleSharedTableAction('pet_visit')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-50 text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                >
                  <PawPrint className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                  <span>Send Pet Visit 🦩</span>
                </button>

                <button
                  type="button"
                  disabled={cooldownLeftMs > 0}
                  onClick={() => void handleSharedTableAction('poke')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-50 text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                >
                  <span>Poke Tablemate 👉</span>
                </button>

                <button
                  type="button"
                  disabled={cooldownLeftMs > 0}
                  onClick={() => void handleSharedTableAction('clink')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-50 text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                >
                  <span>Clink Tea Mugs ☕</span>
                </button>

                <button
                  type="button"
                  disabled={cooldownLeftMs > 0}
                  onClick={() => void handleSharedTableAction('confetti')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-50 text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                >
                  <span>Table Confetti ✨</span>
                </button>
              </div>

              {cooldownLeftMs > 0 && (
                <div className="h-1.5 w-full rounded-full bg-[#EFE7DB] overflow-hidden">
                  <div
                    className="h-full bg-[#AC5338] transition-all duration-200"
                    style={{ width: `${cooldownProgressPct}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Direct Neighbor Silent Warm Gestures Panel */}
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6">
            <p className="text-xs font-medium text-[#AC5338] mb-1">Zero-Text Warm Gestures</p>
            <h3 className="font-display text-xl font-semibold text-[#2D2622] mb-2">
              {selectedGuest && !selectedGuest.isSelf
                ? `Send kindness to ${selectedGuest.displayName}`
                : 'Select a café neighbor'}
            </h3>
            <p className="text-xs sm:text-sm text-[#6B5E55] leading-relaxed mb-5">
              Send a silent visual gesture across the room with a gentle chime—no chat pressure or
              noise.
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void handleSendGesture('mug')}
                className="w-full inline-flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Coffee className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                  <span>Slide a warm mug ☕</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleSendGesture('spark')}
                className="w-full inline-flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />
                  <span>Send a spark of encouragement ✨</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleSendGesture('wave')}
                className="w-full inline-flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Hand className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                  <span>Wave 👋</span>
                </span>
              </button>
            </div>

            {sentNotice && (
              <p className="mt-4 text-xs font-medium text-[#3A543D] animate-gentle-appear" aria-live="polite">
                {sentNotice}
              </p>
            )}

            {/* Moderated Public Table Note Feed (No Private DMs) */}
            <div className="mt-6 pt-5 border-t border-[#EAE2D7] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D]">
                  <MessageSquare className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                  <span>Public Table #{activeTable} Notes</span>
                </span>
                <span className="text-[11px] text-[#6B5E55]">Max 120 chars · Moderated</span>
              </div>

              <form onSubmit={handlePostTableNote} className="space-y-2">
                <textarea
                  rows={2}
                  maxLength={120}
                  value={tableNoteDraft}
                  onChange={(e) => setTableNoteDraft(e.target.value)}
                  placeholder={
                    user
                      ? `Leave a gentle public note for Table #${activeTable}...`
                      : 'Sign in with Google to leave a public table note...'
                  }
                  aria-label="Public table note"
                  className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#6B5E55] tabular-nums">
                    {tableNoteDraft.length}/120
                    {noteCooldownLeftSec > 0 ? ` · Cooldown ${noteCooldownLeftSec}s` : ''}
                  </span>
                  <button
                    type="submit"
                    disabled={postingTableNote || (Boolean(user) && noteCooldownLeftSec > 0)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3 h-3" aria-hidden="true" />
                    <span>{!user ? 'Sign in to Post' : postingTableNote ? 'Posting...' : 'Pin Table Note'}</span>
                  </button>
                </div>
                {tableNoteError && <p className="text-xs text-[#AC5338]">{tableNoteError}</p>}
              </form>

              <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                {tableNotes.length === 0 ? (
                  <p className="text-xs text-[#8C7F75] py-3 text-center rounded-xl bg-[#FAF7F2] border border-[#EAE2D7]">
                    No public notes pinned at Table #{activeTable} yet.
                  </p>
                ) : (
                  tableNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-xl border border-[#EAE2D7] bg-[#FAF7F2] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#3A543D] truncate">
                          {note.authorName}
                          {note.createdAtMs ? (
                            <span className="ml-1.5 font-normal text-[10px] text-[#8C7F75]">
                              · {new Date(note.createdAtMs).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            </span>
                          ) : null}
                        </span>
                        <button
                          type="button"
                          onClick={() => void reportCafeTableNote(note)}
                          title="Report inappropriate note"
                          className="inline-flex items-center gap-1 text-[10px] text-[#8C7F75] hover:text-[#AC5338] cursor-pointer shrink-0"
                        >
                          <Flag className="w-3 h-3" aria-hidden="true" />
                          <span>Report</span>
                        </button>
                      </div>
                      <p className="text-[#2D2622] leading-snug break-words">{note.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
          </div>
        )}
      </div>
    </section>
  );
}
