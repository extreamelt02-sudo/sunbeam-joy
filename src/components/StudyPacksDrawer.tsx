import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  Coffee,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Heart,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import {
  STUDY_PACKS_CONFIG,
  SUPPORT_CONFIG,
  StudyPackProduct,
  getSunbeamOriginUrl,
} from '../data/content';
import { sanitizeCustomDigitalPackUrl } from '../services/sunbeamStore';
import { SupporterPackCheckoutModal, useStudyKitDigitalPackUrl } from './SupporterPackCheckoutModal';

interface StudyPacksDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  defaultOpenPrintPreview?: boolean;
  defaultSampleTab?: 'print' | 'markdown';
}

const SPRINT_ROWS = [1, 2, 3, 4, 5, 6];
const FLASHCARD_SLOTS = [1, 2, 3, 4, 5, 6];

function downloadMarkdownPack(pack: StudyPackProduct) {
  const blob = new Blob([pack.markdownContent], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = pack.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function PrintableStudySheetMarkup() {
  return (
    <div className="bg-white text-[#1F1B18] font-sans text-[11px] leading-snug space-y-5 p-1">
      {/* Header */}
      <div className="border-b-2 border-[#2D2622] pb-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#5B5047] font-semibold">
            Sunbeam Calm Study System
          </p>
          <h1 className="font-serif text-xl font-semibold text-[#1F1B18] mt-0.5">
            25/5 Focus Sprint, Goal Check-In &amp; Flashcard Sheet
          </h1>
        </div>
        <div className="text-right text-[10px] text-[#5B5047] space-y-1">
          <p>
            Date: <span className="inline-block w-28 border-b border-[#8C7F73]" />
          </p>
          <p>
            Subject / Focus: <span className="inline-block w-36 border-b border-[#8C7F73]" />
          </p>
        </div>
      </div>

      {/* Main Session Goal */}
      <div className="rounded-lg border border-[#C8BEB0] px-3 py-2.5 bg-[#FAF7F2]/60">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#3A543D] mb-1">
          Today&apos;s Calm Focus Goal
        </p>
        <div className="h-5 border-b border-dashed border-[#B5A999]" />
      </div>

      {/* 25/5 Sprint Log */}
      <section className="break-inside-avoid">
        <div className="flex items-center justify-between mb-1.5">
          <h2 className="font-serif text-sm font-semibold text-[#1F1B18]">
            25 / 5 Focus Sprint Log
          </h2>
          <span className="text-[10px] text-[#5B5047]">
            25 min focused study · 5 min gentle screen break
          </span>
        </div>
        <table className="w-full border-collapse border border-[#B9AE9F] text-[10.5px]">
          <thead>
            <tr className="bg-[#F2ECE1] text-left text-[#2D2622]">
              <th className="border border-[#B9AE9F] px-2 py-1.5 w-14">Sprint</th>
              <th className="border border-[#B9AE9F] px-2 py-1.5">Topic / Single Next Step</th>
              <th className="border border-[#B9AE9F] px-2 py-1.5 w-20 text-center">25m Focus</th>
              <th className="border border-[#B9AE9F] px-2 py-1.5 w-20 text-center">5m Break</th>
              <th className="border border-[#B9AE9F] px-2 py-1.5 w-36">Notes / Recall</th>
            </tr>
          </thead>
          <tbody>
            {SPRINT_ROWS.map((row) => (
              <tr key={row}>
                <td className="border border-[#C8BEB0] px-2 py-2 font-semibold text-[#3A543D]">
                  #{row}
                </td>
                <td className="border border-[#C8BEB0] px-2 py-2" />
                <td className="border border-[#C8BEB0] px-2 py-2 text-center font-mono">[ ]</td>
                <td className="border border-[#C8BEB0] px-2 py-2 text-center font-mono">[ ]</td>
                <td className="border border-[#C8BEB0] px-2 py-2" />
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Goal Check-In */}
      <section className="break-inside-avoid rounded-lg border border-[#B9AE9F] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-sm font-semibold text-[#1F1B18]">
            Daily Goal Check-In
          </h2>
          <div className="flex items-center gap-4 text-[10.5px] font-semibold">
            <span>[ ] Moved forward</span>
            <span>[ ] Struggled</span>
          </div>
        </div>
        <div className="space-y-2 text-[10px] text-[#4E443C]">
          <div>
            <p className="font-semibold mb-1">What actually moved forward today:</p>
            <div className="h-4 border-b border-dashed border-[#B5A999]" />
          </div>
          <div>
            <p className="font-semibold mb-1">Where I got stuck / gentlest next step for tomorrow:</p>
            <div className="h-4 border-b border-dashed border-[#B5A999]" />
          </div>
        </div>
      </section>

      {/* Blank Flashcard Grid */}
      <section className="break-inside-avoid">
        <div className="flex items-center justify-between mb-1.5">
          <h2 className="font-serif text-sm font-semibold text-[#1F1B18]">
            Blank Active Recall Flashcard Grid
          </h2>
          <span className="text-[10px] text-[#5B5047]">
            Fold or cut along dashed lines · Circle confidence 1–5
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {FLASHCARD_SLOTS.map((slot) => (
            <div
              key={slot}
              className="rounded-lg border border-dashed border-[#9E9284] p-2.5 space-y-2 break-inside-avoid"
            >
              <div className="flex items-center justify-between text-[9.5px] text-[#5B5047]">
                <span className="font-bold uppercase tracking-wider text-[#3A543D]">
                  Card {slot}
                </span>
                <span>Confidence: [1] [2] [3] [4] [5]</span>
              </div>
              <div>
                <p className="text-[9.5px] font-semibold text-[#5B5047]">Front (Prompt / Cue):</p>
                <div className="h-5 border-b border-[#CFC5B7]" />
              </div>
              <div>
                <p className="text-[9.5px] font-semibold text-[#5B5047]">Back (Answer / Example):</p>
                <div className="h-5 border-b border-[#CFC5B7]" />
                <div className="h-5 border-b border-[#CFC5B7]" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="pt-1 border-t border-[#E0D6C8] flex items-center justify-between text-[9.5px] text-[#6B5E55]">
        <span>Free printable worksheet · Sunbeam ({getSunbeamOriginUrl()})</span>
        <span>Zero ads · Print or Save as PDF</span>
      </footer>
    </div>
  );
}

export function StudyPacksDrawer({
  isOpen,
  onClose,
  defaultOpenPrintPreview = false,
  defaultSampleTab = 'print',
}: StudyPacksDrawerProps) {
  const [showPrintPreview, setShowPrintPreview] = useState(defaultOpenPrintPreview);
  const [sampleTab, setSampleTab] = useState<'print' | 'markdown'>(defaultSampleTab);
  const [expandedPackMdId, setExpandedPackMdId] = useState<string | null>(null);
  const [copiedPackId, setCopiedPackId] = useState<string | null>(null);
  const [checkoutPack, setCheckoutPack] = useState<StudyPackProduct | null>(null);
  const liveAdminDigitalPackUrl = useStudyKitDigitalPackUrl();
  const customStoreUrl = sanitizeCustomDigitalPackUrl(
    liveAdminDigitalPackUrl || STUDY_PACKS_CONFIG[0]?.checkoutUrl,
  );

  useEffect(() => {
    if (isOpen) {
      if (defaultOpenPrintPreview || defaultSampleTab === 'markdown') {
        setShowPrintPreview(true);
      }
      setSampleTab(defaultSampleTab);
    }
  }, [isOpen, defaultOpenPrintPreview, defaultSampleTab]);

  useEffect(() => {
    if (!copiedPackId) return undefined;
    const t = window.setTimeout(() => setCopiedPackId(null), 2000);
    return () => window.clearTimeout(t);
  }, [copiedPackId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !checkoutPack) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, checkoutPack]);

  if (!isOpen) return null;

  const primaryKit = STUDY_PACKS_CONFIG[0];

  const handlePrintSheet = () => {
    window.print();
  };

  const handleCopyMarkdown = async (pack: StudyPackProduct) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(pack.markdownContent);
        setCopiedPackId(pack.id);
      }
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  return (
    <>
      {createPortal(
        <div id="sunbeam-print-root" className="hidden print:block" aria-hidden="true">
          <PrintableStudySheetMarkup />
        </div>,
        document.body
      )}

      <div
        className="print:hidden fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/55 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-packs-title"
        onClick={onClose}
      >
        <div
          className="animate-gentle-appear relative w-full max-w-3xl max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#FAF7F2] border border-[#DFD5C6] shadow-2xl p-6 sm:p-8"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E5DDD0]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E3ECE4] text-[#3A543D] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#3A543D]">
                  Zero-Ad Creator Packs · Printable PDF &amp; Markdown Sheets
                </p>
                <h2
                  id="study-packs-title"
                  className="font-display text-2xl font-semibold text-[#2D2622]"
                >
                  Study &amp; Cozy Planner Packs
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Study Packs drawer"
              className="p-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs sm:text-sm text-[#6B5E55] mt-4 mb-5 leading-relaxed">
            Sunbeam stays 100% ad-free without pop-ups or paywalls. Inspect the free starter{' '}
            <code className="font-mono">.md</code> sheet or clean A4 print worksheet right here
            with zero login, or grab the complete supporter bundle below.
          </p>

          {/* Featured Free Sample Viewer (Clean A4 Print Sheet + Starter .md Sheet) */}
          <section className="rounded-2xl bg-[#E3ECE4]/55 border border-[#C3D6C5] p-5 mb-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#3A543D] text-[#FFFDF9] text-[11px] font-semibold">
                  <Printer className="w-3 h-3" aria-hidden="true" />
                  <span>Free Sample Inspection ($0 · Zero Login)</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#2D2622]">
                  25/5 Focus Sprint, Bilingual Cue Sample &amp; Blank Flashcards
                </h3>
                <p className="text-xs text-[#4C5C4E] leading-relaxed">
                  Preview the formatted A4/Letter worksheet or read the free starter{' '}
                  <code className="font-mono">.md</code> table line-by-line before downloading or
                  supporting.
                </p>
              </div>

              <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePrintSheet}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Print / Save as PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintPreview((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#B8CEBA] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showPrintPreview ? 'Hide Sample Viewer' : 'Inspect Sample'}</span>
                </button>
              </div>
            </div>

            {showPrintPreview && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-xl border border-[#B8CEBA] bg-[#FFFDF9] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => setSampleTab('print')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        sampleTab === 'print'
                          ? 'bg-[#3A543D] text-[#FFFDF9]'
                          : 'text-[#3A543D] hover:bg-[#E3ECE4]/60'
                      }`}
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clean A4 Print Sheet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSampleTab('markdown')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        sampleTab === 'markdown'
                          ? 'bg-[#3A543D] text-[#FFFDF9]'
                          : 'text-[#3A543D] hover:bg-[#E3ECE4]/60'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Starter .md Sample</span>
                    </button>
                  </div>

                  {sampleTab === 'markdown' && primaryKit && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyMarkdown(primaryKit)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#B8CEBA] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[11px] font-semibold text-[#2D2622] cursor-pointer"
                      >
                        {copiedPackId === primaryKit.id ? (
                          <>
                            <Check className="w-3 h-3 text-[#3A543D]" aria-hidden="true" />
                            <span>Copied .md</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-[#3A543D]" aria-hidden="true" />
                            <span>Copy .md</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadMarkdownPack(primaryKit)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#3A543D] hover:bg-[#2E4431] text-[11px] font-semibold text-[#FFFDF9] cursor-pointer"
                      >
                        <Download className="w-3 h-3" aria-hidden="true" />
                        <span>Download .md</span>
                      </button>
                    </div>
                  )}
                </div>

                {sampleTab === 'print' ? (
                  <div className="rounded-xl border border-[#D4CBBF] bg-white p-4 shadow-inner overflow-x-auto">
                    <PrintableStudySheetMarkup />
                  </div>
                ) : (
                  primaryKit && (
                    <div className="rounded-xl border border-[#D4CBBF] bg-[#FFFDF9] p-4 shadow-inner">
                      <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-[#2D2622] max-h-72 overflow-y-auto">
                        {primaryKit.markdownContent.trim()}
                      </pre>
                    </div>
                  )
                )}
              </div>
            )}
          </section>

          {/* Creator Study & Lyric Digital Packs */}
          <div className="grid grid-cols-1 gap-4">
            {STUDY_PACKS_CONFIG.map((pack, idx) => {
              const packExpanded = expandedPackMdId === pack.id;
              const packStoreUrl =
                idx === 0 && customStoreUrl
                  ? customStoreUrl
                  : sanitizeCustomDigitalPackUrl(pack.checkoutUrl);
              return (
                <article
                  key={pack.id}
                  className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D]">
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          {pack.badgeText}
                        </span>
                        <span className="text-[#AC5338]">{pack.priceLabel}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#2D2622]">
                        {pack.title}
                      </h3>
                      <p className="text-xs text-[#6B5E55] leading-relaxed">{pack.description}</p>
                    </div>

                    <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadMarkdownPack(pack)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Instant .md Sheet</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPackMdId((prev) => (prev === pack.id ? null : pack.id))
                        }
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                        <span>{packExpanded ? 'Hide .md Sample' : 'Inspect .md Sample'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCheckoutPack(pack)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl border border-[#D9A797] bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Full Kit Checkout</span>
                      </button>
                      {packStoreUrl && (
                        <a
                          href={packStoreUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold whitespace-nowrap"
                        >
                          <span>Direct Storefront</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>

                  {packExpanded && (
                    <div className="rounded-xl border border-[#E4DACE] bg-[#FAF7F2] p-3.5">
                      <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-[#2D2622] max-h-56 overflow-y-auto">
                        {pack.markdownContent.trim()}
                      </pre>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Intact Buy Me a Coffee & PayPal Tip Footer */}
          <div className="mt-6 pt-5 border-t border-[#E5DDD0] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#6B5E55]">
              Found a calm hour here? Tips help keep Sunbeam ad-free for everyone.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={SUPPORT_CONFIG.buyMeACoffeeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold"
              >
                <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buy Me a Coffee</span>
              </a>
              <a
                href={SUPPORT_CONFIG.paypalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold"
              >
                <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                <span>PayPal</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <SupporterPackCheckoutModal
        isOpen={Boolean(checkoutPack)}
        pack={checkoutPack}
        onClose={() => setCheckoutPack(null)}
      />
    </>
  );
}

