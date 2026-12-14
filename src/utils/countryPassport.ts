import {
  SanctuaryAccessory,
  SanctuaryPattern,
  SanctuarySpecies,
  getSunbeamOriginUrl,
} from '../data/content';
import { findTableMatchCountry } from '../data/tableMatchData';
import { PetGrowthStage } from '../services/sunbeamStore';
import { drawStudioAnimalOnCanvas } from './canvasPet';
import { safeReadStorageJson, safeWriteStorageJson } from './storage';
import {
  drawCozyFramedBorder,
  drawCozyPaperTexture,
  drawOriginFooterBadge,
  setupHiDpiCanvas,
} from './studyAndLyricCards';

const PASSPORT_STORAGE_KEY = 'sunbeam_country_passport_v1';

export interface CountryPassportStamp {
  code: string;
  name: string;
  flag: string;
  firstMetDate: string;
  lastMetDate: string;
  matchCount: number;
  lastPetName: string;
  lastPetSpecies: SanctuarySpecies;
}

export interface CountryPassportData {
  homeCountryCode: string;
  totalCompletedTables: number;
  stamps: CountryPassportStamp[];
}

export const COUNTRY_CHANGED_EVENT = 'sunbeam-home-country-changed';
export const PASSPORT_UPDATED_EVENT = 'sunbeam-passport-updated';

export function readCountryPassport(fallbackCountryCode = ''): CountryPassportData {
  const raw = safeReadStorageJson<Partial<CountryPassportData> | null>(PASSPORT_STORAGE_KEY, null);
  if (!raw || !Array.isArray(raw.stamps)) {
    return {
      homeCountryCode: fallbackCountryCode,
      totalCompletedTables: 0,
      stamps: [],
    };
  }
  const stamps: CountryPassportStamp[] = raw.stamps
    .filter(
      (s): s is CountryPassportStamp =>
        Boolean(s) &&
        typeof s.code === 'string' &&
        typeof s.name === 'string' &&
        typeof s.matchCount === 'number',
    )
    .map((s) => {
      const country = findTableMatchCountry(s.code);
      return {
        code: country.code,
        name: s.name || country.name,
        flag: s.flag || country.flag,
        firstMetDate: s.firstMetDate || new Date().toISOString().slice(0, 10),
        lastMetDate: s.lastMetDate || new Date().toISOString().slice(0, 10),
        matchCount: Math.max(1, s.matchCount),
        lastPetName: s.lastPetName || 'Companion',
        lastPetSpecies: s.lastPetSpecies || 'flamingo',
      };
    });

  return {
    homeCountryCode: typeof raw.homeCountryCode === 'string' ? raw.homeCountryCode : fallbackCountryCode,
    totalCompletedTables:
      typeof raw.totalCompletedTables === 'number' && raw.totalCompletedTables >= 0
        ? raw.totalCompletedTables
        : stamps.reduce((acc, s) => acc + s.matchCount, 0),
    stamps,
  };
}

export function savePassportHomeCountry(countryCode: string): CountryPassportData {
  const current = readCountryPassport(countryCode);
  const next: CountryPassportData = {
    ...current,
    homeCountryCode: countryCode,
  };
  safeWriteStorageJson(PASSPORT_STORAGE_KEY, next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(COUNTRY_CHANGED_EVENT, { detail: countryCode }));
  }
  return next;
}

/**
 * Records a partner country stamp ONLY after both sides complete a full 3-round Table Match.
 * Never call this on join or Skip.
 */
export function recordCountryPassportCompletion(params: {
  homeCountryCode: string;
  partnerCountryCode: string;
  partnerCountryName: string;
  partnerPetName: string;
  partnerPetSpecies: SanctuarySpecies;
  dateKey: string;
}): CountryPassportData {
  const current = readCountryPassport(params.homeCountryCode);
  const country = findTableMatchCountry(params.partnerCountryCode);
  const existingIdx = current.stamps.findIndex((s) => s.code === country.code);

  const nextStamps = [...current.stamps];
  if (existingIdx >= 0) {
    const prev = nextStamps[existingIdx];
    nextStamps[existingIdx] = {
      ...prev,
      lastMetDate: params.dateKey,
      matchCount: prev.matchCount + 1,
      lastPetName: params.partnerPetName || prev.lastPetName,
      lastPetSpecies: params.partnerPetSpecies || prev.lastPetSpecies,
    };
  } else {
    nextStamps.unshift({
      code: country.code,
      name: params.partnerCountryName || country.name,
      flag: country.flag,
      firstMetDate: params.dateKey,
      lastMetDate: params.dateKey,
      matchCount: 1,
      lastPetName: params.partnerPetName || 'Companion',
      lastPetSpecies: params.partnerPetSpecies || 'flamingo',
    });
  }

  const next: CountryPassportData = {
    homeCountryCode: params.homeCountryCode,
    totalCompletedTables: current.totalCompletedTables + 1,
    stamps: nextStamps.slice(0, 60),
  };
  safeWriteStorageJson(PASSPORT_STORAGE_KEY, next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PASSPORT_UPDATED_EVENT, { detail: next }));
  }
  return next;
}

