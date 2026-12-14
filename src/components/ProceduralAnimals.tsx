import { useId } from 'react';
import {
  SANCTUARY_BEAK_GRADIENTS,
  SanctuaryAccessory,
  SanctuaryBeakGradient,
  SanctuaryPattern,
  SanctuarySpecies,
} from '../data/content';

export type AnimalMood = 'happy' | 'sleeping' | 'determined' | 'sipping';
export type AnimalGrowthStage = 'baby' | 'juvenile' | 'adult';
export type AnimalReactionPose =
  | 'idle'
  | 'hop'
  | 'splash'
  | 'beak_snap'
  | 'tail_swish'
  | 'droop'
  | 'perk'
  | 'head_tilt'
  | 'stretch'
  | 'wave';

export interface ProceduralAnimalProps {
  species: SanctuarySpecies;
  primaryColor: string;
  secondaryColor: string;
  pattern?: SanctuaryPattern;
  accessory?: SanctuaryAccessory;
  beakGradient?: SanctuaryBeakGradient;
  mood?: AnimalMood;
  stage?: AnimalGrowthStage;
  reactionPose?: AnimalReactionPose;
  idleBreath?: boolean;
  blinking?: boolean;
  lookOffset?: { x: number; y: number };
  supporterAura?: boolean;
  messyLevel?: number; // 0..100 for grooming ritual
  dustLevel?: number; // 0..100 for bubble wash ritual
  className?: string;
}

export function getPetGrowthStage(xp: number): {
  stage: AnimalGrowthStage;
  label: string;
  nextThreshold: number;
  percentToNext: number;
} {
  if (xp < 50) {
    return {
      stage: 'baby',
      label: 'Baby Hatchling',
      nextThreshold: 50,
      percentToNext: Math.min(100, Math.round((xp / 50) * 100)),
    };
  }
  if (xp < 150) {
    return {
      stage: 'juvenile',
      label: 'Curious Juvenile',
      nextThreshold: 150,
      percentToNext: Math.min(100, Math.round(((xp - 50) / 100) * 100)),
    };
  }
  return {
    stage: 'adult',
    label: 'Majestic Adult',
    nextThreshold: 150,
    percentToNext: 100,
  };
}

