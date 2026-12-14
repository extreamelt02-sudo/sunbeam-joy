import { useEffect, useState } from 'react';
import { Calendar, Check, Flame, Sparkles } from 'lucide-react';
import { User } from 'firebase/auth';
import { getDailyPrompt } from '../data/content';
import {
  UserProfile,
  getLastNDaysKeys,
  getYesterdayKey,
  recordDailyCheckIn,
} from '../services/sunbeamStore';
import { formatFreshTodayBadge, useLocalDateKey } from '../utils/dailyRotation';
import { recordDailyStreakStep } from '../utils/dailyStreak';

interface DailyCheckInCardProps {
  user: User | null;
  profile: UserProfile | null;
  onSignIn: () => void;
  signingIn: boolean;
  onStreakCheckIn?: (newStreak: number) => void;
}

export function DailyCheckInCard({
  user,
  profile,
  onSignIn,
  signingIn,
  onStreakCheckIn,
}: DailyCheckInCardProps) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const todayKey = useLocalDateKey();
  const yesterdayKey = getYesterdayKey();
  const prompt = getDailyPrompt(new Date(`${todayKey}T12:00:00`));
  const last7Days = getLastNDaysKeys(7);
  const checkedInToday = profile?.lastCheckInDate === todayKey;

  useEffect(() => {
    if (profile?.dailyGratitudeNote !== undefined) {
      setNote(profile.dailyGratitudeNote);
    }
  }, [profile?.dailyGratitudeNote]);

  const handleCheckIn = async () => {
    if (!user || !profile || saving) return;
    setSaving(true);
    setSavedFeedback(false);
    const willAdvanceStreak = !checkedInToday;
    const expectedNextStreak =
      profile.lastCheckInDate === yesterdayKey ? profile.streakCount + 1 : 1;
    try {
      await recordDailyCheckIn(user.uid, profile, note);
      recordDailyStreakStep(
        'challenge',
        checkedInToday ? profile.streakCount : expectedNextStreak,
      );
      setSavedFeedback(true);
      if (willAdvanceStreak) {
        onStreakCheckIn?.(expectedNextStreak);
      }
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-xl">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] border border-[#C6D8C8] text-[11px] font-semibold text-[#3A543D]">
              {formatFreshTodayBadge(todayKey)}
            </span>
            <p className="text-xs font-medium text-[#3A543D]">
              Daily Check-In · Streaks &amp; Personal Space
            </p>
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#2D2622] mb-2 text-balance">
            Save your daily streak and favorite moments
          </h2>
          <p className="text-sm text-[#6B5E55] leading-relaxed">
            Sign in once with Google to keep your daily reflection, track your gentle streak,
            bookmark comforting videos or recipes, and join cozy group chats.
          </p>
        </div>

        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D]"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] border border-[#C6D8C8] text-[11px] font-semibold text-[#3A543D]">
              {formatFreshTodayBadge(todayKey)}
            </span>
            <p className="text-xs text-[#6B5E55] tabular-nums">
              Today’s Reflection · {profile?.streakCount ?? 0}-day streak ·{' '}
              {profile?.totalCheckIns ?? 0} total check-ins
            </p>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] text-balance">
            {prompt}
          </h2>
        </div>

        {/* 7-day habit rhythm strip */}
        <div className="flex items-center gap-2 shrink-0" aria-label="Past 7 days check-in rhythm">
          {last7Days.map((dayKey) => {
            const done = profile?.recentCheckInDates?.includes(dayKey) ?? false;
            const d = new Date(`${dayKey}T12:00:00`);
            const label = d.toLocaleDateString(undefined, { weekday: 'narrow' });
            const isToday = dayKey === todayKey;

            return (
              <div key={dayKey} className="flex flex-col items-center gap-1">
                <div
                  title={`${dayKey}${done ? ' · Checked in' : ''}`}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium border transition-colors ${
                    done
                      ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                      : isToday
                        ? 'bg-[#FAF7F2] border-[#AC5338] text-[#AC5338]'
                        : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          maxLength={280}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            if (savedFeedback) setSavedFeedback(false);
          }}
          placeholder="Jot down a quiet line for yourself today (optional)..."
          aria-label="Daily gratitude or reflection note"
          className="flex-1 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-4 py-3 text-sm text-[#2D2622] placeholder:text-[#9A8E84] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
        />
        <button
          type="button"
          onClick={handleCheckIn}
          disabled={saving}
          className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D] ${
            checkedInToday
              ? 'bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] border border-[#C6D8C8]'
              : 'bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9]'
          }`}
        >
          {checkedInToday ? (
            <>
              <Flame className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Updating...' : 'Update today’s note'}</span>
            </>
          ) : (
            <>
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Checking in...' : 'Check in today'}</span>
            </>
          )}
        </button>
      </div>

      {(savedFeedback || checkedInToday) && (
        <p className="mt-3 text-xs text-[#3A543D]" aria-live="polite">
          {savedFeedback
            ? 'Saved to your personal journal for today.'
            : `Checked in for today · Your ${profile?.streakCount ?? 1}-day streak is active.`}
        </p>
      )}
    </div>
  );
}
