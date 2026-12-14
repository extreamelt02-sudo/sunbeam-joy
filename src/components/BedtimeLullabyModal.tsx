import { useCallback, useEffect, useRef, useState } from 'react';
import { Lamp, Moon, Music, RotateCcw, Sparkles } from 'lucide-react';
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

type LullabyPhase = 'lamp' | 'chime' | 'blanket' | 'done';

const CHIME_NOTES = [
  { id: 0, label: 'Do', symbol: '♩', freq: 523.25, color: '#F4C458', glow: 'rgba(244,196,88,0.5)' },
  { id: 1, label: 'Mi', symbol: '♪', freq: 659.25, color: '#9CC7A8', glow: 'rgba(156,199,168,0.5)' },
  { id: 2, label: 'Sol', symbol: '♫', freq: 783.99, color: '#8BB9E0', glow: 'rgba(139,185,224,0.5)' },
  { id: 3, label: 'La', symbol: '♬', freq: 880.0, color: '#D8A6E0', glow: 'rgba(216,166,224,0.5)' },
] as const;

// Calm 4-note lullaby sequence (Do -> Sol -> Mi -> La)
const LULLABY_PHRASE = [0, 2, 1, 3];

interface BedtimeLullabyModalProps {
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
  onCompleteLullaby: (wasFirstToday: boolean) => void;
}

