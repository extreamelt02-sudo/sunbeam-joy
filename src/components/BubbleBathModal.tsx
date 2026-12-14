import { useEffect, useRef, useState } from 'react';
import { Bath, Droplets, Sparkles, Wind } from 'lucide-react';
import {
  SanctuaryAccessory,
  SanctuaryBeakGradient,
  SanctuaryPattern,
  SanctuarySpecies,
} from '../data/content';
import { triggerPastelConfetti } from '../utils/confetti';
import { PetGrowthStage } from '../services/sunbeamStore';
import {
  isGlobalSfxMuted,
  playCareTone,
  playSfx,
  stopAllCareTones,
  subscribeGlobalSfxMute,
} from '../utils/sfx';
import { CareRitualModalShell, CareRitualStepMeta } from './CareRitualModalShell';
import { AnimalReactionPose, ProceduralAnimalSvg } from './ProceduralAnimals';

interface MudSpot {
  id: number;
  xPct: number; // 28..72 inside stage
  yPct: number; // 30..72 inside stage
  kind: 'mud' | 'stardust';
  scrubbed: number; // 0..1
}

interface FoamBubble {
  id: number;
  xPct: number;
  yPct: number;
  sizePx: number;
  rinsed: boolean;
}

interface BubbleBathModalProps {
  isOpen: boolean;
  petName: string;
  species: SanctuarySpecies;
  primaryColor: string;
  secondaryColor: string;
  pattern: SanctuaryPattern;
  accessory: SanctuaryAccessory;
  beakGradient: SanctuaryBeakGradient;
  growthStage: PetGrowthStage;
  supporterAura: boolean;
  alreadyClaimedToday: boolean;
  onClose: () => void;
  onCompleteBath: (wasFirstToday: boolean) => void;
}

type BathPhase = 'scrub' | 'rinse' | 'dry' | 'done';

const INITIAL_SPOTS: Omit<MudSpot, 'scrubbed'>[] = [
  { id: 1, xPct: 44, yPct: 38, kind: 'mud' },
  { id: 2, xPct: 57, yPct: 42, kind: 'stardust' },
  { id: 3, xPct: 39, yPct: 50, kind: 'mud' },
  { id: 4, xPct: 52, yPct: 54, kind: 'stardust' },
  { id: 5, xPct: 61, yPct: 56, kind: 'mud' },
  { id: 6, xPct: 46, yPct: 64, kind: 'mud' },
  { id: 7, xPct: 55, yPct: 66, kind: 'stardust' },
];

function playBubblePopSound(pitchOffset = 0) {
  const base = 420 + pitchOffset * 45 + Math.random() * 60;
  playCareTone({
    freq: base,
    endFreq: base * 1.45,
    durationSec: 0.1,
    type: 'sine',
    peakGain: 0.045,
  });
}

