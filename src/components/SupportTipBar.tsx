import { useState } from 'react';
import { Coffee, ExternalLink, Heart } from 'lucide-react';
import { SUPPORT_CONFIG } from '../data/content';
import { triggerPastelConfetti } from '../utils/confetti';

interface SupportTipBarProps {
  compact?: boolean;
  onTipClicked?: () => void;
}

export function SupportTipBar({ compact = false, onTipClicked }: SupportTipBarProps) {
  const [selectedAmount, setSelectedAmount] = useState<number>(5);
  const [thanked, setThanked] = useState(false);

  const handleCelebrate = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    setThanked(true);
    onTipClicked?.();
  };

  return (
    <div className={compact ? '' : 'max-w-2xl mx-auto'}>
      <div
        className={`flex flex-wrap items-center gap-2 mb-4 ${
          compact ? 'justify-start' : 'justify-center'
        }`}
      >
        <span className="text-xs font-medium text-[#6B5E55] mr-1">Suggested cup:</span>
        {SUPPORT_CONFIG.presetAmounts.map((amount) => (
          <button
            key={amount}
            type="button"
            onClick={() => setSelectedAmount(amount)}
            className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedAmount === amount
                ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
            }`}
          >
            ${amount}
          </button>
        ))}
      </div>

      <div
        className={`flex flex-wrap items-center gap-3 ${
          compact ? 'justify-start' : 'justify-center'
        }`}
      >
        <a
          href={SUPPORT_CONFIG.buyMeACoffeeUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleCelebrate}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs sm:text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AC5338]"
        >
          <Coffee className="w-4 h-4" aria-hidden="true" />
          <span>Buy Me a Tea (Card / Apple Pay)</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
        </a>

        <a
          href={`${SUPPORT_CONFIG.paypalUrl}/${selectedAmount}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleCelebrate}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] hover:bg-[#E3ECE4] text-[#3A543D] text-xs sm:text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D]"
        >
          <Heart className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
          <span>Tip ${selectedAmount} via PayPal</span>
          <ExternalLink className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
        </a>
      </div>

      {thanked && (
        <p
          className={`mt-4 text-xs font-medium text-[#3A543D] animate-gentle-appear ${
            compact ? 'text-left' : 'text-center'
          }`}
          aria-live="polite"
        >
          Thank you so much for your kindness—keeping this cozy space ad-free is only possible because of visitors like you!
        </p>
      )}
    </div>
  );
}
