import {
  SanctuaryAccessory,
  SanctuaryPattern,
  SanctuarySpecies,
  getSunbeamOriginUrl,
} from '../data/content';
import { PetGrowthStage } from '../services/sunbeamStore';
import { drawStudioAnimalOnCanvas } from './canvasPet';
import {
  drawCozyFramedBorder,
  drawCozyPaperTexture,
  drawOriginFooterBadge,
  setupHiDpiCanvas,
} from './studyAndLyricCards';

export type StudyFuelSex = 'female' | 'male';
export type StudyFuelUnitSystem = 'metric' | 'imperial';
export type StudyFuelActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type StudyFuelGoalPace = 'maintenance' | 'surplus' | 'deficit';

export interface StudyFuelProfile {
  adultConfirmed: boolean;
  age: number;
  sex: StudyFuelSex;
  unitSystem: StudyFuelUnitSystem;
  heightCm: number;
  weightKg: number;
  activityLevel: StudyFuelActivityLevel;
  goalPace: StudyFuelGoalPace;
}

export interface StudyFuelEstimate {
  bmrKcal: number;
  tdeeKcal: number;
  targetKcal: number;
  safeMinimumKcal: number;
  floorApplied: boolean;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  waterMl: number;
  waterLitersLabel: string;
  waterCups: number;
  waterOz: number;
}

export interface StudyFuelSavedRecord extends StudyFuelProfile {
  tdeeKcal: number;
  targetKcal: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  waterMl: number;
  savedAtMs: number;
}

export const STUDY_FUEL_ACTIVITY_OPTIONS: {
  id: StudyFuelActivityLevel;
  label: string;
  detail: string;
  multiplier: number;
}[] = [
  {
    id: 'sedentary',
    label: 'Mostly Desk & Study',
    detail: 'Light daily movement, mostly seated study or desk work',
    multiplier: 1.2,
  },
  {
    id: 'light',
    label: 'Light Movement',
    detail: 'Short walks or light sessions 1–3 days/week',
    multiplier: 1.375,
  },
  {
    id: 'moderate',
    label: 'Moderate Activity',
    detail: 'Consistent workouts or brisk walks 3–5 days/week',
    multiplier: 1.55,
  },
  {
    id: 'active',
    label: 'High Activity',
    detail: 'Vigorous training or physical days 6–7 days/week',
    multiplier: 1.725,
  },
];

export const STUDY_FUEL_PACE_OPTIONS: {
  id: StudyFuelGoalPace;
  label: string;
  deltaLabel: string;
  hint: string;
}[] = [
  {
    id: 'maintenance',
    label: 'Steady Maintenance',
    deltaLabel: '0 kcal',
    hint: 'Fuel steady focus and energy balance without changing intake.',
  },
  {
    id: 'surplus',
    label: 'Light Active Surplus',
    deltaLabel: '+200 kcal',
    hint: 'Gentle extra fuel (+200 kcal) to support training or busy study weeks.',
  },
  {
    id: 'deficit',
    label: 'Mild Sustainable Deficit',
    deltaLabel: '-300 kcal',
    hint: 'Gentle -300 kcal reduction, floored at safe adult minimums (1,500 / 1,200 kcal).',
  },
];

export function createDefaultStudyFuelProfile(): StudyFuelProfile {
  return {
    adultConfirmed: false,
    age: 22,
    sex: 'female',
    unitSystem: 'metric',
    heightCm: 168,
    weightKg: 64,
    activityLevel: 'light',
    goalPace: 'maintenance',
  };
}

