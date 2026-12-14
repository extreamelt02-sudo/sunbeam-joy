import { getSunbeamOriginUrl } from '../data/content';
import {
  DirectRoom,
  DirectRoomMessage,
  DirectRoomParticipant,
  DirectRoomStroke,
  LIVE_ROOM_STATIONS,
  getRoomSeatTheme,
} from '../services/directRoomService';
import { PetGrowthStage } from '../services/sunbeamStore';
import { drawStudioAnimalOnCanvas } from './canvasPet';
import { drawCountryFlagOnCanvas } from './countryFlagCanvas';
import {
  CANVAS_FONT_MONO,
  CANVAS_FONT_SANS,
  CANVAS_FONT_SERIF,
  drawCozyFramedBorder,
  drawCozyPaperTexture,
  setupHiDpiCanvas,
} from './studyAndLyricCards';
import { drawNormalizedStroke } from '../components/DirectRoomSketchpad';

export interface HangoutPostcardOptions {
  room: DirectRoom;
  seats: DirectRoomParticipant[];
  messages: DirectRoomMessage[];
  strokes: DirectRoomStroke[];
  growthStage: PetGrowthStage;
  photoImg?: HTMLImageElement | null;
  translatedHighlight?: string;
}

function fitLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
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
  const chars = Array.from(token);
  let cut = chars.length;
  while (cut > 1 && ctx.measureText(chars.slice(0, cut).join('')).width > maxWidth) {
    cut -= 1;
  }
  return [chars.slice(0, cut).join(''), chars.slice(cut).join('')];
}

function wrapLines(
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
    const chars = Array.from(lines[lines.length - 1]);
    while (chars.length > 1 && ctx.measureText(`${chars.join('')}…`).width > maxWidth) {
      chars.pop();
    }
    lines[lines.length - 1] = `${chars.join('').replace(/[.,;:\s]+$/, '')}…`;
  }

  return lines.slice(0, maxLines);
}