export function BedtimeLullabyModal({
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
  onCompleteLullaby,
}: BedtimeLullabyModalProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingBlanketRef = useRef(false);
  const lastDragYRef = useRef<number | null>(null);
  const completedEmittedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const [phase, setPhase] = useState<LullabyPhase>('lamp');
  const [lampDimmed, setLampDimmed] = useState(false);
  const [matchedIndex, setMatchedIndex] = useState(0);
  const [isPlayingPhrase, setIsPlayingPhrase] = useState(false);
  const [activePulseNoteId, setActivePulseNoteId] = useState<number | null>(null);
  const [chimeFeedback, setChimeFeedback] = useState<string | null>(null);
  const [blanketPct, setBlanketPct] = useState(14);
  const [reactionPose, setReactionPose] = useState<AnimalReactionPose>('idle');
  const [isMuted, setIsMuted] = useState<boolean>(() => isGlobalSfxMuted());

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Subscribe to global mute toggle cleanly
  useEffect(() => {
    setIsMuted(isGlobalSfxMuted());
    return subscribeGlobalSfxMute(setIsMuted);
  }, []);

  // Reset cleanly whenever opened or closed
  useEffect(() => {
    if (!isOpen) {
      clearScheduledTimers();
      stopAllCareTones();
      draggingBlanketRef.current = false;
      lastDragYRef.current = null;
      return undefined;
    }
    clearScheduledTimers();
    stopAllCareTones();
    setPhase('lamp');
    setLampDimmed(false);
    setMatchedIndex(0);
    setIsPlayingPhrase(false);
    setActivePulseNoteId(null);
    setChimeFeedback(null);
    setBlanketPct(14);
    setReactionPose('idle');
    draggingBlanketRef.current = false;
    lastDragYRef.current = null;
    completedEmittedRef.current = false;
    return () => {
      clearScheduledTimers();
      stopAllCareTones();
    };
  }, [isOpen, clearScheduledTimers]);

  const playChimeSequence = useCallback(
    (customMessage?: string) => {
      clearScheduledTimers();
      stopAllCareTones();
      setIsPlayingPhrase(true);
      setActivePulseNoteId(null);
      if (customMessage) setChimeFeedback(customMessage);

      LULLABY_PHRASE.forEach((noteId, stepIdx) => {
        const startMs = stepIdx * 540 + 180;
        scheduleTimer(() => {
          const note = CHIME_NOTES[noteId];
          setActivePulseNoteId(noteId);
          playCareTone({
            freq: note.freq,
            durationSec: 0.44,
            type: 'sine',
            peakGain: 0.055,
          });
        }, startMs);

        scheduleTimer(() => {
          setActivePulseNoteId((curr) => (curr === noteId ? null : curr));
        }, startMs + 370);
      });

      const doneMs = LULLABY_PHRASE.length * 540 + 260;
      scheduleTimer(() => {
        setIsPlayingPhrase(false);
        setActivePulseNoteId(null);
      }, doneMs);
    },
    [clearScheduledTimers, scheduleTimer],
  );

  // Trigger initial phrase playback automatically when entering chime step
  useEffect(() => {
    if (!isOpen || phase !== 'chime') return undefined;
    playChimeSequence('Watch the glowing notes & match all 4 chimes softly.');
    return undefined;
  }, [isOpen, phase, playChimeSequence]);

  // Trigger dreamy completion when blanket covers the pet >= 95%
  useEffect(() => {
    if (isOpen && phase === 'blanket' && blanketPct >= 95 && !completedEmittedRef.current) {
      completedEmittedRef.current = true;
      setBlanketPct(100);
      setPhase('done');
      draggingBlanketRef.current = false;
      setReactionPose('idle');
      playCareTone({ freq: 523.25, durationSec: 0.5, startOffsetSec: 0, type: 'sine', peakGain: 0.05 });
      playCareTone({ freq: 659.25, durationSec: 0.65, startOffsetSec: 0.14, type: 'sine', peakGain: 0.045 });
      playCareTone({ freq: 783.99, durationSec: 0.85, startOffsetSec: 0.3, type: 'sine', peakGain: 0.04 });
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect) {
        triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
      } else {
        triggerPastelConfetti();
      }
      onCompleteLullaby(!alreadyClaimedToday);
    }
  }, [alreadyClaimedToday, blanketPct, isOpen, onCompleteLullaby, phase]);

  const handleToggleLamp = (e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    const nextDimmed = !lampDimmed;
    setLampDimmed(nextDimmed);
    playCareTone({ freq: nextDimmed ? 392 : 523.25, durationSec: 0.18, type: 'triangle', peakGain: 0.045 });
    if (nextDimmed && phase === 'lamp') {
      scheduleTimer(() => {
        setPhase('chime');
      }, 360);
    }
  };

  const handleTapChime = (noteId: number, e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    if (phase !== 'chime' || isPlayingPhrase) return;
    const note = CHIME_NOTES[noteId];
    setActivePulseNoteId(noteId);
    playCareTone({
      freq: note.freq,
      durationSec: 0.36,
      type: 'sine',
      peakGain: 0.06,
    });
    scheduleTimer(() => {
      setActivePulseNoteId((curr) => (curr === noteId ? null : curr));
    }, 260);

    const expected = LULLABY_PHRASE[matchedIndex];
    if (noteId === expected) {
      const nextMatched = matchedIndex + 1;
      setMatchedIndex(nextMatched);
      setReactionPose('perk');
      if (nextMatched >= LULLABY_PHRASE.length) {
        setChimeFeedback('Beautiful! All 4 notes matched — now pull up the quilt.');
        playSfx('chime');
        scheduleTimer(() => {
          setPhase('blanket');
          setReactionPose('idle');
        }, 420);
      } else {
        setChimeFeedback(`Matched note ${nextMatched} of 4!`);
      }
    } else {
      // Gentle non-punitive replay
      setMatchedIndex(0);
      setReactionPose('idle');
      playCareTone({ freq: 349.23, durationSec: 0.3, type: 'sine', peakGain: 0.035 });
      scheduleTimer(() => {
        playChimeSequence('No rush — listening back to the 4 notes softly...');
      }, 420);
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'blanket') return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer environments
    }
    draggingBlanketRef.current = true;
    lastDragYRef.current = e.clientY;
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'blanket' || !draggingBlanketRef.current || lastDragYRef.current === null) return;
    const dy = lastDragYRef.current - e.clientY; // positive when dragging upward
    lastDragYRef.current = e.clientY;
    if (dy > 0.6) {
      setBlanketPct((prev) => Math.min(100, prev + dy * 0.48));
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingBlanketRef.current = false;
    lastDragYRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release mismatch
    }
  };

  const handleTapPullBlanket = () => {
    if (phase !== 'blanket') return;
    playCareTone({ freq: 440, durationSec: 0.2, type: 'sine', peakGain: 0.035 });
    setBlanketPct((prev) => Math.min(100, prev + 32));
  };

  const steps: CareRitualStepMeta[] = [
    {
      id: 'lamp',
      label: '1. Dim Lamp',
      statusLabel: lampDimmed ? '✓' : 'Tap lamp',
      state: phase === 'lamp' ? 'active' : 'done',
    },
    {
      id: 'chime',
      label: '2. 4 Chimes',
      statusLabel: phase === 'blanket' || phase === 'done' ? '✓' : `${matchedIndex}/4`,
      state: phase === 'chime' ? 'active' : phase === 'lamp' ? 'upcoming' : 'done',
    },
    {
      id: 'blanket',
      label: '3. Tuck Quilt',
      statusLabel: phase === 'done' ? 'Zzz ✓' : `${Math.round(blanketPct)}%`,
      state: phase === 'blanket' ? 'active' : phase === 'done' ? 'done' : 'upcoming',
    },
  ];

  const heading =
    phase === 'lamp'
      ? `1. Switch off the bedside lamp to dim ${petName}'s room`
      : phase === 'chime'
        ? `2. Follow the 4 gentle chimes with ${petName}`
        : phase === 'blanket'
          ? `3. Drag the cozy blanket up to tuck ${petName} in`
          : `${petName} is peacefully asleep · Zzz`;

  const footerHint =
    phase === 'lamp'
      ? 'Tap the brass bedside lamp on the left to soften the room into twilight.'
      : phase === 'chime'
        ? 'Tap the 4 glowing chimes in order. Wrong notes simply replay gently without any penalty.'
        : phase === 'blanket'
          ? 'Drag upward across the quilt (or tap Tuck Blanket Up) to settle your pet to sleep.'
          : `${petName} is cozy beneath the stars.`;

  return (
    <CareRitualModalShell
      isOpen={isOpen}
      onClose={onClose}
      titleId="bedtime-lullaby-title"
      kickerIcon={<Moon className="w-3.5 h-3.5 text-[#5A6794]" aria-hidden="true" />}
      kickerText={`Bedtime Lullaby · ${petName}`}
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
        background: lampDimmed
          ? 'linear-gradient(180deg, #1B2138 0%, #272E4A 65%, #37313D 100%)'
          : 'linear-gradient(180deg, #3D3647 0%, #574855 62%, #6D5B56 100%)',
        transition: 'background 450ms ease',
      }}
      footerHint={footerHint}
      footerActions={
        <>
          {phase === 'chime' && (
            <button
              type="button"
              disabled={isPlayingPhrase}
              onClick={() => playChimeSequence('Listening closely to all 4 gentle notes...')}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#5A6794] hover:bg-[#49557D] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isPlayingPhrase ? 'Playing Phrase...' : 'Replay Phrase'}</span>
            </button>
          )}
          {phase === 'blanket' && (
            <button
              type="button"
              onClick={handleTapPullBlanket}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tuck Blanket Up ({Math.round(blanketPct)}%)</span>
            </button>
          )}
        </>
      }
    >
      {/* Twinkling Starry Window */}
      <div
        className="pointer-events-none absolute top-4 right-6 w-28 h-32 rounded-2xl border-2 border-[#727A9E] overflow-hidden"
        style={{
          background: lampDimmed
            ? 'linear-gradient(180deg, #0E1326 0%, #1F294D 100%)'
            : 'linear-gradient(180deg, #2A3253 0%, #44496D 100%)',
        }}
        aria-hidden="true"
      >
        <div className="absolute top-3 left-4 w-5 h-5 rounded-full bg-[#F9E7A8] shadow-[0_0_12px_rgba(249,231,168,0.65)]" />
        <span className="absolute top-5 right-5 w-1.5 h-1.5 rounded-full bg-white/90 animate-pulse" />
        <span className="absolute top-12 left-7 w-1 h-1 rounded-full bg-white/75 animate-pulse" />
        <span className="absolute top-16 right-8 w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse" />
        <div className="absolute inset-x-0 top-1/2 h-0.5 bg-[#727A9E]" />
        <div className="absolute inset-y-0 left-1/2 w-0.5 bg-[#727A9E]" />
      </div>

      {/* Warm Amber Halo when Lamp is On */}
      {!lampDimmed && (
        <div
          className="pointer-events-none absolute -top-10 -left-10 w-64 h-64 rounded-full bg-[#F8D07A]/30 blur-2xl transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Interactive Bedside Brass Lamp */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={handleToggleLamp}
        aria-label={lampDimmed ? 'Lamp dimmed (click to toggle)' : 'Dim bedside lamp'}
        style={{ touchAction: 'none' }}
        className={`absolute top-5 left-5 z-30 flex flex-col items-center p-2 rounded-2xl border transition-all cursor-pointer min-w-[64px] min-h-[64px] ${
          phase === 'lamp' && !lampDimmed
            ? 'bg-[#FFFDF9]/15 border-[#F4C458] shadow-[0_0_18px_rgba(244,196,88,0.45)] animate-pulse'
            : 'bg-[#FFFDF9]/10 border-white/15 hover:bg-[#FFFDF9]/15'
        }`}
      >
        <Lamp
          className={`w-6 h-6 ${lampDimmed ? 'text-[#A0A8C8]' : 'text-[#F7CE6D]'}`}
          aria-hidden="true"
        />
        <span className="mt-1 text-[10px] font-semibold text-[#FFFDF9]">
          {lampDimmed ? 'Dimmed ✓' : 'Dim Lamp'}
        </span>
      </button>

      {/* 4 Chime Star Bells Bar (Step 2) */}
      {(phase === 'chime' || phase === 'blanket' || phase === 'done') && (
        <div className="absolute top-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 w-[260px] sm:w-[320px]">
          <div className="grid grid-cols-4 gap-2 w-full">
            {CHIME_NOTES.map((note) => {
              const isPulsing = activePulseNoteId === note.id;
              const isNextStepHint =
                phase === 'chime' && !isPlayingPhrase && LULLABY_PHRASE[matchedIndex] === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  disabled={phase !== 'chime' || isPlayingPhrase}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleTapChime(note.id, e);
                  }}
                  aria-label={`Play ${note.label} chime`}
                  style={{
                    touchAction: 'none',
                    borderColor: isPulsing ? '#FFFDF9' : note.color,
                    backgroundColor: isPulsing ? note.color : 'rgba(22, 27, 46, 0.84)',
                    boxShadow: isPulsing
                      ? `0 0 22px ${note.glow}, 0 0 8px #FFFDF9`
                      : isNextStepHint && isMuted
                        ? `0 0 12px ${note.glow}`
                        : undefined,
                  }}
                  className={`min-h-[48px] rounded-2xl border-2 flex flex-col items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                    isPulsing ? 'scale-110 text-[#1F2335]' : 'text-[#FFFDF9] hover:scale-105'
                  }`}
                >
                  <span className="text-base leading-none font-bold">{note.symbol}</span>
                  <span className="text-[10px] font-semibold mt-0.5">{note.label}</span>
                </button>
              );
            })}
          </div>

          {phase === 'chime' && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-[#111524]/80 border border-white/15 text-[11px] text-[#E6EAF5]">
              <Music className="w-3 h-3 text-[#F4C458] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {chimeFeedback || `Matched ${matchedIndex}/4 notes`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Companion Nestling in Bed */}
      <div className="pointer-events-none absolute left-1/2 bottom-[14%] -translate-x-1/2 w-[162px] sm:w-[178px] z-10">
        {phase === 'done' && (
          <div
            className="absolute -top-6 right-2 flex items-center gap-1 text-sm font-bold text-[#FCE39D] animate-bounce"
            aria-hidden="true"
          >
            <span>Z</span>
            <span className="text-xs opacity-80">z</span>
            <span className="text-[10px] opacity-65">z</span>
          </div>
        )}
        <ProceduralAnimalSvg
          species={species}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          pattern={pattern}
          accessory={accessory}
          beakGradient={beakGradient}
          mood={phase === 'done' ? 'sleeping' : 'happy'}
          stage={growthStage}
          reactionPose={reactionPose}
          idleBreath
          supporterAura={supporterAura}
          className="w-full h-auto drop-shadow"
        />
      </div>

      {/* Wooden Bed Frame & Soft Pillow Base */}
      <div
        className="pointer-events-none absolute left-1/2 bottom-2 -translate-x-1/2 w-[84%] max-w-[400px] h-[54px] rounded-t-2xl rounded-b-xl bg-[#5C4438] border-2 border-[#2C211C] z-5"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 bottom-[42px] -translate-x-1/2 w-[54%] max-w-[240px] h-[24px] rounded-full bg-[#F5EFE6] border border-[#C9BCAC] z-6"
        aria-hidden="true"
      />

      {/* Draggable Cozy Patchwork Blanket Overlay */}
      <div
        className="pointer-events-none absolute left-1/2 bottom-3 -translate-x-1/2 w-[78%] max-w-[360px] rounded-t-3xl rounded-b-xl border-2 border-[#3C2F2A] z-20 transition-[height] duration-100 overflow-hidden shadow-lg"
        style={{
          height: `${Math.round(28 + (blanketPct / 100) * 112)}px`,
          background:
            'repeating-linear-gradient(135deg, #C77259 0px, #C77259 22px, #D78B73 22px, #D78B73 44px)',
        }}
        aria-hidden="true"
      >
        <div className="h-3.5 w-full bg-[#F4EBD9] border-b border-[#B7A690]" />
        {phase === 'blanket' && (
          <div className="mt-2 text-center text-[11px] font-bold text-[#FFFDF9] drop-shadow">
            ↑ Drag Blanket Up ({Math.round(blanketPct)}%)
          </div>
        )}
      </div>

      {/* Peaceful Sleep Completion Banner */}
      {phase === 'done' && (
        <div className="pointer-events-none absolute inset-x-0 top-20 flex justify-center z-30">
          <div className="rounded-2xl bg-[#FFFDF9]/95 border border-[#7D9B82] px-4 py-2 shadow-sm inline-flex items-center gap-2 text-xs font-semibold text-[#3A543D]">
            <Sparkles className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
            <span>
              {alreadyClaimedToday
                ? `Sweet dreams! (Daily +2 Drops already claimed today)`
                : `+2 Sun Drops & +15 Seeds earned!`}
            </span>
          </div>
        </div>
      )}
    </CareRitualModalShell>
  );
}
