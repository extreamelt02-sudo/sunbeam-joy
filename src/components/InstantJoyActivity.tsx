import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { THOUGHTFUL_COMPLIMENTS } from '../data/content';
import { triggerPastelConfetti } from '../utils/confetti';

interface InstantJoyActivityProps {
  onComplete: () => void;
}

export function InstantJoyActivity({ onComplete }: InstantJoyActivityProps) {
  const [complimentIndex, setComplimentIndex] = useState<number | null>(null);
  const [hasTriggeredModal, setHasTriggeredModal] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const modalTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (modalTimerRef.current) window.clearTimeout(modalTimerRef.current);
    };
  }, []);

  const handleGenerateJoy = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    } else {
      triggerPastelConfetti();
    }

    let nextIdx = Math.floor(Math.random() * THOUGHTFUL_COMPLIMENTS.length);
    if (complimentIndex !== null && THOUGHTFUL_COMPLIMENTS.length > 1) {
      while (nextIdx === complimentIndex) {
        nextIdx = Math.floor(Math.random() * THOUGHTFUL_COMPLIMENTS.length);
      }
    }
    setComplimentIndex(nextIdx);

    if (!hasTriggeredModal) {
      setHasTriggeredModal(true);
      modalTimerRef.current = window.setTimeout(() => {
        onComplete();
      }, 1500);
    }
  };

  const activeCompliment =
    complimentIndex !== null ? THOUGHTFUL_COMPLIMENTS[complimentIndex] : null;

  return (
    <div className="animate-gentle-appear">
      <div className="flex items-center justify-between gap-4 mb-5 text-xs text-[#6B5E55]">
        <span>Instant Pick-Me-Up</span>
        <span>Instant Joy</span>
      </div>

      <h3 className="text-xl sm:text-2xl font-semibold text-[#2D2622] mb-2 text-balance">
        Need a sincere reminder right now?
      </h3>
      <p className="text-sm text-[#6B5E55] mb-6 leading-relaxed max-w-xl">
        Press the button below for a thoughtful note written to brighten your afternoon, paired
        with a quiet burst of confetti.
      </p>

      {activeCompliment && (
        <div
          key={complimentIndex}
          className="animate-gentle-appear rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8 mb-6"
          aria-live="polite"
        >
          <p className="font-display text-xl sm:text-2xl text-[#2D2622] leading-relaxed text-balance">
            “{activeCompliment}”
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          ref={buttonRef}
          type="button"
          onClick={handleGenerateJoy}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-medium transition-transform duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AC5338] cursor-pointer"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>{activeCompliment ? 'Send another compliment' : 'Give me a dose of joy'}</span>
        </button>

        {activeCompliment && (
          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D] cursor-pointer"
          >
            <span>Open my reward</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