export function BubbleBathModal({
  isOpen,
  petName,
  species,
  primaryColor,
  secondaryColor,
  pattern,
  accessory,
  beakGradient,
  growthStage,
  supporterAura,
  alreadyClaimedToday,
  onClose,
  onCompleteBath,
}: BubbleBathModalProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingToolRef = useRef(false);
  const lastSoundAtRef = useRef(0);
  const lastBubbleAtRef = useRef(0);
  const completedEmittedRef = useRef(false);

  const [phase, setPhase] = useState<BathPhase>('scrub');
  const [spots, setSpots] = useState<MudSpot[]>(() =>
    INITIAL_SPOTS.map((s) => ({ ...s, scrubbed: 0 })),
  );
  const [bubbles, setBubbles] = useState<FoamBubble[]>([]);
  const [spongePos, setSpongePos] = useState({ xPct: 78, yPct: 30 });
  const [towelPos, setTowelPos] = useState({ xPct: 22, yPct: 30 });
  const [toolGrabbed, setToolGrabbed] = useState(false);
  const [showerActive, setShowerActive] = useState(false);
  const [dryProgress, setDryProgress] = useState(0); // 0..100
  const [reactionPose, setReactionPose] = useState<AnimalReactionPose>('idle');
  const [isMuted, setIsMuted] = useState<boolean>(() => isGlobalSfxMuted());

  useEffect(() => {
    setIsMuted(isGlobalSfxMuted());
    return subscribeGlobalSfxMute(setIsMuted);
  }, []);

  // Reset state whenever opened or closed
  useEffect(() => {
    if (!isOpen) {
      stopAllCareTones();
      draggingToolRef.current = false;
      setToolGrabbed(false);
      setShowerActive(false);
      return undefined;
    }
    stopAllCareTones();
    setPhase('scrub');
    setSpots(INITIAL_SPOTS.map((s) => ({ ...s, scrubbed: 0 })));
    setBubbles([]);
    setSpongePos({ xPct: 78, yPct: 32 });
    setTowelPos({ xPct: 22, yPct: 32 });
    setToolGrabbed(false);
    setShowerActive(false);
    setDryProgress(0);
    setReactionPose('idle');
    draggingToolRef.current = false;
    completedEmittedRef.current = false;
    return () => {
      stopAllCareTones();
    };
  }, [isOpen]);

  const cleanedCount = spots.filter((s) => s.scrubbed >= 1).length;
  const activeBubblesCount = bubbles.filter((b) => !b.rinsed).length;

  // Transition scrub -> rinse automatically once all spots are scrubbed
  useEffect(() => {
    if (!isOpen) return undefined;
    if (phase === 'scrub' && spots.length > 0 && spots.every((s) => s.scrubbed >= 1)) {
      const timer = window.setTimeout(() => {
        setPhase('rinse');
        setToolGrabbed(false);
        draggingToolRef.current = false;
        playSfx('chime');
      }, 280);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isOpen, phase, spots]);

  // Rinse spray animation when shower head clicked/active
  useEffect(() => {
    if (!isOpen || phase !== 'rinse' || !showerActive) return undefined;
    const timer = window.setInterval(() => {
      setBubbles((prev) => {
        const remaining = prev.filter((b) => !b.rinsed);
        if (remaining.length === 0) {
          setShowerActive(false);
          setPhase('dry');
          setReactionPose('splash');
          playSfx('chime');
          return prev;
        }
        const rinseBatch = remaining.slice(0, Math.max(2, Math.ceil(remaining.length / 4)));
        const rinseIds = new Set(rinseBatch.map((b) => b.id));
        return prev.map((b) => (rinseIds.has(b.id) ? { ...b, rinsed: true } : b));
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [isOpen, phase, showerActive]);

  // Handle dry completion
  useEffect(() => {
    if (isOpen && phase === 'dry' && dryProgress >= 100 && !completedEmittedRef.current) {
      completedEmittedRef.current = true;
      setPhase('done');
      setToolGrabbed(false);
      draggingToolRef.current = false;
      setReactionPose('hop');
      playSfx('stage_clear');
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect) {
        triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
      } else {
        triggerPastelConfetti();
      }
      onCompleteBath(!alreadyClaimedToday);
    }
  }, [alreadyClaimedToday, dryProgress, isOpen, onCompleteBath, phase]);

  const getRelativePct = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const xPct = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(12, Math.min(86, ((clientY - rect.top) / rect.height) * 100));
    return { xPct, yPct };
  };

  const scrubAtPoint = (xPct: number, yPct: number) => {
    setSpongePos({ xPct, yPct });
    const now = performance.now();

    let hitSomething = false;
    setSpots((prev) =>
      prev.map((spot) => {
        if (spot.scrubbed >= 1) return spot;
        const dist = Math.hypot(spot.xPct - xPct, spot.yPct - yPct);
        if (dist <= 13) {
          hitSomething = true;
          const nextVal = Math.min(1, spot.scrubbed + 0.45);
          return { ...spot, scrubbed: nextVal };
        }
        return spot;
      }),
    );

    // Spawn lather bubbles while scrubbing near the pet
    const nearPet = xPct >= 28 && xPct <= 72 && yPct >= 24 && yPct <= 74;
    if ((hitSomething || nearPet) && now - lastBubbleAtRef.current > 75) {
      lastBubbleAtRef.current = now;
      setBubbles((prev) => [
        ...prev.slice(-26),
        {
          id: now + Math.random(),
          xPct: Math.max(28, Math.min(72, xPct + (Math.random() - 0.5) * 9)),
          yPct: Math.max(24, Math.min(72, yPct + (Math.random() - 0.5) * 9)),
          sizePx: 14 + Math.round(Math.random() * 16),
          rinsed: false,
        },
      ]);
      if (hitSomething && now - lastSoundAtRef.current > 140) {
        lastSoundAtRef.current = now;
        playBubblePopSound(cleanedCount);
        setReactionPose('splash');
      }
    }
  };

  const dryAtPoint = (xPct: number, yPct: number) => {
    setTowelPos({ xPct, yPct });
    const nearPet = xPct >= 26 && xPct <= 74 && yPct >= 22 && yPct <= 76;
    if (!nearPet) return;
    setDryProgress((p) => Math.min(100, p + 4.5));
    const now = performance.now();
    if (now - lastSoundAtRef.current > 180) {
      lastSoundAtRef.current = now;
      playBubblePopSound(5);
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'scrub' && phase !== 'dry') return;
    const coords = getRelativePct(e.clientX, e.clientY);
    if (!coords) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer environments
    }
    draggingToolRef.current = true;
    setToolGrabbed(true);
    if (phase === 'scrub') {
      scrubAtPoint(coords.xPct, coords.yPct);
    } else if (phase === 'dry') {
      dryAtPoint(coords.xPct, coords.yPct);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingToolRef.current) return;
    const coords = getRelativePct(e.clientX, e.clientY);
    if (!coords) return;
    if (phase === 'scrub') {
      scrubAtPoint(coords.xPct, coords.yPct);
    } else if (phase === 'dry') {
      dryAtPoint(coords.xPct, coords.yPct);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingToolRef.current = false;
    setToolGrabbed(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release mismatch
    }
  };

  const handleTapSpotAccessibility = (spotId: number) => {
    if (phase !== 'scrub') return;
    const spot = spots.find((s) => s.id === spotId);
    if (!spot) return;
    scrubAtPoint(spot.xPct, spot.yPct);
    scrubAtPoint(spot.xPct, spot.yPct);
  };

  const handleTriggerShower = () => {
    if (phase !== 'rinse') return;
    setShowerActive(true);
    playSfx('chime');
    setReactionPose('splash');
  };

  const handleQuickPatDry = () => {
    if (phase !== 'dry') return;
    setTowelPos({ xPct: 50, yPct: 48 });
    setDryProgress((p) => Math.min(100, p + 34));
    playBubblePopSound(4);
  };

  const steps: CareRitualStepMeta[] = [
    {
      id: 'scrub',
      label: '1. Scrub Lather',
      statusLabel: phase === 'scrub' ? `${cleanedCount}/${spots.length}` : '✓',
      state: phase === 'scrub' ? 'active' : 'done',
    },
    {
      id: 'rinse',
      label: '2. Warm Rinse',
      statusLabel: phase === 'dry' || phase === 'done' ? '✓' : `${activeBubblesCount} 🫧`,
      state: phase === 'rinse' ? 'active' : phase === 'scrub' ? 'upcoming' : 'done',
    },
    {
      id: 'dry',
      label: '3. Towel Dry',
      statusLabel: phase === 'done' ? '✓' : `${Math.round(dryProgress)}%`,
      state: phase === 'dry' ? 'active' : phase === 'done' ? 'done' : 'upcoming',
    },
  ];

  const heading =
    phase === 'scrub'
      ? `1. Drag the sponge over ${petName}'s mud & stardust`
      : phase === 'rinse'
        ? '2. Click the warm shower head to rinse the bubbles!'
        : phase === 'dry'
          ? `3. Drag or tap the towel to fluff-dry ${petName}`
          : `${petName} is sparkling clean!`;

  const footerHint =
    phase === 'scrub'
      ? 'Press and drag the yellow SOAP sponge over the mud spots to build bubbly foam.'
      : phase === 'rinse'
        ? 'Click the glowing Shower button at the top of the tub to rinse away all foam.'
        : phase === 'dry'
          ? 'Drag the peach TOWEL over your pet (or tap Pat Dry) to finish drying.'
          : `${petName} feels warm, clean, and cozy.`;

  return (
    <CareRitualModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="bubble-bath-title"
      kickerIcon={<Bath className="w-3.5 h-3.5 text-[#5A8396]" aria-hidden="true" />}
      kickerText={`Bubble Bath · ${petName}`}
      heading={heading}
      alreadyDoneToday={alreadyClaimedToday}
      isCompleted={phase === 'done'}
      isMuted={isMuted}
      steps={steps}
      stageRef={stageRef}
      onStagePointerDown={handleStagePointerDown}
      onStagePointerMove={handleStagePointerMove}
      onStagePointerUp={handleStagePointerUp}
      stageStyle={{
        backgroundColor: '#F3EEE6',
        backgroundImage:
          'linear-gradient(to right, rgba(190,178,162,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(190,178,162,0.22) 1px, transparent 1px)',
        backgroundSize: '36px 24px',
      }}
      footerHint={footerHint}
      footerActions={
        <>
          {phase === 'rinse' && !showerActive && (
            <button
              type="button"
              onClick={handleTriggerShower}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#5A8396] hover:bg-[#496D7E] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Turn On Shower</span>
            </button>
          )}
          {phase === 'dry' && (
            <button
              type="button"
              onClick={handleQuickPatDry}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pat Dry ({Math.round(dryProgress)}%)</span>
            </button>
          )}
        </>
      }
    >
      {/* Warm Frosted Bathroom Window + Steam Glow */}
      <div
        className="pointer-events-none absolute top-4 left-5 w-24 h-28 rounded-t-full border-2 border-[#C8B9A6] bg-gradient-to-b from-[#DCEEF4] to-[#F7F1E5] opacity-85"
        aria-hidden="true"
      >
        <div className="w-full h-1/2 border-b border-[#C8B9A6]/70" />
        <div className="w-1/2 h-full border-r border-[#C8B9A6]/70 -mt-14" />
      </div>

      {/* Clickable Brass Shower Head */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={handleTriggerShower}
        disabled={phase !== 'rinse'}
        aria-label="Turn on warm shower rinse"
        style={{ touchAction: 'none' }}
        className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center cursor-pointer transition-transform ${
          phase === 'rinse'
            ? 'scale-110 animate-pulse'
            : 'opacity-70 cursor-default'
        }`}
      >
            <div className="w-2.5 h-5 bg-[#B88B4A] border border-[#2D2622] rounded-t" />
            <div
              className={`w-16 h-6 rounded-t-full border-2 border-[#2D2622] shadow-xs flex items-center justify-center text-[10px] font-bold ${
                phase === 'rinse'
                  ? 'bg-[#E5B869] text-[#2D2622]'
                  : 'bg-[#D6B178] text-[#2D2622]'
              }`}
            >
              {phase === 'rinse' ? (showerActive ? 'Rinsing...' : 'Click Shower') : 'Shower'}
            </div>
          </button>

          {/* Animated Shower Water Spray */}
          {showerActive && (
            <div
              className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-40 h-52 z-20 flex justify-around opacity-80"
              aria-hidden="true"
            >
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="w-0.5 h-full bg-gradient-to-b from-[#7FC8E0] via-[#A9E0F0] to-transparent animate-pulse"
                />
              ))}
            </div>
          )}

          {/* Warm Steam Wisps */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-24 flex justify-center gap-12 opacity-60"
            aria-hidden="true"
          >
            <span className="w-8 h-8 rounded-full bg-white/70 blur-md animate-pulse" />
            <span className="w-10 h-10 rounded-full bg-white/75 blur-md animate-pulse" />
            <span className="w-7 h-7 rounded-full bg-white/65 blur-md animate-pulse" />
          </div>

          {/* Pet Standing Inside the Tub */}
          <div className="pointer-events-none absolute left-1/2 bottom-[20%] -translate-x-1/2 w-[158px] sm:w-[174px] z-10">
            <ProceduralAnimalSvg
              species={species}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              pattern={pattern}
              accessory={accessory}
              beakGradient={beakGradient}
              mood={phase === 'done' ? 'happy' : showerActive ? 'sipping' : 'happy'}
              stage={growthStage}
              reactionPose={reactionPose}
              idleBreath
              supporterAura={supporterAura}
              className="w-full h-auto drop-shadow"
            />
          </div>

          {/* Mud & Stardust Spots to Scrub */}
          {phase === 'scrub' &&
            spots.map((spot) => {
              if (spot.scrubbed >= 1) return null;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => handleTapSpotAccessibility(spot.id)}
                  aria-label={`Scrub ${spot.kind} spot`}
                  style={{
                    left: `${spot.xPct}%`,
                    top: `${spot.yPct}%`,
                    opacity: Math.max(0.25, 1 - spot.scrubbed * 0.7),
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 rounded-full border border-[#2D2622]/25 transition-transform cursor-grab ${
                    spot.kind === 'mud'
                      ? 'w-6 h-5 bg-[#8A6145] shadow-xs'
                      : 'w-5 h-5 bg-[#B89BD8] shadow-xs'
                  }`}
                />
              );
            })}

          {/* Puffy Foam Lather Bubbles */}
          {bubbles.map((b) =>
            b.rinsed ? null : (
              <span
                key={b.id}
                aria-hidden="true"
                style={{
                  left: `${b.xPct}%`,
                  top: `${b.yPct}%`,
                  width: `${b.sizePx}px`,
                  height: `${b.sizePx}px`,
                }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 rounded-full bg-white/90 border border-[#BBDCE8] shadow-xs"
              />
            ),
          )}

          {/* Water Droplets while Wet */}
          {phase === 'dry' && dryProgress < 95 && (
            <div className="pointer-events-none absolute inset-0 z-20" aria-hidden="true">
              {[38, 46, 54, 62].map((x, idx) => (
                <span
                  key={x}
                  style={{ left: `${x}%`, top: `${42 + (idx % 2) * 14}%` }}
                  className="absolute text-xs text-[#5A9BB5] animate-bounce"
                >
                  💧
                </span>
              ))}
            </div>
          )}

          {/* Porcelain Tub Rim Foreground */}
          <div
            className="pointer-events-none absolute left-1/2 bottom-3 -translate-x-1/2 w-[78%] max-w-[380px] h-[72px] rounded-b-[42px] rounded-t-xl border-2 border-[#2D2622] bg-gradient-to-b from-[#FFFFFF] via-[#F4F0E8] to-[#DFD7CA] z-20 shadow-md flex items-start justify-center"
            aria-hidden="true"
          >
            <div className="w-[96%] h-3 -mt-1.5 rounded-full bg-[#FFFDF9] border border-[#2D2622]" />
            <div className="absolute bottom-2 flex items-center gap-2 text-[11px] font-semibold text-[#6B5E55]">
              <Droplets className="w-3.5 h-3.5 text-[#5A8396]" />
              <span>Warm Chamomile Bubble Bath</span>
            </div>
          </div>

          {/* Brass Faucet on Right Side of Tub */}
          <div
            className="pointer-events-none absolute right-[13%] bottom-[64px] w-7 h-10 border-2 border-[#2D2622] rounded-t-full bg-[#D8AA62] z-15"
            aria-hidden="true"
          />

          {/* Draggable Soap Sponge */}
          {phase === 'scrub' && (
            <div
              style={{ left: `${spongePos.xPct}%`, top: `${spongePos.yPct}%` }}
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 transition-transform ${
                toolGrabbed ? 'scale-110' : 'scale-100'
              }`}
            >
              <div className="w-14 h-10 rounded-2xl bg-[#F6D57E] border-2 border-[#2D2622] shadow-md flex items-center justify-center relative">
                <span className="text-[10px] font-bold text-[#2D2622]">SOAP</span>
                <span className="absolute -top-2 -right-1 w-4 h-4 rounded-full bg-white border border-[#BBDCE8]" />
              </div>
            </div>
          )}

          {/* Draggable Fluffy Waffle Towel */}
          {phase === 'dry' && (
            <div
              style={{ left: `${towelPos.xPct}%`, top: `${towelPos.yPct}%` }}
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 transition-transform ${
                toolGrabbed ? 'scale-110' : 'scale-100'
              }`}
            >
              <div className="w-16 h-12 rounded-xl bg-[#F7E8E2] border-2 border-[#AC5338] shadow-md flex flex-col items-center justify-center gap-0.5">
                <Wind className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                <span className="text-[10px] font-bold text-[#AC5338]">TOWEL</span>
              </div>
            </div>
          )}

      {/* Sparkling Completion Overlay Badge */}
      {phase === 'done' && (
        <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center z-30">
          <div className="rounded-2xl bg-[#FFFDF9]/95 border border-[#7D9B82] px-4 py-2 shadow-sm inline-flex items-center gap-2 text-xs font-semibold text-[#3A543D]">
            <Sparkles className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
            <span>
              {alreadyClaimedToday
                ? `Fresh & sparkling! (Daily +2 Drops already claimed today)`
                : `+2 Sun Drops & +15 Seeds earned!`}
            </span>
          </div>
        </div>
      )}
    </CareRitualModalShell>
  );
}
