import { useEffect, useState } from 'react';
import { Award, Check, Flame, PawPrint, Share2, Sparkles, Timer } from 'lucide-react';
import {
  DailyStreakStepId,
  DailyThreeStepState,
  STREAK_MILESTONE_DAYS,
  readDailyThreeStepState,
  reconcileExternalProfileStreak,
  subscribeDailyThreeStepStreak,
} from '../utils/dailyStreak';
import { formatFreshTodayBadge, useLocalDateKey } from '../utils/dailyRotation';

interface DailyThreeStepStreakProps {
  externalStreakCount?: number;
  externalLastCheckInDate?: string;
  compact?: boolean;
  onJumpToStep?: (step: DailyStreakStepId) => void;
  onOpenShareCard?: (highlight: string, statBadge?: string) => void;
}

const STEP_META: {
  id: DailyStreakStepId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'challenge', label: "Today's Daily Challenge", shortLabel: 'Daily Challenge' },
  { id: 'sprint', label: 'Study Sprint', shortLabel: 'Study Sprint' },
  { id: 'care', label: 'Daily Pet Care', shortLabel: 'Daily Pet Care' },
];

export function DailyThreeStepStreak({
  externalStreakCount = 0,
  externalLastCheckInDate,
  compact = false,
  onJumpToStep,
  onOpenShareCard,
}: DailyThreeStepStreakProps) {
  const todayKey = useLocalDateKey();
  const [streakState, setStreakState] = useState<DailyThreeStepState>(() =>
    readDailyThreeStepState(todayKey),
  );

  useEffect(() => {
    setStreakState(readDailyThreeStepState(todayKey));
    return subscribeDailyThreeStepStreak(setStreakState);
  }, [todayKey]);

  useEffect(() => {
    if (externalStreakCount > 0) {
      setStreakState(
        reconcileExternalProfileStreak(externalStreakCount, externalLastCheckInDate),
      );
    }
  }, [externalStreakCount, externalLastCheckInDate]);

  const completedCount = streakState.completedSteps.length;
  const isLitToday = streakState.lastActiveDate === todayKey || completedCount > 0;
  const displayDays = Math.max(
    streakState.streakCount,
    isLitToday ? Math.max(1, externalStreakCount) : 0,
  );
  const highestMilestone =
    [...streakState.unlockedMilestones].sort((a, b) => b - a)[0] ?? null;

  return (
    <div
      className={`rounded-2xl border transition-colors ${
        isLitToday
          ? 'border-[#E2B783] bg-gradient-to-r from-[#FBF2DC]/85 via-[#FFFDF9] to-[#E3ECE4]/70'
          : 'border-[#E4DACE] bg-[#FFFDF9]'
      } ${compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Flame Badge & Status */}
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold tabular-nums shrink-0 ${
              isLitToday
                ? 'bg-[#AC5338] border-[#96442B] text-[#FFFDF9]'
                : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#2D2622]'
            }`}
          >
            <Flame
              className={`w-4 h-4 ${isLitToday ? 'text-[#F9D67A] fill-[#F9D67A]' : 'text-[#AC5338]'}`}
              aria-hidden="true"
            />
            <span>{displayDays}-Day Streak</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#2D2622]">
              <span>Daily 3-Step Sunbeam Streak</span>
              <span className="text-[#3A543D] tabular-nums">· {completedCount}/3 today</span>
              <span className="hidden sm:inline text-[#6B5E55] font-normal">
                · {formatFreshTodayBadge(todayKey)}
              </span>
            </div>
            <p className="text-[11px] text-[#6B5E55]">
              {isLitToday
                ? 'Today’s flame is lit! Keep going for extra Sun Drops or return tomorrow.'
                : 'Complete any 1 daily step below to keep your streak warm today.'}
            </p>
          </div>
        </div>

        {/* 3 Daily Steps */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {STEP_META.map((step) => {
            const done = streakState.completedSteps.includes(step.id);
            const Icon =
              step.id === 'challenge'
                ? Sparkles
                : step.id === 'sprint'
                  ? Timer
                  : PawPrint;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onJumpToStep?.(step.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  done
                    ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#294A2D]'
                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#5C5047] hover:bg-[#F2ECE1]'
                } ${onJumpToStep ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {done ? (
                  <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                ) : (
                  <Icon className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                )}
                <span>{compact ? step.shortLabel : step.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Shareable Streak Milestone Badges (3, 7, 14, 30 days) */}
      <div className="mt-3 pt-2.5 border-t border-[#EAE2D7] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-[#6B5E55] mr-1">
            <Award className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
            <span>Milestones:</span>
          </span>
          {STREAK_MILESTONE_DAYS.map((days) => {
            const unlocked = displayDays >= days || streakState.unlockedMilestones.includes(days);
            if (unlocked && onOpenShareCard) {
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() =>
                    onOpenShareCard(
                      `Unlocked the ${days}-Day Sunbeam Streak Milestone Badge!`,
                      `🔥 ${days}-Day Streak Milestone`,
                    )
                  }
                  title={`Share your ${days}-day Streak Milestone Badge`}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border border-[#7D9B82] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#294A2D] font-semibold cursor-pointer tabular-nums"
                >
                  <span>{days}d Badge ✓</span>
                  <Share2 className="w-3 h-3" aria-hidden="true" />
                </button>
              );
            }
            return (
              <span
                key={days}
                className={`inline-flex items-center px-2 py-0.5 rounded-lg border tabular-nums ${
                  unlocked
                    ? 'border-[#7D9B82] bg-[#E3ECE4] text-[#294A2D] font-semibold'
                    : 'border-[#E4DACE] bg-[#FAF7F2] text-[#8C7F75]'
                }`}
              >
                {days}d{unlocked ? ' ✓' : ''}
              </span>
            );
          })}
        </div>

        {onOpenShareCard && (
          <button
            type="button"
            onClick={() =>
              onOpenShareCard(
                highestMilestone
                  ? `Unlocked ${highestMilestone}-Day Streak Milestone Badge (${displayDays}-day active streak)`
                  : `Keeping my ${Math.max(1, displayDays)}-Day Sunbeam Streak glowing today!`,
                highestMilestone
                  ? `🔥 ${highestMilestone}-Day Milestone Badge`
                  : `🔥 ${Math.max(1, displayDays)}-Day Sunbeam Streak`,
              )
            }
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#AC5338] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {highestMilestone
                ? `Share ${highestMilestone}-Day Badge`
                : 'Share Streak Card'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