export function ProceduralAnimalSvg({
  species,
  primaryColor,
  secondaryColor,
  pattern = 'solid',
  accessory = 'none',
  beakGradient = 'sunset_classic',
  mood = 'happy',
  stage = 'adult',
  reactionPose = 'idle',
  idleBreath = false,
  blinking = false,
  lookOffset,
  supporterAura = false,
  messyLevel = 0,
  dustLevel = 0,
  className = 'w-44 h-44',
}: ProceduralAnimalProps) {
  const uid = useId().replace(/:/g, '');
  const ombreId = `ombre_${uid}`;
  const beakId = `beak_${uid}`;
  const clipId = `bodyclip_${uid}`;

  // Visible evolution coloration shifts for Baby -> Juvenile -> Adult
  const effectivePrimary =
    species === 'flamingo' && stage === 'baby' ? '#DFD8D6' : primaryColor;
  const effectiveSecondary =
    species === 'flamingo' && stage === 'baby' ? '#F5EDED' : secondaryColor;

  const coatFill = pattern === 'ombre' ? `url(#${ombreId})` : effectivePrimary;

  const stageScale = stage === 'baby' ? 0.85 : stage === 'juvenile' ? 0.93 : 1;
  const stageTranslateY = stage === 'baby' ? 22 : stage === 'juvenile' ? 10 : 0;

  const eyeDx = lookOffset ? Math.max(-2.1, Math.min(2.1, lookOffset.x)) : 0;
  const eyeDy = lookOffset ? Math.max(-1.6, Math.min(1.6, lookOffset.y)) : 0;

  const beakMeta =
    SANCTUARY_BEAK_GRADIENTS.find((b) => b.id === beakGradient) ?? SANCTUARY_BEAK_GRADIENTS[0];

  const poseAnimClass =
    reactionPose === 'hop' || reactionPose === 'beak_snap'
      ? 'animate-pet-hop'
      : reactionPose === 'splash' || reactionPose === 'tail_swish'
        ? 'animate-pet-splash'
        : reactionPose === 'perk'
          ? 'animate-pet-perk'
          : reactionPose === 'head_tilt'
            ? 'animate-pet-head-tilt'
            : reactionPose === 'stretch'
              ? 'animate-pet-stretch'
              : reactionPose === 'wave'
                ? 'animate-pet-wave'
                : reactionPose === 'droop'
                  ? 'animate-pet-droop'
                  : idleBreath
                    ? 'animate-pet-breath'
                    : '';

  const renderEyes = (lx: number, rx: number, y: number, r = 3.6) => {
    if (mood === 'sleeping') {
      return (
        <g stroke="#2D2622" strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d={`M${lx - 5} ${y} Q${lx} ${y + 5} ${lx + 5} ${y}`} />
          <path d={`M${rx - 5} ${y} Q${rx} ${y + 5} ${rx + 5} ${y}`} />
        </g>
      );
    }
    if (blinking) {
      return (
        <g stroke="#2D2622" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d={`M${lx - 4.5} ${y} Q${lx} ${y + 3.2} ${lx + 4.5} ${y}`} />
          <path d={`M${rx - 4.5} ${y} Q${rx} ${y + 3.2} ${rx + 4.5} ${y}`} />
        </g>
      );
    }
    if (reactionPose === 'droop') {
      return (
        <g>
          <circle cx={lx} cy={y + 0.8} r={r} fill="#2D2622" />
          <circle cx={rx} cy={y + 0.8} r={r} fill="#2D2622" />
          <path
            d={`M${lx - 5} ${y - 4.5} L${lx + 4} ${y - 6.2}`}
            stroke="#2D2622"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d={`M${rx + 5} ${y - 4.5} L${rx - 4} ${y - 6.2}`}
            stroke="#2D2622"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      );
    }
    if (mood === 'determined') {
      return (
        <g>
          <circle cx={lx + eyeDx * 0.55} cy={y + eyeDy * 0.55} r={r} fill="#2D2622" />
          <circle cx={rx + eyeDx * 0.55} cy={y + eyeDy * 0.55} r={r} fill="#2D2622" />
          <circle cx={lx - 1 + eyeDx} cy={y - 1 + eyeDy} r={1.2} fill="#FFFDF9" />
          <circle cx={rx - 1 + eyeDx} cy={y - 1 + eyeDy} r={1.2} fill="#FFFDF9" />
          <path d={`M${lx - 5} ${y - 6} L${lx + 4} ${y - 3}`} stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
          <path d={`M${rx + 5} ${y - 6} L${rx - 4} ${y - 3}`} stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    }
    return (
      <g>
        <circle cx={lx} cy={y} r={r + 1.1} fill="#FFFDF9" opacity="0.72" />
        <circle cx={rx} cy={y} r={r + 1.1} fill="#FFFDF9" opacity="0.72" />
        <circle cx={lx + eyeDx * 0.65} cy={y + eyeDy * 0.65} r={r} fill="#2D2622" />
        <circle cx={rx + eyeDx * 0.65} cy={y + eyeDy * 0.65} r={r} fill="#2D2622" />
        <circle cx={lx - 1 + eyeDx} cy={y - 1.1 + eyeDy} r={1.3} fill="#FFFDF9" />
        <circle cx={rx - 1 + eyeDx} cy={y - 1.1 + eyeDy} r={1.3} fill="#FFFDF9" />
      </g>
    );
  };

  const renderPatternOverlay = (cx: number, cy: number) => {
    if (pattern === 'speckles') {
      return (
        <g fill={effectiveSecondary} opacity="0.85">
          <circle cx={cx - 18} cy={cy - 6} r="3.5" />
          <circle cx={cx + 19} cy={cy - 10} r="2.8" />
          <circle cx={cx - 9} cy={cy + 14} r="3.2" />
          <circle cx={cx + 12} cy={cy + 11} r="4" />
          <circle cx={cx + 2} cy={cy - 16} r="2.6" />
        </g>
      );
    }
    if (pattern === 'stripes') {
      return (
        <g stroke={effectiveSecondary} strokeWidth="5.5" strokeLinecap="round" opacity="0.72">
          <path d={`M${cx - 24} ${cy - 14} Q${cx - 12} ${cy - 8} ${cx - 22} ${cy - 2}`} fill="none" />
          <path d={`M${cx + 24} ${cy - 14} Q${cx + 12} ${cy - 8} ${cx + 22} ${cy - 2}`} fill="none" />
          <path d={`M${cx - 18} ${cy + 8} Q${cx} ${cy + 14} ${cx + 18} ${cy + 8}`} fill="none" />
        </g>
      );
    }
    if (pattern === 'heart') {
      return (
        <path
          d={`M${cx} ${cy + 12} C${cx - 16} ${cy + 2} ${cx - 16} ${cy - 12} ${cx - 5} ${cy - 12} C${cx - 1} ${cy - 12} ${cx} ${cy - 8} ${cx} ${cy - 8} C${cx} ${cy - 8} ${cx + 1} ${cy - 12} ${cx + 5} ${cy - 12} C${cx + 16} ${cy - 12} ${cx + 16} ${cy + 2} ${cx} ${cy + 12} Z`}
          fill={effectiveSecondary}
          opacity="0.88"
        />
      );
    }
    return null;
  };

  const renderAccessory = (headX: number, headY: number, neckY: number, eyeLx: number, eyeRx: number, eyeY: number) => {
    if (accessory === 'crown') {
      return (
        <g transform={`translate(${headX}, ${headY - 26})`}>
          <polygon
            points="-16,10 -19,-8 -7,1 0,-12 7,1 19,-8 16,10"
            fill="#F4C458"
            stroke="#2D2622"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="-2" r="2.4" fill="#AC5338" />
        </g>
      );
    }
    if (accessory === 'flower_crown') {
      return (
        <g transform={`translate(${headX}, ${headY - 21})`}>
          <path d="M-22 4 Q0 -4 22 4" fill="none" stroke="#5D8262" strokeWidth="3.5" strokeLinecap="round" />
          {[-14, 0, 14].map((fx, idx) => (
            <g key={fx} transform={`translate(${fx}, ${idx === 1 ? -2 : 2})`}>
              <circle cx="0" cy="-4" r="3.5" fill={idx === 1 ? '#F7D070' : '#F4A9B4'} />
              <circle cx="-3.5" cy="1" r="3.5" fill={idx === 1 ? '#F7D070' : '#F4A9B4'} />
              <circle cx="3.5" cy="1" r="3.5" fill={idx === 1 ? '#F7D070' : '#F4A9B4'} />
              <circle cx="0" cy="0" r="2.2" fill="#FFFDF9" stroke="#2D2622" strokeWidth="1" />
            </g>
          ))}
        </g>
      );
    }
    if (accessory === 'wizard_hat') {
      return (
        <g transform={`translate(${headX}, ${headY - 22})`}>
          <ellipse cx="0" cy="6" rx="28" ry="6.5" fill="#4E5CA8" stroke="#2D2622" strokeWidth="2.3" />
          <path d="M-18 5 L2 -30 L18 5 Z" fill="#4E5CA8" stroke="#2D2622" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M-12 -3 Q0 1 12 -3" fill="none" stroke="#F4C458" strokeWidth="3" />
          <circle cx="1" cy="-16" r="2.2" fill="#F4C458" />
        </g>
      );
    }
    if (accessory === 'glasses') {
      return (
        <g stroke="#2D2622" strokeWidth="2.2" fill="rgba(255,253,249,0.28)">
          <polygon
            points={`${eyeLx},${eyeY - 10} ${eyeLx + 9},${eyeY - 2} ${eyeLx + 6},${eyeY + 8} ${eyeLx - 6},${eyeY + 8} ${eyeLx - 9},${eyeY - 2}`}
          />
          <polygon
            points={`${eyeRx},${eyeY - 10} ${eyeRx + 9},${eyeY - 2} ${eyeRx + 6},${eyeY + 8} ${eyeRx - 6},${eyeY + 8} ${eyeRx - 9},${eyeY - 2}`}
          />
          <line x1={eyeLx + 9} y1={eyeY - 1} x2={eyeRx - 9} y2={eyeY - 1} />
        </g>
      );
    }
    if (accessory === 'scarf') {
      return (
        <g transform={`translate(${headX}, ${neckY})`}>
          <rect x="-24" y="-5" width="48" height="12" rx="6" fill="#AC5338" stroke="#2D2622" strokeWidth="2.2" />
          <rect x="10" y="3" width="12" height="22" rx="4" fill="#AC5338" stroke="#2D2622" strokeWidth="2.2" />
          <line x1="-14" y1="1" x2="6" y2="1" stroke="#F4C458" strokeWidth="2" strokeDasharray="4 4" />
        </g>
      );
    }
    return null;
  };

  let accAnchor = { hx: 110, hy: 72, ny: 108, exl: 97, exr: 123, ey: 72 };
  if (species === 'flamingo') {
    accAnchor = { hx: 122, hy: 56, ny: 84, exl: 116, exr: 130, ey: 55 };
  } else if (species === 'snake') {
    accAnchor = { hx: 112, hy: 68, ny: 104, exl: 102, exr: 122, ey: 67 };
  } else if (species === 'sprout') {
    accAnchor = { hx: 110, hy: 88, ny: 120, exl: 97, exr: 123, ey: 142 };
  } else if (species === 'elephant') {
    accAnchor = { hx: 110, hy: 72, ny: 112, exl: 95, exr: 125, ey: 72 };
  } else if (species === 'toucan') {
    accAnchor = { hx: 98, hy: 70, ny: 104, exl: 92, exr: 110, ey: 70 };
  } else if (species === 'chameleon') {
    accAnchor = { hx: 122, hy: 76, ny: 110, exl: 112, exr: 132, ey: 76 };
  } else if (species === 'redpanda') {
    accAnchor = { hx: 110, hy: 76, ny: 110, exl: 97, exr: 123, ey: 75 };
  } else if (species === 'axolotl') {
    accAnchor = { hx: 110, hy: 78, ny: 114, exl: 95, exr: 125, ey: 77 };
  }

  return (
    <svg viewBox="0 0 220 220" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={ombreId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={effectivePrimary} />
          <stop offset="100%" stopColor={effectiveSecondary} />
        </linearGradient>
        <linearGradient id={beakId} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor={beakMeta.stops[0]} />
          <stop offset="55%" stopColor={beakMeta.stops[1]} />
          <stop offset="100%" stopColor={beakMeta.stops[2]} />
        </linearGradient>
        <clipPath id={clipId}>
          {species === 'flamingo' ? (
            <ellipse cx="102" cy="130" rx="42" ry="28" />
          ) : species === 'snake' ? (
            <ellipse cx="110" cy="148" rx="52" ry="22" />
          ) : (
            <ellipse cx="110" cy="134" rx="44" ry="38" />
          )}
        </clipPath>
      </defs>

      {/* Optional Supporter Golden Sanctuary Halo Aura */}
      {supporterAura && (
        <g pointerEvents="none" opacity="0.88">
          <circle
            cx="110"
            cy="118"
            r="84"
            fill="none"
            stroke="#F4C458"
            strokeWidth="2.2"
            strokeDasharray="6 6"
          />
          <ellipse cx="110" cy="24" rx="22" ry="5.5" fill="none" stroke="#F4C458" strokeWidth="2.8" />
          <circle cx="34" cy="78" r="3" fill="#FFE38A" />
          <circle cx="186" cy="84" r="3.4" fill="#F4C458" />
        </g>
      )}

      {/* Soft ground shadow */}
      <ellipse cx="110" cy="196" rx={stage === 'baby' ? 46 : 58} ry="11" fill="#2D2622" opacity="0.12" />

      <g className={poseAnimClass}>
        <g
          transform={`translate(${110 * (1 - stageScale)}, ${stageTranslateY}) scale(${stageScale})`}
        >
        {/* 1. FLAMINGO */}
        {species === 'flamingo' && (
          <g>
            <path d="M104 152 L104 192 M96 192 H112" stroke="#D98B4E" strokeWidth="4.5" strokeLinecap="round" fill="none" />
            <path d="M114 152 L128 170 L107 174" stroke="#D98B4E" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M56 122 Q40 128 48 142 Q64 138 70 130 Z" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.4" />
            <ellipse cx="102" cy="130" rx="42" ry="28" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(102, 130)}</g>
            <path d="M78 122 Q104 114 126 132 Q104 152 74 136 Z" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.4" />
            <path d="M122 118 C134 98 110 78 122 56" fill="none" stroke={effectivePrimary} strokeWidth="15" strokeLinecap="round" />
            <path d="M122 118 C134 98 110 78 122 56" fill="none" stroke="#2D2622" strokeWidth="2.6" strokeLinecap="round" opacity="0.25" />
            {stage === 'adult' && (
              <path d="M112 42 Q122 30 128 42" fill="none" stroke={effectiveSecondary} strokeWidth="4" strokeLinecap="round" />
            )}
            <circle cx="122" cy="56" r="18" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <path d="M137 52 Q156 54 153 68 Q144 65 137 61 Z" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.4" />
            <path d="M148 56 Q155 60 153 68 Q147 66 146 62 Z" fill="#2D2622" />
            {renderEyes(116, 130, 55, 2.8)}
            <circle cx="114" cy="62" r="3.4" fill="#F7B8C1" opacity="0.85" />
          </g>
        )}

        {/* 2. CAT */}
        {species === 'cat' && (
          <g>
            <path d="M148 152 Q182 140 174 108" fill="none" stroke={effectivePrimary} strokeWidth="11" strokeLinecap="round" />
            <path d="M148 152 Q182 140 174 108" fill="none" stroke="#2D2622" strokeWidth="2.8" strokeLinecap="round" />
            <ellipse cx="110" cy="136" rx="44" ry="38" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(110, 136)}</g>
            <ellipse cx="110" cy="144" rx="22" ry="24" fill={effectiveSecondary} opacity="0.85" />
            <circle cx="110" cy="76" r="34" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <polygon points="78,60 83,28 102,48" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="142,60 137,28 118,48" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="84,56 87,37 98,48" fill={effectiveSecondary} />
            <polygon points="136,56 133,37 122,48" fill={effectiveSecondary} />
            {renderEyes(97, 123, 74)}
            <polygon points="107,82 113,82 110,86" fill="#AC5338" />
            <path d="M104 89 Q110 93 116 89" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
            <path d="M74 78 L88 80 M74 85 L88 85 M146 78 L132 80 M146 85 L132 85" stroke="#2D2622" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}

        {/* 3. TIGER */}
        {species === 'tiger' && (
          <g>
            <path d="M148 152 Q182 138 176 108" fill="none" stroke={effectivePrimary} strokeWidth="11" strokeLinecap="round" />
            <path d="M148 152 Q182 138 176 108" fill="none" stroke="#2D2622" strokeWidth="2.8" strokeLinecap="round" />
            <ellipse cx="110" cy="136" rx="45" ry="38" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(110, 136)}</g>
            <ellipse cx="110" cy="144" rx="22" ry="23" fill={effectiveSecondary} />
            <path d="M74 128 L88 132 M72 142 L86 144 M146 128 L132 132 M148 142 L134 144" stroke="#2D2622" strokeWidth="4" strokeLinecap="round" />
            <circle cx="110" cy="76" r="35" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <circle cx="80" cy="50" r="11" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.6" />
            <circle cx="140" cy="50" r="11" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.6" />
            <ellipse cx="110" cy="86" rx="18" ry="13" fill={effectiveSecondary} />
            <path d="M110 43 V56 M103 46 L105 55 M117 46 L115 55" stroke="#2D2622" strokeWidth="3.5" strokeLinecap="round" />
            {renderEyes(96, 124, 72)}
            <polygon points="106,82 114,82 110,87" fill="#AC5338" />
            <path d="M103 90 Q110 94 117 90" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {/* 4. LION */}
        {species === 'lion' && (
          <g>
            <path d="M148 154 Q180 140 174 112" fill="none" stroke={effectivePrimary} strokeWidth="8" strokeLinecap="round" />
            <circle cx="174" cy="109" r="7" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.2" />
            <ellipse cx="110" cy="138" rx="44" ry="37" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(110, 138)}</g>
            <circle cx="110" cy="76" r={stage === 'baby' ? 37 : 46} fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.8" />
            <circle cx="76" cy="54" r="11" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.4" />
            <circle cx="144" cy="54" r="11" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.4" />
            <circle cx="110" cy="76" r="32" fill={coatFill} stroke="#2D2622" strokeWidth="2.6" />
            <ellipse cx="110" cy="86" rx="16" ry="11" fill="#FFFDF9" opacity="0.82" />
            {renderEyes(97, 123, 72)}
            <polygon points="106,81 114,81 110,86" fill="#2D2622" />
            <path d="M104 89 Q110 93 116 89" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {/* 5. ELEPHANT */}
        {species === 'elephant' && (
          <g>
            <ellipse cx="66" cy="78" rx="26" ry="32" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.8" />
            <ellipse cx="68" cy="80" rx="16" ry="22" fill={effectiveSecondary} />
            <ellipse cx="154" cy="78" rx="26" ry="32" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.8" />
            <ellipse cx="152" cy="80" rx="16" ry="22" fill={effectiveSecondary} />
            <ellipse cx="110" cy="140" rx="46" ry="38" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(110, 140)}</g>
            <circle cx="110" cy="78" r="34" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            {renderEyes(95, 125, 72)}
            <path d="M110 82 Q110 112 128 112 Q138 112 135 101" fill="none" stroke={effectivePrimary} strokeWidth="14" strokeLinecap="round" />
            <path d="M110 82 Q110 112 128 112 Q138 112 135 101" fill="none" stroke="#2D2622" strokeWidth="2.6" strokeLinecap="round" opacity="0.4" />
            <circle cx="88" cy="84" r="4.5" fill="#F7B8C1" opacity="0.7" />
            <circle cx="132" cy="84" r="4.5" fill="#F7B8C1" opacity="0.7" />
          </g>
        )}

        {/* 6. GARDEN SNAKE */}
        {species === 'snake' && (
          <g>
            <ellipse cx="110" cy="160" rx="56" ry="21" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <ellipse cx="110" cy="138" rx="44" ry="18" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(110, 148)}</g>
            <ellipse cx="110" cy="116" rx="28" ry="16" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.6" />
            <ellipse cx="112" cy="74" rx="30" ry="24" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            {renderEyes(101, 123, 70, 3.4)}
            <path d="M104 83 Q112 88 120 83" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M112 86 V96 M112 96 L108 100 M112 96 L116 100" stroke="#AC5338" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {/* 7. FOX */}
        {species === 'fox' && (
          <g>
            <path d="M148 156 Q190 130 172 98 Q152 108 140 144 Z" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.6" />
            <path d="M172 98 Q179 109 170 119 Q161 110 165 102 Z" fill={effectiveSecondary} />
            <ellipse cx="110" cy="138" rx="43" ry="37" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(110, 138)}</g>
            <ellipse cx="110" cy="146" rx="22" ry="23" fill={effectiveSecondary} />
            <ellipse cx="110" cy="76" rx="35" ry="29" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <path d="M78 82 Q110 105 142 82 Q110 99 78 82 Z" fill={effectiveSecondary} />
            <polygon points="79,56 82,25 103,48" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.6" />
            <polygon points="141,56 138,25 117,48" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.6" />
            {renderEyes(96, 124, 72)}
            <circle cx="110" cy="84" r="4" fill="#2D2622" />
          </g>
        )}

        {/* 8. POCKET SPROUT */}
        {species === 'sprout' && (
          <g>
            <polygon points="72,118 148,118 139,180 81,180" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.8" strokeLinejoin="round" />
            <rect x="65" y="108" width="90" height="14" rx="5" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.6" />
            <path d="M110 108 V62" stroke="#3A543D" strokeWidth="5.5" strokeLinecap="round" />
            <ellipse cx="86" cy="72" rx="24" ry="13" transform="rotate(-24 86 72)" fill={coatFill} stroke="#2D2622" strokeWidth="2.6" />
            <ellipse cx="134" cy="72" rx="24" ry="13" transform="rotate(24 134 72)" fill={coatFill} stroke="#2D2622" strokeWidth="2.6" />
            <circle cx="110" cy="54" r={stage === 'adult' ? 11 : 8} fill="#F4C458" stroke="#2D2622" strokeWidth="2.4" />
            {renderEyes(97, 123, 144, 3.2)}
            <path d="M104 152 Q110 157 116 152" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {/* 9. TOUCAN (Evolving tropical beak) */}
        {species === 'toucan' && (
          <g>
            {/* Feet */}
            <path d="M92 166 V189 M85 189 H98 M116 166 V189 M110 189 H124" stroke="#E89D45" strokeWidth="4" strokeLinecap="round" />
            {/* Tail feathers */}
            <path d="M62 142 L38 158 L48 168 L68 152 Z" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.4" strokeLinejoin="round" />
            {/* Body */}
            <ellipse cx="96" cy="134" rx="40" ry="38" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(96, 134)}</g>
            {/* Sunny yellow/cream bib */}
            <ellipse cx="104" cy="116" rx="24" ry="26" fill="#FBE89E" stroke="#2D2622" strokeWidth="2.2" />
            {/* Wing */}
            <path d="M66 122 Q92 114 106 144 Q86 158 64 142 Z" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.5" />
            {/* Head */}
            <circle cx="98" cy="74" r="28" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            {/* Giant Tropical Beak (enlarges & brightens on adult) */}
            <path
              d={
                stage === 'baby'
                  ? 'M118 64 Q158 66 154 88 Q138 92 118 86 Z'
                  : 'M116 58 Q186 60 182 94 Q152 98 116 89 Z'
              }
              fill={`url(#${beakId})`}
              stroke="#2D2622"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {stage !== 'baby' && (
              <path d="M168 70 Q183 78 181 92 Q170 90 166 78 Z" fill="#2D2622" opacity="0.88" />
            )}
            <circle cx="102" cy="72" r="12" fill="#9FD3D8" />
            {renderEyes(94, 110, 72, 3.2)}
          </g>
        )}

        {/* 10. CHAMELEON (Expressive curled tail & shifting crest) */}
        {species === 'chameleon' && (
          <g>
            {/* Spiraled Chameleon Tail */}
            <path
              d="M66 148 Q30 144 34 114 Q38 92 56 98 Q66 104 58 118"
              fill="none"
              stroke={effectivePrimary}
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M66 148 Q30 144 34 114 Q38 92 56 98 Q66 104 58 118"
              fill="none"
              stroke="#2D2622"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.35"
            />
            {/* Feet */}
            <path d="M84 166 V188 M124 166 V188" stroke={effectivePrimary} strokeWidth="7" strokeLinecap="round" />
            {/* Dorsal Crest Ridge */}
            <path
              d="M64 118 Q94 94 118 106 L118 118 Z"
              fill={effectiveSecondary}
              stroke="#2D2622"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {stage === 'adult' && (
              <polygon points="104,54 116,36 132,52" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.4" strokeLinejoin="round" />
            )}
            {/* Body */}
            <ellipse cx="102" cy="140" rx="44" ry="32" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(102, 140)}</g>
            {/* Head */}
            <ellipse cx="126" cy="84" rx="34" ry="27" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            {/* Rosy Cheek Stripe */}
            <path d="M108 88 Q128 96 148 86" fill="none" stroke={effectiveSecondary} strokeWidth="5" strokeLinecap="round" />
            {/* Swivel Turret Eyes */}
            <circle cx="114" cy="76" r="10" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.2" />
            <circle cx="136" cy="76" r="10" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.2" />
            {renderEyes(114, 136, 76, 3.5)}
            <path d="M116 97 Q128 103 142 96" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {/* 11. RED PANDA (Fluffy ringed tail & bandit cheek patches) */}
        {species === 'redpanda' && (
          <g>
            {/* Ringed Fluffy Tail */}
            <path d="M142 152 Q188 148 184 106" fill="none" stroke={effectivePrimary} strokeWidth="18" strokeLinecap="round" />
            <path d="M158 142 L168 134 M170 128 L182 122 M178 112 L188 106" stroke="#2D2622" strokeWidth="5.5" strokeLinecap="round" opacity="0.72" />
            {/* Dark paws */}
            <ellipse cx="86" cy="172" rx="13" ry="9" fill="#3B2E29" stroke="#2D2622" strokeWidth="2.2" />
            <ellipse cx="134" cy="172" rx="13" ry="9" fill="#3B2E29" stroke="#2D2622" strokeWidth="2.2" />
            {/* Body */}
            <ellipse cx="110" cy="138" rx="44" ry="37" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(110, 138)}</g>
            <ellipse cx="110" cy="145" rx="22" ry="22" fill="#3B2E29" opacity="0.88" />
            {/* Head */}
            <ellipse cx="110" cy="78" rx="37" ry="30" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            {/* Fuzzy rounded ears */}
            <circle cx="80" cy="52" r="13" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.6" />
            <circle cx="140" cy="52" r="13" fill={effectiveSecondary} stroke="#2D2622" strokeWidth="2.6" />
            {/* Cream Face Markings */}
            <ellipse cx="94" cy="84" rx="12" ry="9" fill={effectiveSecondary} />
            <ellipse cx="126" cy="84" rx="12" ry="9" fill={effectiveSecondary} />
            <ellipse cx="110" cy="88" rx="15" ry="11" fill={effectiveSecondary} />
            {renderEyes(97, 123, 74, 3.4)}
            <polygon points="106,83 114,83 110,88" fill="#2D2622" />
            <path d="M104 91 Q110 95 116 91" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {/* 12. AXOLOTL (Feathery coral gills & starry aquatic tail) */}
        {species === 'axolotl' && (
          <g>
            {/* Swishy Tail Fin */}
            <path d="M144 136 Q188 124 186 154 Q168 172 140 162 Z" fill={effectiveSecondary} opacity="0.72" stroke="#2D2622" strokeWidth="2.4" />
            {/* 3 Pairs of Feathery Gills */}
            {[-14, 0, 14].map((gy, i) => (
              <g key={i}>
                <path
                  d={`M74 ${76 + gy * 0.7} Q52 ${68 + gy} 44 ${76 + gy}`}
                  fill="none"
                  stroke={effectiveSecondary}
                  strokeWidth={stage === 'adult' ? 7 : 5.5}
                  strokeLinecap="round"
                />
                <path
                  d={`M146 ${76 + gy * 0.7} Q168 ${68 + gy} 176 ${76 + gy}`}
                  fill="none"
                  stroke={effectiveSecondary}
                  strokeWidth={stage === 'adult' ? 7 : 5.5}
                  strokeLinecap="round"
                />
              </g>
            ))}
            {/* Tiny Aquatic Paws */}
            <ellipse cx="86" cy="170" rx="11" ry="8" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.2" />
            <ellipse cx="134" cy="170" rx="11" ry="8" fill={effectivePrimary} stroke="#2D2622" strokeWidth="2.2" />
            {/* Body */}
            <ellipse cx="110" cy="138" rx="42" ry="36" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            <g clipPath={`url(#${clipId})`}>{renderPatternOverlay(110, 138)}</g>
            <ellipse cx="110" cy="144" rx="22" ry="21" fill="#FFF4F7" opacity="0.75" />
            {/* Wide Smiling Head */}
            <ellipse cx="110" cy="80" rx="38" ry="30" fill={coatFill} stroke="#2D2622" strokeWidth="2.8" />
            {renderEyes(95, 125, 76, 3.6)}
            <circle cx="84" cy="85" r="4.5" fill={effectiveSecondary} opacity="0.55" />
            <circle cx="136" cy="85" r="4.5" fill={effectiveSecondary} opacity="0.55" />
            <path d="M98 88 Q110 96 122 88" fill="none" stroke="#2D2622" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}

        {/* Stardust / Mud overlay for Wash Ritual */}
        {dustLevel > 10 && (
          <g opacity={Math.min(0.85, dustLevel / 100)} fill="#8A7668">
            <circle cx="94" cy="124" r="7" />
            <circle cx="126" cy="138" r="8.5" />
            <circle cx="108" cy="150" r="6" />
            <circle cx="102" cy="84" r="5" />
          </g>
        )}

        {/* Messy tufts for Brush/Trim Ritual */}
        {messyLevel > 10 && (
          <g opacity={Math.min(0.95, messyLevel / 100)} stroke="#2D2622" strokeWidth="2.3" fill="none" strokeLinecap="round">
            <path d="M84 48 Q74 36 88 40" />
            <path d="M138 52 Q152 40 144 56" />
            <path d="M68 134 Q54 128 64 142" />
            <path d="M150 132 Q164 126 154 140" />
          </g>
        )}

        {/* Accessory Layer */}
        {renderAccessory(accAnchor.hx, accAnchor.hy, accAnchor.ny, accAnchor.exl, accAnchor.exr, accAnchor.ey)}
        </g>
      </g>

      {/* Majestic Adult subtle golden sparkles */}
      {stage === 'adult' && (
        <g fill="#F4C458" opacity="0.82">
          <circle cx="38" cy="48" r="2.6" />
          <circle cx="182" cy="44" r="3" />
          <circle cx="188" cy="176" r="2.2" />
        </g>
      )}

      {/* Sleeping Zzz */}
      {mood === 'sleeping' && (
        <text x="152" y="46" fill="#6B5E55" fontSize="18" fontFamily="Fraunces, serif" fontWeight="700">
          Zzz
        </text>
      )}
    </svg>
  );
}

