import { Coffee, ExternalLink, Heart, Sparkles, X } from 'lucide-react';
import { SUPPORT_CONFIG } from '../data/content';
import { triggerPastelConfetti } from '../utils/confetti';

export type SupporterPreviewAmount = 2 | 5 | 10;

interface SupporterPreviewPromptCardProps {
  title: string;
  subtitle: string;
  previewSummary?: string;
  selectedAmount: SupporterPreviewAmount;
  onSelectAmount: (amount: SupporterPreviewAmount) => void;
  onMakeItLive?: () => void;
  makeItLiveLabel?: string;
  onTipOpened?: (amount: SupporterPreviewAmount) => void;
  onDismiss: () => void;
}

const AMOUNTS: SupporterPreviewAmount[] = [2, 5, 10];

export function SupporterPreviewPromptCard({
  title,
  subtitle,
  previewSummary,
  selectedAmount,
  onSelectAmount,
  onMakeItLive,
  makeItLiveLabel = 'Make It Live for Everyone',
  onTipOpened,
  onDismiss,
}: SupporterPreviewPromptCardProps) {
  const handleSupportClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    onTipOpened?.(selectedAmount);
  };

  return (
    <div
      role="region"
      aria-label={title}
      className="animate-gentle-appear border-t border-[#E4DACE] bg-[#FAF7F2] px-4 sm:px-6 py-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold text-[#3A543D]">
            Optional Supporter Scene · Keeps Sunbeam 100% Ad-Free
          </p>
          <h4 className="font-display text-base sm:text-lg font-semibold text-[#2D2622] break-words">
            {title}
          </h4>
          <p className="text-xs text-[#6B5E55] leading-relaxed">
            {subtitle}
            {previewSummary ? ` (${previewSummary})` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss support suggestion"
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#5C5047] cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Tier Selector preserving /2, /5, /10 PayPal paths */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#6B5E55] mr-1">Support tier:</span>
          {AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => onSelectAmount(amt)}
              className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                selectedAmount === amt
                  ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                  : 'bg-[#FFFDF9] border-[#DFD5C6] hover:bg-[#F2ECE1] text-[#2D2622]'
              }`}
            >
              ${amt}
            </button>
          ))}
        </div>

        {/* Direct Buy Me a Coffee + PayPal + Make It Live Actions */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <a
            href={SUPPORT_CONFIG.buyMeACoffeeUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleSupportClick}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Buy Me a Coffee</span>
            <ExternalLink className="w-3 h-3 opacity-85" aria-hidden="true" />
          </a>

          <a
            href={`${SUPPORT_CONFIG.paypalUrl}/${selectedAmount}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleSupportClick}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] hover:bg-[#E3ECE4] text-[#3A543D] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
            <span>PayPal ${selectedAmount}</span>
            <ExternalLink className="w-3 h-3 opacity-75" aria-hidden="true" />
          </a>

          {onMakeItLive && (
            <button
              type="button"
              onClick={onMakeItLive}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{makeItLiveLabel}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
