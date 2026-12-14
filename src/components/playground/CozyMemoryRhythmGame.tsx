import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Music, Play, RotateCcw, Sparkles } from 'lucide-react';
import { triggerPastelConfetti } from '../../utils/confetti';

interface CozyMemoryRhythmGameProps {
  onRewardEarned: (xpEarned: number, sunDropsEarned: number) => void;
}

type MemoryIconKind =
  | 'teacup'
  | 'cat'
  | 'sunflower'
  | 'vinyl'
  | 'lantern'
  | 'honey'
  | 'croissant'
  | 'cloud';

interface MemoryCard {
  uid: string;
  kind: MemoryIconKind;
  label: string;
  bg: string;
}

const MEMORY_DECK_DEFS: { kind: MemoryIconKind; label: string; bg: string }[] = [
  { kind: 'teacup', label: 'Warm Tea', bg: '#F7E8E2' },
  { kind: 'cat', label: 'Napping Cat', bg: '#FBF2DC' },
  { kind: 'sunflower', label: 'Sunflower', bg: '#F8EED3' },
  { kind: 'vinyl', label: 'Cozy Vinyl', bg: '#E8E3DC' },
  { kind: 'lantern', label: 'Paper Lantern', bg: '#E3ECE4' },
  { kind: 'honey', label: 'Golden Honey', bg: '#FDF0D5' },
  { kind: 'croissant', label: 'Butter Pastry', bg: '#F5E4D3' },
  { kind: 'cloud', label: 'Soft Cloud', bg: '#E4EEF5' },
];

function CozyCardIcon({ kind }: { kind: MemoryIconKind }) {
  switch (kind) {
    case 'teacup':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
          <path d="M12 18 H32 V29 C32 34 27 37 22 37 C17 37 12 34 12 29 Z" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.2" />
          <path d="M32 21 C37 21 37 29 32 29" fill="none" stroke="#2D2622" strokeWidth="2.2" />
          <path d="M18 11 Q20 7 18 4 M25 11 Q27 7 25 4" fill="none" stroke="#AC5338" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
          <ellipse cx="24" cy="28" rx="14" ry="11" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2.2" />
          <polygon points="13,20 15,10 21,17" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2" />
          <polygon points="35,20 33,10 27,17" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2" />
          <path d="M18 26 H21 M27 26 H30" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'sunflower':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
          <line x1="24" y1="26" x2="24" y2="42" stroke="#3A543D" strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="19" r="11" fill="#F4C458" stroke="#2D2622" strokeWidth="2" />
          <circle cx="24" cy="19" r="5" fill="#6B4423" />
        </svg>
      );
    case 'vinyl':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="#2D2622" />
          <circle cx="24" cy="24" r="9" fill="none" stroke="#6B5E55" strokeWidth="1.2" />
          <circle cx="24" cy="24" r="5" fill="#AC5338" />
          <circle cx="24" cy="24" r="1.5" fill="#FFFDF9" />
        </svg>
      );
    case 'lantern':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
          <line x1="24" y1="6" x2="24" y2="12" stroke="#2D2622" strokeWidth="2.2" />
          <rect x="14" y="12" width="20" height="24" rx="8" fill="#F6D585" stroke="#2D2622" strokeWidth="2.2" />
          <line x1="15" y1="20" x2="33" y2="20" stroke="#AC5338" strokeWidth="1.5" />
          <line x1="15" y1="28" x2="33" y2="28" stroke="#AC5338" strokeWidth="1.5" />
        </svg>
      );
    case 'honey':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
          <rect x="14" y="15" width="20" height="22" rx="6" fill="#E5B869" stroke="#2D2622" strokeWidth="2.2" />
          <rect x="16" y="10" width="16" height="5" rx="2" fill="#AC5338" stroke="#2D2622" strokeWidth="2" />
          <circle cx="24" cy="26" r="4" fill="#FFFDF9" opacity="0.65" />
        </svg>
      );
    case 'croissant':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
          <path d="M10 29 C12 16 36 16 38 29 C34 34 14 34 10 29 Z" fill="#D99B52" stroke="#2D2622" strokeWidth="2.2" />
          <path d="M18 19 L20 31 M28 19 L26 31" stroke="#9B6429" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'cloud':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
          <path d="M14 32 H34 C38 32 40 28 38 24 C37 21 34 20 32 20 C30 14 20 14 17 20 C12 20 10 24 11 28 C11 30 13 32 14 32 Z" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.2" />
        </svg>
      );
  }
}

