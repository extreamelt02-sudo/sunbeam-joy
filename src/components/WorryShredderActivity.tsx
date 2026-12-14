import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Feather, RotateCcw } from 'lucide-react';
import { SHREDDER_CALMING_MESSAGES } from '../data/content';

interface WorryShredderActivityProps {
  onComplete: () => void;
}

type ShredPhase = 'writing' | 'shredding' | 'released';

export function WorryShredderActivity({ onComplete }: WorryShredderActivityProps) {
  const [worryText, setWorryText] = useState('');
  const [phase, setPhase] = useState<ShredPhase>('writing');
  const [calmingMessage, setCalmingMessage] = useState(SHREDDER_CALMING_MESSAGES[0]);
  const [validationError, setValidationError] = useState(false);

  const shredTimerRef = useRef<number | null>(null);
  const rewardTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shredTimerRef.current) window.clearTimeout(shredTimerRef.current);
      if (rewardTimerRef.current) window.clearTimeout(rewardTimerRef.current);
    };
  }, []);

  const handleLetItGo = () => {
    const trimmed = worryText.trim();
    if (!trimmed) {
      setValidationError(true);
      return;
    }

    setValidationError(false);
    const nextMessage =
      SHREDDER_CALMING_MESSAGES[Math.floor(Math.random() * SHREDDER_CALMING_MESSAGES.length)];
    setCalmingMessage(nextMessage);
    setPhase('shredding');

    shredTimerRef.current = window.setTimeout(() => {
      setPhase('released');
      setWorryText('');
      rewardTimerRef.current = window.setTimeout(() => {
        onComplete();
      }, 1400);
    }, 1150);
  };

  const handleReset = () => {
    if (shredTimerRef.current) window.clearTimeout(shredTimerRef.current);
    if (rewardTimerRef.current) window.clearTimeout(rewardTimerRef.current);
    setPhase('writing');
    setWorryText('');
    setValidationError(false);
  };

  const words = worryText.trim().split(/\s+/);
  const third = Math.ceil(words.length / 3);
  const stripOne = words.slice(0, third).join(' ');
  const stripTwo = words.slice(third, third * 2).join(' ');
  const stripThree = words.slice(third * 2).join(' ');

  return (
    <div className="animate-gentle-appear">
      <div className="flex items-center justify-between gap-4 mb-5 text-xs text-[#6B5E55]">
        <span>Private · Nothing is saved or sent anywhere</span>
        <span>The Worry Shredder</span>
      </div>

      {phase === 'writing' && (
        <div>
          <label
            htmlFor="worry-input"
            className="block text-xl sm:text-2xl font-semibold text-[#2D2622] mb-2 font-display"
          >
            What is weighing on your mind right now?
          </label>
          <p className="text-sm text-[#6B5E55] mb-5 leading-relaxed">
            Type out a lingering stress, an awkward thought, or something on tomorrow’s list, then
            watch it dissolve.
          </p>

          <textarea
            id="worry-input"
            rows={4}
            value={worryText}
            onChange={(e) => {
              setWorryText(e.target.value);
              if (validationError && e.target.value.trim()) {
                setValidationError(false);
              }
            }}
            placeholder="e.g., Feeling behind on my inbox, or worrying about a conversation tomorrow..."
            className={`w-full rounded-xl border bg-[#FFFDF9] px-4 py-3.5 text-base text-[#2D2622] placeholder:text-[#9A8E84] transition-colors focus:outline-none focus:ring-2 focus:ring-[#7D9B82] ${
              validationError ? 'border-[#AC5338]' : 'border-[#E4DACE]'
            }`}
          />

          {validationError && (
            <p className="mt-2 text-xs font-medium text-[#AC5338]">
              Write even one small word or worry first so we can let it go together.
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setWorryText('Trying to get everything right all at once today.');
                setValidationError(false);
              }}
              className="text-xs font-medium text-[#6B5E55] hover:text-[#2D2622] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              Fill with a gentle example
            </button>

            <button
              type="button"
              onClick={handleLetItGo}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AC5338] cursor-pointer"
            >
              <Feather className="w-4 h-4" aria-hidden="true" />
              <span>Let it go</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'shredding' && (
        <div className="py-8" aria-live="polite">
          <p className="text-xs text-[#6B5E55] mb-4 text-center">Releasing into the quiet...</p>
          <div className="grid grid-cols-3 gap-3 max-w-xl mx-auto">
            <div className="animate-shred-left rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-4 text-sm text-[#6B5E55] min-h-[110px] overflow-hidden">
              {stripOne || worryText}
            </div>
            <div className="animate-shred-center rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-4 text-sm text-[#6B5E55] min-h-[110px] overflow-hidden">
              {stripTwo || '···'}
            </div>
            <div className="animate-shred-right rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-4 text-sm text-[#6B5E55] min-h-[110px] overflow-hidden">
              {stripThree || '···'}
            </div>
          </div>
        </div>
      )}

      {phase === 'released' && (
        <div
          className="animate-gentle-appear rounded-2xl bg-[#E3ECE4] border border-[#C6D8C8] p-6 sm:p-8"
          aria-live="polite"
        >
          <p className="text-xs font-semibold text-[#3A543D] mb-2">Breathe out slowly</p>
          <h3 className="text-2xl font-semibold text-[#2D2622] leading-snug mb-6 text-balance">
            {calmingMessage}
          </h3>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onComplete}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D] cursor-pointer"
            >
              <span>Open my reward</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#B8CEBA] bg-[#FFFDF9] hover:bg-[#F5F9F5] text-[#2D2622] text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Shred another worry</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
