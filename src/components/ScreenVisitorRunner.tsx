import { useEffect, useState } from 'react';
import { SanctuaryAccessory, SanctuarySpecies } from '../data/content';
import { triggerPastelConfetti } from '../utils/confetti';
import { ProceduralAnimalSvg } from './ProceduralAnimals';

export interface ScreenVisitorDetail {
  kind: 'confetti' | 'running_cat' | 'sparkle' | 'pet_visit';
  label?: string;
  species?: SanctuarySpecies;
  primaryColor?: string;
  secondaryColor?: string;
  accessory?: SanctuaryAccessory;
}

interface ActiveRunner {
  id: string;
  label: string;
  species: SanctuarySpecies;
  primaryColor: string;
  secondaryColor: string;
  accessory: SanctuaryAccessory;
}

interface SparkleMote {
  id: string;
  leftPercent: number;
  delayMs: number;
  size: number;
}

const EVENT_NAME = 'sunbeam-spawn-screen-visitor';

export function spawnScreenVisitor(detail: ScreenVisitorDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<ScreenVisitorDetail>(EVENT_NAME, { detail }));
}

export function ScreenVisitorRunner() {
  const [runners, setRunners] = useState<ActiveRunner[]>([]);
  const [sparkles, setSparkles] = useState<SparkleMote[]>([]);

  useEffect(() => {
    const timers: number[] = [];

    const handler = (rawEvent: Event) => {
      const custom = rawEvent as CustomEvent<ScreenVisitorDetail>;
      const detail = custom.detail;
      if (!detail) return;

      if (detail.kind === 'confetti') {
        triggerPastelConfetti();
        return;
      }

      if (detail.kind === 'sparkle') {
        triggerPastelConfetti(window.innerWidth * 0.5, window.innerHeight * 0.25);
        const batchId = `spk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const nextMotes: SparkleMote[] = Array.from({ length: 18 }, (_, i) => ({
          id: `${batchId}_${i}`,
          leftPercent: 8 + Math.random() * 84,
          delayMs: Math.round(Math.random() * 650),
          size: 12 + Math.round(Math.random() * 14),
        }));
        setSparkles((prev) => [...prev.slice(-24), ...nextMotes]);
        const tid = window.setTimeout(() => {
          setSparkles((prev) => prev.filter((m) => !m.id.startsWith(batchId)));
        }, 3400);
        timers.push(tid);
        return;
      }

      // running_cat or pet_visit
      const runnerId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const isCat = detail.kind === 'running_cat';
      const nextRunner: ActiveRunner = {
        id: runnerId,
        label:
          detail.label ||
          (isCat ? 'Pippa zoomed past with good vibes!' : 'Visiting your table to say hi!'),
        species: detail.species ?? (isCat ? 'cat' : 'flamingo'),
        primaryColor: detail.primaryColor ?? (isCat ? '#E5A163' : '#F08B98'),
        secondaryColor: detail.secondaryColor ?? (isCat ? '#FFFDF9' : '#FADCE0'),
        accessory: detail.accessory ?? (isCat ? 'scarf' : 'flower_crown'),
      };

      setRunners((prev) => [...prev.slice(-2), nextRunner]);
      const tid = window.setTimeout(() => {
        setRunners((prev) => prev.filter((r) => r.id !== runnerId));
      }, 5200);
      timers.push(tid);
    };

    window.addEventListener(EVENT_NAME, handler);
    return () => {
      window.removeEventListener(EVENT_NAME, handler);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  if (runners.length === 0 && sparkles.length === 0) return null;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
      aria-live="polite"
      aria-atomic="false"
    >
      {/* Golden Sparkle Shower */}
      {sparkles.map((mote) => (
        <span
          key={mote.id}
          className="animate-sunbeam-sparkle absolute top-4 select-none"
          style={{
            left: `${mote.leftPercent}%`,
            animationDelay: `${mote.delayMs}ms`,
            fontSize: `${mote.size}px`,
          }}
        >
          ✨
        </span>
      ))}

      {/* Scurrying Pet / Cat across bottom of viewport */}
      {runners.map((runner, idx) => (
        <div
          key={runner.id}
          className="animate-sunbeam-runner fixed left-0 flex flex-col items-center"
          style={{ bottom: `${20 + idx * 36}px` }}
        >
          <div className="mb-1 px-3 py-1 rounded-xl bg-[#FFFDF9]/95 border border-[#E4DACE] shadow-md text-[11px] font-semibold text-[#2D2622] whitespace-nowrap">
            {runner.label}
          </div>
          <div className="w-24 h-24 drop-shadow-md">
            <ProceduralAnimalSvg
              species={runner.species}
              primaryColor={runner.primaryColor}
              secondaryColor={runner.secondaryColor}
              accessory={runner.accessory}
              mood="happy"
              className="w-full h-full"
            />
          </div>
        </div>
      ))}
    </div>
  );
}
