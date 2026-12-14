import { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  Heart,
  LogIn,
  LogOut,
  PawPrint,
  Sparkles,
  Trees,
} from 'lucide-react';
import {
  SANCTUARY_ACCESSORIES,
  SANCTUARY_SPECIES_LIST,
  SEEDED_PARK_PALS,
} from '../data/content';
import {
  ParkPlaydate,
  PetGrowthStage,
  SanctuaryStudioState,
  highFiveParkPet,
  leaveParkPlaydate,
  subscribeParkPlaydates,
  upsertParkPlaydate,
} from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';
import { emitJoyPulse } from '../utils/joyPulseBus';
import { ProceduralAnimalSvg } from './ProceduralAnimals';

interface NeighborhoodParkPlaydateProps {
  user: User | null;
  ownerName: string;
  bioBadge: string;
  studio: SanctuaryStudioState;
  growthStage: PetGrowthStage;
  onSignIn: () => void;
  onHighFiveReward?: (petName: string) => void;
}

interface DisplayParkPet extends ParkPlaydate {
  isSeeded?: boolean;
}

type ParkZoneId = 'cherry_tree' | 'pond' | 'slide' | 'sunny_lawn';

interface ParkZoneSlot {
  zone: ParkZoneId;
  zoneLabel: string;
  x: number;
  y: number;
}

const ZONE_SLOTS: Record<ParkZoneId, ParkZoneSlot[]> = {
  cherry_tree: [
    { zone: 'cherry_tree', zoneLabel: 'Under the Cherry Tree', x: 14, y: 63 },
    { zone: 'cherry_tree', zoneLabel: 'Under the Cherry Tree', x: 24, y: 79 },
  ],
  slide: [
    { zone: 'slide', zoneLabel: 'By the Sunny Slide', x: 38, y: 50 },
    { zone: 'slide', zoneLabel: 'By the Sunny Slide', x: 35, y: 78 },
  ],
  sunny_lawn: [
    { zone: 'sunny_lawn', zoneLabel: 'On the Sunny Lawn', x: 56, y: 78 },
    { zone: 'sunny_lawn', zoneLabel: 'On the Sunny Lawn', x: 56, y: 52 },
  ],
  pond: [
    { zone: 'pond', zoneLabel: 'At the Duck Pond', x: 82, y: 56 },
    { zone: 'pond', zoneLabel: 'At the Duck Pond', x: 84, y: 80 },
  ],
};

function resolvePetBehavior(pet: DisplayParkPet): {
  zone: ParkZoneId;
  isSleeping: boolean;
  isSipping: boolean;
  hasGuitar: boolean;
  hasBerries: boolean;
  hasTreat: boolean;
  activityTag: string;
} {
  const q = pet.moodQuote.toLowerCase();
  if (/(nap|sleep|snooz|rest|doz|cherry|tree|shade|blossom)/.test(q)) {
    const sleeping = /(nap|sleep|snooz|rest|doz)/.test(q);
    return {
      zone: 'cherry_tree',
      isSleeping: sleeping,
      isSipping: false,
      hasGuitar: false,
      hasBerries: false,
      hasTreat: false,
      activityTag: sleeping ? 'Napping under the cherry tree 💤' : 'Relaxing in cherry shade 🌸',
    };
  }
  if (/(pond|water|sip|drink|rain|shibuya|berry|berries|swim|splash)/.test(q)) {
    return {
      zone: 'pond',
      isSleeping: false,
      isSipping: true,
      hasGuitar: false,
      hasBerries: /(berry|berries|snack)/.test(q),
      hasTreat: false,
      activityTag: /(berry|berries|snack)/.test(q)
        ? 'Snacking on berries by the pond 🫐'
        : 'Sipping cool water by the pond 💧',
    };
  }
  if (/(slide|treat|high-five|bounce|play|swing|chase)/.test(q)) {
    return {
      zone: 'slide',
      isSleeping: false,
      isSipping: false,
      hasGuitar: false,
      hasBerries: false,
      hasTreat: /(treat|high-five|snack)/.test(q),
      activityTag: 'Playing by the sunny slide 🛝',
    };
  }
  if (/(guitar|music|sing|chord|tune|song|hum)/.test(q)) {
    return {
      zone: 'sunny_lawn',
      isSleeping: false,
      isSipping: false,
      hasGuitar: true,
      hasBerries: false,
      hasTreat: false,
      activityTag: 'Strumming sunny guitar chords 🎵',
    };
  }
  return {
    zone: 'sunny_lawn',
    isSleeping: false,
    isSipping: false,
    hasGuitar: false,
    hasBerries: false,
    hasTreat: false,
    activityTag: 'Strolling across the sunny park ☀️',
  };
}

