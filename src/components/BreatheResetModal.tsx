import { useEffect, useRef, useState } from 'react';
import { Gamepad2, Volume2, VolumeX, Wind, X } from 'lucide-react';
import { BREATHE_AFFIRMATIONS } from '../data/content';
import { SupportTipBar } from './SupportTipBar';

type BreathingMode = '478' | 'box';

interface BreatheResetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToPlayground: () => void;
  onSupportClicked?: () => void;
}

interface PhaseInfo {
  label: string;
  scale: number;
  chordHz: number[];
  targetFilterHz: number;
}

function getPhaseState(mode: BreathingMode, elapsedSec: number): PhaseInfo {
  if (mode === '478') {
    const cycle = elapsedSec % 19;
    if (cycle < 4) {
      const p = cycle / 4;
      return {
        label: 'Inhale gently through your nose...',
        scale: 0.72 + p * 0.42,
        chordHz: [261.63, 329.63, 392.0, 493.88], // Cmaj7
        targetFilterHz: 520 + p * 480,
      };
    }
    if (cycle < 11) {
      return {
        label: 'Hold softly and let your shoulders drop...',
        scale: 1.14,
        chordHz: [349.23, 440.0, 523.25, 659.25], // Fmaj7
        targetFilterHz: 780,
      };
    }
    const p = (cycle - 11) / 8;
    return {
      label: 'Exhale slowly like mist drifting away...',
      scale: 1.14 - p * 0.42,
      chordHz: [196.0, 293.66, 392.0, 493.88], // G6
      targetFilterHz: 660 - p * 340,
    };
  }

  // Box breathing 4-4-4-4
  const cycle = elapsedSec % 16;
  if (cycle < 4) {
    const p = cycle / 4;
    return {
      label: 'Inhale slowly (1... 2... 3... 4)',
      scale: 0.72 + p * 0.42,
      chordHz: [261.63, 329.63, 392.0, 493.88],
      targetFilterHz: 500 + p * 450,
    };
  }
  if (cycle < 8) {
    return {
      label: 'Hold gently in calm stillness...',
      scale: 1.14,
      chordHz: [349.23, 440.0, 523.25, 659.25],
      targetFilterHz: 740,
    };
  }
  if (cycle < 12) {
    const p = (cycle - 8) / 4;
    return {
      label: 'Exhale softly (1... 2... 3... 4)',
      scale: 1.14 - p * 0.42,
      chordHz: [196.0, 293.66, 392.0, 493.88],
      targetFilterHz: 620 - p * 280,
    };
  }
  return {
    label: 'Rest at the bottom of the breath...',
    scale: 0.72,
    chordHz: [220.0, 261.63, 329.63, 392.0], // Am7
    targetFilterHz: 360,
  };
}

