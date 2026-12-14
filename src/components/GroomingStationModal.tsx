import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Scissors, Sparkles } from 'lucide-react';
import {
  SanctuaryAccessory,
  SanctuaryBeakGradient,
  SanctuaryPattern,
  SanctuarySpecies,
} from '../data/content';
import { PetGrowthStage } from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';
import {
  isGlobalSfxMuted,
  playCareTone,
  playSfx,
  stopAllCareTones,
  subscribeGlobalSfxMute,
} from '../utils/sfx';
import { CareRitualModalShell, CareRitualStepMeta } from './CareRitualModalShell';
import { AnimalReactionPose, ProceduralAnimalSvg } from './ProceduralAnimals';

export type GroomingMaterialCategory = 'feathers' | 'mane_fur' | 'scales_leaf';

export interface SpeciesGroomingProfile {
  category: GroomingMaterialCategory;
  coatNoun: string;
  step1Hint: string;
  step2Hint: string;
  tuftLabel: string;
  tipLabel: string;
}

export function getSpeciesGroomingProfile(species: SanctuarySpecies): SpeciesGroomingProfile {
  if (species === 'flamingo' || species === 'toucan') {
    const noun = species === 'flamingo' ? 'Rosy Wing Feathers' : 'Tropical Plumage & Crest';
    return {
      category: 'feathers',
      coatNoun: noun,
      step1Hint: `Brush ${noun.toLowerCase()} gently down & right along the feather grain (→).`,
      step2Hint: 'Snip the 3 ruffled stray feather tips with the shears.',
      tuftLabel: 'ruffled feather barb',
      tipLabel: 'stray feather tip',
    };
  }
  if (species === 'snake' || species === 'chameleon' || species === 'axolotl' || species === 'sprout') {
    if (species === 'sprout') {
      return {
        category: 'scales_leaf',
        coatNoun: 'Sunlit Leaves & Stem',
        step1Hint: 'Stroke smoothly outward along the leaf veins (→) to smooth curled edges.',
        step2Hint: 'Prune the 3 highlighted dry leaf tips with clean snips.',
        tuftLabel: 'curled leaf edge',
        tipLabel: 'dry leaf tip',
      };
    }
    if (species === 'axolotl') {
      return {
        category: 'scales_leaf',
        coatNoun: 'Coral Gill Frills & Scales',
        step1Hint: 'Comb softly outward along the feathery gill grain (→).',
        step2Hint: 'Trim the 3 glowing stray frill tips with gentle snips.',
        tuftLabel: 'tangled gill frill',
        tipLabel: 'stray frill tip',
      };
    }
    return {
      category: 'scales_leaf',
      coatNoun: 'Smooth Scales & Dorsal Crest',
      step1Hint: 'Brush smoothly head-to-tail along the scale overlap (→). Backward strokes snag!',
      step2Hint: 'Trim the 3 lifted shed-scale tips along the crest.',
      tuftLabel: 'lifted scale patch',
      tipLabel: 'shed scale tip',
    };
  }
  if (species === 'lion') {
    return {
      category: 'mane_fur',
      coatNoun: 'Golden Crown Mane & Fur',
      step1Hint: 'Comb locks radially outward along the mane grain (→). Going backward snags!',
      step2Hint: 'Trim the 3 wispy wild mane tips with the grooming shears.',
      tuftLabel: 'tangled mane lock',
      tipLabel: 'wild mane tip',
    };
  }
  if (species === 'elephant') {
    return {
      category: 'mane_fur',
      coatNoun: 'Velvet Fur & Ear Tufts',
      step1Hint: 'Brush gently front-to-back along the velvet grain (→).',
      step2Hint: 'Trim the 3 tiny stray ear & crown fuzz tips.',
      tuftLabel: 'velvet tuft',
      tipLabel: 'stray fuzz tip',
    };
  }
  return {
    category: 'mane_fur',
    coatNoun: 'Soft Fur & Whisker Coat',
    step1Hint: 'Brush smoothly head-to-tail along the fur grain (→). Wrong direction snags!',
    step2Hint: 'Trim the 3 highlighted wispy fur tips with gentle snips.',
    tuftLabel: 'fur tangle',
    tipLabel: 'stray fur tip',
  };
}