interface MarimbaPad {
  id: number;
  label: string;
  noteName: string;
  freq: number;
  idleClass: string;
  litClass: string;
}

const MARIMBA_PADS: MarimbaPad[] = [
  {
    id: 0,
    label: 'Sage Breeze',
    noteName: 'C4',
    freq: 261.63,
    idleClass: 'bg-[#E3ECE4] border-[#A7C3AA] text-[#2D2622]',
    litClass: 'bg-[#7D9B82] border-[#3A543D] text-[#FFFDF9] scale-[1.03] shadow-md',
  },
  {
    id: 1,
    label: 'Sunbeam Tea',
    noteName: 'E4',
    freq: 329.63,
    idleClass: 'bg-[#FBF2DC] border-[#E5D39E] text-[#2D2622]',
    litClass: 'bg-[#F4C458] border-[#B98520] text-[#2D2622] scale-[1.03] shadow-md',
  },
  {
    id: 2,
    label: 'Peach Dusk',
    noteName: 'G4',
    freq: 392.0,
    idleClass: 'bg-[#F7E8E2] border-[#DFB2A3] text-[#2D2622]',
    litClass: 'bg-[#AC5338] border-[#7E341D] text-[#FFFDF9] scale-[1.03] shadow-md',
  },
  {
    id: 3,
    label: 'Honey Glow',
    noteName: 'A4',
    freq: 440.0,
    idleClass: 'bg-[#EAE4F2] border-[#C1B5D4] text-[#2D2622]',
    litClass: 'bg-[#7C6899] border-[#52406E] text-[#FFFDF9] scale-[1.03] shadow-md',
  },
];

function playMarimbaTone(freq: number) {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    overtone.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.45);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.025, now);
    overGain.gain.exponentialRampToValueAtTime(0.0002, now + 0.2);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.48);
    overtone.stop(now + 0.48);
    window.setTimeout(() => void ctx.close(), 650);
  } catch {
    // Ignore audio context restriction
  }
}

