export type FlagSpec =
  | { kind: 'h'; colors: string[] }
  | { kind: 'v'; colors: string[] }
  | { kind: 'cross'; bg: string; cross: string; inner?: string; offset?: boolean }
  | { kind: 'canton'; stripes: string[]; canton: string; accent: string }
  | { kind: 'circle'; bg: string; circle: string; ring?: string }
  | { kind: 'tri'; bg: string; top: string; bot: string; left: string }
  | { kind: 'canada' }
  | { kind: 'swiss' }
  | { kind: 'brazil' }
  | { kind: 'korea' }
  | { kind: 'uk' }
  | { kind: 'greece' };

export const FLAG_SPECS: Record<string, FlagSpec> = {
  US: { kind: 'canton', stripes: ['#B22234', '#FFFFFF', '#B22234', '#FFFFFF', '#B22234'], canton: '#3C3B6E', accent: '#FFFFFF' },
  CA: { kind: 'canada' },
  GB: { kind: 'uk' },
  LT: { kind: 'h', colors: ['#FDB913', '#006A44', '#C1272D'] },
  JP: { kind: 'circle', bg: '#FFFFFF', circle: '#BC002D' },
  KR: { kind: 'korea' },
  FR: { kind: 'v', colors: ['#0055A4', '#FFFFFF', '#EF4135'] },
  DE: { kind: 'h', colors: ['#1A1A1A', '#DD0000', '#FFCE00'] },
  IT: { kind: 'v', colors: ['#009246', '#FFFFFF', '#CE2B37'] },
  ES: { kind: 'h', colors: ['#AA151B', '#F1BF00', '#F1BF00', '#AA151B'] },
  PT: { kind: 'v', colors: ['#006600', '#FF0000', '#FF0000'] },
  BR: { kind: 'brazil' },
  MX: { kind: 'v', colors: ['#006847', '#FFFFFF', '#CE1126'] },
  AR: { kind: 'h', colors: ['#74ACDF', '#FFFFFF', '#74ACDF'] },
  CO: { kind: 'h', colors: ['#FCD116', '#FCD116', '#003893', '#CE1126'] },
  PE: { kind: 'v', colors: ['#D91023', '#FFFFFF', '#D91023'] },
  IN: { kind: 'h', colors: ['#FF9933', '#FFFFFF', '#138808'] },
  AU: { kind: 'canton', stripes: ['#00008B', '#00008B', '#00008B'], canton: '#012169', accent: '#FFFFFF' },
  NZ: { kind: 'canton', stripes: ['#00247D', '#00247D', '#00247D'], canton: '#012169', accent: '#CC142B' },
  IS: { kind: 'cross', bg: '#02529C', cross: '#FFFFFF', inner: '#DC1E35', offset: true },
  NO: { kind: 'cross', bg: '#BA0C2F', cross: '#FFFFFF', inner: '#00205B', offset: true },
  SE: { kind: 'cross', bg: '#006AA7', cross: '#FECC00', offset: true },
  FI: { kind: 'cross', bg: '#FFFFFF', cross: '#003580', offset: true },
  NL: { kind: 'h', colors: ['#AE1C28', '#FFFFFF', '#21468B'] },
  PL: { kind: 'h', colors: ['#FFFFFF', '#DC143C'] },
  GR: { kind: 'greece' },
  IE: { kind: 'v', colors: ['#169B62', '#FFFFFF', '#FF883E'] },
  CH: { kind: 'swiss' },
  AT: { kind: 'h', colors: ['#ED2939', '#FFFFFF', '#ED2939'] },
  TR: { kind: 'circle', bg: '#E30A17', circle: '#FFFFFF' },
  EG: { kind: 'h', colors: ['#CE1126', '#FFFFFF', '#1A1A1A'] },
  KE: { kind: 'h', colors: ['#1A1A1A', '#BB0000', '#006600'] },
  ZA: { kind: 'tri', bg: '#007A4D', top: '#DE3831', bot: '#002395', left: '#1A1A1A' },
  PH: { kind: 'tri', bg: '#FFFFFF', top: '#0038A8', bot: '#CE1126', left: '#FCD116' },
  ID: { kind: 'h', colors: ['#CE1126', '#FFFFFF'] },
  TH: { kind: 'h', colors: ['#A51931', '#F4F5F8', '#2D2A4A', '#F4F5F8', '#A51931'] },
  VN: { kind: 'circle', bg: '#DA251D', circle: '#FFFF00' },
  SG: { kind: 'h', colors: ['#EF3340', '#FFFFFF'] },
  TW: { kind: 'canton', stripes: ['#FE0000', '#FE0000', '#FE0000'], canton: '#000095', accent: '#FFFFFF' },
};