interface TangleTuft {
  id: number;
  xPct: number;
  yPct: number;
  smoothed: boolean;
}

interface StrayTip {
  id: number;
  xPct: number;
  yPct: number;
  angleDeg: number;
  trimmed: boolean;
}

const INITIAL_TUFTS: Omit<TangleTuft, 'smoothed'>[] = [
  { id: 1, xPct: 43, yPct: 37 },
  { id: 2, xPct: 57, yPct: 39 },
  { id: 3, xPct: 41, yPct: 53 },
  { id: 4, xPct: 56, yPct: 56 },
];

const INITIAL_STRAY_TIPS: Omit<StrayTip, 'trimmed'>[] = [
  { id: 1, xPct: 38, yPct: 33, angleDeg: -26 },
  { id: 2, xPct: 62, yPct: 36, angleDeg: 24 },
  { id: 3, xPct: 51, yPct: 26, angleDeg: 4 },
];

interface GroomingStationModalProps {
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
  onCompleteGrooming: (wasFirstToday: boolean) => void;
}

type GroomPhase = 'comb' | 'trim' | 'done';

function playGroomSound(kind: 'stroke' | 'snag' | 'snip') {
  if (kind === 'stroke') {
    playCareTone({ freq: 520, endFreq: 760, durationSec: 0.12, type: 'triangle', peakGain: 0.04 });
  } else if (kind === 'snag') {
    playCareTone({ freq: 210, endFreq: 145, durationSec: 0.13, type: 'sawtooth', peakGain: 0.035 });
  } else {
    playCareTone({ freq: 1180, endFreq: 640, durationSec: 0.075, type: 'square', peakGain: 0.038 });
  }
}