export function renderCountryPassportCanvas(
  canvas: HTMLCanvasElement,
  params: {
    passport: CountryPassportData;
    petName: string;
    species: SanctuarySpecies;
    primaryColor: string;
    secondaryColor: string;
    pattern: SanctuaryPattern;
    accessory: SanctuaryAccessory;
    growthStage: PetGrowthStage;
  },
): void {
  const w = 1080;
  const h = 1350;
  const ctx = setupHiDpiCanvas(canvas, w, h, 2);
  if (!ctx) return;

  const home = findTableMatchCountry(params.passport.homeCountryCode);
  const stamps = params.passport.stamps;

  // Textured warm parchment background
  drawCozyPaperTexture(ctx, w, h, {
    baseColor: '#F5EFE3',
    glowColor: 'rgba(125, 155, 130, 0.24)',
  });

  // Soft sage header band
  ctx.fillStyle = '#D2E2D4';
  ctx.fillRect(46, 46, w - 92, 320);

  // High-contrast double-stitched border
  drawCozyFramedBorder(ctx, 36, 36, w - 72, h - 72, {
    radius: 30,
    outerColor: '#231D19',
    stitchColor: '#8EA291',
  });

  // Subtle corner passport circles
  ctx.strokeStyle = 'rgba(58, 84, 61, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w - 145, 165, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - 145, 165, 48, 0, Math.PI * 2);
  ctx.stroke();

  // Header typography
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3A543D';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SUNBEAM · TABLE MATCH PASSPORT', 92, 118);

  ctx.fillStyle = '#2D2622';
  ctx.font = '600 52px "Fraunces", Georgia, serif';
  ctx.fillText(home.code === 'WLD' ? 'Worldwide Traveler' : home.name, 92, 194);

  ctx.fillStyle = '#6B5E55';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${stamps.length} ${stamps.length === 1 ? 'Country' : 'Countries'} Collected  ·  ${params.passport.totalCompletedTables} Completed ${params.passport.totalCompletedTables === 1 ? 'Table' : 'Tables'}`,
    92,
    252,
  );

  ctx.fillStyle = '#AC5338';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Traveling with ${params.petName}`, 92, 306);

  // Pet companion showcase box
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#E4DACE';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(92, 398, w - 184, 240, 28);
  ctx.fill();
  ctx.stroke();

  drawStudioAnimalOnCanvas(
    ctx,
    params.species,
    params.primaryColor,
    params.secondaryColor,
    params.pattern,
    params.accessory,
    params.growthStage,
    235,
    522,
    0.92,
  );

  ctx.textAlign = 'left';
  ctx.fillStyle = '#3A543D';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PASSPORT COMPANION', 390, 466);

  ctx.fillStyle = '#2D2622';
  ctx.font = '600 42px "Fraunces", Georgia, serif';
  ctx.fillText(params.petName.slice(0, 20), 390, 524);

  ctx.fillStyle = '#6B5E55';
  ctx.font = '500 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Stamps earned only when both sides finish a round.', 390, 574);

  // Passport Stamps Section
  ctx.fillStyle = '#AC5338';
  ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('COLLECTED COUNTRY STAMPS', 92, 698);

  if (stamps.length === 0) {
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = '#DFD5C6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(92, 730, w - 184, 380, 24);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#6B5E55';
    ctx.font = '500 30px "Fraunces", Georgia, serif';
    ctx.fillText('No country stamps yet — finish your first 3-round table!', w / 2, 920);
  } else {
    const visible = stamps.slice(0, 12);
    const cols = 3;
    const gap = 22;
    const cardW = (w - 184 - gap * (cols - 1)) / cols;
    const cardH = 114;

    visible.forEach((stamp, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 92 + col * (cardW + gap);
      const y = 728 + row * (cardH + gap);

      ctx.fillStyle = '#FFFDF9';
      ctx.strokeStyle = '#D8CBB8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 18);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#3A543D';
      ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(stamp.code, x + 20, y + 36);

      ctx.fillStyle = '#2D2622';
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(stamp.name.slice(0, 18), x + 20, y + 70);

      ctx.fillStyle = '#8C7F75';
      ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `${stamp.matchCount}x · ${stamp.lastMetDate}`,
        x + 20,
        y + 98,
      );
    });

    if (stamps.length > 12) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6B5E55';
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`+ ${stamps.length - 12} more countries in your Sunbeam Passport`, w / 2, 1226);
    }
  }

  // Dynamic window.location.origin footer badge
  drawOriginFooterBadge(
    ctx,
    w / 2,
    1262,
    `${getSunbeamOriginUrl()}  ·  Table Match Lounge`,
    w - 176,
    { bg: '#231D19', fg: '#FFFDF9', fontSize: 22, height: 50 },
  );
}
