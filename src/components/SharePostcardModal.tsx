import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, Square, X } from 'lucide-react';
import {
  CompanionAccessory,
  CompanionSpecies,
  SUNBEAM_BADGES,
  SanctuaryAccessory,
  SanctuaryPattern,
  SanctuarySpecies,
  getSunbeamOriginUrl,
} from '../data/content';
import { PetGrowthStage } from '../services/sunbeamStore';
import { drawStudioAnimalOnCanvas } from '../utils/canvasPet';
import { playSfx } from '../utils/sfx';
import {
  buildTwitterIntentUrl,
  copyCanvasPngToClipboard,
  downloadCanvasAsPng,
  drawCozyFramedBorder,
  drawCozyPaperTexture,
  drawOriginFooterBadge,
  releaseCanvasMemory,
  revokeAllTrackedBlobUrls,
  setupHiDpiCanvas,
} from '../utils/studyAndLyricCards';
import { SupportTipBar } from './SupportTipBar';

type CardFormat = 'story' | 'feed';

interface SharePostcardModalProps {
  isOpen: boolean;
  onClose: () => void;
  displayName: string;
  streakCount: number;
  seedsXp: number;
  companionName: string;
  species: CompanionSpecies | SanctuarySpecies;
  accessory: CompanionAccessory | SanctuaryAccessory;
  primaryColor?: string;
  secondaryColor?: string;
  pattern?: SanctuaryPattern;
  growthStage?: PetGrowthStage;
  unlockedBadges: string[];
  highlight: string;
  statBadge?: string;
}

