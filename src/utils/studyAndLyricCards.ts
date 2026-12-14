import {
  SanctuaryAccessory,
  SanctuaryPattern,
  SanctuarySpecies,
  getSunbeamOriginUrl,
} from '../data/content';
import { PetGrowthStage } from '../services/sunbeamStore';
import { drawStudioAnimalOnCanvas } from './canvasPet';

export type StudyReceiptGoalStatus = 'forward' | 'showing_up';

export interface StudySprintReceiptOptions {
  sprintMinutes: number;
  sessionsCompleted: number;
  goalStatus: StudyReceiptGoalStatus;
  goalText: string;
  atmosphereLabel: string;
  petName: string;
  species: SanctuarySpecies;
  primaryColor: string;
  secondaryColor: string;
  pattern: SanctuaryPattern;
  accessory: SanctuaryAccessory | string;
  growthStage?: PetGrowthStage;
  dateLabel: string;
}

export interface LyricMasteryCardOptions {
  songTitle: string;
  artist: string;
  language: string;
  isCustom: boolean;
  linesDecoded: number;
  totalLines: number;
  accuracyPct: number;
  hintsUsed: number;
  featuredLine: string;
  featuredTranslation?: string;
  dateLabel: string;
}

export const CANVAS_FONT_SANS =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
export const CANVAS_FONT_SERIF =
  '"Fraunces", Georgia, "Times New Roman", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", serif';
export const CANVAS_FONT_MONO =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

const activeBlobUrls = new Set<string>();