export function drawCountryFlagOnCanvas(
  ctx: CanvasRenderingContext2D,
  code: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const upper = (code || '').toUpperCase();
  const spec = FLAG_SPECS[upper];

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.clip();

  const sx = w / 24;
  const sy = h / 16;
  ctx.translate(x, y);
  ctx.scale(sx, sy);

  if (!spec) {
    ctx.fillStyle = '#E3ECE4';
    ctx.fillRect(0, 0, 24, 16);
    ctx.strokeStyle = '#3A543D';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(12, 8, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(12, 8, 2.4, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7, 8);
    ctx.lineTo(17, 8);
    ctx.stroke();
  } else if (spec.kind === 'h') {
    const bandH = 16 / spec.colors.length;
    spec.colors.forEach((fill, i) => {
      ctx.fillStyle = fill;
      ctx.fillRect(0, i * bandH, 24, bandH + 0.3);
    });
  } else if (spec.kind === 'v') {
    const bandW = 24 / spec.colors.length;
    spec.colors.forEach((fill, i) => {
      ctx.fillStyle = fill;
      ctx.fillRect(i * bandW, 0, bandW + 0.3, 16);
    });
  } else if (spec.kind === 'circle') {
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, 24, 16);
    ctx.fillStyle = spec.circle;
    ctx.beginPath();
    ctx.arc(12, 8, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.kind === 'cross') {
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, 24, 16);
    ctx.fillStyle = spec.cross;
    ctx.fillRect(spec.offset ? 6.5 : 10, 0, 3.6, 16);
    ctx.fillRect(0, 6.2, 24, 3.6);
    if (spec.inner) {
      ctx.fillStyle = spec.inner;
      ctx.fillRect(spec.offset ? 7.4 : 10.9, 0, 1.8, 16);
      ctx.fillRect(0, 7.1, 24, 1.8);
    }
  } else if (spec.kind === 'canton') {
    const bandH = 16 / spec.stripes.length;
    spec.stripes.forEach((fill, i) => {
      ctx.fillStyle = fill;
      ctx.fillRect(0, i * bandH, 24, bandH + 0.3);
    });
    ctx.fillStyle = spec.canton;
    ctx.fillRect(0, 0, 11, 8.5);
    ctx.fillStyle = spec.accent;
    [
      [4, 3],
      [7.5, 3],
      [5.75, 5.6],
    ].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (spec.kind === 'canada') {
    ctx.fillStyle = '#D80621';
    ctx.fillRect(0, 0, 6, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(6, 0, 12, 16);
    ctx.fillStyle = '#D80621';
    ctx.fillRect(18, 0, 6, 16);
    ctx.beginPath();
    ctx.arc(12, 8, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.kind === 'swiss') {
    ctx.fillStyle = '#D52B1E';
    ctx.fillRect(0, 0, 24, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(10.5, 3.5, 3, 9);
    ctx.fillRect(7.5, 6.5, 9, 3);
  } else if (spec.kind === 'brazil') {
    ctx.fillStyle = '#009B3A';
    ctx.fillRect(0, 0, 24, 16);
    ctx.fillStyle = '#FEDF00';
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.lineTo(21, 8);
    ctx.lineTo(12, 14);
    ctx.lineTo(3, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#002776';
    ctx.beginPath();
    ctx.arc(12, 8, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.kind === 'korea') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 24, 16);
    ctx.fillStyle = '#CD2E3A';
    ctx.beginPath();
    ctx.arc(12, 8, 3.8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#0047A0';
    ctx.beginPath();
    ctx.arc(12, 8, 3.8, 0, Math.PI);
    ctx.fill();
  } else if (spec.kind === 'uk') {
    ctx.fillStyle = '#012169';
    ctx.fillRect(0, 0, 24, 16);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(24, 16);
    ctx.moveTo(24, 0);
    ctx.lineTo(0, 16);
    ctx.stroke();
    ctx.strokeStyle = '#C8102E';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(10, 0, 4, 16);
    ctx.fillRect(0, 6, 24, 4);
    ctx.fillStyle = '#C8102E';
    ctx.fillRect(10.8, 0, 2.4, 16);
    ctx.fillRect(0, 6.8, 24, 2.4);
  } else if (spec.kind === 'greece') {
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#0D5EAF' : '#FFFFFF';
      ctx.fillRect(0, i * 3.2, 24, 3.3);
    }
    ctx.fillStyle = '#0D5EAF';
    ctx.fillRect(0, 0, 9.6, 9.6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(3.8, 0, 2, 9.6);
    ctx.fillRect(0, 3.8, 9.6, 2);
  } else if (spec.kind === 'tri') {
    ctx.fillStyle = spec.top;
    ctx.fillRect(0, 0, 24, 8);
    ctx.fillStyle = spec.bot;
    ctx.fillRect(0, 8, 24, 8);
    ctx.fillStyle = spec.left;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(11, 8);
    ctx.lineTo(0, 16);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#D4C6B2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.stroke();
  ctx.restore();
}