export function SharePostcardModal({
  isOpen,
  onClose,
  displayName,
  streakCount,
  seedsXp,
  companionName,
  species,
  accessory,
  primaryColor = '#F08B98',
  secondaryColor = '#FADCE0',
  pattern = 'solid',
  growthStage = 'baby',
  unlockedBadges,
  highlight,
  statBadge,
}: SharePostcardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const copyImgTimerRef = useRef<number | null>(null);
  const copyTextTimerRef = useRef<number | null>(null);
  const [format, setFormat] = useState<CardFormat>('story');
  const [copyImgState, setCopyImgState] = useState<'idle' | 'copied' | 'unsupported'>('idle');
  const [copiedText, setCopiedText] = useState(false);

  const badgeTitle =
    SUNBEAM_BADGES.find((b) => unlockedBadges.includes(b.id))?.title ?? 'First Sunbeam';

  useEffect(() => {
    return () => {
      if (copyImgTimerRef.current !== null) {
        window.clearTimeout(copyImgTimerRef.current);
        copyImgTimerRef.current = null;
      }
      if (copyTextTimerRef.current !== null) {
        window.clearTimeout(copyTextTimerRef.current);
        copyTextTimerRef.current = null;
      }
      revokeAllTrackedBlobUrls();
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) {
      revokeAllTrackedBlobUrls();
      return undefined;
    }
    const canvas = canvasRef.current;
    const isStory = format === 'story';
    const w = isStory ? 1080 : 900;
    const h = isStory ? 1920 : 1125;

    const ctx = setupHiDpiCanvas(canvas, w, h, 2);
    if (!ctx) return undefined;

    setCopyImgState('idle');

    // Warm Cream Paper Texture + Stitched Border
    drawCozyPaperTexture(ctx, w, h, {
      baseColor: '#F7EFE1',
      glowColor: 'rgba(244, 198, 108, 0.34)',
    });

    // Subtle Sage Top Wash
    ctx.fillStyle = '#E1EDE3';
    ctx.beginPath();
    ctx.roundRect(42, 42, w - 84, isStory ? 535 : 340, 30);
    ctx.fill();

    drawCozyFramedBorder(ctx, 36, 36, w - 72, h - 72, {
      radius: 34,
      outerColor: '#2D2622',
      stitchColor: '#B8A58E',
    });

    // Sun Illustration
    ctx.fillStyle = '#E5B869';
    ctx.beginPath();
    ctx.arc(w - 155, isStory ? 175 : 148, isStory ? 54 : 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C88D38';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Brand Header
    ctx.textAlign = 'left';
    ctx.fillStyle = '#2F4933';
    ctx.font = `700 ${isStory ? 28 : 24}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      isStory ? 'SUNBEAM  ·  DAILY STORY CARD' : 'SUNBEAM  ·  DAILY COZY POSTCARD',
      96,
      isStory ? 140 : 118,
    );

    ctx.fillStyle = '#241E1A';
    ctx.font = `700 ${isStory ? 72 : 56}px "Fraunces", Georgia, serif`;
    ctx.fillText(displayName.slice(0, 22), 96, isStory ? 236 : 194);

    ctx.fillStyle = '#4F443C';
    ctx.font = `600 ${isStory ? 34 : 28}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      `${streakCount}-Day Streak  ·  ${seedsXp} Sun Drops`,
      96,
      isStory ? 305 : 252,
    );

    // Optional Stat / Victory Pill Banner
    if (statBadge) {
      ctx.fillStyle = '#9E442A';
      ctx.beginPath();
      ctx.roundRect(96, isStory ? 355 : 272, w - 192, isStory ? 76 : 48, 22);
      ctx.fill();

      ctx.fillStyle = '#FFFDF9';
      ctx.textAlign = 'center';
      ctx.font = `700 ${isStory ? 30 : 22}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(statBadge.slice(0, 48), w / 2, isStory ? 404 : 304);
    }

    // Companion Stage
    const stageTop = isStory ? 470 : 335;
    const stageHeight = isStory ? 590 : 325;
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = '#C8B9A6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(96, stageTop, w - 192, stageHeight, 32);
    ctx.fill();
    ctx.stroke();

    drawStudioAnimalOnCanvas(
      ctx,
      species,
      primaryColor,
      secondaryColor,
      pattern,
      accessory,
      growthStage,
      w / 2,
      stageTop + stageHeight * 0.44,
      isStory ? 1.55 : 0.96,
    );

    ctx.fillStyle = '#241E1A';
    ctx.textAlign = 'center';
    ctx.font = `700 ${isStory ? 40 : 29}px "Fraunces", Georgia, serif`;
    ctx.fillText(
      `Companion: ${companionName} (${growthStage})`,
      w / 2,
      stageTop + stageHeight - (isStory ? 52 : 32),
    );

    // Highlight Text Section
    const highlightTop = stageTop + stageHeight + (isStory ? 105 : 58);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9E442A';
    ctx.font = `700 ${isStory ? 28 : 22}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('TODAY’S HIGHLIGHT', 96, highlightTop);

    ctx.fillStyle = '#241E1A';
    ctx.font = `700 ${isStory ? 46 : 35}px "Fraunces", Georgia, serif`;
    const words = highlight.split(' ');
    let line = '';
    let y = highlightTop + (isStory ? 68 : 48);
    const maxLineW = w - 192;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxLineW) {
        ctx.fillText(line, 96, y);
        line = word;
        y += isStory ? 60 : 44;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 96, y);

    // Badge Card
    const badgeY = isStory ? 1500 : 870;
    ctx.fillStyle = '#EFE6D8';
    ctx.strokeStyle = '#CDBFA9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(96, badgeY, w - 192, isStory ? 150 : 104, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2F4933';
    ctx.font = `700 ${isStory ? 26 : 21}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('FEATURED BADGE', 132, badgeY + (isStory ? 54 : 38));
    ctx.fillStyle = '#241E1A';
    ctx.font = `700 ${isStory ? 42 : 30}px "Fraunces", Georgia, serif`;
    ctx.fillText(badgeTitle, 132, badgeY + (isStory ? 112 : 80));

    // Prominent Dynamic Origin Footer Badge
    drawOriginFooterBadge(
      ctx,
      w / 2,
      isStory ? 1765 : 1030,
      `${getSunbeamOriginUrl()}  ·  Ad-free & Zero Paywalls`,
      w - 140,
      {
        fontSize: isStory ? 22 : 17,
        height: isStory ? 52 : 42,
      },
    );

    return () => {
      releaseCanvasMemory(canvas);
      revokeAllTrackedBlobUrls();
    };
  }, [
    isOpen,
    format,
    displayName,
    streakCount,
    seedsXp,
    companionName,
    species,
    accessory,
    primaryColor,
    secondaryColor,
    pattern,
    growthStage,
    badgeTitle,
    highlight,
    statBadge,
  ]);

  if (!isOpen) return null;

  const shareOrigin = getSunbeamOriginUrl();
  const shareCaption = `Checking in with ${companionName} on Sunbeam (${streakCount}-day streak)${statBadge ? ` · ${statBadge}` : ''} — ${highlight} #studytwt #vibecheck ${shareOrigin}`;
  const tweetHref = buildTwitterIntentUrl(shareCaption);

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const filename = format === 'story' ? 'sunbeam-story-9x16.png' : 'sunbeam-postcard-4x5.png';
    const ok = await downloadCanvasAsPng(canvas, filename);
    if (ok) playSfx('chime');
  };

  const handleCopyImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const result = await copyCanvasPngToClipboard(canvas);
    setCopyImgState(result);
    if (result === 'copied') playSfx('chime');
    if (copyImgTimerRef.current !== null) {
      window.clearTimeout(copyImgTimerRef.current);
    }
    copyImgTimerRef.current = window.setTimeout(() => {
      setCopyImgState('idle');
      copyImgTimerRef.current = null;
    }, 3200);
  };

  const handleCopyCaptionText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareCaption);
      }
      setCopiedText(true);
      playSfx('chime');
      if (copyTextTimerRef.current !== null) {
        window.clearTimeout(copyTextTimerRef.current);
      }
      copyTextTimerRef.current = window.setTimeout(() => {
        setCopiedText(false);
        copyTextTimerRef.current = null;
      }, 2400);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-postcard-title"
    >
      <div
        className="animate-gentle-appear relative w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] shadow-xl p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#3A543D] mb-1">
              1-Click 2x Retina Share Card
            </p>
            <h2 id="share-postcard-title" className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] break-words">
              Your Sunbeam Share Card
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close postcard modal"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] text-[#2D2622] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Aspect Ratio Toggle (9:16 Story vs 4:5 Postcard) */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
          <button
            type="button"
            onClick={() => setFormat('story')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
              format === 'story'
                ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>9:16 Story (TikTok / IG)</span>
          </button>
          <button
            type="button"
            onClick={() => setFormat('feed')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
              format === 'feed'
                ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622]'
            }`}
          >
            <Square className="w-3.5 h-3.5" aria-hidden="true" />
            <span>4:5 Feed Card (X / Reddit)</span>
          </button>
        </div>

        <div
          className={`rounded-xl overflow-hidden border border-[#E4DACE] bg-[#FFFDF9] mb-4 mx-auto ${
            format === 'story' ? 'max-w-[235px]' : 'max-w-[330px]'
          }`}
        >
          <canvas
            ref={canvasRef}
            className="w-full h-auto block"
            aria-label="Generated Sunbeam Share Card PNG"
          />
        </div>

        <div className="space-y-2.5 mb-5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownload()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download PNG</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyImage()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer"
            >
              {copyImgState === 'copied' ? (
                <>
                  <Check className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                  <span>Image Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#AC5338] shrink-0" aria-hidden="true" />
                  <span>Copy Image</span>
                </>
              )}
            </button>

            <a
              href={tweetHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleCopyImage()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold w-full sm:w-auto"
            >
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Copy Image + Open X</span>
            </a>
          </div>

          {copyImgState === 'copied' && (
            <p className="text-[11px] font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-3 py-2">
              2x Retina PNG copied! Paste (Ctrl/Cmd + V) directly into your X post.
            </p>
          )}
          {copyImgState === 'unsupported' && (
            <p className="text-[11px] font-medium text-[#7A5410] bg-[#FBF2DC] border border-[#E5D39E] rounded-xl px-3 py-2">
              Image clipboard copy was blocked by this browser—tap Download PNG above to attach your card in X.
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleCopyCaptionText()}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C5047] hover:text-[#2D2622] cursor-pointer py-1"
            >
              {copiedText ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                  <span>Copied Caption!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Caption Text Only</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="border-t border-[#E4DACE] pt-4">
          <SupportTipBar compact />
        </div>
      </div>
    </div>
  );
}