export function releaseCanvasMemory(canvas: HTMLCanvasElement | null | undefined): void {
  if (!canvas) return;
  try {
    const ctx = canvas.getContext('2d');
    if (ctx && canvas.width > 0 && canvas.height > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    canvas.width = 0;
    canvas.height = 0;
    canvas.style.removeProperty('aspect-ratio');
  } catch {
    // Ignore detached canvas errors
  }
}

export function revokeAllTrackedBlobUrls(): void {
  if (typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') return;
  for (const url of activeBlobUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore already revoked URLs
    }
  }
  activeBlobUrls.clear();
}

export function buildTwitterIntentUrl(text: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

export function setupHiDpiCanvas(
  canvas: HTMLCanvasElement,
  logicalWidth: number,
  logicalHeight: number,
  scale = 2,
): CanvasRenderingContext2D | null {
  const safeScale = Number.isFinite(scale) && scale >= 2 ? Math.min(3, scale) : 2;
  canvas.width = Math.round(logicalWidth * safeScale);
  canvas.height = Math.round(logicalHeight * safeScale);
  canvas.style.aspectRatio = `${logicalWidth} / ${logicalHeight}`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.setTransform(safeScale, 0, 0, safeScale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

export function drawCozyPaperTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  options?: { baseColor?: string; glowColor?: string },
): void {
  ctx.fillStyle = options?.baseColor ?? '#F3EBDD';
  ctx.fillRect(0, 0, w, h);

  // Warm radial sunbeam corner highlight
  const sunGrad = ctx.createRadialGradient(w - 110, 96, 12, w - 110, 96, Math.max(w, h) * 0.42);
  sunGrad.addColorStop(0, options?.glowColor ?? 'rgba(244, 198, 108, 0.34)');
  sunGrad.addColorStop(1, 'rgba(244, 198, 108, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle deterministic linen crosshatch & organic paper speckle (zero allocation)
  ctx.save();
  ctx.strokeStyle = 'rgba(72, 56, 42, 0.032)';
  ctx.lineWidth = 1;
  for (let y = 16; y < h; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(65, 50, 38, 0.045)';
  for (let i = 0; i < 140; i += 1) {
    const px = ((i * 197 + 43) % (w - 24)) + 12;
    const py = ((i * 313 + 71) % (h - 24)) + 12;
    ctx.fillRect(px, py, i % 3 === 0 ? 2 : 1.5, i % 2 === 0 ? 2 : 1.5);
  }
  ctx.restore();
}

export function drawCozyFramedBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options?: { radius?: number; outerColor?: string; stitchColor?: string },
): void {
  const radius = options?.radius ?? 26;
  ctx.save();
  ctx.strokeStyle = options?.outerColor ?? '#2D2622';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();

  ctx.strokeStyle = options?.stitchColor ?? '#BFAF99';
  ctx.lineWidth = 2;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 12, w - 24, h - 24, Math.max(8, radius - 8));
  ctx.stroke();
  ctx.restore();
}

export function drawOriginFooterBadge(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  text: string,
  maxWidth: number,
  options?: { bg?: string; fg?: string; fontSize?: number; padX?: number; height?: number },
): void {
  const fontSize = options?.fontSize ?? 20;
  const padX = options?.padX ?? 26;
  const height = options?.height ?? 44;
  ctx.save();
  ctx.font = `700 ${fontSize}px ${CANVAS_FONT_MONO}`;
  const fitted = fitSingleLine(ctx, text, Math.max(120, maxWidth - padX * 2));
  const pillW = Math.min(maxWidth, ctx.measureText(fitted).width + padX * 2);
  const pillX = centerX - pillW / 2;
  const pillY = centerY - height / 2;

  ctx.fillStyle = options?.bg ?? '#1F2C22';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, height, 14);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = options?.fg ?? '#FFFDF9';
  ctx.fillText(fitted, centerX, centerY + 1);
  ctx.restore();
}

function fitSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let clipped = clean;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped.trimEnd()}…`;
}

function sliceTokenToWidth(
  ctx: CanvasRenderingContext2D,
  token: string,
  maxWidth: number,
): [string, string] {
  if (ctx.measureText(token).width <= maxWidth) return [token, ''];
  let cut = token.length;
  while (cut > 1 && ctx.measureText(token.slice(0, cut)).width > maxWidth) {
    cut -= 1;
  }
  return [token.slice(0, cut), token.slice(cut)];
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  let truncated = false;

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    }

    // Word itself exceeds maxWidth — split smoothly across lines
    let remaining = word;
    while (remaining && lines.length < maxLines) {
      const [head, rest] = sliceTokenToWidth(ctx, remaining, maxWidth);
      if (!rest) {
        current = head;
        break;
      }
      lines.push(head);
      remaining = rest;
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    }
    if (truncated) break;
  }

  if (!truncated && current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      truncated = true;
    }
  }

  if (truncated && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[lines.length - 1] = `${last.replace(/[.,;:\s]+$/, '')}…`;
  }

  return lines.slice(0, maxLines);
}

function drawSerratedReceiptEdge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  toothWidth: number,
  toothHeight: number,
  pointingUp: boolean,
): void {
  const count = Math.floor(width / toothWidth);
  const actualToothW = width / count;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < count; i += 1) {
    const midX = x + i * actualToothW + actualToothW / 2;
    const endX = x + (i + 1) * actualToothW;
    ctx.lineTo(midX, pointingUp ? y - toothHeight : y + toothHeight);
    ctx.lineTo(endX, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawDashedRule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
): void {
  ctx.save();
  ctx.strokeStyle = '#C9BBA7';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function formatSpeciesLabel(species: SanctuarySpecies): string {
  const map: Record<SanctuarySpecies, string> = {
    flamingo: 'Rose Flamingo',
    cat: 'Studio Cat',
    tiger: 'Amber Tiger',
    lion: 'Sunlit Lion',
    elephant: 'Gentle Elephant',
    snake: 'Emerald Serpent',
    fox: 'Meadow Fox',
    sprout: 'Window Sprout',
    toucan: 'Canopy Toucan',
    chameleon: 'Prism Chameleon',
    redpanda: 'Red Panda',
    axolotl: 'Lotus Axolotl',
  };
  return map[species] ?? 'Desk Companion';
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export async function copyCanvasPngToClipboard(
  canvas: HTMLCanvasElement,
): Promise<'copied' | 'unsupported'> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === 'undefined' ||
    canvas.width === 0 ||
    canvas.height === 0
  ) {
    return 'unsupported';
  }

  // Promise-valued ClipboardItem preserves Safari & Chrome user activation synchronously
  try {
    const blobPromise = canvasToPngBlob(canvas).then((b) => {
      if (!b) throw new Error('PNG blob failed');
      return b;
    });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
    return 'copied';
  } catch {
    // Fallback to resolved Blob ClipboardItem on browsers without Promise ClipboardItem support
  }

  const blob = await canvasToPngBlob(canvas);
  if (!blob) return 'unsupported';
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return 'copied';
  } catch {
    return 'unsupported';
  }
}

export async function downloadCanvasAsPng(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<boolean> {
  if (typeof document === 'undefined' || canvas.width === 0 || canvas.height === 0) return false;
  const safeName = filename.endsWith('.png') ? filename : `${filename}.png`;

  const triggerDownloadHref = (href: string, isBlobUrl: boolean) => {
    if (isBlobUrl) activeBlobUrls.add(href);
    const link = document.createElement('a');
    link.href = href;
    link.download = safeName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      link.remove();
      if (isBlobUrl && activeBlobUrls.has(href)) {
        URL.revokeObjectURL(href);
        activeBlobUrls.delete(href);
      }
    }, isBlobUrl ? 2500 : 400);
  };

  const blob = await canvasToPngBlob(canvas);
  if (blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(blob);
    triggerDownloadHref(objectUrl, true);
    return true;
  }

  try {
    const dataUrl = canvas.toDataURL('image/png');
    triggerDownloadHref(dataUrl, false);
    return true;
  } catch {
    return false;
  }
}

export function renderStudySprintReceiptCanvas(
  canvas: HTMLCanvasElement,
  opts: StudySprintReceiptOptions,
): void {
  const w = 900;
  const h = 1220;
  const ctx = setupHiDpiCanvas(canvas, w, h, 2);
  if (!ctx) return;

  // High-contrast warm coffee-desk backdrop + textured grain
  drawCozyPaperTexture(ctx, w, h, {
    baseColor: '#DFD1BE',
    glowColor: 'rgba(246, 200, 108, 0.36)',
  });

  // Outer textured wooden desk border
  drawCozyFramedBorder(ctx, 22, 22, w - 44, h - 44, {
    radius: 30,
    outerColor: '#2D2622',
    stitchColor: '#B5A28A',
  });

  // Crisp drop shadow under thermal paper receipt
  const rx = 82;
  const rw = w - 164;
  const ryTop = 74;
  const ryBottom = h - 74;
  const rh = ryBottom - ryTop;

  ctx.save();
  ctx.fillStyle = 'rgba(29, 22, 17, 0.18)';
  ctx.fillRect(rx + 12, ryTop + 14, rw, rh);
  ctx.restore();

  // High-brightness receipt paper + crisp serrated teeth
  ctx.fillStyle = '#FFFDF8';
  ctx.fillRect(rx, ryTop, rw, rh);
  drawSerratedReceiptEdge(ctx, rx, ryTop, rw, 22, 15, true);
  drawSerratedReceiptEdge(ctx, rx, ryBottom, rw, 22, 15, false);

  // Bold ink side rules
  ctx.strokeStyle = '#3B3029';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(rx, ryTop);
  ctx.lineTo(rx, ryBottom);
  ctx.moveTo(rx + rw, ryTop);
  ctx.lineTo(rx + rw, ryBottom);
  ctx.stroke();

  const lx = rx + 48;
  const rxEdge = rx + rw - 48;
  const contentW = rxEdge - lx;

  // High-contrast top receipt pill tag
  ctx.save();
  ctx.fillStyle = '#1F3B24';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 210, 98, 420, 36, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFDF9';
  ctx.font = `700 17px ${CANVAS_FONT_MONO}`;
  ctx.fillText('SUNBEAM STUDY  ·  FOCUS RECEIPT', w / 2, 122);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1C1714';
  ctx.font = `700 48px ${CANVAS_FONT_SERIF}`;
  ctx.fillText('Focus Sprint Logged', w / 2, 192);

  ctx.fillStyle = '#4B4038';
  ctx.font = `700 20px ${CANVAS_FONT_MONO}`;
  ctx.fillText(
    fitSingleLine(
      ctx,
      `${opts.dateLabel}   ·   SPRINT #${String(Math.max(1, opts.sessionsCompleted)).padStart(2, '0')}`,
      contentW,
    ),
    w / 2,
    234,
  );

  drawDashedRule(ctx, lx, rxEdge, 266);

  // High-contrast itemized receipt rows
  const goalStatusLabel =
    opts.goalStatus === 'forward' ? 'Moved Forward ✨' : 'Kept Showing Up 🌧️';
  const rows: { key: string; value: string; accent?: string }[] = [
    {
      key: 'SPRINT COMPLETED',
      value: `${opts.sprintMinutes} MIN DEEP FOCUS`,
      accent: '#1C1714',
    },
    {
      key: 'GOAL STATUS',
      value: goalStatusLabel,
      accent: opts.goalStatus === 'forward' ? '#1F3B24' : '#8C341B',
    },
    {
      key: 'SOUNDTRACK',
      value: opts.atmosphereLabel || 'Quiet Study Desk',
      accent: '#1C1714',
    },
    {
      key: 'BLOCKS TODAY',
      value:
        opts.sessionsCompleted > 0
          ? `${opts.sessionsCompleted} ${opts.sessionsCompleted === 1 ? 'SPRINT' : 'SPRINTS'} LOGGED`
          : 'ACTIVE SESSION',
      accent: '#4B4038',
    },
  ];

  let curY = 318;
  rows.forEach((row) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4B4038';
    ctx.font = `700 18px ${CANVAS_FONT_MONO}`;
    ctx.fillText(row.key, lx, curY);

    ctx.textAlign = 'right';
    ctx.fillStyle = row.accent || '#1C1714';
    ctx.font = `800 22px ${CANVAS_FONT_SANS}`;
    ctx.fillText(fitSingleLine(ctx, row.value, 360), rxEdge, curY);
    curY += 55;
  });

  drawDashedRule(ctx, lx, rxEdge, 536);

  // Pinned Goal Clipboard section
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8C341B';
  ctx.font = `700 18px ${CANVAS_FONT_MONO}`;
  ctx.fillText('GOAL CLIPBOARD NOTE', lx, 584);

  ctx.fillStyle = '#1C1714';
  ctx.font = `700 29px ${CANVAS_FONT_SERIF}`;
  const goalText = opts.goalText.trim() || 'Quiet study sprint — showing up steadily.';
  const goalLines = wrapCanvasLines(ctx, `“${goalText}”`, contentW, 2);
  goalLines.forEach((line, idx) => {
    ctx.fillText(line, lx, 628 + idx * 38);
  });

  drawDashedRule(ctx, lx, rxEdge, 722);

  // Customized Desk Pet Stamp Badge
  ctx.fillStyle = '#F2E9DA';
  ctx.strokeStyle = '#3B3029';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(lx, 748, contentW, 198, 22);
  ctx.fill();
  ctx.stroke();

  drawStudioAnimalOnCanvas(
    ctx,
    opts.species,
    opts.primaryColor,
    opts.secondaryColor,
    opts.pattern,
    opts.accessory,
    opts.growthStage ?? 'adult',
    lx + 112,
    848,
    0.76,
  );

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1F3B24';
  ctx.font = `700 17px ${CANVAS_FONT_MONO}`;
  ctx.fillText('STUDY BUDDY AT YOUR DESK', lx + 216, 808);

  ctx.fillStyle = '#1C1714';
  ctx.font = `700 34px ${CANVAS_FONT_SERIF}`;
  ctx.fillText(
    fitSingleLine(ctx, opts.petName || 'Pippa', contentW - 240),
    lx + 216,
    854,
  );

  ctx.fillStyle = '#4B4038';
  ctx.font = `700 20px ${CANVAS_FONT_SANS}`;
  ctx.fillText(
    fitSingleLine(
      ctx,
      `${formatSpeciesLabel(opts.species)} · Kept watch beside you`,
      contentW - 240,
    ),
    lx + 216,
    894,
  );

  // Decorative crisp thermal barcode
  const barY = 978;
  const barH = 42;
  const barWidths = [4, 2, 6, 3, 2, 5, 4, 2, 7, 3, 2, 5, 3, 6, 2, 4, 3, 5, 2, 6, 3, 2, 4, 3, 6, 2, 5, 3, 4];
  let barX = w / 2 - 210;
  ctx.fillStyle = '#1C1714';
  barWidths.forEach((bw, idx) => {
    if (idx % 2 === 0) {
      ctx.fillRect(barX, barY, bw * 2.2, barH);
    }
    barX += bw * 2.8 + 4;
  });

  // High-contrast dynamic window.location.origin footer badge
  drawOriginFooterBadge(
    ctx,
    w / 2,
    1064,
    `${getSunbeamOriginUrl()}/?tab=study&preset=${opts.sprintMinutes}`,
    contentW,
    { bg: '#1F3B24', fg: '#FFFDF9', fontSize: 18, height: 42 },
  );

  ctx.textAlign = 'center';
  ctx.fillStyle = '#4B4038';
  ctx.font = `600 17px ${CANVAS_FONT_SANS}`;
  ctx.fillText('Gentle Pomodoro · Cozy Desk Companion · Ad-Free', w / 2, 1116);
}