export function clampStudyFuelProfile(raw: Partial<StudyFuelProfile>): StudyFuelProfile {
  const base = createDefaultStudyFuelProfile();
  const parsedAge = Number(raw.age);
  const age = Number.isFinite(parsedAge) ? Math.max(13, Math.min(99, Math.round(parsedAge))) : base.age;

  const parsedHeight = Number(raw.heightCm);
  const heightCm = Number.isFinite(parsedHeight)
    ? Math.max(120, Math.min(235, Math.round(parsedHeight * 10) / 10))
    : base.heightCm;

  const parsedWeight = Number(raw.weightKg);
  const weightKg = Number.isFinite(parsedWeight)
    ? Math.max(35, Math.min(250, Math.round(parsedWeight * 10) / 10))
    : base.weightKg;

  const sex: StudyFuelSex = raw.sex === 'male' ? 'male' : 'female';
  const unitSystem: StudyFuelUnitSystem = raw.unitSystem === 'imperial' ? 'imperial' : 'metric';
  const activityLevel: StudyFuelActivityLevel =
    raw.activityLevel === 'sedentary' ||
    raw.activityLevel === 'light' ||
    raw.activityLevel === 'moderate' ||
    raw.activityLevel === 'active'
      ? raw.activityLevel
      : base.activityLevel;
  const goalPace: StudyFuelGoalPace =
    raw.goalPace === 'surplus' || raw.goalPace === 'deficit' ? raw.goalPace : 'maintenance';

  return {
    adultConfirmed: Boolean(raw.adultConfirmed) && age >= 18,
    age,
    sex,
    unitSystem,
    heightCm,
    weightKg,
    activityLevel,
    goalPace,
  };
}

export function computeStudyFuelEstimate(profile: StudyFuelProfile): StudyFuelEstimate | null {
  if (!profile.adultConfirmed || profile.age < 18) {
    return null;
  }

  const heightCm = Math.max(120, Math.min(235, profile.heightCm));
  const weightKg = Math.max(35, Math.min(250, profile.weightKg));
  const age = Math.max(18, Math.min(99, profile.age));

  // Mifflin-St Jeor (1990) adult resting energy expenditure
  const sexOffset = profile.sex === 'male' ? 5 : -161;
  const bmrRaw = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
  const bmrKcal = Math.max(900, Math.min(4500, Math.round(bmrRaw)));

  const activityMeta =
    STUDY_FUEL_ACTIVITY_OPTIONS.find((a) => a.id === profile.activityLevel) ??
    STUDY_FUEL_ACTIVITY_OPTIONS[1];
  const tdeeKcal = Math.max(1000, Math.min(6500, Math.round(bmrRaw * activityMeta.multiplier)));

  const safeMinimumKcal = profile.sex === 'male' ? 1500 : 1200;

  let delta = 0;
  if (profile.goalPace === 'surplus') delta = 200;
  else if (profile.goalPace === 'deficit') delta = -300;

  const rawTarget = tdeeKcal + delta;
  const floorApplied = rawTarget < safeMinimumKcal;
  const targetKcal = Math.max(safeMinimumKcal, Math.min(7000, Math.round(rawTarget)));

  // Balanced adult macro splits
  const [proteinShare, carbsShare, fatsShare] =
    profile.goalPace === 'deficit'
      ? [0.3, 0.42, 0.28]
      : profile.goalPace === 'surplus'
        ? [0.25, 0.5, 0.25]
        : [0.25, 0.48, 0.27];

  const proteinGrams = Math.max(30, Math.min(450, Math.round((targetKcal * proteinShare) / 4)));
  const carbsGrams = Math.max(50, Math.min(900, Math.round((targetKcal * carbsShare) / 4)));
  const fatsGrams = Math.max(20, Math.min(250, Math.round((targetKcal * fatsShare) / 9)));

  // Daily hydration target: ~33 mL/kg + light activity boost, bounded cleanly
  const activityWaterBoostMl =
    profile.activityLevel === 'active'
      ? 450
      : profile.activityLevel === 'moderate'
        ? 300
        : profile.activityLevel === 'light'
          ? 150
          : 0;
  const rawWaterMl = weightKg * 33 + activityWaterBoostMl;
  const waterMl = Math.max(
    1500,
    Math.min(4500, Math.round(rawWaterMl / 50) * 50),
  );
  const waterLitersLabel = `${(waterMl / 1000).toFixed(1)} L`;
  const waterCups = Math.max(6, Math.round(waterMl / 240));
  const waterOz = Math.round(waterMl / 29.5735);

  return {
    bmrKcal,
    tdeeKcal,
    targetKcal,
    safeMinimumKcal,
    floorApplied,
    proteinGrams,
    carbsGrams,
    fatsGrams,
    waterMl,
    waterLitersLabel,
    waterCups,
    waterOz,
  };
}