export function drawHangoutPostcardCanvas(
  canvas: HTMLCanvasElement,
  opts: HangoutPostcardOptions,
): void {
  const W = 1080;
  const H = 820;
  const ctx = setupHiDpiCanvas(canvas, W, H, 2);
  if (!ctx) return;

  const isGroup = opts.room.roomMode === 'group';
  const seats = opts.seats.slice(0, 8);
  const stationMeta = LIVE_ROOM_STATIONS.find((s) => s.id === opts.room.radioStationId);
  const stationLabel = opts.room.radioPlaying && stationMeta
    ? `${stationMeta.emoji} ${stationMeta.label} (${stationMeta.dialFreq})`
    : '☕ Quiet Cozy Room';

  const latestTextMsg = [...opts.messages].reverse().find((m) => m.text.trim().length > 0) ?? null;
  const latestPhotoMsg = [...opts.messages].reverse().find((m) => m.photoDataUrl) ?? null;
  const hasDoodle = opts.strokes.length > 0;

  // Outer textured warm linen studio background
  drawCozyPaperTexture(ctx, W, H, {
    baseColor: '#EDE2D0',
    glowColor: 'rgba(247, 201, 72, 0.25)',
  });

  // Inner Postcard Frame
  const pad = 34;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;
  ctx.save();
  ctx.shadowColor = 'rgba(29, 22, 17, 0.16)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#FFFDF9';
  ctx.beginPath();
  ctx.roundRect(pad, pad, cardW, cardH, 28);
  ctx.fill();
  ctx.restore();

  // High-contrast postcard frame + dashed inner stitch
  drawCozyFramedBorder(ctx, pad, pad, cardW, cardH, {
    radius: 28,
    outerColor: '#231D19',
    stitchColor: '#C5B49D',
  });

  // Header Band
  const innerX = pad + 42;
  const innerW = cardW - 84;
  let y = pad + 48;

  // Eyebrow badge + Date
  ctx.fillStyle = isGroup ? '#8C341B' : '#1F3B24';
  ctx.font = `800 13px ${CANVAS_FONT_MONO}`;
  const eyebrow = isGroup ? 'SUNBEAM · GROUP HANGOUT POSTCARD' : 'SUNBEAM · COZY TABLE POSTCARD';
  ctx.fillText(eyebrow, innerX, y);

  const dateText = new Date().toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4B4038';
  ctx.font = `700 14px ${CANVAS_FONT_MONO}`;
  ctx.fillText(dateText, innerX + innerW, y);
  ctx.textAlign = 'left';

  y += 38;
  const hostTitle = opts.room.creatorLabel
    ? isGroup
      ? `${opts.room.creatorLabel}’s Group Table`
      : `${opts.room.creatorLabel}’s Cozy Table`
    : 'Sunbeam Cozy Table';
  ctx.fillStyle = '#1C1714';
  ctx.font = `700 36px ${CANVAS_FONT_SERIF}`;
  ctx.fillText(fitLine(ctx, hostTitle, innerW - 335), innerX, y);

  // Listen Together Radio Stamp Pill on top right
  ctx.font = `700 14px ${CANVAS_FONT_SANS}`;
  const radioText = fitLine(ctx, stationLabel, 300);
  const radioPillW = Math.min(330, ctx.measureText(radioText).width + 38);
  const radioPillX = innerX + innerW - radioPillW;
  const radioPillY = y - 28;
  ctx.fillStyle = opts.room.radioPlaying ? '#D2E2D4' : '#FAF7F2';
  ctx.strokeStyle = opts.room.radioPlaying ? '#1F3B24' : '#3B3029';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(radioPillX, radioPillY, radioPillW, 38, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = opts.room.radioPlaying ? '#1F3B24' : '#2D2622';
  ctx.textAlign = 'center';
  ctx.fillText(radioText, radioPillX + radioPillW / 2, radioPillY + 24);
  ctx.textAlign = 'left';

  y += 22;
  ctx.strokeStyle = '#EDE5D9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();

  // Seated Friends Showcase (up to 8 pets + country flags)
  y += 22;
  ctx.fillStyle = '#6B5E55';
  ctx.font = `700 12px ${CANVAS_FONT_SANS}`;
  ctx.fillText(`SEATED AT THE TABLE (${seats.length} FRIENDS)`, innerX, y + 8);
  y += 22;

  const cols = seats.length <= 4 ? Math.max(1, seats.length) : 4;
  const rows = seats.length > 4 ? 2 : 1;
  const gapX = 16;
  const gapY = 14;
  const tileW = Math.min(220, (innerW - gapX * (cols - 1)) / cols);
  const rowWidth = tileW * cols + gapX * (cols - 1);
  const startX = innerX + (innerW - rowWidth) / 2;
  const tileH = rows === 2 ? 128 : 168;

  seats.forEach((seat, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const tx = startX + col * (tileW + gapX);
    const ty = y + row * (tileH + gapY);
    const theme = getRoomSeatTheme(seat.colorIndex);

    ctx.fillStyle = '#FAF5EC';
    ctx.strokeStyle = '#3B3029';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tileW, tileH, 18);
    ctx.fill();
    ctx.stroke();

    // Soft colored pet pedestal circle + subtle ring
    const auraR = rows === 2 ? 33 : 44;
    const petCx = tx + tileW / 2;
    const petCy = ty + (rows === 2 ? 48 : 66);
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = theme.accentHex;
    ctx.beginPath();
    ctx.arc(petCx, petCy, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    const petScale = rows === 2 ? 0.38 : 0.5;
    drawStudioAnimalOnCanvas(
      ctx,
      seat.pet.species,
      seat.pet.primaryColor,
      seat.pet.secondaryColor,
      seat.pet.pattern,
      seat.pet.accessory,
      opts.growthStage,
      petCx,
      petCy + 4,
      petScale,
    );

    // Flag + Name centered cleanly beneath pet
    const labelY = ty + tileH - (rows === 2 ? 18 : 24);
    ctx.font = `800 ${rows === 2 ? 13 : 15}px ${CANVAS_FONT_SANS}`;
    const maxNameW = tileW - 44;
    const fittedName = fitLine(ctx, seat.label || seat.pet.petName || 'Friend', maxNameW);
    const nameW = ctx.measureText(fittedName).width;
    const flagW = 20;
    const flagH = 14;
    const totalW = flagW + 6 + nameW;
    const fx = tx + (tileW - totalW) / 2;

    drawCountryFlagOnCanvas(ctx, seat.countryCode, fx, labelY - 11, flagW, flagH);
    ctx.fillStyle = '#1C1714';
    ctx.fillText(fittedName, fx + flagW + 6, labelY);
  });

  const seatsBlockBottom = y + rows * tileH + (rows - 1) * gapY;

  // Lower Highlight Section: Latest Message/Photo Snapshot + Shared Doodle Snapshot
  const highlightTop = seatsBlockBottom + 24;
  const footerReserved = 76;
  const highlightH = Math.max(170, pad + cardH - footerReserved - highlightTop);

  const showSplit = hasDoodle && (Boolean(latestTextMsg) || Boolean(opts.photoImg && latestPhotoMsg));
  const leftW = hasDoodle ? (showSplit ? innerW * 0.54 : 0) : innerW;
  const rightW = hasDoodle ? (showSplit ? innerW - leftW - 18 : innerW) : 0;

  if (leftW > 0) {
    ctx.fillStyle = '#FAF7F2';
    ctx.strokeStyle = '#E4DACE';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(innerX, highlightTop, leftW, highlightH, 20);
    ctx.fill();
    ctx.stroke();

    const boxPad = 20;
    let msgX = innerX + boxPad;
    let msgW = leftW - boxPad * 2;
    const msgY = highlightTop + 26;

    // Optional latest compressed room photo thumbnail
    if (opts.photoImg && opts.photoImg.complete && opts.photoImg.naturalWidth > 0) {
      const thumbSize = Math.min(130, highlightH - 36);
      const thumbX = innerX + leftW - boxPad - thumbSize;
      const thumbY = highlightTop + (highlightH - thumbSize) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 14);
      ctx.clip();
      const aspect = opts.photoImg.naturalWidth / Math.max(1, opts.photoImg.naturalHeight);
      let dw = thumbSize;
      let dh = thumbSize;
      let dx = thumbX;
      let dy = thumbY;
      if (aspect > 1) {
        dw = thumbSize * aspect;
        dx = thumbX - (dw - thumbSize) / 2;
      } else {
        dh = thumbSize / Math.max(0.1, aspect);
        dy = thumbY - (dh - thumbSize) / 2;
      }
      ctx.drawImage(opts.photoImg, dx, dy, dw, dh);
      ctx.restore();
      ctx.strokeStyle = '#DFD5C6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 14);
      ctx.stroke();
      msgW -= thumbSize + 18;
    }

    ctx.fillStyle = '#3A543D';
    ctx.font = `700 12px ${CANVAS_FONT_SANS}`;
    ctx.fillText('ROOM MEMORY HIGHLIGHT', msgX, msgY);

    if (latestTextMsg) {
      const displayQuote = (opts.translatedHighlight || latestTextMsg.text).trim();
      ctx.fillStyle = '#2D2622';
      ctx.font = `600 19px ${CANVAS_FONT_SERIF}`;
      const quoteLines = wrapLines(ctx, `“${displayQuote}”`, msgW, 4);
      quoteLines.forEach((line, i) => {
        ctx.fillText(line, msgX, msgY + 34 + i * 26);
      });

      const byY = highlightTop + highlightH - 22;
      drawCountryFlagOnCanvas(ctx, latestTextMsg.senderCountryCode, msgX, byY - 12, 18, 12);
      ctx.fillStyle = '#5C5047';
      ctx.font = `600 13px ${CANVAS_FONT_SANS}`;
      ctx.fillText(
        fitLine(ctx, `— ${latestTextMsg.senderLabel}`, msgW - 26),
        msgX + 24,
        byY,
      );
    } else if (opts.room.sketchGuessStatus === 'won' && opts.room.sketchGuessWinnerWord) {
      ctx.fillStyle = '#2D2622';
      ctx.font = `600 19px ${CANVAS_FONT_SERIF}`;
      const lines = wrapLines(
        ctx,
        `🎯 ${opts.room.sketchGuessWinnerLabel} guessed “${opts.room.sketchGuessWinnerWord}”!`,
        msgW,
        3,
      );
      lines.forEach((line, i) => {
        ctx.fillText(line, msgX, msgY + 36 + i * 26);
      });
    } else {
      ctx.fillStyle = '#5C5047';
      ctx.font = `500 17px ${CANVAS_FONT_SERIF}`;
      const lines = wrapLines(
        ctx,
        `${seats.length} friends gathered here for warm notes, music, and shared doodles.`,
        msgW,
        3,
      );
      lines.forEach((line, i) => {
        ctx.fillText(line, msgX, msgY + 36 + i * 26);
      });
    }
  }

  if (rightW > 0) {
    const doodleX = leftW > 0 ? innerX + leftW + 18 : innerX;
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = '#DFD5C6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(doodleX, highlightTop, rightW, highlightH, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#AC5338';
    ctx.font = `700 11px ${CANVAS_FONT_SANS}`;
    ctx.fillText('SHARED DOODLE SNAPSHOT', doodleX + 16, highlightTop + 24);

    // Clip miniature canvas region inside doodle box
    const padDoodleX = doodleX + 14;
    const padDoodleY = highlightTop + 34;
    const doodleInnerW = rightW - 28;
    const doodleInnerH = highlightH - 48;

    ctx.save();
    ctx.fillStyle = '#FAF7F2';
    ctx.beginPath();
    ctx.roundRect(padDoodleX, padDoodleY, doodleInnerW, doodleInnerH, 12);
    ctx.fill();
    ctx.clip();

    // Maintain 5:3 logical canvas ratio centered inside miniature container
    const targetRatio = 1000 / 600;
    const boxRatio = doodleInnerW / Math.max(1, doodleInnerH);
    const drawW = boxRatio > targetRatio ? doodleInnerH * targetRatio : doodleInnerW;
    const drawH = boxRatio > targetRatio ? doodleInnerH : doodleInnerW / targetRatio;
    const offsetX = padDoodleX + (doodleInnerW - drawW) / 2;
    const offsetY = padDoodleY + (doodleInnerH - drawH) / 2;

    ctx.translate(offsetX, offsetY);
    for (const stroke of opts.strokes) {
      drawNormalizedStroke(ctx, stroke.points, stroke.color, stroke.width, drawW, drawH);
    }
    ctx.restore();
  }

  // Footer Bar with dynamic window.location.origin badge
  const footerY = pad + cardH - 26;
  ctx.strokeStyle = '#C9BBA7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 28);
  ctx.lineTo(innerX + innerW, footerY - 28);
  ctx.stroke();

  ctx.fillStyle = '#1F3B24';
  ctx.font = `700 17px ${CANVAS_FONT_SERIF}`;
  ctx.fillText('Sunbeam', innerX, footerY);

  const statsLabel = `${seats.length} seated · ${opts.messages.length} notes${
    opts.strokes.length > 0 ? ' · Live Doodle' : ''
  }`;
  ctx.fillStyle = '#4B4038';
  ctx.font = `700 13px ${CANVAS_FONT_SANS}`;
  ctx.fillText(fitLine(ctx, statsLabel, innerW - 380), innerX + 90, footerY);

  // Crisp high-contrast dynamic window.location.origin badge on bottom-right
  const originText = fitLine(ctx, getSunbeamOriginUrl(), 330);
  ctx.font = `700 13px ${CANVAS_FONT_MONO}`;
  const originPillW = Math.min(350, ctx.measureText(originText).width + 24);
  const originPillX = innerX + innerW - originPillW;
  const originPillY = footerY - 19;
  ctx.fillStyle = '#231D19';
  ctx.beginPath();
  ctx.roundRect(originPillX, originPillY, originPillW, 28, 9);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFDF9';
  ctx.fillText(originText, originPillX + originPillW / 2, footerY - 1);
  ctx.textAlign = 'left';
}
