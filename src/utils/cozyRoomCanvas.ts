import { COZY_ROOM_THEMES, CozyRoomThemeId } from '../data/content';
import { RoomPlacedItem, RoomWeather } from '../services/sunbeamStore';

export const COZY_ROOM_W = 680;
export const COZY_ROOM_H = 400;

export const DEFAULT_ROOM_STARTER_ITEMS: RoomPlacedItem[] = [
  { id: 'starter_lamp', kind: 'lamp', x: 108, y: 248 },
  { id: 'starter_chair', kind: 'chair', x: 268, y: 282 },
  { id: 'starter_plant', kind: 'plant', x: 184, y: 302 },
  { id: 'starter_books', kind: 'bookshelf', x: 562, y: 222 },
  { id: 'starter_vinyl', kind: 'vinyl', x: 562, y: 148 },
  { id: 'starter_mug', kind: 'mug', x: 422, y: 318 },
  { id: 'starter_cat', kind: 'cat', x: 486, y: 344 },
];

export type RoomWindowSkyMode = 'auto' | 'day' | 'golden' | 'night';
export type RoomRainIntensity = 'gentle' | 'heavy';
export type InteractiveRoomPropKind = 'window' | 'lamp' | 'vinyl' | 'mug';

export interface InteractiveRoomPropHit {
  kind: InteractiveRoomPropKind;
  x: number;
  y: number;
  label: string;
}

export interface RoomMusicNoteParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  birthMs: number;
  glyph: '♪' | '♫';
  tint: string;
}

export interface RoomSteamCurlParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  birthMs: number;
  phase: number;
}

export interface RoomInteractiveState {
  skyMode: RoomWindowSkyMode;
  rainIntensity: RoomRainIntensity;
  lampOn: boolean;
  musicNotes: RoomMusicNoteParticle[];
  steamPuffs: RoomSteamCurlParticle[];
  hoveredProp?: InteractiveRoomPropKind | null;
}

export interface WeatherDrop {
  x: number;
  y: number;
  speed: number;
}

export function createWeatherDrops(count = 54): WeatherDrop[] {
  return Array.from({ length: count }, () => ({
    x: Math.random() * 210,
    y: Math.random() * 165,
    speed: 1.5 + Math.random() * 2.5,
  }));
}

function resolveRoomItemsWithGramophone(items: RoomPlacedItem[]): RoomPlacedItem[] {
  if (items.some((it) => it.kind === 'vinyl')) {
    return items;
  }
  const bookshelf = items.find((it) => it.kind === 'bookshelf');
  return [
    ...items,
    {
      id: '__ambient_gramophone',
      kind: 'vinyl',
      x: bookshelf ? bookshelf.x : 562,
      y: bookshelf ? bookshelf.y - 74 : 148,
    },
  ];
}

export function hitTestInteractiveRoomProp(
  cx: number,
  cy: number,
  items: RoomPlacedItem[],
): InteractiveRoomPropHit | null {
  const resolved = resolveRoomItemsWithGramophone(items);
  // Check front/smaller props first before background window
  const sortedFrontFirst = [...resolved].sort((a, b) => b.y - a.y);

  for (const item of sortedFrontFirst) {
    if (item.kind === 'mug') {
      if (Math.abs(cx - item.x) <= 28 && cy >= item.y - 34 && cy <= item.y + 30) {
        return { kind: 'mug', x: item.x, y: item.y, label: 'Kettle & Tea Mug' };
      }
    } else if (item.kind === 'vinyl') {
      if (Math.abs(cx - item.x) <= 34 && cy >= item.y - 42 && cy <= item.y + 24) {
        return { kind: 'vinyl', x: item.x, y: item.y, label: 'Radio & Gramophone' };
      }
    } else if (item.kind === 'lamp') {
      if (Math.abs(cx - item.x) <= 30 && cy >= item.y - 54 && cy <= item.y + 38) {
        return { kind: 'lamp', x: item.x, y: item.y, label: 'Desk Lamp' };
      }
    }
  }

  // Window bounds (winX=236, winY=38, winW=208, winH=148)
  if (cx >= 232 && cx <= 448 && cy >= 34 && cy <= 190) {
    return { kind: 'window', x: 340, y: 112, label: 'Room Window' };
  }

  return null;
}

function drawWallFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frameColor: string,
  matColor: string,
  artVariant: 'botanical' | 'hills' | 'route' | 'constellation',
  isDark: boolean,
) {
  ctx.save();
  // Drop shadow on wall
  ctx.fillStyle = isDark ? 'rgba(6, 8, 16, 0.42)' : 'rgba(45, 38, 34, 0.14)';
  ctx.fillRect(x + 2, y + 4, w, h);

  // Brass picture cord & nail
  ctx.strokeStyle = isDark ? '#B79758' : '#7D6854';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.25, y);
  ctx.lineTo(x + w * 0.5, y - 9);
  ctx.lineTo(x + w * 0.75, y);
  ctx.stroke();
  ctx.fillStyle = isDark ? '#D4B06A' : '#6A5848';
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y - 9, 2, 0, Math.PI * 2);
  ctx.fill();

  // Outer frame + matte
  ctx.fillStyle = frameColor;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = isDark ? '#1A1624' : '#3B2F28';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = matColor;
  ctx.fillRect(x + 5, y + 5, w - 10, h - 10);

  const ix = x + 9;
  const iy = y + 9;
  const iw = w - 18;
  const ih = h - 18;

  if (artVariant === 'botanical') {
    ctx.fillStyle = '#F2EFE6';
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = '#4B6B50';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ix + iw * 0.5, iy + ih - 3);
    ctx.quadraticCurveTo(ix + iw * 0.45, iy + ih * 0.5, ix + iw * 0.52, iy + 5);
    ctx.stroke();
    ctx.fillStyle = '#6B9170';
    ctx.beginPath();
    ctx.ellipse(ix + iw * 0.34, iy + ih * 0.52, 6, 3, -0.5, 0, Math.PI * 2);
    ctx.ellipse(ix + iw * 0.66, iy + ih * 0.38, 6, 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (artVariant === 'hills') {
    ctx.fillStyle = '#DCE9EE';
    ctx.fillRect(ix, iy, iw, ih);
    ctx.fillStyle = '#E5B869';
    ctx.beginPath();
    ctx.arc(ix + iw * 0.72, iy + ih * 0.28, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8AA88F';
    ctx.beginPath();
    ctx.moveTo(ix, iy + ih);
    ctx.quadraticCurveTo(ix + iw * 0.35, iy + ih * 0.48, ix + iw, iy + ih * 0.72);
    ctx.lineTo(ix + iw, iy + ih);
    ctx.closePath();
    ctx.fill();
  } else if (artVariant === 'route') {
    ctx.fillStyle = '#F7EFE1';
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = '#AC5338';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ix + 4, iy + ih * 0.65);
    ctx.bezierCurveTo(ix + iw * 0.4, iy + ih * 0.25, ix + iw * 0.6, iy + ih * 0.8, ix + iw - 4, iy + ih * 0.32);
    ctx.stroke();
    ctx.fillStyle = '#2D2622';
    [0.2, 0.5, 0.8].forEach((p) => {
      ctx.beginPath();
      ctx.arc(ix + iw * p, iy + ih * (0.48 + (p === 0.5 ? 0.05 : -0.02)), 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    ctx.fillStyle = '#18203B';
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = 'rgba(244, 196, 88, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ix + 6, iy + ih * 0.7);
    ctx.lineTo(ix + iw * 0.42, iy + ih * 0.38);
    ctx.lineTo(ix + iw * 0.74, iy + ih * 0.55);
    ctx.lineTo(ix + iw - 6, iy + ih * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#FCE6A4';
    [
      [6, ih * 0.7],
      [iw * 0.42, ih * 0.38],
      [iw * 0.74, ih * 0.55],
      [iw - 6, ih * 0.22],
    ].forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.arc(ix + sx, iy + sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.restore();
}

function drawWallSconce(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  now: number,
  glowColor: string,
) {
  const pulse = 0.92 + Math.sin(now * 0.004 + x) * 0.08;
  const glow = ctx.createRadialGradient(x, y - 6, 4, x, y - 2, 76 * pulse);
  glow.addColorStop(0, glowColor);
  glow.addColorStop(1, 'rgba(248, 206, 126, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 2, 76 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#9C7842';
  ctx.fillRect(x - 4, y + 6, 8, 12);
  ctx.fillStyle = '#FFE4A6';
  ctx.strokeStyle = '#3B2C22';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 6);
  ctx.lineTo(x + 10, y + 6);
  ctx.lineTo(x + 7, y - 10);
  ctx.lineTo(x - 7, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawPatternedRug(
  ctx: CanvasRenderingContext2D,
  theme: CozyRoomThemeId,
  rugHex: string,
  trimHex: string,
  isDarkTheme: boolean,
) {
  const cx = 340;
  const cy = 338;
  const rx = 204;
  const ry = 48;

  ctx.save();
  // Soft rug floor shadow
  ctx.fillStyle = isDarkTheme ? 'rgba(8, 10, 18, 0.35)' : 'rgba(54, 42, 34, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, rx + 5, ry + 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fringe tassels on left and right rims
  ctx.strokeStyle = isDarkTheme ? '#9A8B7A' : '#E7DEC9';
  ctx.lineWidth = 1.6;
  for (let angle = -0.58; angle <= 0.58; angle += 0.14) {
    const lx = cx - Math.cos(angle) * rx;
    const ly = cy + Math.sin(angle) * ry;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx - 9, ly + 1);
    ctx.stroke();

    const rrx = cx + Math.cos(angle) * rx;
    const rry = cy + Math.sin(angle) * ry;
    ctx.beginPath();
    ctx.moveTo(rrx, rry);
    ctx.lineTo(rrx + 9, rry + 1);
    ctx.stroke();
  }

  // Rug body
  ctx.fillStyle = rugHex;
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner concentric border ring
  ctx.strokeStyle =
    theme === 'night_observatory'
      ? 'rgba(244, 196, 88, 0.42)'
      : theme === 'rainy_tram'
        ? 'rgba(172, 83, 56, 0.45)'
        : theme === 'greenhouse'
          ? 'rgba(58, 84, 61, 0.36)'
          : 'rgba(172, 83, 56, 0.28)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 18, ry - 9, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle woven center medallion
  ctx.fillStyle =
    theme === 'night_observatory'
      ? 'rgba(244, 196, 88, 0.14)'
      : theme === 'rainy_tram'
        ? 'rgba(172, 83, 56, 0.15)'
        : theme === 'greenhouse'
          ? 'rgba(95, 130, 100, 0.16)'
          : 'rgba(216, 162, 106, 0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 82, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Woven diamond accents along axis
  ctx.fillStyle =
    theme === 'night_observatory'
      ? 'rgba(244, 196, 88, 0.38)'
      : 'rgba(172, 83, 56, 0.28)';
  [-110, 0, 110].forEach((ox) => {
    ctx.beginPath();
    ctx.moveTo(cx + ox, cy - 8);
    ctx.lineTo(cx + ox + 16, cy);
    ctx.lineTo(cx + ox, cy + 8);
    ctx.lineTo(cx + ox - 16, cy);
    ctx.closePath();
    ctx.fill();
  });

  ctx.restore();
}

function drawCurtains(
  ctx: CanvasRenderingContext2D,
  winX: number,
  winY: number,
  winW: number,
  winH: number,
  theme: CozyRoomThemeId,
  now: number,
) {
  const sway = Math.sin(now * 0.0014) * 2.2;
  const rodY = winY - 12;

  // Curtain rod & finials
  ctx.strokeStyle = theme === 'night_observatory' || theme === 'rainy_tram' ? '#C79F56' : '#5E4634';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(winX - 38, rodY);
  ctx.lineTo(winX + winW + 38, rodY);
  ctx.stroke();
  ctx.fillStyle = theme === 'night_observatory' || theme === 'rainy_tram' ? '#E3BD72' : '#5E4634';
  ctx.beginPath();
  ctx.arc(winX - 40, rodY, 4.5, 0, Math.PI * 2);
  ctx.arc(winX + winW + 40, rodY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const fabricFill =
    theme === 'attic_loft'
      ? '#EFE5D6'
      : theme === 'greenhouse'
        ? 'rgba(248, 251, 245, 0.78)'
        : theme === 'rainy_tram'
          ? '#7D3C3A'
          : '#2B355C';
  const foldStroke =
    theme === 'attic_loft'
      ? '#CBBBA6'
      : theme === 'greenhouse'
        ? '#B7CCB9'
        : theme === 'rainy_tram'
          ? '#572524'
          : '#1A213D';

  const drawPanel = (side: -1 | 1) => {
    const edgeX = side === -1 ? winX - 30 : winX + winW + 30;
    const innerTopX = side === -1 ? winX + 16 : winX + winW - 16;
    const tieX = side === -1 ? winX - 8 : winX + winW + 8;
    const innerBotX = side === -1 ? winX + 8 + sway : winX + winW - 8 + sway;
    const botY = winY + winH + 22;

    ctx.fillStyle = fabricFill;
    ctx.strokeStyle = foldStroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(edgeX, rodY + 2);
    ctx.lineTo(innerTopX, rodY + 2);
    ctx.quadraticCurveTo(tieX, winY + winH * 0.56, innerBotX, botY);
    ctx.lineTo(edgeX, botY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft pleat line + tie-back band
    ctx.beginPath();
    ctx.moveTo((edgeX + innerTopX) * 0.5, rodY + 4);
    ctx.quadraticCurveTo(tieX - side * 5, winY + winH * 0.56, (edgeX + innerBotX) * 0.5, botY - 2);
    ctx.stroke();

    ctx.strokeStyle = theme === 'rainy_tram' || theme === 'night_observatory' ? '#D6AF62' : '#9B7D61';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(edgeX, winY + winH * 0.56);
    ctx.lineTo(tieX, winY + winH * 0.56);
    ctx.stroke();
  };

  drawPanel(-1);
  drawPanel(1);
}

function drawRoomItem(
  ctx: CanvasRenderingContext2D,
  item: RoomPlacedItem,
  now: number,
  isSelected: boolean,
  isDarkTheme: boolean,
  lampOn = true,
  isHoveredProp = false,
) {
  ctx.save();
  ctx.translate(item.x, item.y);

  // Soft floor contact shadow anchored beneath floor items (skip shelf-top items)
  if (item.y >= 205) {
    ctx.fillStyle = isDarkTheme ? 'rgba(8, 10, 20, 0.42)' : 'rgba(45, 38, 34, 0.16)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      32,
      item.kind === 'bookshelf' || item.kind === 'hearth' ? 42 : item.kind === 'chair' ? 36 : 26,
      8.5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  if (isHoveredProp && !isSelected) {
    ctx.strokeStyle = isDarkTheme ? 'rgba(244, 196, 88, 0.72)' : 'rgba(172, 83, 56, 0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -4, 34, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (isSelected) {
    ctx.strokeStyle = isDarkTheme ? '#F4C458' : '#3A543D';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(-42, -46, 84, 72);
    ctx.setLineDash([]);
  }

  switch (item.kind) {
    case 'lamp': {
      if (lampOn) {
        const pulse = 0.96 + Math.sin(now * 0.004) * 0.04;
        const glow = ctx.createRadialGradient(0, -34, 6, 0, -14, 132 * pulse);
        glow.addColorStop(
          0,
          isDarkTheme ? 'rgba(255, 218, 136, 0.82)' : 'rgba(242, 198, 114, 0.62)',
        );
        glow.addColorStop(
          0.55,
          isDarkTheme ? 'rgba(248, 196, 108, 0.26)' : 'rgba(229, 184, 105, 0.18)',
        );
        glow.addColorStop(1, 'rgba(229, 184, 105, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -14, 132 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = '#3B2F27';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, 32);
      ctx.stroke();

      // Pull chain detail
      ctx.strokeStyle = '#C7A258';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(7, -17);
      ctx.lineTo(7, -7);
      ctx.stroke();
      ctx.fillStyle = '#D8B165';
      ctx.beginPath();
      ctx.arc(7, -6, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4B3A2E';
      ctx.beginPath();
      ctx.ellipse(0, 32, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lampOn ? '#F7DBA1' : '#C9C0B4';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-21, -17);
      ctx.lineTo(21, -17);
      ctx.lineTo(14, -45);
      ctx.lineTo(-14, -45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner bulb warm edge
      ctx.fillStyle = lampOn ? 'rgba(255, 245, 200, 0.78)' : 'rgba(92, 82, 74, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, -17, 14, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bookshelf': {
      ctx.fillStyle = '#9C704B';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 2;
      ctx.fillRect(-38, -56, 76, 88);
      ctx.strokeRect(-38, -56, 76, 88);
      ctx.fillStyle = '#6A4930';
      ctx.fillRect(-33, -51, 66, 78);
      ctx.fillStyle = '#B88B64';
      ctx.fillRect(-34, -26, 68, 5);
      ctx.fillRect(-34, 4, 68, 5);

      const bookColors = ['#7D9B82', '#AC5338', '#E5B869', '#D99B8C', '#4D6B53'];
      for (let b = 0; b < 5; b++) {
        ctx.fillStyle = bookColors[b];
        ctx.fillRect(-29 + b * 11.5, -49, 9.5, 23);
        ctx.fillStyle = bookColors[(b + 2) % 5];
        ctx.fillRect(-29 + b * 12, -19, 10, 23);
      }
      // Small trailing plant leaf on bottom shelf
      ctx.fillStyle = '#B86A4D';
      ctx.fillRect(10, 16, 14, 11);
      ctx.fillStyle = '#6E9573';
      ctx.beginPath();
      ctx.arc(17, 14, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'plant': {
      ctx.fillStyle = '#B95D42';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 4);
      ctx.lineTo(16, 4);
      ctx.lineTo(12, 30);
      ctx.lineTo(-12, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#CE7459';
      ctx.fillRect(-18, 0, 36, 6);
      ctx.strokeRect(-18, 0, 36, 6);

      const sway = Math.sin(now * 0.0021) * 2.8;
      ctx.fillStyle = '#537A58';
      ctx.beginPath();
      ctx.ellipse(-11 + sway, -12, 13, 6, -0.5, 0, Math.PI * 2);
      ctx.ellipse(11 + sway, -14, 13, 6, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6E9973';
      ctx.beginPath();
      ctx.ellipse(sway, -22, 8.5, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'chair': {
      ctx.fillStyle = '#C86D51';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-34, -30, 68, 48, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DF937C';
      ctx.beginPath();
      ctx.roundRect(-24, -4, 48, 21, 8);
      ctx.fill();
      ctx.stroke();
      // Throw pillow
      ctx.fillStyle = '#FAF2DF';
      ctx.beginPath();
      ctx.roundRect(-18, -21, 18, 16, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-24, 18);
      ctx.lineTo(-26, 30);
      ctx.moveTo(24, 18);
      ctx.lineTo(26, 30);
      ctx.stroke();
      break;
    }
    case 'cat': {
      const breathe = Math.sin(now * 0.003) * 1.4;
      ctx.fillStyle = '#E6C6A8';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 6 - breathe * 0.4, 21, 12.5 + breathe * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-13, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-20, -7);
      ctx.lineTo(-17, -15);
      ctx.lineTo(-11, -8);
      ctx.moveTo(-10, -8);
      ctx.lineTo(-6, -15);
      ctx.lineTo(-4, -7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.lineTo(-14, 0);
      ctx.moveTo(-11, 0);
      ctx.lineTo(-8, 0);
      ctx.stroke();
      break;
    }
    case 'mug': {
      // Wooden side table coaster + cozy kettle & steaming mug
      ctx.fillStyle = '#8F6847';
      ctx.beginPath();
      ctx.ellipse(2, 20, 24, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Small copper kettle beside the mug
      ctx.fillStyle = '#C97B59';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-12, 10, 10, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Kettle spout & handle
      ctx.beginPath();
      ctx.moveTo(-21, 9);
      ctx.lineTo(-27, 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-12, 2, 7, Math.PI, 0);
      ctx.stroke();

      // Ceramic tea mug
      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-2, -4, 22, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(21, 7, 4.5, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      const sOff = Math.sin(now * 0.004) * 3;
      ctx.strokeStyle = 'rgba(255, 253, 249, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(5, -8);
      ctx.quadraticCurveTo(1 + sOff, -18, 6, -26);
      ctx.moveTo(13, -8);
      ctx.quadraticCurveTo(17 - sOff, -18, 13, -26);
      ctx.stroke();
      break;
    }
    case 'vinyl': {
      // Wooden radio/gramophone cabinet + spinning platter + brass horn
      ctx.fillStyle = '#8F6847';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 2;
      ctx.fillRect(-26, -6, 52, 24);
      ctx.strokeRect(-26, -6, 52, 24);
      // Radio grille bars
      ctx.fillStyle = '#EBDDC7';
      ctx.fillRect(-18, 2, 24, 10);
      ctx.fillStyle = '#B88B64';
      ctx.beginPath();
      ctx.arc(15, 7, 4, 0, Math.PI * 2);
      ctx.fill();

      // Spinning vinyl disc on top
      ctx.fillStyle = '#2D2622';
      ctx.beginPath();
      ctx.ellipse(-6, -8, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#AC5338';
      ctx.beginPath();
      ctx.ellipse(-6 + Math.cos(now * 0.006) * 1.5, -8, 4.5, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Classic brass gramophone horn
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 1.8;
      ctx.fillStyle = '#E6BD6A';
      ctx.beginPath();
      ctx.moveTo(14, -6);
      ctx.quadraticCurveTo(18, -22, 6, -34);
      ctx.lineTo(22, -40);
      ctx.quadraticCurveTo(26, -20, 17, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(14, -37, 9, 4, -0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#C89843';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'hearth': {
      const fireGlow = ctx.createRadialGradient(0, 14, 6, 0, 14, 128);
      fireGlow.addColorStop(0, 'rgba(244, 174, 88, 0.56)');
      fireGlow.addColorStop(0.55, 'rgba(235, 150, 74, 0.16)');
      fireGlow.addColorStop(1, 'rgba(235, 160, 82, 0)');
      ctx.fillStyle = fireGlow;
      ctx.beginPath();
      ctx.arc(0, 14, 128, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#D9CFC1';
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 2;
      ctx.fillRect(-38, -42, 76, 72);
      ctx.strokeRect(-38, -42, 76, 72);
      ctx.fillStyle = '#B8A896';
      ctx.fillRect(-42, -46, 84, 7);
      ctx.strokeRect(-42, -46, 84, 7);

      ctx.fillStyle = '#2D2622';
      ctx.beginPath();
      ctx.roundRect(-22, -18, 44, 48, [18, 18, 0, 0]);
      ctx.fill();

      const flicker = Math.sin(now * 0.012) * 3;
      ctx.fillStyle = '#E5B869';
      ctx.beginPath();
      ctx.ellipse(0, 16, 12, 14 + flicker * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#AC5338';
      ctx.beginPath();
      ctx.ellipse(0, 20, 7, 9 - flicker * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function drawCozyRoomScene(
  ctx: CanvasRenderingContext2D,
  weather: RoomWeather,
  items: RoomPlacedItem[],
  drops: WeatherDrop[],
  now: number,
  selectedId: string | null = null,
  theme: CozyRoomThemeId = 'attic_loft',
  pointerOffset: { x: number; y: number } = { x: 0, y: 0 },
  interactive?: RoomInteractiveState,
) {
  const palette = COZY_ROOM_THEMES.find((t) => t.id === theme) ?? COZY_ROOM_THEMES[0];
  const skyMode: RoomWindowSkyMode = interactive?.skyMode ?? 'auto';
  const rainIntensity: RoomRainIntensity = interactive?.rainIntensity ?? 'gentle';
  const lampOn = interactive?.lampOn ?? true;
  const effectiveDarkRoom = theme === 'night_observatory' || skyMode === 'night';
  const isDarkTheme = effectiveDarkRoom;
  const parallaxX = Math.max(-7, Math.min(7, pointerOffset.x * 4.5));
  const parallaxY = Math.max(-4, Math.min(4, pointerOffset.y * 2.5));
  const tramRockY = theme === 'rainy_tram' ? Math.sin(now * 0.0045) * 0.85 : 0;

  ctx.save();
  if (tramRockY !== 0) {
    ctx.translate(0, tramRockY);
  }

  // 1. Backdrop Wall Gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, 270);
  if (theme === 'attic_loft') {
    wallGrad.addColorStop(0, weather === 'sunny' ? '#FDF8EE' : weather === 'rainy' ? '#ECE5DA' : '#F2EEE8');
    wallGrad.addColorStop(1, weather === 'sunny' ? '#F3E7D4' : '#E3DDD2');
  } else if (theme === 'greenhouse') {
    wallGrad.addColorStop(0, weather === 'rainy' ? '#D6E4DD' : '#EAF4ED');
    wallGrad.addColorStop(1, '#DCEADF');
  } else if (theme === 'rainy_tram') {
    wallGrad.addColorStop(0, '#D7CBB9');
    wallGrad.addColorStop(1, '#C5B49D');
  } else {
    wallGrad.addColorStop(0, '#1B2139');
    wallGrad.addColorStop(1, '#2B3457');
  }
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, -4, COZY_ROOM_W, 276);

  // 2. Room-Specific Architecture (Wainscoting, Beams, Glass Mullions, Wall Frames & Sconces)
  if (theme === 'attic_loft') {
    // Sloped attic roof eaves & exposed warm oak ceiling rafters
    ctx.fillStyle = '#D9B994';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(136, 0);
    ctx.lineTo(0, 108);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(COZY_ROOM_W, 0);
    ctx.lineTo(COZY_ROOM_W - 136, 0);
    ctx.lineTo(COZY_ROOM_W, 108);
    ctx.closePath();
    ctx.fill();

    // Main beams & side timber columns
    ctx.fillStyle = '#9F7450';
    ctx.fillRect(0, 0, COZY_ROOM_W, 14);
    ctx.fillRect(36, 0, 14, 270);
    ctx.fillRect(COZY_ROOM_W - 50, 0, 14, 270);
    ctx.strokeStyle = '#7C573A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 108);
    ctx.lineTo(136, 0);
    ctx.moveTo(COZY_ROOM_W, 108);
    ctx.lineTo(COZY_ROOM_W - 136, 0);
    ctx.stroke();

    // Beadboard wainscoting with chair rail
    ctx.fillStyle = '#E5DAC8';
    ctx.fillRect(0, 198, COZY_ROOM_W, 72);
    ctx.strokeStyle = 'rgba(130, 102, 76, 0.22)';
    ctx.lineWidth = 1;
    for (let px = 14; px < COZY_ROOM_W; px += 20) {
      ctx.beginPath();
      ctx.moveTo(px, 204);
      ctx.lineTo(px, 268);
      ctx.stroke();
    }
    ctx.fillStyle = '#B88D66';
    ctx.fillRect(0, 194, COZY_ROOM_W, 8);

    // Framed wall art
    drawWallFrame(ctx, 134, 86, 56, 66, '#8F6543', '#FFFDF9', 'botanical', false);
    drawWallFrame(ctx, 492, 92, 68, 52, '#8F6543', '#FFFDF9', 'hills', false);
  } else if (theme === 'greenhouse') {
    // Sky-lit conservatory glass roof panels & iron mullions
    ctx.fillStyle =
      weather === 'sunny'
        ? 'rgba(215, 240, 250, 0.55)'
        : weather === 'rainy'
          ? 'rgba(130, 160, 178, 0.35)'
          : 'rgba(182, 196, 214, 0.42)';
    ctx.fillRect(0, 0, COZY_ROOM_W, 190);

    ctx.strokeStyle = '#537359';
    ctx.lineWidth = 3;
    for (let gx = 42; gx < COZY_ROOM_W; gx += 84) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, 206);
      ctx.stroke();
    }
    // Arched conservatory ceiling ribs
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.quadraticCurveTo(COZY_ROOM_W / 2, 12, COZY_ROOM_W, 44);
    ctx.stroke();

    // Brick/stone dado base wall
    ctx.fillStyle = '#C99A7E';
    ctx.fillRect(0, 204, COZY_ROOM_W, 66);
    ctx.strokeStyle = 'rgba(105, 68, 48, 0.24)';
    ctx.lineWidth = 1.2;
    for (let row = 0; row < 4; row++) {
      const by = 204 + row * 16;
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.lineTo(COZY_ROOM_W, by);
      ctx.stroke();
      for (let bx = (row % 2) * 22; bx < COZY_ROOM_W; bx += 44) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by + 16);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#EAE2D4';
    ctx.fillRect(0, 198, COZY_ROOM_W, 8);

    // Trailing potted vines hanging from ceiling beam
    [76, 172, 508, 602].forEach((vx, idx) => {
      const sway = Math.sin(now * 0.002 + idx * 1.4) * 3.5;
      ctx.strokeStyle = '#4B6B50';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx, 22);
      ctx.stroke();

      ctx.fillStyle = '#AC5338';
      ctx.beginPath();
      ctx.moveTo(vx - 11, 22);
      ctx.lineTo(vx + 11, 22);
      ctx.lineTo(vx + 8, 35);
      ctx.lineTo(vx - 8, 35);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#537E59';
      for (let leaf = 0; leaf < 4; leaf++) {
        ctx.beginPath();
        ctx.ellipse(
          vx + (leaf % 2 === 0 ? -7 : 7) + sway * (0.4 + leaf * 0.2),
          38 + leaf * 9,
          6,
          3.4,
          leaf % 2 === 0 ? -0.4 : 0.4,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    });

    drawWallFrame(ctx, 114, 88, 58, 70, '#537359', '#FAF7F0', 'botanical', false);
    drawWallFrame(ctx, 514, 88, 58, 70, '#537359', '#FAF7F0', 'botanical', false);
  } else if (theme === 'rainy_tram') {
    // Fluted warm cedar paneling & curved carriage ribs
    ctx.fillStyle = '#6B4830';
    ctx.fillRect(0, 186, COZY_ROOM_W, 84);
    ctx.strokeStyle = '#513421';
    ctx.lineWidth = 1.5;
    for (let px = 18; px < COZY_ROOM_W; px += 28) {
      ctx.strokeRect(px, 196, 20, 64);
    }

    // Brass trim rails & overhead carriage handrail + hanging straps
    ctx.fillStyle = '#C9A25B';
    ctx.fillRect(0, 184, COZY_ROOM_W, 5);
    ctx.strokeStyle = '#C9A25B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(26, 20);
    ctx.lineTo(COZY_ROOM_W - 26, 20);
    ctx.stroke();

    [115, 200, 480, 565].forEach((sx, idx) => {
      const strapSway = Math.sin(now * 0.0045 + idx * 0.6) * 4;
      ctx.strokeStyle = '#4B3222';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx, 20);
      ctx.lineTo(sx + strapSway, 46);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx + strapSway, 51, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Warm brass sconces + vintage tram route poster
    drawWallSconce(ctx, 188, 112, now, 'rgba(248, 198, 108, 0.56)');
    drawWallSconce(ctx, 492, 112, now, 'rgba(248, 198, 108, 0.56)');
    drawWallFrame(ctx, 90, 74, 68, 52, '#5C3C26', '#F8EFE0', 'route', false);
    drawWallFrame(ctx, 526, 74, 68, 52, '#5C3C26', '#F8EFE0', 'hills', false);
  } else if (theme === 'night_observatory') {
    // Curved meridian dome ribs & celestial brass track
    ctx.strokeStyle = 'rgba(222, 192, 122, 0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(COZY_ROOM_W / 2, 272, 305, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(COZY_ROOM_W / 2, 272, 245, Math.PI, 0);
    ctx.stroke();

    // Dark cedar dado wainscoting with brass rail
    ctx.fillStyle = '#2B2330';
    ctx.fillRect(0, 200, COZY_ROOM_W, 70);
    ctx.fillStyle = '#B7934D';
    ctx.fillRect(0, 197, COZY_ROOM_W, 4);

    // Warm observatory lanterns + framed star charts
    drawWallSconce(ctx, 182, 114, now, 'rgba(245, 202, 112, 0.52)');
    drawWallSconce(ctx, 498, 114, now, 'rgba(245, 202, 112, 0.52)');
    drawWallFrame(ctx, 88, 78, 66, 56, '#A37E42', '#171E38', 'constellation', true);
    drawWallFrame(ctx, 526, 78, 66, 56, '#A37E42', '#171E38', 'constellation', true);
  }

  // 3. Textured Floor Surface + Ambient Wall-Floor Shadow
  ctx.fillStyle = palette.floorHex;
  ctx.fillRect(0, 270, COZY_ROOM_W, 134);

  if (theme === 'greenhouse') {
    // Terracotta quarry tile grid
    ctx.strokeStyle = 'rgba(92, 54, 36, 0.22)';
    ctx.lineWidth = 1.4;
    for (let y = 270; y <= COZY_ROOM_H; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(COZY_ROOM_W, y);
      ctx.stroke();
    }
    for (let x = 24; x < COZY_ROOM_W; x += 52) {
      ctx.beginPath();
      ctx.moveTo(x, 270);
      ctx.lineTo(x - 28, COZY_ROOM_H);
      ctx.stroke();
    }
  } else {
    // Plank / herringbone wood floorboards with staggered joints
    ctx.strokeStyle = isDarkTheme ? 'rgba(18, 14, 24, 0.48)' : 'rgba(62, 46, 34, 0.2)';
    ctx.lineWidth = 1.4;
    for (let y = 294; y < COZY_ROOM_H; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(COZY_ROOM_W, y);
      ctx.stroke();
      const offset = ((y / 26) % 2) * 48;
      for (let jx = 64 + offset; jx < COZY_ROOM_W; jx += 116) {
        ctx.beginPath();
        ctx.moveTo(jx, y - 26);
        ctx.lineTo(jx - 6, y);
        ctx.stroke();
      }
    }
  }

  // Soft baseboard & ambient occlusion seam between wall and floor
  const wallSeamShadow = ctx.createLinearGradient(0, 266, 0, 290);
  wallSeamShadow.addColorStop(0, isDarkTheme ? 'rgba(8, 10, 20, 0.45)' : 'rgba(45, 36, 30, 0.16)');
  wallSeamShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = wallSeamShadow;
  ctx.fillRect(0, 266, COZY_ROOM_W, 24);

  // Baseboard strip
  ctx.fillStyle = palette.trimHex;
  ctx.fillRect(0, 262, COZY_ROOM_W, 9);

  // 4. Patterned Center Rug with Fringe
  drawPatternedRug(ctx, theme, palette.rugHex, palette.trimHex, isDarkTheme);

  // 5. Live Animated Window Scene
  const winX = 236;
  const winY = 38;
  const winW = 208;
  const winH = 148;

  ctx.save();
  ctx.beginPath();
  if (theme === 'attic_loft') {
    ctx.roundRect(winX, winY, winW, winH, 10);
  } else {
    ctx.roundRect(winX, winY, winW, winH, [86, 86, 12, 12]);
  }
  ctx.clip();

  const showNightSky = theme === 'night_observatory' || skyMode === 'night';
  const showGoldenSky = !showNightSky && skyMode === 'golden';
  const showBrightDaySky = !showNightSky && skyMode === 'day';

  if (showNightSky) {
    const nightGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
    nightGrad.addColorStop(0, '#0E1328');
    nightGrad.addColorStop(1, '#1F2A52');
    ctx.fillStyle = nightGrad;
    ctx.fillRect(winX, winY, winW, winH);

    // Connected constellation lines + twinkling stars
    const stars = Array.from({ length: 20 }, (_, s) => ({
      x: winX + ((s * 41 + 18) % winW) + parallaxX * 0.45,
      y: winY + ((s * 31 + 16) % (winH - 26)) + parallaxY * 0.45,
      tw: 0.4 + 0.6 * Math.abs(Math.sin(now * 0.0024 + s * 1.3)),
      big: s % 4 === 0,
    }));
    ctx.strokeStyle = 'rgba(202, 218, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let s = 0; s < 5; s++) {
      if (s === 0) ctx.moveTo(stars[s].x, stars[s].y);
      else ctx.lineTo(stars[s].x, stars[s].y);
    }
    ctx.stroke();

    for (const st of stars) {
      ctx.fillStyle = `rgba(255, 245, 205, ${st.tw.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.big ? 2.1 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occasional gentle shooting star
    const shootCycle = (now * 0.00025) % 1;
    if (shootCycle < 0.22) {
      const p = shootCycle / 0.22;
      const sx = winX + 35 + p * 110;
      const sy = winY + 26 + p * 38;
      ctx.strokeStyle = `rgba(255, 244, 198, ${(1 - p) * 0.85})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 20, sy - 7);
      ctx.stroke();
    }

    // Crescent moon
    ctx.fillStyle = '#F7DF9C';
    ctx.beginPath();
    ctx.arc(winX + 148 + parallaxX * 0.5, winY + 46 + parallaxY * 0.5, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#131A35';
    ctx.beginPath();
    ctx.arc(winX + 154 + parallaxX * 0.5, winY + 42 + parallaxY * 0.5, 15, 0, Math.PI * 2);
    ctx.fill();

    // Rain / snow overlay even during night mode if weather is active or rain toggled heavy
    if (weather === 'rainy' || rainIntensity === 'heavy') {
      const speedMul = rainIntensity === 'heavy' ? 2.15 : 1.45;
      ctx.strokeStyle =
        rainIntensity === 'heavy' ? 'rgba(220, 238, 250, 0.78)' : 'rgba(205, 226, 245, 0.56)';
      ctx.lineWidth = rainIntensity === 'heavy' ? 1.9 : 1.5;
      for (let i = 0; i < drops.length; i++) {
        if (rainIntensity !== 'heavy' && i > 32) continue;
        const d = drops[i];
        d.y += d.speed * speedMul;
        d.x -= rainIntensity === 'heavy' ? 1.25 : 0.7;
        if (d.y > winH) {
          d.y = 0;
          d.x = Math.random() * (winW + 20);
        }
        if (d.x < -10) d.x = winW + 5;
        ctx.beginPath();
        ctx.moveTo(winX + d.x, winY + d.y);
        ctx.lineTo(winX + d.x - (rainIntensity === 'heavy' ? 8 : 5), winY + d.y + 12);
        ctx.stroke();
      }
    }
  } else {
    // Sky backdrop by skyMode override or weather/theme
    if (showGoldenSky) {
      const goldGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
      goldGrad.addColorStop(0, '#E88C6D');
      goldGrad.addColorStop(0.55, '#F6BF7A');
      goldGrad.addColorStop(1, '#FCE7AE');
      ctx.fillStyle = goldGrad;
    } else if (showBrightDaySky || weather === 'sunny') {
      const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
      skyGrad.addColorStop(0, '#CBE5FA');
      skyGrad.addColorStop(1, '#F5F0D8');
      ctx.fillStyle = skyGrad;
    } else if (weather === 'rainy') {
      ctx.fillStyle = theme === 'rainy_tram' ? '#1E2A3A' : '#2C3C4E';
    } else {
      ctx.fillStyle = '#364154';
    }
    ctx.fillRect(winX, winY, winW, winH);

    // Sun / soft clouds / moving tram city lights
    if (showGoldenSky) {
      const sunGrad = ctx.createRadialGradient(
        winX + 136 + parallaxX * 0.5,
        winY + 76 + parallaxY * 0.5,
        4,
        winX + 136 + parallaxX * 0.5,
        winY + 76 + parallaxY * 0.5,
        46,
      );
      sunGrad.addColorStop(0, '#FFF5C4');
      sunGrad.addColorStop(0.45, '#F6B95E');
      sunGrad.addColorStop(1, 'rgba(246, 185, 94, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(winX + 136 + parallaxX * 0.5, winY + 76 + parallaxY * 0.5, 46, 0, Math.PI * 2);
      ctx.fill();
    } else if (showBrightDaySky || weather === 'sunny') {
      ctx.fillStyle = '#F5CC6C';
      ctx.beginPath();
      ctx.arc(winX + 152 + parallaxX * 0.5, winY + 40 + parallaxY * 0.5, 19, 0, Math.PI * 2);
      ctx.fill();

      // Drifting cloud
      const cx = winX + ((now * 0.012) % (winW + 70)) - 35;
      ctx.fillStyle = 'rgba(255, 253, 249, 0.86)';
      ctx.beginPath();
      ctx.arc(cx, winY + 42, 13, 0, Math.PI * 2);
      ctx.arc(cx + 14, winY + 38, 16, 0, Math.PI * 2);
      ctx.arc(cx + 28, winY + 43, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    if (theme === 'rainy_tram') {
      // Passing city streetlights & warm tram headlights gliding outside!
      const passOffset = (now * 0.055) % (winW + 120);
      const lamp1X = winX + winW + 40 - passOffset;
      const lamp2X = winX + winW + 160 - ((now * 0.055 + 90) % (winW + 180));
      [lamp1X, lamp2X].forEach((lx, idx) => {
        const bokeh = ctx.createRadialGradient(lx, winY + 96 + idx * 8, 2, lx, winY + 96 + idx * 8, 24);
        bokeh.addColorStop(0, 'rgba(255, 214, 118, 0.85)');
        bokeh.addColorStop(1, 'rgba(255, 214, 118, 0)');
        ctx.fillStyle = bokeh;
        ctx.beginPath();
        ctx.arc(lx, winY + 96 + idx * 8, 24, 0, Math.PI * 2);
        ctx.fill();
      });
      // Distant blurred cityscape silhouette
      ctx.fillStyle = 'rgba(18, 25, 36, 0.52)';
      ctx.fillRect(winX, winY + winH - 36, winW, 36);
      ctx.fillRect(winX + 26, winY + winH - 58, 36, 26);
      ctx.fillRect(winX + 114, winY + winH - 64, 42, 32);
    } else if (theme === 'greenhouse') {
      // Rolling garden hills + swaying exterior botanical silhouettes
      ctx.fillStyle = showGoldenSky
        ? '#738258'
        : showBrightDaySky || weather === 'sunny'
          ? '#8DB58C'
          : '#3C5947';
      ctx.beginPath();
      ctx.ellipse(winX + 64 + parallaxX * 0.7, winY + winH, 94, 38, 0, Math.PI, 0);
      ctx.ellipse(winX + 156 + parallaxX * 0.7, winY + winH, 86, 32, 0, Math.PI, 0);
      ctx.fill();

      const leafSway = Math.sin(now * 0.0022) * 5;
      ctx.fillStyle = showBrightDaySky || weather === 'sunny' ? '#548259' : '#2E4938';
      for (let b = 0; b < 5; b++) {
        ctx.beginPath();
        ctx.ellipse(
          winX + 26 + b * 38 + leafSway * 0.5,
          winY + winH - 12,
          9,
          24,
          Math.sin(now * 0.0018 + b) * 0.25,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    } else {
      // Attic dormer rolling meadow hills
      ctx.fillStyle = showGoldenSky
        ? '#7B6D52'
        : showBrightDaySky || weather === 'sunny'
          ? '#9EC29A'
          : '#3F524A';
      ctx.beginPath();
      ctx.ellipse(winX + 66 + parallaxX * 0.7, winY + winH, 98, 36, 0, Math.PI, 0);
      ctx.ellipse(winX + 162 + parallaxX * 0.7, winY + winH, 84, 30, 0, Math.PI, 0);
      ctx.fill();
    }

    // Live drifting rain streaks or snowfall inside window
    const showRain = !showBrightDaySky && (weather === 'rainy' || rainIntensity === 'heavy');
    if (showRain) {
      const speedMul = rainIntensity === 'heavy' ? 2.25 : 1.45;
      ctx.strokeStyle =
        rainIntensity === 'heavy' ? 'rgba(232, 245, 255, 0.82)' : 'rgba(220, 238, 250, 0.68)';
      ctx.lineWidth = rainIntensity === 'heavy' ? 2 : 1.6;
      for (let i = 0; i < drops.length; i++) {
        if (rainIntensity !== 'heavy' && i > 36) continue;
        const d = drops[i];
        d.y += d.speed * speedMul;
        d.x -= theme === 'rainy_tram' || rainIntensity === 'heavy' ? 1.2 : 0.65;
        if (d.y > winH) {
          d.y = 0;
          d.x = Math.random() * (winW + 20);
        }
        if (d.x < -10) d.x = winW + 5;
        ctx.beginPath();
        ctx.moveTo(winX + d.x, winY + d.y);
        ctx.lineTo(
          winX + d.x - (theme === 'rainy_tram' || rainIntensity === 'heavy' ? 7.5 : 4),
          winY + d.y + 11,
        );
        ctx.stroke();
      }
    } else if (weather === 'snowy' && !showBrightDaySky) {
      ctx.fillStyle = '#FAF7F2';
      for (const d of drops) {
        d.y += d.speed * 0.45;
        d.x += Math.sin(now * 0.002 + d.y * 0.05) * 0.42;
        if (d.y > winH) {
          d.y = 0;
          d.x = Math.random() * winW;
        }
        ctx.beginPath();
        ctx.arc(winX + d.x, winY + d.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Diagonal live glass sheen reflection across panes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.moveTo(winX + 20, winY);
  ctx.lineTo(winX + 64, winY);
  ctx.lineTo(winX + 16, winY + winH);
  ctx.lineTo(winX - 24, winY + winH);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Window frame, mullions & windowsill
  ctx.strokeStyle =
    interactive?.hoveredProp === 'window'
      ? showNightSky
        ? '#F4C458'
        : '#AC5338'
      : palette.trimHex;
  ctx.lineWidth = interactive?.hoveredProp === 'window' ? 7 : 6.5;
  ctx.beginPath();
  if (theme === 'attic_loft') {
    ctx.roundRect(winX, winY, winW, winH, 10);
  } else {
    ctx.roundRect(winX, winY, winW, winH, [86, 86, 12, 12]);
  }
  ctx.stroke();

  ctx.strokeStyle = palette.trimHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY);
  ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.moveTo(winX, winY + winH * 0.52);
  ctx.lineTo(winX + winW, winY + winH * 0.52);
  ctx.stroke();

  // Curtains flanking the window
  drawCurtains(ctx, winX, winY, winW, winH, theme, now);

  // Molded interior windowsill
  ctx.fillStyle = palette.trimHex;
  ctx.fillRect(winX - 10, winY + winH - 2, winW + 20, 10);

  // 6. Cast Sunlight / Golden Hour / Moonlight Floor Beam
  if (showGoldenSky) {
    const beam = ctx.createLinearGradient(winX, winY + winH, winX + 60, COZY_ROOM_H);
    beam.addColorStop(0, 'rgba(246, 182, 86, 0.34)');
    beam.addColorStop(1, 'rgba(246, 182, 86, 0.04)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(winX, winY + winH);
    ctx.lineTo(winX + winW, winY + winH);
    ctx.lineTo(winX + winW + 86 + parallaxX * 2, COZY_ROOM_H);
    ctx.lineTo(winX - 38 + parallaxX * 2, COZY_ROOM_H);
    ctx.closePath();
    ctx.fill();
  } else if ((showBrightDaySky || weather === 'sunny') && !showNightSky) {
    const beam = ctx.createLinearGradient(winX, winY + winH, winX + 40, COZY_ROOM_H);
    beam.addColorStop(0, 'rgba(246, 206, 118, 0.24)');
    beam.addColorStop(1, 'rgba(246, 206, 118, 0.03)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(winX, winY + winH);
    ctx.lineTo(winX + winW, winY + winH);
    ctx.lineTo(winX + winW + 76 + parallaxX * 2, COZY_ROOM_H);
    ctx.lineTo(winX - 44 + parallaxX * 2, COZY_ROOM_H);
    ctx.closePath();
    ctx.fill();
  } else if (showNightSky) {
    const moonBeam = ctx.createLinearGradient(winX, winY + winH, winX + 20, COZY_ROOM_H);
    moonBeam.addColorStop(0, 'rgba(170, 198, 255, 0.19)');
    moonBeam.addColorStop(1, 'rgba(170, 198, 255, 0.01)');
    ctx.fillStyle = moonBeam;
    ctx.beginPath();
    ctx.moveTo(winX, winY + winH);
    ctx.lineTo(winX + winW, winY + winH);
    ctx.lineTo(winX + winW + 58 + parallaxX * 2, COZY_ROOM_H);
    ctx.lineTo(winX - 36 + parallaxX * 2, COZY_ROOM_H);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle ambient dim overlay if user switched desk lamp OFF in a darker mode
  if (!lampOn) {
    ctx.fillStyle = isDarkTheme ? 'rgba(12, 16, 30, 0.22)' : 'rgba(42, 34, 28, 0.08)';
    ctx.fillRect(0, 0, COZY_ROOM_W, COZY_ROOM_H);
  }

  // 7. Gentle drifting glowing dust motes (boosted when desk lamp is ON)
  const moteCount = lampOn ? 24 : 8;
  for (let m = 0; m < moteCount; m++) {
    const mx = ((m * 59 + now * (lampOn ? 0.015 : 0.009) + parallaxX * 3) % (COZY_ROOM_W - 40)) + 20;
    const my = 62 + ((m * 37 + Math.sin(now * 0.0016 + m) * 18) % 256);
    const radius = lampOn && m % 3 === 0 ? 2.4 : 1.3;
    ctx.fillStyle = lampOn
      ? isDarkTheme
        ? 'rgba(255, 224, 146, 0.56)'
        : 'rgba(255, 244, 206, 0.68)'
      : 'rgba(255, 248, 232, 0.28)';
    ctx.beginPath();
    ctx.arc(mx, my, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. Placed Furniture Sorted Back-to-Front
  const resolvedItems = resolveRoomItemsWithGramophone(items);
  const sorted = [...resolvedItems].sort((a, b) => a.y - b.y);
  for (const it of sorted) {
    const isHovered = Boolean(interactive?.hoveredProp && interactive.hoveredProp === it.kind);
    drawRoomItem(ctx, it, now, it.id === selectedId, isDarkTheme, lampOn, isHovered);
  }

  // 9. Interactive Steam Curl Particles (Kettle & Mug clicks)
  if (interactive && interactive.steamPuffs.length > 0) {
    for (const puff of interactive.steamPuffs) {
      const age = now - puff.birthMs;
      if (age < 0 || age > 2200) continue;
      const t = age / 2200;
      const px = puff.x + puff.vx * t * 42 + Math.sin(t * 9 + puff.phase) * 7;
      const py = puff.y - age * 0.036;
      const alpha = Math.sin(t * Math.PI) * 0.78;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 253, 249, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 2.4 - t * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - 3, py + 7);
      ctx.quadraticCurveTo(px + Math.sin(t * 10 + puff.phase) * 8, py, px + 2, py - 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 10. Interactive Floating Musical Notes (Radio / Gramophone clicks)
  if (interactive && interactive.musicNotes.length > 0) {
    ctx.save();
    ctx.font = '700 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const note of interactive.musicNotes) {
      const age = now - note.birthMs;
      if (age < 0 || age > 2600) continue;
      const t = age / 2600;
      const nx = note.x + note.vx * (age * 0.045) + Math.sin(t * 8 + note.id) * 10;
      const ny = note.y + note.vy * (age * 0.045);
      const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
      const scale = 0.85 + Math.sin(Math.min(1, t * 2) * Math.PI) * 0.25;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = note.tint;
      ctx.fillText(note.glyph, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}