export function BreatheResetModal({
  isOpen,
  onClose,
  onJumpToPlayground,
  onSupportClicked,
}: BreatheResetModalProps) {
  const [mode, setMode] = useState<BreathingMode>('478');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [affirmationIdx] = useState(() =>
    Math.floor(Math.random() * BREATHE_AFFIRMATIONS.length),
  );

  const audioRef = useRef<{
    ctx: AudioContext | null;
    oscs: OscillatorNode[];
    filter: BiquadFilterNode | null;
    master: GainNode | null;
  }>({ ctx: null, oscs: [], filter: null, master: null });

  // Reset session when opened
  useEffect(() => {
    if (!isOpen) return;
    setSecondsLeft(60);
    setElapsedMs(0);
  }, [isOpen]);

  // Smooth 100ms animation tick & 60s countdown
  useEffect(() => {
    if (!isOpen || secondsLeft <= 0) return;
    const start = Date.now() - elapsedMs;
    const id = window.setInterval(() => {
      const nextElapsed = Date.now() - start;
      setElapsedMs(nextElapsed);
      const nextLeft = Math.max(0, 60 - Math.floor(nextElapsed / 1000));
      setSecondsLeft(nextLeft);
    }, 80);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, secondsLeft <= 0]);

  // Synthesized harmonic breathing chord progression
  useEffect(() => {
    if (!isOpen || !soundEnabled || secondsLeft <= 0) {
      if (audioRef.current.ctx) {
        void audioRef.current.ctx.close();
        audioRef.current = { ctx: null, oscs: [], filter: null, master: null };
      }
      return;
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.value = 0.001;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.connect(master);
    master.connect(ctx.destination);

    const initialFreqs = [261.63, 329.63, 392.0, 493.88];
    const oscs = initialFreqs.map((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.35 : 0.2;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });

    master.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 1.2);
    audioRef.current = { ctx, oscs, filter, master };

    return () => {
      void ctx.close();
      audioRef.current = { ctx: null, oscs: [], filter: null, master: null };
    };
  }, [isOpen, soundEnabled, secondsLeft <= 0]);

  const phase = getPhaseState(mode, elapsedMs / 1000);

  // Glide harmonic chord tones smoothly with breath phase
  useEffect(() => {
    const eng = audioRef.current;
    if (!eng.ctx || !eng.filter || eng.oscs.length === 0) return;
    const now = eng.ctx.currentTime;
    eng.filter.frequency.setTargetAtTime(phase.targetFilterHz, now, 0.35);
    eng.oscs.forEach((osc, idx) => {
      const target = phase.chordHz[idx] ?? phase.chordHz[0];
      osc.frequency.setTargetAtTime(target, now, 0.45);
    });
  }, [phase.targetFilterHz, phase.chordHz]);

  if (!isOpen) return null;

  const finished = secondsLeft <= 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#212A22] text-[#FAF7F2] flex flex-col justify-between p-6 sm:p-10 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="breathe-modal-title"
    >
      {/* Top Bar */}
      <div className="max-w-4xl w-full mx-auto flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Wind className="w-5 h-5 text-[#E5B869]" aria-hidden="true" />
          <span className="font-display text-lg font-semibold">Breathe &amp; Reset</span>
        </div>

        <div className="flex items-center gap-2">
          {!finished && (
            <>
              <button
                type="button"
                onClick={() => setMode(mode === '478' ? 'box' : '478')}
                className="px-3.5 py-1.5 rounded-xl border border-[#495A4B] bg-[#2C372D] text-xs font-medium text-[#E3ECE4] hover:bg-[#38473A] cursor-pointer whitespace-nowrap shrink-0"
              >
                {mode === '478' ? 'Pattern: 4-7-8 Relax' : 'Pattern: 4-4-4-4 Box'}
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                aria-label={soundEnabled ? 'Mute breathing chords' : 'Play breathing chords'}
                className="p-2 rounded-xl border border-[#495A4B] bg-[#2C372D] text-[#E3ECE4] hover:bg-[#38473A] cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit 60-second reset"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#495A4B] bg-[#2C372D] hover:bg-[#38473A] text-xs font-medium text-[#FAF7F2] cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Center Breathing Orb OR Completion Affirmation */}
      <div className="max-w-xl w-full mx-auto text-center my-auto py-8">
        {!finished ? (
          <>
            <p className="text-xs font-medium text-[#C6D8C8] tabular-nums mb-6">
              {secondsLeft}s remaining · Follow the glowing orb
            </p>

            <div className="relative w-64 h-64 mx-auto flex items-center justify-center mb-8">
              <div
                className="w-44 h-44 rounded-full bg-gradient-to-br from-[#E5B869] via-[#7D9B82] to-[#3A543D] shadow-[0_0_80px_rgba(229,184,105,0.35)] transition-transform duration-150 flex items-center justify-center"
                style={{ transform: `scale(${phase.scale})` }}
              >
                <div className="w-24 h-24 rounded-full bg-[#FAF7F2]/20 backdrop-blur-xs" />
              </div>
            </div>

            <h2
              id="breathe-modal-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF7F2] mb-4"
            >
              {phase.label}
            </h2>

            <button
              type="button"
              onClick={() => setSecondsLeft(0)}
              className="text-xs text-[#C6D8C8] hover:text-[#FAF7F2] underline underline-offset-4 cursor-pointer"
            >
              Skip to calm summary
            </button>
          </>
        ) : (
          <div className="animate-gentle-appear rounded-3xl bg-[#2B362C] border border-[#495A4B] p-8">
            <p className="text-xs font-semibold text-[#E5B869] mb-2">60-Second Reset Complete</p>
            <h2
              id="breathe-modal-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF7F2] leading-snug mb-4"
            >
              “{BREATHE_AFFIRMATIONS[affirmationIdx]}”
            </h2>
            <p className="text-sm text-[#D5E3D7] mb-7">
              Take one more sip of water. Whenever you feel ready, step gently into a quiet game or
              return to your day.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToPlayground();
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#2D2622] text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Gamepad2 className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />
                <span>Play a calming Playground game</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSecondsLeft(60);
                  setElapsedMs(0);
                }}
                className="px-4 py-3 rounded-xl border border-[#495A4B] text-xs font-medium text-[#FAF7F2] hover:bg-[#38473A] cursor-pointer whitespace-nowrap shrink-0"
              >
                Repeat 60s
              </button>
            </div>

            <div className="border-t border-[#495A4B] pt-5 text-left">
              <p className="text-xs text-[#C6D8C8] mb-3">
                Did this quiet reset help steady your breath? Keep Sunbeam ad-free:
              </p>
              <SupportTipBar compact onTipClicked={onSupportClicked} />
            </div>
          </div>
        )}
      </div>

      <div className="max-w-4xl w-full mx-auto text-center text-xs text-[#A3B8A6]">
        No rush · Press Close anytime to return to Sunbeam
      </div>
    </div>
  );
}
