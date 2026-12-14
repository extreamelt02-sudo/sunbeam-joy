import { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Flame, Sparkles, Users, Zap } from 'lucide-react';
import {
  HourlyCoopChallengeState,
  contributeHourlyCoopChallenge,
  getDefaultHourlyCoopState,
  subscribeHourlyCoopChallenge,
} from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';
import { emitJoyPulse } from '../utils/joyPulseBus';

interface HourlyCoopChallengeBannerProps {
  user: User | null;
  onGoldenHourChange?: (active: boolean) => void;
  onQuickSparkReward?: () => void;
}

export function HourlyCoopChallengeBanner({
  user,
  onGoldenHourChange,
  onQuickSparkReward,
}: HourlyCoopChallengeBannerProps) {
  const [coop, setCoop] = useState<HourlyCoopChallengeState>(() => getDefaultHourlyCoopState());
  const [localBoost, setLocalBoost] = useState(0);
  const [localContributors, setLocalContributors] = useState(0);
  const [localGoldenUntilMs, setLocalGoldenUntilMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [cooldownUntilMs, setCooldownUntilMs] = useState(0);

  const isVerified = Boolean(user && user.emailVerified);
  const isVerifiedRef = useRef(isVerified);
  isVerifiedRef.current = isVerified;

  const contributedHourRef = useRef<string | null>(null);
  const prevGoldenRef = useRef<boolean>(false);

  useEffect(() => {
    const unsub = subscribeHourlyCoopChallenge((next) => {
      setCoop(next);
      setLocalBoost(0);
      setLocalContributors(0);
    });
    return () => unsub();
  }, []);

  // Listen to global coop contribution events from Space Fidget, Park Playdates, Roulette, & Daily Rituals
  useEffect(() => {
    const handleCoopEvent = (e: Event) => {
      const detail = Number((e as CustomEvent<number>).detail);
      const delta = Number.isFinite(detail) && detail > 0 ? Math.min(15, Math.round(detail)) : 1;
      const currentTemplate = getDefaultHourlyCoopState();

      if (isVerifiedRef.current) {
        const isFirstThisHour = contributedHourRef.current !== currentTemplate.hourKey;
        contributedHourRef.current = currentTemplate.hourKey;
        void contributeHourlyCoopChallenge(delta, isFirstThisHour).catch(() => {
          setLocalBoost((b) => b + delta);
        });
      } else {
        setLocalBoost((prev) => {
          const next = prev + delta;
          if (coop.currentCount + next >= coop.targetCount && localGoldenUntilMs < Date.now()) {
            setLocalGoldenUntilMs(Date.now() + 10 * 60 * 1000);
          }
          return next;
        });
        if (contributedHourRef.current !== currentTemplate.hourKey) {
          contributedHourRef.current = currentTemplate.hourKey;
          setLocalContributors((c) => c + 1);
        }
      }
    };

    window.addEventListener('sunbeam-coop-contribute', handleCoopEvent);
    return () => window.removeEventListener('sunbeam-coop-contribute', handleCoopEvent);
  }, [coop.currentCount, coop.targetCount, localGoldenUntilMs]);

  const effectiveGoldenUntilMs = Math.max(coop.goldenHourUntilMs, localGoldenUntilMs);
  const goldenRemainingMs = Math.max(0, effectiveGoldenUntilMs - nowMs);
  const goldenActive = goldenRemainingMs > 0;

  // Tick timer smoothly during Golden Hour or button cooldown
  useEffect(() => {
    if (!goldenActive && cooldownUntilMs <= nowMs) return undefined;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [goldenActive, cooldownUntilMs, nowMs]);

  // Notify parent App when Golden Hour turns on/off & celebrate transition
  useEffect(() => {
    onGoldenHourChange?.(goldenActive);
    if (goldenActive && !prevGoldenRef.current) {
      triggerPastelConfetti(window.innerWidth * 0.5, 160);
      emitJoyPulse('ritual', 'Community unlocked 10-minute Golden Hour (2x XP & Sun Drops)!');
    }
    prevGoldenRef.current = goldenActive;
  }, [goldenActive, onGoldenHourChange]);

  const currentTotal = coop.currentCount + localBoost;
  const targetTotal = Math.max(10, coop.targetCount);
  const pct = Math.min(100, Math.round((currentTotal / targetTotal) * 100));
  const contributors = Math.max(1, coop.contributorsCount + localContributors);

  const goldenMins = String(Math.floor(goldenRemainingMs / 60000)).padStart(2, '0');
  const goldenSecs = String(Math.floor((goldenRemainingMs % 60000) / 1000)).padStart(2, '0');
  const buttonLocked = cooldownUntilMs > nowMs;

  const handleManualBoost = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (buttonLocked) return;
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
    setNowMs(Date.now());
    setCooldownUntilMs(Date.now() + 2500);
    window.dispatchEvent(new CustomEvent('sunbeam-coop-contribute', { detail: 1 }));
    onQuickSparkReward?.();
  };

  return (
    <div
      className={`mt-6 rounded-2xl border p-4 sm:p-5 transition-all duration-300 ${
        goldenActive
          ? 'bg-gradient-to-r from-[#FDF1CF] via-[#FFF6DE] to-[#F7E8D8] border-[#E0B152] shadow-sm'
          : 'bg-[#FFFDF9] border-[#E4DACE]'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold ${
                goldenActive
                  ? 'bg-[#E5AE58] text-[#2D2622]'
                  : 'bg-[#E3ECE4] text-[#3A543D]'
              }`}
            >
              {goldenActive ? (
                <>
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>GOLDEN HOUR ACTIVE · 2× XP &amp; SUN DROPS ({goldenMins}:{goldenSecs})</span>
                </>
              ) : (
                <>
                  <Flame className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                  <span>Hourly Community Co-Op Goal</span>
                </>
              )}
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B5E55] tabular-nums">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{contributors} neighbors pitching in</span>
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[#2D2622]">
              {coop.title}
            </h2>
            <span className="text-xs sm:text-sm font-semibold text-[#AC5338] tabular-nums whitespace-nowrap">
              {currentTotal.toLocaleString()} / {targetTotal.toLocaleString()} {coop.unitLabel} ({pct}%)
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-[#EFE7DA] overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                goldenActive
                  ? 'bg-gradient-to-r from-[#E5AE58] via-[#AC5338] to-[#7D9B82]'
                  : 'bg-gradient-to-r from-[#7D9B82] via-[#E5B869] to-[#AC5338]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>

          <p className="text-[11px] text-[#6B5E55]">
            {goldenActive
              ? 'Community milestone hit! Every activity, game, high-five, and ritual grants DOUBLE Seeds & Sun Drops right now.'
              : 'Space Fidget pops, Kindness Wheel spins, Park High-Fives, and daily check-ins fill this bar for a 10-min Golden Hour!'}
          </p>
        </div>

        <button
          type="button"
          disabled={buttonLocked}
          onClick={handleManualBoost}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            goldenActive
              ? 'bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9]'
              : 'bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9]'
          } disabled:opacity-65`}
        >
          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{buttonLocked ? 'Added Spark ✓' : 'Add +1 Spark ⚡'}</span>
        </button>
      </div>
    </div>
  );
}