function buildShuffledDeck(pairCount: 6 | 8): MemoryCard[] {
  const chosen = MEMORY_DECK_DEFS.slice(0, pairCount);
  const doubled = [...chosen, ...chosen].map((def, idx) => ({
    uid: `${def.kind}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    kind: def.kind,
    label: def.label,
    bg: def.bg,
  }));
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

export function CozyMemoryRhythmGame({ onRewardEarned }: CozyMemoryRhythmGameProps) {
  const [mode, setMode] = useState<'cards' | 'rhythm'>('cards');

  // Mode 1: Cozy Card Flip state
  const [pairCount, setPairCount] = useState<6 | 8>(6);
  const [cards, setCards] = useState<MemoryCard[]>(() => buildShuffledDeck(6));
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedKinds, setMatchedKinds] = useState<MemoryIconKind[]>([]);
  const [moves, setMoves] = useState(0);
  const [boardBusy, setBoardBusy] = useState(false);
  const [cardsWon, setCardsWon] = useState(false);

  // Mode 2: Lo-Fi Marimba Rhythm Match state
  const [rhythmLevel, setRhythmLevel] = useState(1);
  const [rhythmSeq, setRhythmSeq] = useState<number[]>([]);
  const [rhythmPhase, setRhythmPhase] = useState<'idle' | 'playing' | 'input' | 'won' | 'miss'>('idle');
  const [playerStep, setPlayerStep] = useState(0);
  const [activePad, setActivePad] = useState<number | null>(null);

  const timersRef = useRef<number[]>([]);
  const onRewardRef = useRef(onRewardEarned);
  useEffect(() => {
    onRewardRef.current = onRewardEarned;
  }, [onRewardEarned]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const startNewCardDeck = (count: 6 | 8 = pairCount) => {
    clearTimers();
    setPairCount(count);
    setCards(buildShuffledDeck(count));
    setFlippedIndices([]);
    setMatchedKinds([]);
    setMoves(0);
    setBoardBusy(false);
    setCardsWon(false);
  };

  const handleCardFlip = (idx: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (boardBusy || cardsWon) return;
    if (flippedIndices.includes(idx)) return;
    const card = cards[idx];
    if (matchedKinds.includes(card.kind)) return;

    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      setBoardBusy(true);
      const [firstIdx, secondIdx] = nextFlipped;
      const firstCard = cards[firstIdx];
      const secondCard = cards[secondIdx];

      if (firstCard.kind === secondCard.kind) {
        playMarimbaTone(MARIMBA_PADS[matchedKinds.length % MARIMBA_PADS.length].freq);
        const nextMatched = [...matchedKinds, firstCard.kind];
        setMatchedKinds(nextMatched);
        setFlippedIndices([]);
        setBoardBusy(false);

        if (nextMatched.length === pairCount) {
          setCardsWon(true);
          const rect = e.currentTarget.getBoundingClientRect();
          triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
          onRewardRef.current(pairCount === 8 ? 30 : 20, pairCount === 8 ? 3 : 2);
        }
      } else {
        const t = window.setTimeout(() => {
          setFlippedIndices([]);
          setBoardBusy(false);
        }, 720);
        timersRef.current.push(t);
      }
    }
  };

  const playSequence = useCallback(
    (seq: number[]) => {
      clearTimers();
      setRhythmPhase('playing');
      setPlayerStep(0);

      seq.forEach((padId, stepIdx) => {
        const startT = window.setTimeout(() => {
          setActivePad(padId);
          playMarimbaTone(MARIMBA_PADS[padId].freq);
          const offT = window.setTimeout(() => {
            setActivePad(null);
          }, 340);
          timersRef.current.push(offT);
        }, stepIdx * 540 + 280);
        timersRef.current.push(startT);
      });

      const doneT = window.setTimeout(() => {
        setRhythmPhase('input');
      }, seq.length * 540 + 360);
      timersRef.current.push(doneT);
    },
    [clearTimers],
  );

  const startRhythmLevel = (level = 1) => {
    const seqLen = Math.min(9, level + 2);
    const nextSeq = Array.from({ length: seqLen }, () => Math.floor(Math.random() * 4));
    setRhythmLevel(level);
    setRhythmSeq(nextSeq);
    playSequence(nextSeq);
  };

  const handlePadPress = (padId: number, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (rhythmPhase !== 'input') return;
    setActivePad(padId);
    playMarimbaTone(MARIMBA_PADS[padId].freq);
    const offT = window.setTimeout(() => setActivePad(null), 220);
    timersRef.current.push(offT);

    if (rhythmSeq[playerStep] !== padId) {
      setRhythmPhase('miss');
      return;
    }

    const nextStep = playerStep + 1;
    setPlayerStep(nextStep);
    if (nextStep >= rhythmSeq.length) {
      setRhythmPhase('won');
      if (e) {
        const rect = e.currentTarget.getBoundingClientRect();
        triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
      }
      onRewardRef.current(15 + rhythmLevel * 3, 2);
    }
  };

  const matchedCountText = useMemo(
    () => `${matchedKinds.length}/${pairCount} pairs`,
    [matchedKinds.length, pairCount],
  );

  return (
    <div className="animate-gentle-appear space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#3A543D] mb-0.5">
            Calm Focus Mini-Games · Earns Seeds XP &amp; Sun Drops
          </p>
          <h3 className="font-display text-2xl font-semibold text-[#2D2622]">
            Cozy Memory &amp; Lo-Fi Rhythm Match
          </h3>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2ECE1] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('cards')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'cards' ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs' : 'text-[#6B5E55]'
            }`}
          >
            Cozy Card Flip
          </button>
          <button
            type="button"
            onClick={() => setMode('rhythm')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              mode === 'rhythm' ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs' : 'text-[#6B5E55]'
            }`}
          >
            <Music className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
            <span>Lo-Fi Marimba Match</span>
          </button>
        </div>
      </div>

      {mode === 'cards' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] px-4 py-3">
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => startNewCardDeck(6)}
                className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  pairCount === 6
                    ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                    : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622]'
                }`}
              >
                Gentle (6 pairs)
              </button>
              <button
                type="button"
                onClick={() => startNewCardDeck(8)}
                className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                  pairCount === 8
                    ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                    : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622]'
                }`}
              >
                Deep (8 pairs)
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs text-[#6B5E55] tabular-nums">
              <span>{matchedCountText}</span>
              <span>{moves} moves</span>
              <button
                type="button"
                onClick={() => startNewCardDeck(pairCount)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E4DACE] bg-[#FFFDF9] text-[#2D2622] font-medium cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Shuffle</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
            {cards.map((card, idx) => {
              const isFlipped = flippedIndices.includes(idx);
              const isMatched = matchedKinds.includes(card.kind);
              const revealed = isFlipped || isMatched;

              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={(e) => handleCardFlip(idx, e)}
                  aria-label={revealed ? card.label : 'Hidden cozy card'}
                  style={revealed ? { backgroundColor: card.bg } : undefined}
                  className={`min-h-[92px] sm:min-h-[104px] rounded-2xl border p-3 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    isMatched
                      ? 'border-[#7D9B82] ring-1 ring-[#7D9B82]/50'
                      : revealed
                        ? 'border-[#AC5338] shadow-xs'
                        : 'bg-[#F4EFE6] border-[#DFD5C6] hover:bg-[#EDE4D6]'
                  }`}
                >
                  {revealed ? (
                    <>
                      <CozyCardIcon kind={card.kind} />
                      <span className="text-[11px] font-semibold text-[#2D2622]">{card.label}</span>
                    </>
                  ) : (
                    <Sparkles className="w-5 h-5 text-[#B4A698]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {cardsWon && (
            <div className="max-w-2xl mx-auto rounded-2xl bg-[#E3ECE4] border border-[#7D9B82] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#3A543D]">
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  All {pairCount} cozy pairs matched in {moves} moves! +{pairCount === 8 ? 30 : 20}{' '}
                  Seeds XP &amp; +{pairCount === 8 ? 3 : 2} Sun Drops awarded.
                </span>
              </div>
              <button
                type="button"
                onClick={() => startNewCardDeck(pairCount)}
                className="px-4 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                Deal New Deck
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="max-w-xl mx-auto space-y-5">
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#AC5338]">
                Level {rhythmLevel} · Pattern of {Math.min(9, rhythmLevel + 2)} warm notes
              </p>
              <p className="text-xs text-[#6B5E55]">
                {rhythmPhase === 'idle' && 'Press Listen & Play to hear a gentle C-major marimba melody.'}
                {rhythmPhase === 'playing' && 'Listen closely as the warm tiles glow...'}
                {rhythmPhase === 'input' &&
                  `Your turn! Repeat the pattern (${playerStep}/${rhythmSeq.length})`}
                {rhythmPhase === 'won' && 'Harmonic match! +Sun Drops & Seeds XP earned.'}
                {rhythmPhase === 'miss' && 'No rush—listen again or try this gentle phrase anew.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {rhythmPhase === 'miss' && (
                <button
                  type="button"
                  onClick={() => playSequence(rhythmSeq)}
                  className="px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-xs font-semibold text-[#2D2622] cursor-pointer"
                >
                  Replay Pattern
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  startRhythmLevel(rhythmPhase === 'won' ? rhythmLevel + 1 : rhythmLevel)
                }
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {rhythmPhase === 'won'
                    ? `Next Level (${rhythmLevel + 1})`
                    : rhythmPhase === 'idle'
                      ? 'Listen & Play'
                      : 'Restart Phrase'}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {MARIMBA_PADS.map((pad) => {
              const isLit = activePad === pad.id;
              return (
                <button
                  key={pad.id}
                  type="button"
                  disabled={rhythmPhase === 'playing'}
                  onClick={(e) => handlePadPress(pad.id, e)}
                  className={`min-h-[116px] rounded-2xl border-2 p-4 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer select-none ${
                    isLit ? pad.litClass : `${pad.idleClass} hover:brightness-95`
                  }`}
                >
                  <span className="font-display text-lg font-semibold">{pad.label}</span>
                  <span className="text-xs opacity-75 tabular-nums">Note {pad.noteName}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
