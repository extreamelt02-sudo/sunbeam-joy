import { Check, Coffee, Download, ExternalLink, Eye, Heart, Package, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { STUDY_PACKS_CONFIG, SUPPORT_CONFIG, StudyPackProduct } from '../data/content';
import { sanitizeCustomDigitalPackUrl } from '../services/sunbeamStore';
import { useStudyKitDigitalPackUrl } from './SupporterPackCheckoutModal';

interface StudyKitComparisonCardProps {
  variant?: 'wide' | 'compact';
  onInspectSample: (initialView?: 'print' | 'markdown') => void;
  onOpenFullKitCheckout: () => void;
  className?: string;
}

function downloadStarterMarkdown(pack: StudyPackProduct) {
  const blob = new Blob([pack.markdownContent], {
    type: 'text/markdown;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = pack.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function StudyKitComparisonCard({
  variant = 'wide',
  onInspectSample,
  onOpenFullKitCheckout,
  className = '',
}: StudyKitComparisonCardProps) {
  const kit = STUDY_PACKS_CONFIG[0];
  const liveAdminDigitalPackUrl = useStudyKitDigitalPackUrl();
  const [downloadedSample, setDownloadedSample] = useState(false);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
        savedTimerRef.current = null;
      }
    };
  }, []);

  if (!kit) return null;

  const customDigitalPackUrl = sanitizeCustomDigitalPackUrl(
    liveAdminDigitalPackUrl || kit.checkoutUrl,
  );

  const handleDownloadSample = () => {
    downloadStarterMarkdown(kit);
    setDownloadedSample(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setDownloadedSample(false);
      savedTimerRef.current = null;
    }, 2400);
  };

  if (variant === 'compact') {
    return (
      <div
        className={`rounded-xl bg-gradient-to-br from-[#F7E8E2]/70 via-[#FFFDF9] to-[#E3ECE4]/70 border border-[#DFD5C6] p-4 flex flex-col justify-between gap-3 min-w-0 ${className}`}
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-semibold">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D]">
              <Package className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Sample vs. Full Study &amp; Lyric Kit</span>
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#AC5338] text-[#FFFDF9]">
              {kit.priceLabel}
            </span>
          </div>
          <h4 className="font-display text-base font-semibold text-[#2D2622]">
            {kit.title}
          </h4>
        </div>

        {/* Compact Sample vs. Full Side-by-Side Comparison */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-lg border border-[#C6D8C8] bg-[#FFFDF9]/90 p-2.5 space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-1 font-semibold text-[#3A543D]">
              <span>Free Sample ($0)</span>
              <span className="text-[10px] text-[#5C5047]">Zero Login</span>
            </div>
            <p className="text-[11px] text-[#6B5E55] leading-snug">
              1 starter <code className="font-mono">.md</code> table + clean A4 25/5 sprint &amp; 6-card recall sheet.
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onInspectSample('markdown')}
                className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-[11px] font-semibold cursor-pointer"
              >
                <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Inspect Sample</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSample}
                aria-label="Download free starter markdown sample"
                className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-[11px] font-medium cursor-pointer"
              >
                {downloadedSample ? (
                  <>
                    <Check className="w-3 h-3 text-[#3A543D]" aria-hidden="true" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3 h-3 text-[#3A543D]" aria-hidden="true" />
                    <span>.md</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-[#E5C6BA] bg-[#FFFDF9]/90 p-2.5 space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-1 font-semibold text-[#AC5338]">
              <span>Full Kit (€3–€7)</span>
              <span className="text-[10px] text-[#5C5047]">Supporter</span>
            </div>
            <p className="text-[11px] text-[#6B5E55] leading-snug">
              Full 6-language lyric recall workbook, Feynman sheets &amp; all printable planner packs.
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={onOpenFullKitCheckout}
                className="flex-1 min-w-[108px] inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
              >
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Full Kit (€3–€7)</span>
              </button>
              {customDigitalPackUrl && (
                <a
                  href={customDigitalPackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-[11px] font-semibold"
                >
                  <span>Store</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EAE2D7] text-[11px]">
          <span className="text-[#6B5E55]">Support Sunbeam ad-free:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href={SUPPORT_CONFIG.buyMeACoffeeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] font-medium"
            >
              <Coffee className="w-3 h-3 text-[#AC5338]" aria-hidden="true" />
              <span>BMAC</span>
            </a>
            <a
              href={SUPPORT_CONFIG.paypalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1 rounded-lg border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] font-medium"
            >
              <Heart className="w-3 h-3" aria-hidden="true" />
              <span>PayPal</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`mt-5 rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-4 sm:p-5 space-y-4 min-w-0 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#AC5338]">
              <Package className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Sample vs. Full Study &amp; Lyric Kit</span>
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D] text-[10px] font-semibold">
              Zero Login Required
            </span>
          </div>
          <p className="text-xs text-[#6B5E55] leading-relaxed">
            Inspect the free <code className="font-mono">.md</code> &amp; A4 printable sample sheet
            right now, or grab the complete 6-language supporter bundle.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <a
            href={SUPPORT_CONFIG.buyMeACoffeeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] font-medium"
          >
            <Coffee className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
            <span>Buy Me a Coffee</span>
          </a>
          <a
            href={SUPPORT_CONFIG.paypalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] font-medium"
          >
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
            <span>PayPal</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Column 1: Free Sample */}
        <div className="rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] p-3.5 flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#3A543D]">Free Starter Sample</span>
              <span className="px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D] text-[10px] font-semibold">
                $0 · Instant View
              </span>
            </div>
            <p className="text-xs text-[#5C5047] leading-relaxed">
              Includes the starter bilingual phrase log (<code className="font-mono">.md</code>)
              plus the clean A4 25/5 focus sprint &amp; 6-card active recall printable worksheet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onInspectSample('markdown')}
              className="flex-1 min-w-[155px] inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-xs font-semibold text-[#3A543D] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Inspect .md &amp; Print Sample</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
            >
              {downloadedSample ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                  <span>Saved .md!</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                  <span>Download .md</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Column 2: Full Supporter Kit */}
        <div className="rounded-xl border border-[#E5C6BA] bg-[#FFFDF9] p-3.5 flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#AC5338]">{kit.title}</span>
              <span className="px-2 py-0.5 rounded-md bg-[#F7E8E2] text-[#AC5338] text-[10px] font-semibold">
                {kit.priceLabel}
              </span>
            </div>
            <p className="text-xs text-[#5C5047] leading-relaxed">
              Full 6-language lyric recall workbook (ES, FR, IT, JP, PT, LT), Feynman templates,
              spaced-repetition tracker &amp; complete bundle download.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenFullKitCheckout}
              className="flex-1 min-w-[155px] inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Full Kit ({kit.priceLabel})</span>
            </button>
            {customDigitalPackUrl && (
              <a
                href={customDigitalPackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl border border-[#D9A797] bg-[#F7E8E2] hover:bg-[#EFD8D0] text-xs font-semibold text-[#AC5338]"
              >
                <span>Direct Digital Pack</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