export function renderLyricMasteryCardCanvas(
  canvas: HTMLCanvasElement,
  opts: LyricMasteryCardOptions,
): void {
  const w = 900;
  const h = 1100;
  const ctx = setupHiDpiCanvas(canvas, w, h, 2);
  if (!ctx) return;

  // Textured warm parchment canvas
  drawCozyPaperTexture(ctx, w, h, {
    baseColor: '#F5EFE3',
    glowColor: 'rgba(125, 155, 130, 0.24)',
  });

  // Sage editorial top wash
  ctx.fillStyle = '#D2E2D4';
  ctx.fillRect(46, 46, w - 92, 240);

  // Double-framed editorial border
  drawCozyFramedBorder(ctx, 36, 36, w - 72, h - 72, {
    radius: 26,
    outerColor: '#231D19',
    stitchColor: '#8EA291',
  });

  // Crisp 2x vinyl record illustration top-right
  ctx.save();
  ctx.fillStyle = '#1C1714';
  ctx.beginPath();
  ctx.arc(w - 134, 162, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7D9B82';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w - 134, 162, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w - 134, 162, 29, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#E5B869';
  ctx.beginPath();
  ctx.arc(w - 134, 162, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1C1714';
  ctx.beginPath();
  ctx.arc(w - 134, 162, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Header metadata
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1F3B24';
  ctx.font = `800 20px ${CANVAS_FONT_MONO}`;
  ctx.fillText('SUNBEAM  ·  SING & LEARN MASTERY', 84, 102);

  ctx.fillStyle = '#1C1714';
  ctx.font = `700 48px ${CANVAS_FONT_SERIF}`;
  ctx.fillText('All Lyrics Decoded', 84, 168);

  ctx.fillStyle = '#332B26';
  ctx.font = `700 21px ${CANVAS_FONT_SANS}`;
  ctx.fillText(
    fitSingleLine(
      ctx,
      `${opts.language}  ·  ${opts.isCustom ? 'Custom YouTube Practice' : 'Curated Language Track'}  ·  ${opts.dateLabel}`,
      570,
    ),
    84,
    214,
  );

  // Track Title & Artist Card
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#2D2622';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(84, 312, w - 168, 224, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8C341B';
  ctx.font = `800 18px ${CANVAS_FONT_MONO}`;
  ctx.fillText(
    fitSingleLine(ctx, `TRACK DECODED (${opts.language.toUpperCase()})`, w - 240),
    120,
    360,
  );

  ctx.fillStyle = '#1C1714';
  ctx.font = `700 40px ${CANVAS_FONT_SERIF}`;
  const titleLines = wrapCanvasLines(ctx, opts.songTitle, w - 240, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 120, 412 + idx * 46);
  });

  ctx.fillStyle = '#4B4038';
  ctx.font = `700 22px ${CANVAS_FONT_SANS}`;
  ctx.fillText(
    fitSingleLine(ctx, `by ${opts.artist}`, w - 240),
    120,
    titleLines.length > 1 ? 504 : 468,
  );

  // 3 Bold Stat Columns
  const statsY = 568;
  const colW = (w - 168) / 3;
  const metrics = [
    { label: 'ACCURACY', value: `${opts.accuracyPct}%`, color: '#1F3B24' },
    {
      label: 'LINES DECODED',
      value: `${opts.linesDecoded}/${opts.totalLines}`,
      color: '#1C1714',
    },
    {
      label: 'HINTS USED',
      value: `${opts.hintsUsed}`,
      color: opts.hintsUsed === 0 ? '#1F3B24' : '#8C341B',
    },
  ];

  metrics.forEach((m, idx) => {
    const cx = 84 + colW * idx + colW / 2;
    if (idx > 0) {
      ctx.strokeStyle = '#C7B8A3';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(84 + colW * idx, statsY + 14);
      ctx.lineTo(84 + colW * idx, statsY + 132);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4B4038';
    ctx.font = `800 18px ${CANVAS_FONT_MONO}`;
    ctx.fillText(m.label, cx, statsY + 38);

    ctx.fillStyle = m.color;
    ctx.font = `700 58px ${CANVAS_FONT_SERIF}`;
    ctx.fillText(m.value, cx, statsY + 114);
  });

  // High-Contrast Featured Lyric Callout
  ctx.fillStyle = '#EDE4D5';
  ctx.strokeStyle = '#3B3029';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(84, 738, w - 168, 200, 22);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1F3B24';
  ctx.font = `800 18px ${CANVAS_FONT_MONO}`;
  ctx.fillText('MASTERED BY EAR', 120, 782);

  ctx.fillStyle = '#1C1714';
  ctx.font = `700 29px ${CANVAS_FONT_SERIF}`;
  const lyricLines = wrapCanvasLines(ctx, `“${opts.featuredLine}”`, w - 240, 2);
  lyricLines.forEach((line, idx) => {
    ctx.fillText(line, 120, 828 + idx * 38);
  });

  if (opts.featuredTranslation) {
    ctx.fillStyle = '#4B4038';
    ctx.font = `600 20px ${CANVAS_FONT_SANS}`;
    ctx.fillText(
      fitSingleLine(ctx, opts.featuredTranslation, w - 240),
      120,
      lyricLines.length > 1 ? 912 : 880,
    );
  }

  // Dynamic window.location.origin footer pill badge
  drawOriginFooterBadge(
    ctx,
    w / 2,
    h - 94,
    `${getSunbeamOriginUrl()}/?tab=playground&tool=lyrics`,
    w - 168,
    { bg: '#1F3B24', fg: '#FFFDF9', fontSize: 20, height: 48 },
  );
}