export function cmToFeetInches(heightCm: number): { feet: number; inches: number } {
  const totalInches = Math.round(heightCm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  const clampedFeet = Math.max(4, Math.min(7, Math.round(feet)));
  const clampedInches = Math.max(0, Math.min(11, Math.round(inches)));
  return Math.max(120, Math.min(235, Math.round((clampedFeet * 12 + clampedInches) * 2.54)));
}

export function kgToLbs(weightKg: number): number {
  return Math.round(weightKg * 2.20462);
}

export function lbsToKg(weightLbs: number): number {
  const clamped = Math.max(77, Math.min(550, weightLbs));
  return Math.max(35, Math.min(250, Math.round((clamped / 2.20462) * 10) / 10));
}

export interface StudyFuelCardRenderOptions {
  petName: string;
  species: SanctuarySpecies;
  primaryColor: string;
  secondaryColor: string;
  pattern: SanctuaryPattern;
  accessory: SanctuaryAccessory;
  growthStage: PetGrowthStage;
  studyGoal: string;
  studyScheduleLabel: string;
  paceLabel: string;
  estimate: StudyFuelEstimate;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last.replace(/[.,;:\s]+$/, '')}…`;
  }
  return lines.slice(0, maxLines);
}

function fitFuelSingleLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let clipped = clean;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped.trimEnd()}…`;
}