const COOLDOWN_MS = 30000;

function playParkChime() {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.055 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.45);
    });
    window.setTimeout(() => void ctx.close().catch(() => undefined), 750);
  } catch {
    // Audio optional
  }
}

export function NeighborhoodParkPlaydate({
  user,
  ownerName,
  bioBadge,
  studio,
  growthStage,
  onSignIn,
  onHighFiveReward,
}: NeighborhoodParkPlaydateProps) {
  const [livePets, setLivePets] = useState<ParkPlaydate[]>([]);
  const [localSeedHighFives, setLocalSeedHighFives] = useState<Record<string, number>>({});
  const [selectedUid, setSelectedUid] = useState<string>(SEEDED_PARK_PALS[0].ownerUid);
  const [moodQuote, setMoodQuote] = useState('Playing near the sunny slide & trading treats!');
  const [sending, setSending] = useState(false);
  const [bouncingUid, setBouncingUid] = useState<string | null>(null);
  const [cooldownUntilMs, setCooldownUntilMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [parkAnimTime, setParkAnimTime] = useState(0);
  const [parkNotice, setParkNotice] = useState<string | null>(null);
  const [activeZoneFilter, setActiveZoneFilter] = useState<ParkZoneId | null>(null);

  useEffect(() => {
    const unsub = subscribeParkPlaydates(setLivePets);
    return () => unsub();
  }, []);

  // Continuous gentle park animation loop (pauses when hidden or reduced-motion preferred)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    let rafId = 0;
    let lastUiSync = 0;
    const step = (ts: number) => {
      if (!document.hidden && ts - lastUiSync >= 48) {
        lastUiSync = ts;
        setParkAnimTime(ts);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (cooldownUntilMs <= Date.now()) return undefined;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [cooldownUntilMs]);

  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntilMs - nowMs) / 1000));
  const isVerified = Boolean(user && user.emailVerified);
  const myParkEntry = user ? livePets.find((p) => p.ownerUid === user.uid) ?? null : null;

  const strollingPets: DisplayParkPet[] = useMemo(() => {
    const merged: DisplayParkPet[] = livePets.map((p) => ({ ...p, isSeeded: false }));
    for (const pal of SEEDED_PARK_PALS) {
      if (merged.length >= 6) break;
      if (!merged.some((m) => m.ownerUid === pal.ownerUid)) {
        merged.push({
          ...pal,
          highFivesCount: pal.highFivesCount + (localSeedHighFives[pal.ownerUid] ?? 0),
          lastSeenMs: Date.now(),
          isSeeded: true,
        });
      }
    }
    return merged.slice(0, 8);
  }, [livePets, localSeedHighFives]);

  // Deterministically assign each pet to the visual zone that matches its caption
  const petPlacements = useMemo(() => {
    const zoneUsedCount: Record<ParkZoneId, number> = {
      cherry_tree: 0,
      slide: 0,
      pond: 0,
      sunny_lawn: 0,
    };
    const overflowSlots: ParkZoneSlot[] = [
      { zone: 'sunny_lawn', zoneLabel: 'On the Sunny Lawn', x: 58, y: 54 },
      { zone: 'slide', zoneLabel: 'Near the Slide', x: 30, y: 56 },
    ];
    let overflowIdx = 0;

    return strollingPets.map((pet) => {
      const behavior = resolvePetBehavior(pet);
      const candidates = ZONE_SLOTS[behavior.zone];
      const count = zoneUsedCount[behavior.zone];
      let slot: ParkZoneSlot;
      if (count < candidates.length) {
        slot = candidates[count];
      } else {
        slot = overflowSlots[overflowIdx % overflowSlots.length];
        overflowIdx += 1;
      }
      zoneUsedCount[behavior.zone] = count + 1;
      return { pet, behavior, slot };
    });
  }, [strollingPets]);

  const selectedPlacement =
    petPlacements.find((p) => p.pet.ownerUid === selectedUid) ?? petPlacements[0] ?? null;
  const selectedPet = selectedPlacement?.pet ?? null;

  const handleJoinPark = async () => {
    if (!user || !isVerified) {
      onSignIn();
      return;
    }
    if (sending) return;
    setSending(true);
    setParkNotice(null);
    try {
      await upsertParkPlaydate({
        ownerUid: user.uid,
        ownerName: ownerName || user.displayName || 'Sunbeam Neighbor',
        bioBadge: bioBadge || 'Warm Regular',
        petName: studio.petName,
        species: studio.species,
        primaryColor: studio.primaryColor,
        secondaryColor: studio.secondaryColor,
        pattern: studio.pattern,
        accessory: studio.accessory,
        growthStage,
        moodQuote,
      });
      setSelectedUid(user.uid);
      playParkChime();
      setParkNotice(`${studio.petName} is hanging out in the Neighborhood Park!`);
      emitJoyPulse('wave', `${studio.petName} joined the Neighborhood Park`);
    } catch (err) {
      setParkNotice(err instanceof Error ? err.message : 'Unable to enter the park right now.');
    } finally {
      setSending(false);
    }
  };

  const handleLeavePark = async () => {
    if (!user) return;
    setSending(true);
    try {
      await leaveParkPlaydate(user.uid);
      setParkNotice(`${studio.petName} headed back inside your cozy home.`);
    } catch {
      setParkNotice('Unable to leave right now.');
    } finally {
      setSending(false);
    }
  };

  const handleGiveHighFive = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!selectedPet) return;
    if (cooldownSeconds > 0) return;

    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
    playParkChime();

    setBouncingUid(selectedPet.ownerUid);
    window.setTimeout(() => setBouncingUid(null), 950);

    const nextCooldown = Date.now() + COOLDOWN_MS;
    setNowMs(Date.now());
    setCooldownUntilMs(nextCooldown);

    if (selectedPet.isSeeded || !isVerified) {
      setLocalSeedHighFives((prev) => ({
        ...prev,
        [selectedPet.ownerUid]: (prev[selectedPet.ownerUid] ?? 0) + 1,
      }));
    } else {
      try {
        await highFiveParkPet(selectedPet.ownerUid);
      } catch {
        setLocalSeedHighFives((prev) => ({
          ...prev,
          [selectedPet.ownerUid]: (prev[selectedPet.ownerUid] ?? 0) + 1,
        }));
      }
    }

    onHighFiveReward?.(selectedPet.petName);
    window.dispatchEvent(new CustomEvent('sunbeam-coop-contribute', { detail: 1 }));
    emitJoyPulse('wave', `Gave ${selectedPet.petName} a sunny treat & high-five`);
    setParkNotice(
      `Gave ${selectedPet.petName} a treat & high-five! +10 Bonding XP & +2 Sun Drops gifted.`,
    );
  };

  const speciesLabel = (species: string) =>
    SANCTUARY_SPECIES_LIST.find((s) => s.id === species)?.label ?? species;

  const accessoryLabel = (acc: string) =>
    SANCTUARY_ACCESSORIES.find((a) => a.id === acc)?.label ?? 'None';

  return (
    <section
      id="neighborhood-park"
      className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8 space-y-6"
    >
      {/* Header + Owner Park Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D] mb-1">
            <Trees className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />
            <span>Neighborhood Park · Cherry Tree, Sunny Slide &amp; Duck Pond</span>
          </p>
          <h3 className="font-display text-2xl font-semibold text-[#2D2622]">
            Sunbeam Pet Park &amp; High-Fives
          </h3>
          <p className="text-xs sm:text-sm text-[#6B5E55] mt-1 max-w-2xl">
            Pets choose the park spot that matches their mood—napping beneath the cherry blossoms,
            playing by the slide, or sipping berries beside the pond.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!user ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign in to Send {studio.petName}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={sending}
                onClick={handleJoinPark}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <PawPrint className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {myParkEntry
                    ? `Update ${studio.petName} in Park`
                    : `Send ${studio.petName} to Park 🌳`}
                </span>
              </button>
              {myParkEntry && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleLeavePark}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#6B5E55] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bring Home</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Signed-in Park Mood Quote Setter */}
      {user && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] p-3">
          <label
            htmlFor="park-mood-quote"
            className="text-xs font-semibold text-[#3A543D] whitespace-nowrap"
          >
            {studio.petName}’s Park Spot &amp; Bubble:
          </label>
          <input
            id="park-mood-quote"
            type="text"
            maxLength={60}
            value={moodQuote}
            onChange={(e) => setMoodQuote(e.target.value)}
            placeholder="Mention 'cherry tree nap', 'pond', or 'slide' to pick a spot!"
            className="flex-1 min-w-0 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-1.5 text-xs text-[#2D2622]"
          />
          <span className="text-[11px] text-[#6B5E55] tabular-nums shrink-0">
            {moodQuote.length}/60
          </span>
        </div>
      )}

      {parkNotice && (
        <p className="rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] px-3.5 py-2 text-xs font-medium text-[#3A543D] animate-gentle-appear">
          {parkNotice}
        </p>
      )}

      {/* Park Zone Switcher Strip (Above Scene — zero sky clutter on mobile) */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'cherry_tree', label: '🌸 Cherry Tree Shade', tone: 'text-[#7A3F52]' },
            { id: 'slide', label: '🛝 Sunny Slide', tone: 'text-[#8A5A1E]' },
            { id: 'pond', label: '💧 Duck Pond', tone: 'text-[#326174]' },
            { id: 'sunny_lawn', label: '🎸 Sunny Lawn', tone: 'text-[#3A543D]' },
          ] as const
        ).map((z) => {
          const isZoneSelected =
            activeZoneFilter === z.id || selectedPlacement?.slot.zone === z.id;
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => {
                setActiveZoneFilter((prev) => (prev === z.id ? null : z.id));
                const match = petPlacements.find((p) => p.slot.zone === z.id);
                if (match) {
                  setSelectedUid(match.pet.ownerUid);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                isZoneSelected
                  ? 'bg-[#E3ECE4] border-[#3A543D] text-[#2D2622]'
                  : `bg-[#FAF7F2] border-[#E4DACE] hover:bg-[#F2ECE1] ${z.tone}`
              }`}
            >
              <span>{z.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Playdate Park Canvas + Selected Pet Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_0.7fr] gap-6 items-start">
        {/* Sunny Park Scene with 3 Explicit Zones */}
        <div className="relative h-[310px] sm:h-[350px] rounded-2xl overflow-hidden border border-[#C6D8C8] bg-gradient-to-b from-[#DDEFF8] via-[#E9F4E8] to-[#B7D7B2] select-none">
          {/* Park Scenic SVG Backdrop */}
          <svg
            viewBox="0 0 800 340"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            {/* Warm Morning Sun */}
            <circle cx="695" cy="58" r="34" fill="#FCE29C" opacity="0.92" />
            <circle cx="695" cy="58" r="52" fill="#FFF3CA" opacity="0.4" />
            {/* Soft Drifting Clouds */}
            <g transform={`translate(${Math.sin(parkAnimTime * 0.0004) * 16}, 0)`}>
              <ellipse cx="220" cy="54" rx="44" ry="16" fill="#FFFDF9" opacity="0.82" />
              <ellipse cx="248" cy="49" rx="30" ry="13" fill="#FFFDF9" opacity="0.88" />
            </g>
            <g transform={`translate(${Math.cos(parkAnimTime * 0.00035) * 18}, 0)`}>
              <ellipse cx="470" cy="44" rx="48" ry="15" fill="#FFFDF9" opacity="0.75" />
            </g>

            {/* Rolling Hills */}
            <path d="M0 165 Q200 120 420 158 T800 148 L800 340 L0 340 Z" fill="#C9E2C4" />
            <path d="M0 202 Q260 172 520 204 T800 190 L800 340 L0 340 Z" fill="#A9CEA3" />

            {/* Winding Gravel Park Path */}
            <path
              d="M0 282 Q220 250 430 278 T800 264 L800 304 Q580 318 400 296 T0 316 Z"
              fill="#EAE0CE"
              opacity="0.85"
            />

            {/* ZONE 1: GIANT CHERRY BLOSSOM TREE (Left) */}
            <ellipse cx="122" cy="212" rx="95" ry="26" fill="#8FB588" opacity="0.65" />
            <rect x="106" y="102" width="24" height="106" rx="8" fill="#825E44" />
            <path d="M118 140 Q148 120 166 112" stroke="#825E44" strokeWidth="8" strokeLinecap="round" fill="none" />
            <path d="M114 148 Q84 128 66 122" stroke="#825E44" strokeWidth="7" strokeLinecap="round" fill="none" />
            <circle cx="118" cy="78" r="56" fill="#F4BDC8" />
            <circle cx="72" cy="100" r="38" fill="#F7D3DC" />
            <circle cx="164" cy="96" r="40" fill="#EE9FB1" />
            <circle cx="122" cy="54" r="34" fill="#FBE3E8" />
            {/* Falling blossom petals */}
            <circle cx={88 + Math.sin(parkAnimTime * 0.002) * 8} cy={145 + (parkAnimTime * 0.015) % 42} r="3" fill="#F6BCCB" />
            <circle cx={148 + Math.cos(parkAnimTime * 0.0022) * 10} cy={135 + ((parkAnimTime * 0.015) + 20) % 44} r="2.8" fill="#F9DCE3" />

            {/* ZONE 2: SUNNY WOOD & GOLD SLIDE (Center-Left) */}
            {/* Ladder & platform */}
            <rect x="274" y="132" width="38" height="8" rx="2" fill="#D59A5A" stroke="#2D2622" strokeWidth="1.4" />
            <line x1="278" y1="140" x2="278" y2="206" stroke="#8B633F" strokeWidth="5" />
            <line x1="308" y1="140" x2="308" y2="206" stroke="#8B633F" strokeWidth="5" />
            <line x1="278" y1="158" x2="308" y2="158" stroke="#8B633F" strokeWidth="3" />
            <line x1="278" y1="176" x2="308" y2="176" stroke="#8B633F" strokeWidth="3" />
            <line x1="278" y1="194" x2="308" y2="194" stroke="#8B633F" strokeWidth="3" />
            {/* Slide chute */}
            <path
              d="M312 136 Q336 142 354 176 T384 206 L372 212 Q342 184 328 152 Q318 144 312 142 Z"
              fill="#F2C057"
              stroke="#2D2622"
              strokeWidth="1.5"
            />
            <rect x="274" y="118" width="38" height="14" rx="4" fill="#AC5338" opacity="0.9" />

            {/* ZONE 3: DUCK POND & DRINKING BASIN (Right) */}
            <ellipse cx="645" cy="238" rx="92" ry="38" fill="#7AC0D8" stroke="#4D7559" strokeWidth="2.5" />
            <ellipse cx="645" cy="238" rx="78" ry="30" fill="#92CFE3" opacity="0.55" />
            <ellipse
              cx="636"
              cy="236"
              rx={22 + Math.sin(parkAnimTime * 0.004) * 5}
              ry="8"
              fill="none"
              stroke="#FFFDF9"
              strokeWidth="1.4"
              opacity="0.72"
            />
            {/* Lilypad & reeds by the pond */}
            <ellipse cx="696" cy="242" rx="14" ry="7" fill="#5B9467" stroke="#3A543D" strokeWidth="1.2" />
            <circle cx="699" cy="239" r="3.5" fill="#F4A4B8" />
            <line x1="726" y1="222" x2="730" y2="194" stroke="#537D59" strokeWidth="2.4" />
            <line x1="734" y1="224" x2="740" y2="198" stroke="#537D59" strokeWidth="2.4" />
          </svg>

          {/* Zone-Matched Community Pets with Honest Poses & Props */}
          {petPlacements.map(({ pet, behavior, slot }, idx) => {
            const isSelected = selectedPet?.ownerUid === pet.ownerUid;
            const isBouncing = bouncingUid === pet.ownerUid;
            const isMine = user?.uid === pet.ownerUid;
            const phase = parkAnimTime * 0.002 + idx * 1.4;

            // Sleeping pets stay completely still under their tree; sipping pets bob gently by the pond
            const driftX = behavior.isSleeping
              ? 0
              : behavior.isSipping
                ? Math.sin(phase * 0.6) * 0.7
                : Math.sin(phase * 0.85) * 1.6;
            const hopY = behavior.isSleeping
              ? 0
              : behavior.isSipping
                ? Math.sin(phase * 1.2) * 0.8
                : Math.abs(Math.sin(phase * 1.9)) * -1.8;

            const renderedMood =
              isBouncing
                ? 'determined'
                : behavior.isSleeping
                  ? 'sleeping'
                  : behavior.isSipping
                    ? 'sipping'
                    : isSelected
                      ? 'determined'
                      : 'happy';

            return (
              <button
                key={pet.ownerUid}
                type="button"
                onClick={() => setSelectedUid(pet.ownerUid)}
                style={{
                  left: `${slot.x + driftX}%`,
                  top: `${slot.y + hopY}%`,
                }}
                aria-label={`Inspect ${pet.petName} (${behavior.activityTag}) owned by ${pet.ownerName}`}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-transform duration-150 focus:outline-none ${
                  isBouncing ? '-translate-y-[70%] scale-110 z-30' : isSelected ? 'scale-105 z-20' : 'hover:scale-105 z-10'
                }`}
              >
                {isBouncing && (
                  <span className="mb-1 px-2 py-0.5 rounded-full bg-[#FBF2DC] border border-[#E5AE58] text-[10px] font-bold text-[#7A5410] shadow-xs whitespace-nowrap animate-bounce">
                    +10 XP 🐾
                  </span>
                )}

                {/* Truthful Visual Context Props (Zzz, Guitar Notes, Berries, Sunny Treat) */}
                {behavior.isSleeping && !isBouncing && (
                  <span
                    className="pointer-events-none -mb-1 text-[11px] font-bold text-[#5C4E73] animate-pulse"
                    aria-hidden="true"
                  >
                    Zzz 💤
                  </span>
                )}
                {behavior.hasGuitar && !isBouncing && (
                  <span
                    className="pointer-events-none -mb-1 text-[11px] font-bold text-[#AC5338] animate-bounce"
                    aria-hidden="true"
                  >
                    🎸 ♪
                  </span>
                )}
                {behavior.hasBerries && !isBouncing && (
                  <span
                    className="pointer-events-none -mb-1 text-[11px] font-semibold text-[#3A543D]"
                    aria-hidden="true"
                  >
                    🫐💧
                  </span>
                )}
                {behavior.hasTreat && !isBouncing && (
                  <span
                    className="pointer-events-none -mb-1 text-[11px]"
                    aria-hidden="true"
                  >
                    🍪
                  </span>
                )}

                <div
                  className={`w-[58px] sm:w-[86px] rounded-full p-1 transition-all ${
                    isSelected
                      ? 'ring-2 ring-[#AC5338] bg-[#FFFDF9]/65 shadow-md'
                      : 'hover:bg-[#FFFDF9]/30'
                  }`}
                >
                  <ProceduralAnimalSvg
                    species={pet.species}
                    primaryColor={pet.primaryColor}
                    secondaryColor={pet.secondaryColor}
                    pattern={pet.pattern}
                    accessory={pet.accessory}
                    mood={renderedMood}
                    stage={pet.growthStage}
                    className="w-full h-auto drop-shadow-xs"
                  />
                </div>

                <span
                  className={`mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border shadow-2xs whitespace-nowrap ${
                    isMine
                      ? 'bg-[#3A543D] border-[#2E4431] text-[#FFFDF9]'
                      : isSelected
                        ? 'bg-[#AC5338] border-[#96442B] text-[#FFFDF9]'
                        : 'bg-[#FFFDF9]/92 border-[#DFD5C6] text-[#2D2622]'
                  }`}
                >
                  {pet.petName}
                  {isMine ? ' (You)' : ''}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Pet Playdate Card */}
        {selectedPet && selectedPlacement && (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-5 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-20 h-20 rounded-2xl bg-[#FFFDF9] border border-[#DFD5C6] p-1.5 shrink-0">
                <ProceduralAnimalSvg
                  species={selectedPet.species}
                  primaryColor={selectedPet.primaryColor}
                  secondaryColor={selectedPet.secondaryColor}
                  pattern={selectedPet.pattern}
                  accessory={selectedPet.accessory}
                  mood={
                    bouncingUid === selectedPet.ownerUid
                      ? 'determined'
                      : selectedPlacement.behavior.isSleeping
                        ? 'sleeping'
                        : selectedPlacement.behavior.isSipping
                          ? 'sipping'
                          : 'happy'
                  }
                  stage={selectedPet.growthStage}
                  className="w-full h-full"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <h4 className="font-display text-lg font-semibold text-[#2D2622] truncate">
                    {selectedPet.petName}
                  </h4>
                  <span className="px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[10px] font-semibold uppercase tracking-wide text-[#3A543D]">
                    {selectedPet.growthStage}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#2D2622] truncate">
                  Friend: {selectedPet.ownerName}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBF2DC] border border-[#E5D39E] text-[11px] font-semibold text-[#7A5410]">
                  <Award className="w-3 h-3" aria-hidden="true" />
                  <span>{selectedPet.bioBadge}</span>
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#FFFDF9] border border-[#EAE2D7] p-3 space-y-2 text-xs">
              <p className="text-[11px] font-semibold text-[#3A543D]">
                {selectedPlacement.slot.zoneLabel} · {selectedPlacement.behavior.activityTag}
              </p>
              <p className="italic text-[#5C5047] leading-relaxed">“{selectedPet.moodQuote}”</p>
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[#6B5E55]">
                <span>{speciesLabel(selectedPet.species)}</span>
                <span>·</span>
                <span className="capitalize">{selectedPet.pattern} coat</span>
                <span>·</span>
                <span>{accessoryLabel(selectedPet.accessory)}</span>
                <span className="inline-flex items-center gap-1 ml-auto">
                  <span
                    className="w-3 h-3 rounded-full border border-[#2D2622]/25"
                    style={{ backgroundColor: selectedPet.primaryColor }}
                    title="Primary color"
                  />
                  <span
                    className="w-3 h-3 rounded-full border border-[#2D2622]/25"
                    style={{ backgroundColor: selectedPet.secondaryColor }}
                    title="Secondary color"
                  />
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[#6B5E55]">
              <span className="inline-flex items-center gap-1 font-medium">
                <Heart className="w-3.5 h-3.5 text-[#AC5338] fill-[#E58A9C]" aria-hidden="true" />
                <span className="tabular-nums">{selectedPet.highFivesCount} sunny high-fives</span>
              </span>
              <span className="text-[11px] text-[#3A543D] font-medium">+10 Bonding XP</span>
            </div>

            <button
              type="button"
              disabled={cooldownSeconds > 0}
              onClick={handleGiveHighFive}
              className={`w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                cooldownSeconds > 0
                  ? 'bg-[#E9E2D6] text-[#6B5E55] cursor-not-allowed'
                  : 'bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] shadow-xs'
              }`}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {cooldownSeconds > 0
                  ? `Treat Cooldown (${cooldownSeconds}s)`
                  : 'Give Treat / High-Five 🐾'}
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
