import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  Coffee,
  Download,
  ExternalLink,
  Heart,
  Package,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import {
  LANGUAGE_SONGS,
  STUDY_PACKS_CONFIG,
  SUPPORT_CONFIG,
  StudyPackProduct,
} from '../data/content';
import {
  readCachedStudyKitDigitalPackUrl,
  sanitizeCustomDigitalPackUrl,
  subscribeStudyKitDigitalPackUrl,
} from '../services/sunbeamStore';
import { playSfx } from '../utils/sfx';

export function useStudyKitDigitalPackUrl(): string {
  const [customUrl, setCustomUrl] = useState<string>(() => readCachedStudyKitDigitalPackUrl());

  useEffect(() => {
    const unsub = subscribeStudyKitDigitalPackUrl((url) => {
      setCustomUrl(url);
    });
    return unsub;
  }, []);

  return customUrl;
}

function buildCompleteKitMarkdown(selectedPack: StudyPackProduct): string {
  const lyricBlocks = LANGUAGE_SONGS.slice(0, 6)
    .map((song) => {
      const sampleLines = song.phrases
        .slice(0, 3)
        .map(
          (line) =>
            `- **${line.target}** — _${line.translation}_ (${line.tip})`,
        )
        .join('\n');
      return `### ${song.language}: ${song.title} — ${song.artist}\n${sampleLines}`;
    })
    .join('\n\n');

  const otherPacks = STUDY_PACKS_CONFIG.filter((p) => p.id !== selectedPack.id)
    .map((p) => p.markdownContent.trim())
    .join('\n\n---\n\n');

  return `# Sunbeam Complete Study & Language Lyric Kit
> Thank you for supporting an ad-free corner of the internet! Includes the full workbook, 6-language lyric recall notes, 25/5 focus sprint log, and printable worksheet sheets.

---

${selectedPack.markdownContent.trim()}

---

## Included Language Lyric Recall Guides (6 Languages)
${lyricBlocks}

---

## Companion Printable & Recall Sheets
${otherPacks}
`;
}

function downloadFullKitMarkdown(pack: StudyPackProduct): void {
  const fullMarkdown = buildCompleteKitMarkdown(pack);
  const blob = new Blob([fullMarkdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = pack.filename.replace(/\.md$/, '-full-kit.md');
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

interface SupporterPackCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  pack?: StudyPackProduct | null;
  customDigitalPackUrl?: string;
  onOpenPrintPacks?: () => void;
}

export function SupporterPackCheckoutModal({
  isOpen,
  onClose,
  pack,
  customDigitalPackUrl,
  onOpenPrintPacks,
}: SupporterPackCheckoutModalProps) {
  const liveAdminUrl = useStudyKitDigitalPackUrl();
  const [downloadedFullKit, setDownloadedFullKit] = useState(false);

  const activePack = pack ?? STUDY_PACKS_CONFIG[0];
  const resolvedStoreUrl = sanitizeCustomDigitalPackUrl(
    customDigitalPackUrl || liveAdminUrl || activePack?.checkoutUrl,
  );

  useEffect(() => {
    if (!isOpen) {
      setDownloadedFullKit(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !activePack || typeof document === 'undefined') return null;

  const handleDownloadFull = () => {
    downloadFullKitMarkdown(activePack);
    setDownloadedFullKit(true);
    playSfx('chime');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-[#2D2622]/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supporter-pack-checkout-title"
      onClick={onClose}
    >
      <div
        className="animate-gentle-appear w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 sm:p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#AC5338]">
                <Package className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Supporter Digital Pack</span>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D] text-[11px] font-semibold">
                {activePack.priceLabel}
              </span>
            </div>
            <h2
              id="supporter-pack-checkout-title"
              className="font-display text-2xl font-semibold text-[#2D2622] break-words"
            >
              {activePack.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B5E55] leading-relaxed">
              {activePack.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close supporter pack checkout"
            className="w-10 h-10 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] flex items-center justify-center text-[#2D2622] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Included summary */}
        <div className="rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] p-4 space-y-2">
          <p className="text-xs font-semibold text-[#3A543D] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>What’s inside the Complete Download Bundle</span>
          </p>
          <p className="text-xs text-[#5C5047] leading-relaxed">
            Bilingual lyric study notes across Spanish, French, Italian, Japanese, Portuguese &amp;
            Lithuanian, 25/5 focus sprint log, active recall Feynman sheets, and clean A4 printable
            planner layout.
          </p>
        </div>

        {/* Optional Admin-Configured Direct Storefront URL */}
        {resolvedStoreUrl && (
          <div className="rounded-xl border border-[#C6D8C8] bg-[#E3ECE4]/70 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#2D2622]">
              Direct Creator Digital Storefront
            </p>
            <a
              href={resolvedStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-semibold"
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Open Full Kit Checkout</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        )}

        {/* Step 1: Live Support Checkout via Buy Me a Coffee & PayPal */}
        <div className="rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] p-4 space-y-3">
          <div>
            <p className="text-xs font-bold text-[#2D2622]">
              {resolvedStoreUrl
                ? 'Or Support Directly (Pay What You Want · €3–€7)'
                : 'Step 1 · Choose €3–€7 (Pay What You Want)'}
            </p>
            <p className="text-[11px] text-[#6B5E55] mt-0.5 leading-relaxed">
              Your contribution keeps Sunbeam free of ads, tracking, and paywalls. Opens securely in
              a new tab.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={SUPPORT_CONFIG.buyMeACoffeeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold"
            >
              <Coffee className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Buy Me a Coffee</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
            <a
              href={SUPPORT_CONFIG.paypalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold"
            >
              <Heart className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>PayPal Checkout</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Step 2: Instant Digital Download Pack Right Here */}
        <div className="rounded-xl border border-[#C6D8C8] bg-[#E3ECE4]/55 p-4 space-y-3">
          <div>
            <p className="text-xs font-bold text-[#3A543D]">
              {resolvedStoreUrl
                ? 'Instant Companion Download'
                : 'Step 2 · Grab Your Instant Digital Download Pack'}
            </p>
            <p className="text-[11px] text-[#5C5047] mt-0.5 leading-relaxed">
              After supporting above (or anytime as a returning supporter), download your full{' '}
              <code className="font-mono">.md</code> study bundle and printable A4 worksheet right
              away—no waiting for manual emails.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadFull}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
            >
              {downloadedFullKit ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Complete Study Kit Downloaded!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Download Complete Study Kit (.md)</span>
                </>
              )}
            </button>

            {onOpenPrintPacks && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPrintPacks();
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                <span>Print / Save A4 Sheet</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