export function renderStudyFuelCardCanvas(
  canvas: HTMLCanvasElement,
  opts: StudyFuelCardRenderOptions,
): void {
  const w = 900;
  const h = 1125;
  const ctx = setupHiDpiCanvas(canvas, w, h, 2);
  if (!ctx) return;

  // Textured warm parchment background
  drawCozyPaperTexture(ctx, w, h, {
    baseColor: '#F5EFE3',
    glowColor: 'rgba(244, 198, 108, 0.28)',
  });

  // Soft sage header wash
  ctx.fillStyle = '#D2E2D4';
  ctx.fillRect(46, 46, w - 92, 260);

  // Double-framed editorial border
  drawCozyFramedBorder(ctx, 36, 36, w - 72, h - 72, {
    radius: 26,
    outerColor: '#231D19',
    stitchColor: '#8EA291',
  });

  // Warm sun accent
  ctx.fillStyle = '#E5B869';
  ctx.beginPath();
  ctx.arc(w - 134, 134, 40, 0, Math.PI * 2);
  ctx.fill();

  // Header text (kept safely clear of the sun circle)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#29422C';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('SUNBEAM  ·  DAILY STUDY FUEL & HYDRATION', 86, 102);

  ctx.fillStyle = '#231D19';
  ctx.font = '700 46px "Fraunces", Georgia, serif';
  ctx.fillText(
    fitFuelSingleLine(ctx, `${opts.petName || 'Pippa'}'s Study Desk Fuel`, 600),
    86,
    166,
  );

  ctx.fillStyle = '#4A3F38';
  ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    fitFuelSingleLine(ctx, `${opts.paceLabel}  ·  ${opts.studyScheduleLabel}`, 610),
    86,
    214,
  );

  // Pet + Desk pairing card
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#D9CBB8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(86, 254, w - 172, 238, 26);
  ctx.fill();
  ctx.stroke();

  drawStudioAnimalOnCanvas(
    ctx,
    opts.species,
    opts.primaryColor,
    opts.secondaryColor,
    opts.pattern,
    opts.accessory,
    opts.growthStage,
    216,
    364,
    0.84,
  );

  ctx.textAlign = 'left';
  ctx.fillStyle = '#29422C';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PAIRED STUDY SCHEDULE & FOCUS', 356, 308);

  ctx.fillStyle = '#231D19';
  ctx.font = '600 27px "Fraunces", Georgia, serif';
  const goalLines = wrapCanvasText(
    ctx,
    opts.studyGoal.trim() || 'Calm study blocks with steady hydration.',
    438,
    2,
  );
  goalLines.forEach((line, idx) => {
    ctx.fillText(line, 356, 350 + idx * 34);
  });

  ctx.fillStyle = '#5C5047';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  const scheduleLines = wrapCanvasText(ctx, opts.studyScheduleLabel, 438, 2);
  scheduleLines.forEach((line, idx) => {
    ctx.fillText(line, 356, 434 + idx * 26);
  });

  // Energy & Hydration headline cards
  const boxY = 520;
  const boxH = 206;
  const halfW = (w - 172 - 24) / 2;
  const innerBoxW = halfW - 56;

  // Left: Energy target
  ctx.fillStyle = '#FFFDF9';
  ctx.strokeStyle = '#D9CBB8';
  ctx.beginPath();
  ctx.roundRect(86, boxY, halfW, boxH, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#96442B';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DAILY ENERGY TARGET', 114, boxY + 44);

  ctx.fillStyle = '#231D19';
  ctx.font = '700 54px "Fraunces", Georgia, serif';
  ctx.fillText(
    fitFuelSingleLine(ctx, `${opts.estimate.targetKcal.toLocaleString()} kcal`, innerBoxW),
    114,
    boxY + 110,
  );

  ctx.fillStyle = '#4A3F38';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  const energySubLines = wrapCanvasText(
    ctx,
    `Est. maintenance: ${opts.estimate.tdeeKcal.toLocaleString()} kcal/day`,
    innerBoxW,
    2,
  );
  energySubLines.forEach((line, idx) => {
    ctx.fillText(line, 114, boxY + 150 + idx * 27);
  });

  // Right: Hydration target
  const rightX = 86 + halfW + 24;
  ctx.fillStyle = '#ECF4EE';
  ctx.strokeStyle = '#B7CDBB';
  ctx.beginPath();
  ctx.roundRect(rightX, boxY, halfW, boxH, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#29422C';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('DAILY HYDRATION', rightX + 28, boxY + 44);

  ctx.fillStyle = '#231D19';
  ctx.font = '700 54px "Fraunces", Georgia, serif';
  ctx.fillText(
    fitFuelSingleLine(ctx, opts.estimate.waterLitersLabel, innerBoxW),
    rightX + 28,
    boxY + 110,
  );

  ctx.fillStyle = '#3B523E';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  const hydrationSubLines = wrapCanvasText(
    ctx,
    `~${opts.estimate.waterCups} cups · ${opts.estimate.waterOz} oz across desk breaks`,
    innerBoxW,
    2,
  );
  hydrationSubLines.forEach((line, idx) => {
    ctx.fillText(line, rightX + 28, boxY + 150 + idx * 27);
  });

  // Balanced Macros Trio
  const macroY = 754;
  const macroW = (w - 172 - 36) / 3;
  const macroInnerW = macroW - 44;
  const macros = [
    { label: 'PROTEIN', value: `${opts.estimate.proteinGrams}g`, sub: 'Steady satiety' },
    { label: 'CARBS', value: `${opts.estimate.carbsGrams}g`, sub: 'Study focus fuel' },
    { label: 'FATS', value: `${opts.estimate.fatsGrams}g`, sub: 'Slow-burn energy' },
  ];

  macros.forEach((m, idx) => {
    const mx = 86 + idx * (macroW + 18);
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = '#D9CBB8';
    ctx.beginPath();
    ctx.roundRect(mx, macroY, macroW, 174, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#5C5047';
    ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(m.label, mx + 22, macroY + 42);

    ctx.fillStyle = '#231D19';
    ctx.font = '700 46px "Fraunces", Georgia, serif';
    ctx.fillText(m.value, mx + 22, macroY + 104);

    ctx.fillStyle = '#5C5047';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(fitFuelSingleLine(ctx, m.sub, macroInnerW), mx + 22, macroY + 142);
  });

  // Safety note + Footer URL (cleanly wrapped within frame)
  ctx.fillStyle = '#5C5047';
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  const disclaimerLines = wrapCanvasText(
    ctx,
    'Adult (18+) general wellness estimate (Mifflin-St Jeor) — calm daily guidance only, not medical advice.',
    w - 172,
    2,
  );
  disclaimerLines.forEach((line, idx) => {
    ctx.fillText(line, 86, 968 + idx * 25);
  });

  drawOriginFooterBadge(
    ctx,
    w / 2,
    1042,
    `${getSunbeamOriginUrl()}/?tab=myspace&tool=fuel`,
    w - 172,
    { bg: '#1F3B24', fg: '#FFFDF9', fontSize: 18, height: 44 },
  );
}