export function GroomingStationModal({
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
  onCompleteGrooming,
}: GroomingStationModalProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastDragPxRef = useRef<{ x: number; y: number } | null>(null);
  const lastSfxAtRef = useRef(0);
  const snagCooldownUntilRef = useRef(0);
  const completedEmittedRef = useRef(false);
  const snagTimerRef = useRef<number | null>(null);

  const profile = useMemo(() => getSpeciesGroomingProfile(species), [species]);

  const [phase, setPhase] = useState<GroomPhase>('comb');
  const [tufts, setTufts] = useState<TangleTuft[]>(() =>
    INITIAL_TUFTS.map((t) => ({ ...t, smoothed: false })),
  );
  const [strayTips, setStrayTips] = useState<StrayTip[]>(() =>
    INITIAL_STRAY_TIPS.map((t) => ({ ...t, trimmed: false })),
  );
  const [combStreak, setCombStreak] = useState(0);
  const [snagWarning, setSnagWarning] = useState<string | null>(null);
  const [toolPos, setToolPos] = useState({ xPct: 76, yPct: 26 });
  const [toolActive, setToolActive] = useState(false);
  const [reactionPose, setReactionPose] = useState<AnimalReactionPose>('idle');
  const [isMuted, setIsMuted] = useState<boolean>(() => isGlobalSfxMuted());

  useEffect(() => {
    setIsMuted(isGlobalSfxMuted());
    return subscribeGlobalSfxMute(setIsMuted);
  }, []);

  // Reset cleanly on open / close
  useEffect(() => {
    if (!isOpen) {
      if (snagTimerRef.current) {
        window.clearTimeout(snagTimerRef.current);
        snagTimerRef.current = null;
      }
      stopAllCareTones();
      draggingRef.current = false;
      lastDragPxRef.current = null;
      setToolActive(false);
      return undefined;
    }
    stopAllCareTones();
    setPhase('comb');
    setTufts(INITIAL_TUFTS.map((t) => ({ ...t, smoothed: false })));
    setStrayTips(INITIAL_STRAY_TIPS.map((t) => ({ ...t, trimmed: false })));
    setCombStreak(0);
    setSnagWarning(null);
    setToolPos({ xPct: 76, yPct: 28 });
    setToolActive(false);
    setReactionPose('idle');
    draggingRef.current = false;
    lastDragPxRef.current = null;
    completedEmittedRef.current = false;
    return () => {
      if (snagTimerRef.current) {
        window.clearTimeout(snagTimerRef.current);
        snagTimerRef.current = null;
      }
      stopAllCareTones();
    };
  }, [isOpen]);

  const smoothedCount = tufts.filter((t) => t.smoothed).length;
  const trimmedCount = strayTips.filter((t) => t.trimmed).length;

  // Comb -> Trim transition
  useEffect(() => {
    if (!isOpen) return undefined;
    if (phase === 'comb' && tufts.length > 0 && tufts.every((t) => t.smoothed)) {
      const timer = window.setTimeout(() => {
        setPhase('trim');
        setSnagWarning(null);
        setToolActive(false);
        draggingRef.current = false;
        playSfx('chime');
        setReactionPose('perk');
      }, 280);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isOpen, phase, tufts]);

  // Trim -> Done transition + honest payout
  useEffect(() => {
    if (
      isOpen &&
      phase === 'trim' &&
      strayTips.length > 0 &&
      strayTips.every((t) => t.trimmed) &&
      !completedEmittedRef.current
    ) {
      completedEmittedRef.current = true;
      setPhase('done');
      setToolActive(false);
      draggingRef.current = false;
      setReactionPose('hop');
      playSfx('stage_clear');
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect) {
        triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
      } else {
        triggerPastelConfetti();
      }
      onCompleteGrooming(!alreadyClaimedToday);
    }
  }, [alreadyClaimedToday, isOpen, onCompleteGrooming, phase, strayTips]);

  const getRelativePct = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const xPct = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(10, Math.min(88, ((clientY - rect.top) / rect.height) * 100));
    return { xPct, yPct };
  };

  const triggerSnag = () => {
    const now = performance.now();
    if (now < snagCooldownUntilRef.current) return;
    snagCooldownUntilRef.current = now + 520;
    playGroomSound('snag');
    setCombStreak(0);
    setReactionPose('droop');
    setSnagWarning('Snagged against the grain! Sweep right (→) smoothly — streak reset to 0.');
    // Un-smooth the last tuft if partially done so wrong direction genuinely costs progress
    setTufts((prev) => {
      const doneIdx = [...prev].reverse().findIndex((t) => t.smoothed);
      if (doneIdx === -1) return prev;
      const targetIdx = prev.length - 1 - doneIdx;
      return prev.map((t, idx) => (idx === targetIdx ? { ...t, smoothed: false } : t));
    });
    if (snagTimerRef.current) window.clearTimeout(snagTimerRef.current);
    snagTimerRef.current = window.setTimeout(() => {
      setReactionPose('idle');
    }, 550);
  };

  const handleCombMove = (clientX: number, clientY: number) => {
    const coords = getRelativePct(clientX, clientY);
    if (!coords) return;
    setToolPos(coords);

    const prevPx = lastDragPxRef.current;
    lastDragPxRef.current = { x: clientX, y: clientY };
    if (!prevPx) return;

    const dx = clientX - prevPx.x;
    const dy = clientY - prevPx.y;
    const distMoved = Math.hypot(dx, dy);
    if (distMoved < 1.5) return;

    const nearCoat = coords.xPct >= 26 && coords.xPct <= 74 && coords.yPct >= 22 && coords.yPct <= 74;
    if (!nearCoat) return;

    // Distinct backward drag snags!
    if (dx < -5.5 && Math.abs(dx) > Math.abs(dy) * 0.75) {
      triggerSnag();
      return;
    }

    // Forward along grain (left -> right)
    if (dx > 1.8) {
      let smoothedNow = false;
      setTufts((prev) =>
        prev.map((tuft) => {
          if (tuft.smoothed) return tuft;
          const d = Math.hypot(tuft.xPct - coords.xPct, tuft.yPct - coords.yPct);
          if (d <= 12.5) {
            smoothedNow = true;
            return { ...tuft, smoothed: true };
          }
          return tuft;
        }),
      );
      if (smoothedNow) {
        setCombStreak((s) => s + 1);
        setSnagWarning(null);
        setReactionPose('perk');
        const now = performance.now();
        if (now - lastSfxAtRef.current > 110) {
          lastSfxAtRef.current = now;
          playGroomSound('stroke');
        }
      }
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = getRelativePct(e.clientX, e.clientY);
    if (coords) setToolPos(coords);
    if (phase !== 'comb' && phase !== 'trim') return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic pointer
    }
    draggingRef.current = true;
    setToolActive(true);
    lastDragPxRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = getRelativePct(e.clientX, e.clientY);
    if (coords && (phase === 'comb' || phase === 'trim')) {
      setToolPos(coords);
    }
    if (!draggingRef.current || phase !== 'comb') return;
    handleCombMove(e.clientX, e.clientY);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    setToolActive(false);
    lastDragPxRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release error
    }
  };

  const handleSnipTip = (tipId: number, e?: React.MouseEvent | React.PointerEvent) => {
    e?.stopPropagation();
    if (phase !== 'trim') return;
    setStrayTips((prev) =>
      prev.map((tip) => (tip.id === tipId ? { ...tip, trimmed: true } : tip)),
    );
    playGroomSound('snip');
    setReactionPose('hop');
  };

  const handleAccessibleBrushNext = () => {
    if (phase !== 'comb') return;
    const nextTuft = tufts.find((t) => !t.smoothed);
    if (!nextTuft) return;
    setToolPos({ xPct: nextTuft.xPct, yPct: nextTuft.yPct });
    setTufts((prev) =>
      prev.map((t) => (t.id === nextTuft.id ? { ...t, smoothed: true } : t)),
    );
    setCombStreak((s) => s + 1);
    setSnagWarning(null);
    playGroomSound('stroke');
    setReactionPose('perk');
  };

  const renderTangleMark = (tuft: TangleTuft) => {
    if (tuft.smoothed) return null;
    if (profile.category === 'feathers') {
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 drop-shadow-xs" aria-hidden="true">
          <path
            d="M6 26 Q14 14 28 8 Q23 18 14 26 Z"
            fill={secondaryColor}
            stroke="#2D2622"
            strokeWidth="1.8"
          />
          <path d="M9 24 L25 10" stroke="#FFFDF9" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    }
    if (profile.category === 'scales_leaf') {
      return species === 'sprout' ? (
        <svg viewBox="0 0 36 36" className="w-8 h-8 drop-shadow-xs" aria-hidden="true">
          <path
            d="M8 24 Q14 8 28 10 Q24 22 10 26 Z"
            fill="#8BB57E"
            stroke="#2D2622"
            strokeWidth="1.8"
          />
          <path d="M11 23 Q19 16 25 11" fill="none" stroke="#3A543D" strokeWidth="1.4" />
        </svg>
      ) : (
        <svg viewBox="0 0 36 36" className="w-8 h-8 drop-shadow-xs" aria-hidden="true">
          <path
            d="M6 22 Q18 6 30 22 Q18 18 6 22 Z"
            fill={secondaryColor}
            stroke="#2D2622"
            strokeWidth="1.8"
          />
          <path d="M12 19 L24 19" stroke="#2D2622" strokeWidth="1.3" strokeDasharray="2 2" />
        </svg>
      );
    }
    // Mane / fur tangle swirl
    return (
      <svg viewBox="0 0 36 36" className="w-8 h-8 drop-shadow-xs" aria-hidden="true">
        <path
          d="M8 24 L12 10 L18 18 L24 9 L28 24 Z"
          fill={secondaryColor}
          stroke="#2D2622"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  };

  const renderStrayTipSvg = () => {
    if (profile.category === 'feathers') {
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
          <path
            d="M18 30 C13 18 14 10 18 4 C22 10 23 18 18 30 Z"
            fill={primaryColor}
            stroke="#AC5338"
            strokeWidth="2"
          />
          <line x1="8" y1="15" x2="28" y2="15" stroke="#2D2622" strokeWidth="1.5" strokeDasharray="3 2" />
        </svg>
      );
    }
    if (profile.category === 'scales_leaf') {
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
          <path
            d="M18 30 L10 12 Q18 4 26 12 Z"
            fill={species === 'sprout' ? '#D69F4E' : secondaryColor}
            stroke="#AC5338"
            strokeWidth="2"
          />
          <line x1="8" y1="16" x2="28" y2="16" stroke="#2D2622" strokeWidth="1.5" strokeDasharray="3 2" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
        <path
          d="M12 29 L14 11 L19 16 L24 7 L25 29 Z"
          fill={secondaryColor}
          stroke="#AC5338"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <line x1="8" y1="16" x2="28" y2="16" stroke="#2D2622" strokeWidth="1.5" strokeDasharray="3 2" />
      </svg>
    );
  };

  const steps: CareRitualStepMeta[] = [
    {
      id: 'comb',
      label: '1. Comb With Grain (→)',
      statusLabel: phase === 'comb' ? `${smoothedCount}/${tufts.length} · Streak ${combStreak}` : '✓',
      state: phase === 'comb' ? 'active' : 'done',
    },
    {
      id: 'trim',
      label: '2. Snip 3 Stray Tips',
      statusLabel: phase === 'done' ? '✓' : `${trimmedCount}/${strayTips.length}`,
      state: phase === 'trim' ? 'active' : phase === 'done' ? 'done' : 'upcoming',
    },
  ];

  const heading =
    phase === 'comb'
      ? `1. Comb ${petName}'s ${profile.coatNoun} along the grain`
      : phase === 'trim'
        ? `2. Trim 3 highlighted ${profile.tipLabel}s with shears`
        : `${petName} is sleek, trimmed & radiant!`;

  const footerHint =
    phase === 'comb'
      ? profile.step1Hint
      : phase === 'trim'
        ? profile.step2Hint
        : `${petName}'s ${profile.coatNoun.toLowerCase()} feels silky and neat.`;

  return (
    <CareRitualModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="grooming-station-title"
      kickerIcon={<Scissors className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />}
      kickerText={`Grooming Station · ${profile.coatNoun}`}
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
        backgroundColor: '#F6F0E6',
        backgroundImage:
          'radial-gradient(circle at 50% 34%, rgba(255,253,249,0.92), rgba(242,233,219,0.95) 68%, rgba(226,213,196,1))',
      }}
      footerHint={footerHint}
      footerActions={
        phase === 'comb' ? (
          <button
            type="button"
            onClick={handleAccessibleBrushNext}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <span>Brush Along Grain ({tufts.length - smoothedCount} left)</span>
          </button>
        ) : undefined
      }
    >
      {/* Vanity Mirror Arch Backdrop */}
          <div
            className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 w-[230px] h-[250px] rounded-t-full border-2 border-[#D4C3AD] bg-[#FFFDF9]/55"
            aria-hidden="true"
          />

          {/* Grain Direction Arrows (visible in Comb Step) */}
          {phase === 'comb' && (
            <div
              className="pointer-events-none absolute top-4 inset-x-0 flex justify-center z-20"
              aria-hidden="true"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#FFFDF9]/90 border border-[#C6D8C8] text-[11px] font-semibold text-[#3A543D] shadow-xs">
                <span>Grain Direction: Brush Left → Right</span>
                <ArrowRight className="w-3.5 h-3.5" />
                <ArrowRight className="w-3.5 h-3.5 -ml-2 opacity-70" />
              </div>
            </div>
          )}

          {/* Soft Grain Guide Chevrons Across Coat */}
          {phase === 'comb' && (
            <div
              className="pointer-events-none absolute inset-x-0 top-[42%] flex justify-center gap-10 opacity-35 z-15"
              aria-hidden="true"
            >
              <ArrowRight className="w-7 h-7 text-[#3A543D]" />
              <ArrowRight className="w-7 h-7 text-[#3A543D]" />
              <ArrowRight className="w-7 h-7 text-[#3A543D]" />
            </div>
          )}

          {/* Close-Up Zoomed Companion on Cushion Table */}
          <div className="pointer-events-none absolute left-1/2 bottom-[14%] -translate-x-1/2 w-[210px] sm:w-[235px] z-10">
            <ProceduralAnimalSvg
              species={species}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              pattern={pattern}
              accessory={accessory}
              beakGradient={beakGradient}
              mood={snagWarning ? 'determined' : 'happy'}
              stage={growthStage}
              reactionPose={reactionPose}
              idleBreath
              supporterAura={supporterAura}
              messyLevel={phase === 'comb' ? Math.round(((tufts.length - smoothedCount) / tufts.length) * 100) : 0}
              className="w-full h-auto drop-shadow"
            />
          </div>

          {/* Warm Wooden Grooming Table Surface Foreground */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[56px] bg-gradient-to-b from-[#DFC7A9] to-[#C8A882] border-t-2 border-[#B38E66] z-15 flex items-center justify-center"
            aria-hidden="true"
          >
            <span className="text-[11px] font-semibold text-[#4D3B2B]">
              Soft Linen Mat · {profile.coatNoun} Care
            </span>
          </div>

          {/* Step 1: Tangles / Stray Tufts along the Coat */}
          {phase === 'comb' &&
            tufts.map((tuft) =>
              tuft.smoothed ? null : (
                <div
                  key={tuft.id}
                  style={{ left: `${tuft.xPct}%`, top: `${tuft.yPct}%` }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 animate-gentle-appear"
                  title={profile.tuftLabel}
                >
                  {renderTangleMark(tuft)}
                </div>
              ),
            )}

          {/* Step 2: 3 Highlighted Stray Tips to Snip */}
          {phase === 'trim' &&
            strayTips.map((tip, idx) =>
              tip.trimmed ? null : (
                <button
                  key={tip.id}
                  type="button"
                  onPointerDown={(e) => handleSnipTip(tip.id, e)}
                  onClick={(e) => handleSnipTip(tip.id, e)}
                  aria-label={`Trim ${profile.tipLabel} ${idx + 1}`}
                  style={{
                    left: `${tip.xPct}%`,
                    top: `${tip.yPct}%`,
                    transform: `translate(-50%, -50%) rotate(${tip.angleDeg}deg)`,
                    touchAction: 'none',
                  }}
                  className="absolute z-25 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-[#FFFDF9]/85 border-2 border-[#AC5338] shadow-md hover:scale-110 active:scale-90 transition-transform cursor-pointer animate-pulse"
                >
                  {renderStrayTipSvg()}
                </button>
              ),
            )}

          {/* Active Comb or Shears Visual Tool */}
          {phase === 'comb' && (
            <div
              style={{ left: `${toolPos.xPct}%`, top: `${toolPos.yPct}%` }}
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30 transition-transform ${
                toolActive ? 'scale-110' : 'scale-100'
              }`}
              aria-hidden="true"
            >
              <div className="px-3 py-2 rounded-xl bg-[#E3ECE4] border-2 border-[#3A543D] shadow-md flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-[#3A543D]">COMB →</span>
              </div>
            </div>
          )}

          {phase === 'trim' && (
            <div
              style={{ left: `${toolPos.xPct}%`, top: `${toolPos.yPct}%` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30"
              aria-hidden="true"
            >
              <div className="p-2 rounded-full bg-[#F7E8E2] border-2 border-[#AC5338] shadow-md text-[#AC5338]">
                <Scissors className="w-4 h-4" />
              </div>
            </div>
          )}

          {/* Snag Warning Banner inside Stage */}
          {snagWarning && phase === 'comb' && (
            <div className="pointer-events-none absolute bottom-[64px] inset-x-4 flex justify-center z-30">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FBEAEA] border border-[#C95C5C] text-[#8F2D2D] text-xs font-semibold shadow-sm">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{snagWarning}</span>
              </div>
            </div>
          )}

      {/* Sparkling Completion Overlay */}
      {phase === 'done' && (
        <div className="pointer-events-none absolute inset-x-0 top-10 flex justify-center z-30">
          <div className="rounded-2xl bg-[#FFFDF9]/95 border border-[#7D9B82] px-4 py-2 shadow-sm inline-flex items-center gap-2 text-xs font-semibold text-[#3A543D]">
            <Sparkles className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
            <span>
              {alreadyClaimedToday
                ? `Freshly groomed! (Daily +2 Drops already claimed today)`
                : `+2 Sun Drops & +15 Seeds earned!`}
            </span>
          </div>
        </div>
      )}
    </CareRitualModalShell>
  );
}
