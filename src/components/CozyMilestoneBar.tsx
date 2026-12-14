import { Check, Compass, Sparkles } from 'lucide-react';

interface CozyMilestoneBarProps {
  tipCountBoost?: number;
}

const UPCOMING_IDEAS = [
  {
    id: 'meadow',
    title: 'Living Meadow, Radio & Study Room',
    status: 'Live free for everyone',
    done: true,
  },
  {
    id: 'table_match',
    title: 'Table Match & Country Passport',
    status: 'Live in Lounge',
    done: true,
  },
  {
    id: 'reading_nook',
    title: 'Rainy Reading Nook & Seasonal Postcards',
    status: 'Exploring next',
    done: false,
  },
];

export function CozyMilestoneBar({ tipCountBoost: _tipCountBoost = 0 }: CozyMilestoneBarProps) {
  return (
    <div className="max-w-2xl mx-auto mb-8 rounded-2xl bg-[#FFFDF9] border border-[#C6D8C8] p-5 sm:p-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D]">
          <Compass className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
          <span>Built Slowly &amp; Kept Free · Zero Paywalls</span>
        </p>
        <span className="text-xs font-medium text-[#6B5E55]">
          Ad-free indie corner
        </span>
      </div>

      <h3 className="font-display text-lg sm:text-xl font-semibold text-[#2D2622] mb-2">
        What’s here &amp; what we’re exploring next
      </h3>
      <p className="text-xs sm:text-sm text-[#6B5E55] leading-relaxed mb-4">
        Every feature on Sunbeam stays open to everyone without paywalls or pop-ups. Tips simply
        help cover hosting and quiet rainy-day upgrades when time allows.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        {UPCOMING_IDEAS.map((item) => (
          <div
            key={item.id}
            className={`rounded-xl border p-3 ${
              item.done
                ? 'bg-[#E3ECE4]/70 border-[#C6D8C8]'
                : 'bg-[#FAF7F2] border-[#E4DACE]'
            }`}
          >
            <p className="inline-flex items-center gap-1 font-semibold text-[#3A543D] mb-0.5">
              {item.done ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              )}
              <span>{item.status}</span>
            </p>
            <p className="text-[#2D2622] font-medium leading-snug">{item.title}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
