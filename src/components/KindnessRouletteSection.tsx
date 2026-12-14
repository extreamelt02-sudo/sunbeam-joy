import { useEffect, useRef, useState } from 'react';
import { Check, Coffee, Globe2, Heart, RotateCw, Sparkles } from 'lucide-react';
import {
  KINDNESS_ROULETTE_ACTS,
  KINDNESS_ROULETTE_BASELINE,
  KindnessRouletteAct,
  SUPPORT_CONFIG,
} from '../data/content';
import {
  GlobalKindnessRouletteMeta,
  incrementGlobalKindnessRoulette,
  subscribeGlobalKindnessRoulette,
} from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';

interface KindnessRouletteSectionProps {
  isSignedIn: boolean;
  onActCompleted: (act: KindnessRouletteAct) => void;
  onTipClicked: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function playWheelSound(kind: 'spin' | 'done') {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const freqs = kind === 'spin' ? [330, 440, 523.25] : [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.05, now + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + idx * 0.06 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.35);
    });
    window.setTimeout(() => void ctx.close(), 700);
  } catch {
    // Ignore audio context restriction
  }
}

export function KindnessRouletteSection({
  isSignedIn,
  onActCompleted,
  onTipClicked,
}: KindnessRouletteSectionProps) {
  const [globalMeta, setGlobalMeta] = useState<GlobalKindnessRouletteMeta>({
    totalActsCompleted: KINDNESS_ROULETTE_BASELINE,
    lastActLabel: 'Text an Old Friend',
  });
  const [localExtraCount, setLocalExtraCount] = useState(0);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [selectedAct, setSelectedAct] = useState<KindnessRouletteAct>(KINDNESS_ROULETTE_ACTS[0]);
  const [completedCurrentSpin, setCompletedCurrentSpin] = useState(false);
  const [showPayItForward, setShowPayItForward] = useState(false);
  const spinTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = subscribeGlobalKindnessRoulette(setGlobalMeta);
    return () => {
      unsub();
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const sliceAngle = 360 / KINDNESS_ROULETTE_ACTS.length;

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    setCompletedCurrentSpin(false);
    playWheelSound('spin');

    const targetIndex = Math.floor(Math.random() * KINDNESS_ROULETTE_ACTS.length);
    const centerOfSlice = targetIndex * sliceAngle + sliceAngle / 2;
    const targetMod = (360 - centerOfSlice + 360) % 360;
    const currentMod = ((rotationDeg % 360) + 360) % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const nextRotation = rotationDeg + 360 * 4 + delta;

    setRotationDeg(nextRotation);
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      spinTimerRef.current = null;
      setSelectedAct(KINDNESS_ROULETTE_ACTS[targetIndex]);
      setSpinning(false);
    }, 2800);
  };

  const handleMarkDone = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (spinning || completedCurrentSpin) return;
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
    playWheelSound('done');

    setCompletedCurrentSpin(true);
    setShowPayItForward(true);
    onActCompleted(selectedAct);
    window.dispatchEvent(new CustomEvent('sunbeam-coop-contribute', { detail: 1 }));

    if (isSignedIn) {
      try {
        await incrementGlobalKindnessRoulette(selectedAct.label);
      } catch {
        setLocalExtraCount((c) => c + 1);
      }
    } else {
      setLocalExtraCount((c) => c + 1);
    }
  };

  const liveGlobalTotal = globalMeta.totalActsCompleted + localExtraCount;

  return (
    <section className="border-t border-[#E5DDD0] bg-[#FFFDF9] py-14 lg:py-16">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#AC5338] mb-1">
              30-Second Real-World Ripple · +25 Sun Drops
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
              Random Acts of Kindness Roulette
            </h2>
          </div>

          <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#C6D8C8] bg-[#E3ECE4]/70 px-4 py-2.5 text-xs font-semibold text-[#3A543D] tabular-nums self-start md:self-auto">
            <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {liveGlobalTotal.toLocaleString()} acts completed worldwide · Latest: “
              {globalMeta.lastActLabel}”
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-8 items-center">
          {/* Left: Spinning SVG Wheel */}
          <div className="flex flex-col items-center">
            <div className="relative w-[270px] h-[270px] sm:w-[300px] sm:h-[300px]">
              {/* Top Pointer Triangle */}
              <div
                className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[18px] border-t-[#AC5338]"
                aria-hidden="true"
              />

              <svg
                viewBox="0 0 260 260"
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transition: 'transform 2.8s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="w-full h-full drop-shadow-sm"
                aria-label="Random acts of kindness roulette wheel"
              >
                <circle cx="130" cy="130" r="126" fill="#FAF7F2" stroke="#D9CBB8" strokeWidth="4" />
                {KINDNESS_ROULETTE_ACTS.map((act, idx) => {
                  const start = idx * sliceAngle;
                  const end = start + sliceAngle;
                  const mid = start + sliceAngle / 2;
                  const labelPos = polarToCartesian(130, 130, 82, mid);

                  return (
                    <g key={act.id}>
                      <path
                        d={buildSlicePath(130, 130, 122, start, end)}
                        fill={act.color}
                        fillOpacity="0.45"
                        stroke="#D9CBB8"
                        strokeWidth="1.5"
                      />
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="10"
                        fontWeight="700"
                        fill="#2D2622"
                        transform={`rotate(${mid}, ${labelPos.x}, ${labelPos.y})`}
                      >
                        {act.label.split(' ')[0]}
                      </text>
                    </g>
                  );
                })}
                <circle cx="130" cy="130" r="24" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.5" />
                <text
                  x="130"
                  y="131"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10"
                  fontWeight="700"
                  fill="#AC5338"
                >
                  SUN
                </text>
              </svg>
            </div>

            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="mt-5 inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-sm font-semibold cursor-pointer shadow-xs"
            >
              <RotateCw
                className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{spinning ? 'Spinning...' : 'Spin Kindness Wheel'}</span>
            </button>
          </div>

          {/* Right: Active Kindness Prompt + I Did It CTA + Gentle Pay-It-Forward */}
          <div className="rounded-3xl bg-[#FAF7F2] border border-[#E4DACE] p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#3A543D] mb-1">
                  Today’s Micro-Mission · 30 Seconds
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#2D2622]">
                  {selectedAct.label}
                </h3>
              </div>
              <span className="px-3 py-1 rounded-lg bg-[#FBF2DC] border border-[#E5D39E] text-xs font-semibold text-[#7A5410] whitespace-nowrap shrink-0">
                +25 Sun Drops
              </span>
            </div>

            <p className="text-sm sm:text-base text-[#5C5047] leading-relaxed">
              {selectedAct.description}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={spinning || completedCurrentSpin}
                onClick={(e) => void handleMarkDone(e)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                  completedCurrentSpin
                    ? 'bg-[#E3ECE4] border border-[#7D9B82] text-[#3A543D]'
                    : 'bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9]'
                }`}
              >
                {completedCurrentSpin ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Completed! +25 Sun Drops Gifted</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>I Did It! ✨</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={spinning}
                onClick={handleSpin}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
              >
                Try Another Act
              </button>
            </div>

            {showPayItForward && (
              <div className="animate-gentle-appear rounded-2xl bg-[#FFFDF9] border border-[#DFB2A3] p-4 space-y-3">
                <p className="text-xs sm:text-sm font-medium text-[#2D2622]">
                  You just added real kindness to the world! Want to pay it forward by keeping
                  Sunbeam free and ad-free for everyone else?
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={SUPPORT_CONFIG.buyMeACoffeeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onTipClicked}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold"
                  >
                    <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pay it forward — Buy Me a Tea</span>
                  </a>
                  <a
                    href={SUPPORT_CONFIG.paypalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onTipClicked}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                    <span>PayPal Tip</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
