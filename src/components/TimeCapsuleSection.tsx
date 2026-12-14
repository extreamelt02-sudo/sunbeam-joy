import { FormEvent, useState } from 'react';
import { Calendar, Lock, MailOpen, Send, Trash2 } from 'lucide-react';
import { CapsuleUnlockPeriod, TimeCapsule } from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';

interface TimeCapsuleSectionProps {
  capsules: TimeCapsule[];
  onCreateCapsule: (letter: string, period: CapsuleUnlockPeriod) => Promise<void>;
  onOpenCapsule: (capsuleId: string) => Promise<void>;
  onDeleteCapsule: (capsuleId: string) => Promise<void>;
}

const PERIOD_OPTIONS: { id: CapsuleUnlockPeriod; label: string }[] = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '6m', label: '6 months' },
];

export function TimeCapsuleSection({
  capsules,
  onCreateCapsule,
  onOpenCapsule,
  onDeleteCapsule,
}: TimeCapsuleSectionProps) {
  const [letter, setLetter] = useState('');
  const [period, setPeriod] = useState<CapsuleUnlockPeriod>('7d');
  const [sealing, setSealing] = useState(false);
  const [justSealed, setJustSealed] = useState(false);

  const nowMs = Date.now();

  const handleSeal = async (e: FormEvent) => {
    e.preventDefault();
    if (sealing || letter.trim().length < 2) return;
    setSealing(true);
    setJustSealed(false);
    try {
      await onCreateCapsule(letter, period);
      setLetter('');
      setJustSealed(true);
    } finally {
      setSealing(false);
    }
  };

  const handleUnseal = async (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    await onOpenCapsule(id);
  };

  return (
    <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8 mt-6">
      <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-8">
        {/* Composer */}
        <form onSubmit={handleSeal}>
          <p className="text-xs font-medium text-[#AC5338] mb-1">Time Capsule to Future Me</p>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] mb-2">
            Seal a kind letter for later
          </h3>
          <p className="text-sm text-[#6B5E55] leading-relaxed mb-4">
            Write something encouraging to your future self. We will lock it in an envelope and
            brighten your homepage with confetti on the day it unlocks.
          </p>

          <textarea
            rows={4}
            maxLength={600}
            value={letter}
            onChange={(e) => {
              setLetter(e.target.value);
              if (justSealed) setJustSealed(false);
            }}
            placeholder="Dear future me, I hope you remember how proud I am of..."
            aria-label="Letter to future self"
            className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-4 py-3 text-sm text-[#2D2622] placeholder:text-[#9A8E84] focus:outline-none focus:ring-2 focus:ring-[#7D9B82] mb-4"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#6B5E55] mr-1">Open in:</span>
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                    period === opt.id
                      ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                      : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={sealing || letter.trim().length < 2}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{sealing ? 'Sealing...' : 'Seal envelope'}</span>
            </button>
          </div>

          {justSealed && (
            <p className="mt-3 text-xs font-medium text-[#3A543D]" aria-live="polite">
              Envelope sealed safely! It will open automatically when its date arrives.
            </p>
          )}
        </form>

        {/* Capsule Shelf */}
        <div>
          <p className="text-xs font-semibold text-[#3A543D] mb-3">
            Your sealed &amp; opened capsules ({capsules.length})
          </p>

          {capsules.length === 0 ? (
            <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] p-8 text-center">
              <p className="text-sm text-[#6B5E55]">
                No capsules yet. Write your first note to future you on the left!
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
              {capsules.map((cap) => {
                const unlockDate = new Date(cap.unlockAtMs).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });
                const isReady = cap.unlockAtMs <= nowMs;

                return (
                  <div
                    key={cap.id}
                    className={`rounded-xl border p-4 ${
                      cap.opened
                        ? 'bg-[#FAF7F2] border-[#EAE2D7]'
                        : isReady
                          ? 'bg-[#E3ECE4] border-[#7D9B82] shadow-xs'
                          : 'bg-[#FAF7F2] border-[#E4DACE]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2 text-xs text-[#6B5E55]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#2D2622]">
                        {cap.opened ? (
                          <MailOpen className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                        )}
                        <span>
                          {cap.opened
                            ? 'Opened capsule'
                            : isReady
                              ? 'Ready to open today!'
                              : `Unlocks ${unlockDate}`}
                        </span>
                      </span>

                      <button
                        type="button"
                        onClick={() => onDeleteCapsule(cap.id)}
                        aria-label="Delete capsule"
                        className="text-[#6B5E55] hover:text-[#AC5338] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {cap.opened ? (
                      <p className="text-sm text-[#2D2622] leading-relaxed whitespace-pre-wrap break-words">
                        {cap.letter}
                      </p>
                    ) : isReady ? (
                      <button
                        type="button"
                        onClick={(e) => handleUnseal(e, cap.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-medium cursor-pointer"
                      >
                        <MailOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open Time Capsule</span>
                      </button>
                    ) : (
                      <p className="text-xs text-[#6B5E55] inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sealed in glowing wax until {unlockDate}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface TimeCapsuleHomepageBannerProps {
  readyCapsules: TimeCapsule[];
  onOpenCapsule: (capsuleId: string) => Promise<void>;
}

export function TimeCapsuleHomepageBanner({
  readyCapsules,
  onOpenCapsule,
}: TimeCapsuleHomepageBannerProps) {
  const [openedLetters, setOpenedLetters] = useState<TimeCapsule[]>([]);

  if (readyCapsules.length === 0 && openedLetters.length === 0) return null;

  const firstReady = readyCapsules[0];

  const handleOpen = async (e: React.MouseEvent<HTMLButtonElement>, cap: TimeCapsule) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    setOpenedLetters((prev) => [...prev, cap]);
    await onOpenCapsule(cap.id);
  };

  return (
    <div className="mt-6 rounded-2xl bg-[#E3ECE4] border border-[#7D9B82] p-5 sm:p-6 animate-gentle-appear">
      {firstReady && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#3A543D] mb-1">
              Time Capsule Unlocked
            </p>
            <h3 className="font-display text-xl font-semibold text-[#2D2622]">
              A letter from Past You has arrived!
            </h3>
          </div>
          <button
            type="button"
            onClick={(e) => handleOpen(e, firstReady)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <MailOpen className="w-4 h-4" aria-hidden="true" />
            <span>Open glowing envelope</span>
          </button>
        </div>
      )}

      {openedLetters.map((cap) => (
        <div key={cap.id} className="mt-4 rounded-xl bg-[#FFFDF9] border border-[#C6D8C8] p-4">
          <p className="text-xs font-semibold text-[#3A543D] mb-1">From Past You</p>
          <p className="font-display text-lg text-[#2D2622] leading-relaxed whitespace-pre-wrap break-words">
            “{cap.letter}”
          </p>
        </div>
      ))}
    </div>
  );
}
