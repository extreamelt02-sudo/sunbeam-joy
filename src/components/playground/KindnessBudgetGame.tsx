import { useState } from 'react';
import { Check, Heart, Minus, Plus, RotateCcw } from 'lucide-react';

interface KindnessGesture {
  id: string;
  title: string;
  cost: number;
  impactUnit: string;
}

const GESTURES: KindnessGesture[] = [
  { id: 'tea', title: 'Warm tea for a tired neighbor', cost: 3, impactUnit: 'neighbor warmed' },
  { id: 'music', title: 'Tip a street musician', cost: 5, impactUnit: 'artist cheered' },
  { id: 'book', title: 'Donate a cozy paperback', cost: 8, impactUnit: 'reader delighted' },
  { id: 'seeds', title: 'Community garden wildflower seeds', cost: 12, impactUnit: 'blooming patch' },
  { id: 'shelter', title: 'Treats for a local animal shelter', cost: 15, impactUnit: 'shelter pets fed' },
  { id: 'groceries', title: 'Fresh produce bag for a food pantry', cost: 20, impactUnit: 'family meals' },
  { id: 'art', title: 'Watercolor sets for a classroom', cost: 25, impactUnit: 'young painters' },
  { id: 'care', title: 'Sponsor a community counseling hour', cost: 35, impactUnit: 'quiet hour funded' },
];

interface KindnessBudgetGameProps {
  totalSavedAllocated: number;
  onSaveImpact: (amountAllocated: number) => void;
}

export function KindnessBudgetGame({
  totalSavedAllocated,
  onSaveImpact,
}: KindnessBudgetGameProps) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const budget = 100;
  const spent = GESTURES.reduce((sum, g) => sum + (counts[g.id] ?? 0) * g.cost, 0);
  const remaining = budget - spent;
  const totalActs = GESTURES.reduce((sum, g) => sum + (counts[g.id] ?? 0), 0);

  const adjust = (gesture: KindnessGesture, delta: 1 | -1) => {
    const current = counts[gesture.id] ?? 0;
    if (delta === 1 && remaining < gesture.cost) return;
    if (delta === -1 && current <= 0) return;

    setSavedNotice(false);
    setCounts((prev) => ({
      ...prev,
      [gesture.id]: current + delta,
    }));
  };

  const handleSave = () => {
    if (spent <= 0) return;
    onSaveImpact(spent);
    setSavedNotice(true);
  };

  const handleReset = () => {
    setCounts({});
    setSavedNotice(false);
  };

  return (
    <div className="animate-gentle-appear">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 rounded-2xl bg-[#E3ECE4] border border-[#C6D8C8] p-5">
        <div>
          <p className="text-xs font-medium text-[#3A543D] mb-1">
            Interactive Kindness Budget · Highest saved: ${totalSavedAllocated}
          </p>
          <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] tabular-nums">
            ${remaining} remaining of $100
          </h3>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#B8CEBA] bg-[#FFFDF9] text-[#2D2622] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={spent <= 0}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save kindness plan</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
        {GESTURES.map((g) => {
          const qty = counts[g.id] ?? 0;
          const canAdd = remaining >= g.cost;

          return (
            <div
              key={g.id}
              className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#AC5338] tabular-nums mb-0.5">
                  ${g.cost} · {g.impactUnit}
                </p>
                <p className="text-sm font-medium text-[#2D2622] leading-snug">{g.title}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-label={`Remove ${g.title}`}
                  disabled={qty <= 0}
                  onClick={() => adjust(g, -1)}
                  className="w-8 h-8 rounded-lg border border-[#E4DACE] bg-[#FFFDF9] disabled:opacity-40 flex items-center justify-center text-[#2D2622] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-6 text-center text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  aria-label={`Add ${g.title}`}
                  disabled={!canAdd}
                  onClick={() => adjust(g, 1)}
                  className="w-8 h-8 rounded-lg border border-[#7D9B82] bg-[#E3ECE4] disabled:opacity-40 flex items-center justify-center text-[#3A543D] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {savedNotice && (
        <p className="text-xs font-medium text-[#3A543D] inline-flex items-center gap-1.5" aria-live="polite">
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>
            Saved! Your ${spent} plan creates {totalActs} moments of real-world warmth.
          </span>
        </p>
      )}
    </div>
  );
}
