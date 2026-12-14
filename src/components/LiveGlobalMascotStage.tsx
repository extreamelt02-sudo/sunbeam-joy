import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Coffee, ExternalLink, Eye, Heart, RefreshCw, Sparkles, Wand2, X } from 'lucide-react';
import {
  GLOBAL_MASCOT_ACTIONS,
  GLOBAL_MASCOT_COATS,
  GLOBAL_MASCOT_ENVS,
  GLOBAL_MASCOT_SPECIES,
  GlobalMascotAction,
  GlobalMascotCoat,
  GlobalMascotEnv,
  GlobalMascotSpecies,
  SUPPORT_CONFIG,
} from '../data/content';
import { GlobalMascotStage } from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';
import { containsInappropriateLanguage } from '../utils/moderation';
import { playSfx } from '../utils/sfx';
import { AnimalMood, AnimalReactionPose, ProceduralAnimalSvg } from './ProceduralAnimals';
import { SupporterPreviewAmount, SupporterPreviewPromptCard } from './SupporterPreviewPromptCard';

interface LiveGlobalMascotStageProps {
  stage: GlobalMascotStage;
  isSignedIn: boolean;
  defaultSupporterName: string;
  onSignIn: () => void;
  onPublishStage: (patch: {
    species: GlobalMascotSpecies;
    coatColor: GlobalMascotCoat;
    environment: GlobalMascotEnv;
    actionState: GlobalMascotAction;
    supporterName: string;
    tipTier: 2 | 5;
  }) => Promise<void>;
  onTipSupported?: () => void;
}

interface MascotPreviewPreset {
  species: GlobalMascotSpecies;
  coatColor: GlobalMascotCoat;
  environment: GlobalMascotEnv;
  actionState: GlobalMascotAction;
}

const PREVIEW_SHOWCASE_PRESETS: MascotPreviewPreset[] = [
  {
    species: 'tiger',
    coatColor: 'sunset_gold',
    environment: 'milky_way',
    actionState: 'space_glide',
  },
  {
    species: 'lion',
    coatColor: 'galaxy_purple',
    environment: 'tokyo_rooftop',
    actionState: 'cosmic_battle',
  },
  {
    species: 'elephant',
    coatColor: 'emerald_mint',
    environment: 'tropical_beach',
    actionState: 'sipping_cocoa',
  },
  {
    species: 'snake',
    coatColor: 'cosmic_blue',
    environment: 'milky_way',
    actionState: 'sleeping',
  },
  {
    species: 'cat',
    coatColor: 'rose_pink',
    environment: 'christmas_tree',
    actionState: 'sipping_cocoa',
  },
  {
    species: 'flamingo',
    coatColor: 'galaxy_purple',
    environment: 'tokyo_rooftop',
    actionState: 'space_glide',
  },
];

export function LiveGlobalMascotStage({
  stage,
  isSignedIn,
  defaultSupporterName,
  onSignIn,
  onPublishStage,
  onTipSupported,
}: LiveGlobalMascotStageProps) {
  const [reshapeOpen, setReshapeOpen] = useState(false);
  const [draftSpecies, setDraftSpecies] = useState<GlobalMascotSpecies>(stage.species);
  const [draftCoat, setDraftCoat] = useState<GlobalMascotCoat>(stage.coatColor);
  const [draftEnv, setDraftEnv] = useState<GlobalMascotEnv>(stage.environment);
  const [draftAction, setDraftAction] = useState<GlobalMascotAction>(stage.actionState);
  const [supporterName, setSupporterName] = useState(defaultSupporterName);
  const [tipTier, setTipTier] = useState<2 | 5>(5);
  const [tipOpened, setTipOpened] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [mascotPose, setMascotPose] = useState<AnimalReactionPose>('idle');
  const [mascotGreet, setMascotGreet] = useState<string | null>(null);
  const [sparkleBursts, setSparkleBursts] = useState<number[]>([]);

  // Wave 43: 5-second local preview state (never writes to Firestore)
  const [previewActive, setPreviewActive] = useState(false);
  const [previewSecondsLeft, setPreviewSecondsLeft] = useState(5);
  const [previewPresetIdx, setPreviewPresetIdx] = useState(0);
  const [previewPreset, setPreviewPreset] = useState<MascotPreviewPreset>(PREVIEW_SHOWCASE_PRESETS[0]);
  const [supportCardVisible, setSupportCardVisible] = useState(false);
  const [supportCardReason, setSupportCardReason] = useState<'ended' | 'cta'>('ended');
  const [supportCardAmount, setSupportCardAmount] = useState<SupporterPreviewAmount>(5);

  const waveTimerRef = useRef<number | null>(null);
  const greetTimerRef = useRef<number | null>(null);
  const previewIntervalRef = useRef<number | null>(null);
  const sparkleTimersRef = useRef<number[]>([]);

  const clearPreviewTimer = useCallback(() => {
    if (previewIntervalRef.current !== null) {
      window.clearInterval(previewIntervalRef.current);
      previewIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    const sparkleTimers = sparkleTimersRef.current;
    return () => {
      if (waveTimerRef.current) window.clearTimeout(waveTimerRef.current);
      if (greetTimerRef.current) window.clearTimeout(greetTimerRef.current);
      clearPreviewTimer();
      sparkleTimers.forEach((id) => window.clearTimeout(id));
      sparkleTimersRef.current = [];
    };
  }, [clearPreviewTimer]);

  const displayedSpecies = reshapeOpen
    ? draftSpecies
    : previewActive
      ? previewPreset.species
      : stage.species;
  const displayedCoat = reshapeOpen
    ? draftCoat
    : previewActive
      ? previewPreset.coatColor
      : stage.coatColor;
  const displayedEnv = reshapeOpen
    ? draftEnv
    : previewActive
      ? previewPreset.environment
      : stage.environment;
  const displayedAction = reshapeOpen
    ? draftAction
    : previewActive
      ? previewPreset.actionState
      : stage.actionState;

  const coatTheme =
    GLOBAL_MASCOT_COATS.find((c) => c.id === displayedCoat) ?? GLOBAL_MASCOT_COATS[0];
  const envMeta =
    GLOBAL_MASCOT_ENVS.find((e) => e.id === displayedEnv) ?? GLOBAL_MASCOT_ENVS[1];
  const actionMeta =
    GLOBAL_MASCOT_ACTIONS.find((a) => a.id === displayedAction) ?? GLOBAL_MASCOT_ACTIONS[1];
  const speciesMeta =
    GLOBAL_MASCOT_SPECIES.find((s) => s.id === displayedSpecies) ?? GLOBAL_MASCOT_SPECIES[0];

  const previewCoatMeta =
    GLOBAL_MASCOT_COATS.find((c) => c.id === previewPreset.coatColor) ?? GLOBAL_MASCOT_COATS[0];
  const previewSpeciesMeta =
    GLOBAL_MASCOT_SPECIES.find((s) => s.id === previewPreset.species) ?? GLOBAL_MASCOT_SPECIES[0];
  const previewEnvMeta =
    GLOBAL_MASCOT_ENVS.find((e) => e.id === previewPreset.environment) ?? GLOBAL_MASCOT_ENVS[1];

  const animalMood: AnimalMood =
    displayedAction === 'sleeping'
      ? 'sleeping'
      : displayedAction === 'cosmic_battle'
        ? 'determined'
        : displayedAction === 'sipping_cocoa'
          ? 'sipping'
          : 'happy';

  const pickNextPreset = useCallback(
    (startOffset: number): { idx: number; preset: MascotPreviewPreset } => {
      for (let i = 0; i < PREVIEW_SHOWCASE_PRESETS.length; i += 1) {
        const candidateIdx = (startOffset + i) % PREVIEW_SHOWCASE_PRESETS.length;
        const candidate = PREVIEW_SHOWCASE_PRESETS[candidateIdx];
        if (candidate.species !== stage.species || candidate.coatColor !== stage.coatColor) {
          return { idx: candidateIdx, preset: candidate };
        }
      }
      const fallbackIdx = startOffset % PREVIEW_SHOWCASE_PRESETS.length;
      return { idx: fallbackIdx, preset: PREVIEW_SHOWCASE_PRESETS[fallbackIdx] };
    },
    [stage.species, stage.coatColor],
  );

  const startFiveSecondPreview = useCallback(
    (presetChoice?: { idx: number; preset: MascotPreviewPreset }) => {
      clearPreviewTimer();
      const chosen = presetChoice ?? pickNextPreset(previewPresetIdx + 1);
      setReshapeOpen(false);
      setSupportCardVisible(false);
      setPreviewPresetIdx(chosen.idx);
      setPreviewPreset(chosen.preset);
      setPreviewSecondsLeft(5);
      setPreviewActive(true);
      playSfx('chime');

      previewIntervalRef.current = window.setInterval(() => {
        setPreviewSecondsLeft((prev) => {
          if (prev <= 1) {
            clearPreviewTimer();
            setPreviewActive(false);
            setSupportCardReason('ended');
            setSupportCardVisible(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [clearPreviewTimer, pickNextPreset, previewPresetIdx],
  );

  const handleToggleLivePreview = () => {
    if (previewActive) {
      clearPreviewTimer();
      setPreviewActive(false);
      return;
    }
    startFiveSecondPreview();
  };

  const handleShufflePreviewLook = () => {
    startFiveSecondPreview(pickNextPreset(previewPresetIdx + 1));
  };

  const handleMakeItLiveClick = () => {
    clearPreviewTimer();
    const targetPreset = previewActive
      ? previewPreset
      : {
          species: draftSpecies,
          coatColor: draftCoat,
          environment: draftEnv,
          actionState: draftAction,
        };
    setPreviewPreset(targetPreset);
    setDraftSpecies(targetPreset.species);
    setDraftCoat(targetPreset.coatColor);
    setDraftEnv(targetPreset.environment);
    setDraftAction(targetPreset.actionState);
    setPreviewActive(false);
    setSupportCardReason('cta');
    setSupportCardVisible(true);
  };

  const handleOpenReshapeWithPreview = (preUnlockTip = false) => {
    clearPreviewTimer();
    setPreviewActive(false);
    setDraftSpecies(previewPreset.species);
    setDraftCoat(previewPreset.coatColor);
    setDraftEnv(previewPreset.environment);
    setDraftAction(previewPreset.actionState);
    setSupporterName(defaultSupporterName || 'Kind Supporter');
    setTipTier(supportCardAmount === 2 ? 2 : 5);
    setTipOpened(preUnlockTip);
    setFeedback(null);
    setSupportCardVisible(false);
    setReshapeOpen(true);
  };

  const handleOpenReshape = () => {
    clearPreviewTimer();
    setPreviewActive(false);
    setSupportCardVisible(false);
    setDraftSpecies(stage.species);
    setDraftCoat(stage.coatColor);
    setDraftEnv(stage.environment);
    setDraftAction(stage.actionState);
    setSupporterName(defaultSupporterName || 'Kind Supporter');
    setTipOpened(false);
    setFeedback(null);
    setReshapeOpen((prev) => !prev);
  };

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (publishing) return;

    const cleanName = supporterName.trim() || defaultSupporterName || 'Kind Supporter';
    if (containsInappropriateLanguage(cleanName)) {
      setFeedback('Please choose a gentle, welcoming supporter display name.');
      return;
    }

    if (!isSignedIn) {
      setFeedback('Sign in with Google above so we can save your live world transformation.');
      return;
    }

    setPublishing(true);
    setFeedback(null);
    try {
      await onPublishStage({
        species: draftSpecies,
        coatColor: draftCoat,
        environment: draftEnv,
        actionState: draftAction,
        supporterName: cleanName.slice(0, 40),
        tipTier,
      });
      triggerPastelConfetti(window.innerWidth / 2, 260);
      setFeedback(`Live scene transformed worldwide! Thank you, ${cleanName}!`);
      setReshapeOpen(false);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update global stage right now.');
    } finally {
      setPublishing(false);
    }
  };

  const handleTipClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    setTipOpened(true);
    onTipSupported?.();
  };

  const handleMascotWaveTap = () => {
    playSfx('chime');
    setMascotPose('wave');
    if (waveTimerRef.current) window.clearTimeout(waveTimerRef.current);
    waveTimerRef.current = window.setTimeout(() => setMascotPose('idle'), 780);

    const burstId = Date.now() + Math.random();
    setSparkleBursts((prev) => [...prev.slice(-3), burstId]);
    const burstTimer = window.setTimeout(() => {
      setSparkleBursts((prev) => prev.filter((id) => id !== burstId));
    }, 950);
    sparkleTimersRef.current.push(burstTimer);

    setMascotGreet(`Waves hello from ${envMeta.label}!`);
    if (greetTimerRef.current) window.clearTimeout(greetTimerRef.current);
    greetTimerRef.current = window.setTimeout(() => setMascotGreet(null), 2200);
  };

  return (
    <div className="rounded-3xl border border-[#DFD5C6] bg-[#FFFDF9] overflow-hidden shadow-xs">
      {/* Live World Stage Viewport */}
      <div className="relative">
        <svg
          viewBox="0 0 960 360"
          className="w-full h-[250px] sm:h-[310px] lg:h-[340px] object-cover block select-none"
          role="img"
          aria-label={`Live Global Mascot Stage: ${coatTheme.label} ${speciesMeta.label} in ${envMeta.label}, ${actionMeta.label}`}
        >
          <defs>
            <linearGradient id="stageSkyMilky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1A223B" />
              <stop offset="55%" stopColor="#2A2752" />
              <stop offset="100%" stopColor="#3B3159" />
            </linearGradient>
            <linearGradient id="stageSkyXmas" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2C221E" />
              <stop offset="65%" stopColor="#433229" />
              <stop offset="100%" stopColor="#5C4234" />
            </linearGradient>
            <linearGradient id="stageSkyTokyo" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#253342" />
              <stop offset="65%" stopColor="#3A4E5E" />
              <stop offset="100%" stopColor="#4B5D69" />
            </linearGradient>
            <linearGradient id="stageSkyBeach" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FBE6B8" />
              <stop offset="65%" stopColor="#D7ECE8" />
              <stop offset="100%" stopColor="#7BB3BA" />
            </linearGradient>
          </defs>

          {/* 1. Environment Backdrops */}
          {displayedEnv === 'milky_way' && (
            <g>
              <rect width="960" height="360" fill="url(#stageSkyMilky)" />
              <ellipse
                cx="480"
                cy="165"
                rx="430"
                ry="95"
                transform="rotate(-11 480 165)"
                fill="#7D62AD"
                opacity="0.22"
              />
              <ellipse
                cx="490"
                cy="170"
                rx="320"
                ry="54"
                transform="rotate(-11 490 170)"
                fill="#F4C458"
                opacity="0.13"
              />
              {[
                [90, 52, 2.2], [175, 118, 1.8], [240, 62, 3], [335, 92, 2], [415, 42, 2.6],
                [560, 58, 2.1], [645, 110, 3], [735, 48, 2.4], [835, 94, 2.2], [895, 58, 1.9],
                [145, 250, 2.3], [295, 290, 1.9], [710, 278, 2.6], [855, 240, 2],
              ].map(([sx, sy, sr], idx) => (
                <circle key={idx} cx={sx} cy={sy} r={sr} fill="#FFFDF9" opacity="0.88" />
              ))}
              <circle cx="810" cy="84" r="34" fill="#FBE8AE" opacity="0.92" />
              <circle cx="798" cy="78" r="30" fill="#212545" opacity="0.16" />
              <ellipse cx="480" cy="336" rx="440" ry="44" fill="#181F36" opacity="0.8" />
            </g>
          )}

          {displayedEnv === 'christmas_tree' && (
            <g>
              <rect width="960" height="360" fill="url(#stageSkyXmas)" />
              <rect x="0" y="275" width="960" height="85" fill="#7D543D" />
              <rect x="65" y="48" width="135" height="145" rx="8" fill="#27394A" stroke="#C9BCAE" strokeWidth="5" />
              <circle cx="105" cy="92" r="2.6" fill="#FFFDF9" />
              <circle cx="152" cy="76" r="2.2" fill="#FFFDF9" />
              <circle cx="132" cy="134" r="2.8" fill="#FFFDF9" />
              <rect x="752" y="242" width="34" height="46" fill="#5D3D2B" />
              <polygon points="769,48 672,174 866,174" fill="#3A5E42" stroke="#233C29" strokeWidth="2.5" />
              <polygon points="769,104 654,248 884,248" fill="#466F4F" stroke="#233C29" strokeWidth="2.5" />
              <polygon points="769,24 776,42 795,42 780,53 786,70 769,59 752,70 758,53 743,42 762,42" fill="#F4C458" />
              {[
                [740, 120, '#F4C458'], [792, 134, '#E89077'], [716, 178, '#F7E8E2'],
                [768, 192, '#F4C458'], [822, 206, '#7DB88F'], [696, 224, '#E89077'],
              ].map(([lx, ly, color], i) => (
                <circle key={i} cx={lx as number} cy={ly as number} r="6.5" fill={color as string} />
              ))}
              <rect x="105" y="218" width="150" height="80" rx="8" fill="#9E634D" stroke="#2D2622" strokeWidth="3" />
              <path d="M148 298 C148 256 212 256 212 298 Z" fill="#F4C458" />
              <path d="M164 298 C164 270 196 270 196 298 Z" fill="#E67A4B" />
            </g>
          )}

          {displayedEnv === 'tokyo_rooftop' && (
            <g>
              <rect width="960" height="360" fill="url(#stageSkyTokyo)" />
              <rect x="42" y="135" width="76" height="175" fill="#2A3643" />
              <rect x="135" y="96" width="92" height="214" fill="#222D38" />
              <rect x="245" y="150" width="68" height="160" fill="#2E3C4B" />
              <rect x="650" y="112" width="84" height="198" fill="#24303D" />
              <rect x="752" y="84" width="95" height="226" fill="#1F2935" />
              <rect x="865" y="140" width="72" height="170" fill="#2B3744" />
              {[
                [60, 160], [82, 160], [160, 128], [188, 158], [678, 144], [782, 118], [806, 152],
              ].map(([wx, wy], i) => (
                <rect key={i} x={wx} y={wy} width="14" height="18" rx="2" fill="#F6D585" opacity="0.82" />
              ))}
              <line x1="0" y1="68" x2="960" y2="54" stroke="#2D2622" strokeWidth="2.5" />
              {[150, 320, 640, 810].map((lx) => (
                <g key={lx} transform={`translate(${lx}, 78)`}>
                  <ellipse cx="0" cy="0" rx="14" ry="18" fill="#E87F63" stroke="#2D2622" strokeWidth="2" />
                  <ellipse cx="0" cy="0" rx="7" ry="12" fill="#FBE6B8" opacity="0.55" />
                </g>
              ))}
              <rect x="0" y="280" width="960" height="80" fill="#3B4754" />
              <line x1="0" y1="260" x2="960" y2="260" stroke="#7A8996" strokeWidth="4" />
              {[90, 190, 290, 390, 560, 680, 790, 890].map((rx, i) => (
                <line
                  key={i}
                  x1={rx}
                  y1={40 + (i % 3) * 35}
                  x2={rx - 10}
                  y2={75 + (i % 3) * 35}
                  stroke="#B8D4E6"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.55"
                />
              ))}
            </g>
          )}

          {displayedEnv === 'tropical_beach' && (
            <g>
              <rect width="960" height="360" fill="url(#stageSkyBeach)" />
              <circle cx="790" cy="82" r="46" fill="#F7D070" opacity="0.88" />
              <path d="M0 218 Q240 202 480 218 T960 212 V300 H0 Z" fill="#63A5AE" />
              <path d="M0 245 Q240 232 480 246 T960 240 V310 H0 Z" fill="#82BCC2" />
              <path d="M0 278 Q320 256 640 276 T960 268 V360 H0 Z" fill="#F2DEC0" />
              <path d="M84 300 Q105 190 132 108" fill="none" stroke="#855D41" strokeWidth="14" strokeLinecap="round" />
              <path d="M132 108 Q82 90 56 124" fill="none" stroke="#53855C" strokeWidth="10" strokeLinecap="round" />
              <path d="M132 108 Q175 84 205 112" fill="none" stroke="#62986C" strokeWidth="10" strokeLinecap="round" />
              <path d="M132 108 Q135 66 172 68" fill="none" stroke="#75AB7F" strokeWidth="9" strokeLinecap="round" />
            </g>
          )}

          {/* 2. Epic Action Layer Behind / Around Mascot */}
          {displayedAction === 'space_glide' && (
            <g className="pointer-events-none">
              <path
                d="M170 220 Q310 198 440 192"
                fill="none"
                stroke="#F4C458"
                strokeWidth="8"
                strokeLinecap="round"
                opacity="0.45"
              />
              <path
                d="M140 246 Q290 226 425 215"
                fill="none"
                stroke="#F7B8C1"
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.48"
              />
              <circle cx="240" cy="195" r="5" fill="#FBE8AE" />
              <circle cx="315" cy="178" r="4" fill="#FFFDF9" />
            </g>
          )}

          {displayedAction === 'cosmic_battle' && (
            <g>
              <line
                x1="540"
                y1="170"
                x2="740"
                y2="148"
                stroke="#F4C458"
                strokeWidth="12"
                strokeLinecap="round"
                opacity="0.72"
              />
              <line
                x1="540"
                y1="170"
                x2="740"
                y2="148"
                stroke="#FFFDF9"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <g transform="translate(772, 148)">
                <circle cx="0" cy="0" r="42" fill="#2A1B3D" stroke="#B68DF2" strokeWidth="3" />
                <polygon points="-24,-28 -10,-48 0,-26" fill="#2A1B3D" stroke="#B68DF2" strokeWidth="2.5" />
                <polygon points="24,-28 10,-48 0,-26" fill="#2A1B3D" stroke="#B68DF2" strokeWidth="2.5" />
                <circle cx="-13" cy="-4" r="5" fill="#F4C458" />
                <circle cx="13" cy="-4" r="5" fill="#F4C458" />
                <path d="M-12 16 Q0 10 12 16" fill="none" stroke="#F7B8C1" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            </g>
          )}

          {/* 3. Center Mascot Hero SVG */}
          <g
            transform={
              displayedAction === 'space_glide'
                ? 'translate(375, 62) rotate(-8 105 110)'
                : displayedAction === 'cosmic_battle'
                  ? 'translate(330, 74)'
                  : 'translate(375, 76)'
            }
            onClick={handleMascotWaveTap}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleMascotWaveTap();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`Wave hello to ${coatTheme.label} ${speciesMeta.label}`}
            className="cursor-pointer focus:outline-none"
          >
            <ProceduralAnimalSvg
              species={displayedSpecies}
              primaryColor={coatTheme.primary}
              secondaryColor={coatTheme.secondary}
              pattern={displayedCoat === 'galaxy_purple' || displayedCoat === 'cosmic_blue' ? 'speckles' : 'solid'}
              accessory={displayedAction === 'cosmic_battle' ? 'wizard_hat' : 'none'}
              mood={animalMood}
              reactionPose={mascotPose}
              idleBreath
              className=""
            />
          </g>

          {/* Sparkle Particle Burst around Mascot when tapped */}
          {sparkleBursts.map((burstId) => (
            <g key={burstId} className="pointer-events-none animate-gentle-appear">
              {[
                { x: 356, y: 120, r: 10, fill: '#F4C458' },
                { x: 598, y: 112, r: 11, fill: '#F7B8C1' },
                { x: 332, y: 215, r: 8, fill: '#FFFDF9' },
                { x: 622, y: 205, r: 9, fill: '#F4C458' },
                { x: 480, y: 66, r: 10, fill: '#E3ECE4' },
                { x: 410, y: 82, r: 7, fill: '#F7E8E2' },
                { x: 550, y: 80, r: 7, fill: '#F4C458' },
              ].map((sp, idx) => (
                <path
                  key={`${burstId}_${idx}`}
                  d={`M${sp.x} ${sp.y - sp.r} Q${sp.x} ${sp.y} ${sp.x + sp.r} ${sp.y} Q${sp.x} ${sp.y} ${sp.x} ${sp.y + sp.r} Q${sp.x} ${sp.y} ${sp.x - sp.r} ${sp.y} Q${sp.x} ${sp.y} ${sp.x} ${sp.y - sp.r} Z`}
                  fill={sp.fill}
                  opacity="0.95"
                />
              ))}
            </g>
          ))}

          {/* Foreground Action Props */}
          {displayedAction === 'sipping_cocoa' && (
            <g transform="translate(555, 222)">
              <path d="M-18 0 H18 V32 C18 42 10 48 0 48 C-10 48 -18 42 -18 32 Z" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.8" />
              <path d="M18 8 C30 8 30 28 18 28" fill="none" stroke="#2D2622" strokeWidth="2.8" strokeLinecap="round" />
              <ellipse cx="0" cy="0" rx="16" ry="4.5" fill="#6F4C38" />
              <path d="M-7 -10 Q-11 -22 -5 -30 M5 -12 Q1 -24 7 -32" fill="none" stroke="#FFFDF9" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
            </g>
          )}

          {displayedAction === 'sleeping' && (
            <g transform="translate(480, 286)">
              <ellipse cx="0" cy="0" rx="95" ry="18" fill="#FBF2DC" stroke="#2D2622" strokeWidth="2.5" />
            </g>
          )}
        </svg>

        {mascotGreet && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 max-w-[calc(100%-24px)] truncate text-center px-3.5 py-1.5 rounded-2xl bg-[#FFFDF9]/95 border border-[#DFD5C6] shadow-md text-xs font-semibold text-[#2D2622] animate-gentle-appear">
            {mascotGreet}
          </div>
        )}

        {/* Active 5-Second Local Preview Status Bar (Zero Firestore Writes) */}
        {previewActive && (
          <div
            role="status"
            aria-live="polite"
            className="border-t border-[#C6D8C8] bg-[#E3ECE4]/80 px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-gentle-appear"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#2F4933] tabular-nums">
                5-Second Live Preview · Reverting in {previewSecondsLeft}s
              </p>
              <p className="text-xs text-[#4C5C4E] truncate">
                Previewing locally: {coatTheme.label} {speciesMeta.label} in {envMeta.label}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShufflePreviewLook}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#B8CEBA] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                <span>Try Another Look</span>
              </button>
              <button
                type="button"
                onClick={handleMakeItLiveClick}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold text-center max-w-full cursor-pointer sm:whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Make It Live for Everyone</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearPreviewTimer();
                  setPreviewActive(false);
                }}
                aria-label="Stop 5-second preview"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-[#5C5047] hover:text-[#2D2622] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Live Attribution & World-Shaper Trigger Bar */}
        <div className="border-t border-[#E4DACE] bg-[#FFFDF9] px-4 sm:px-7 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#3A543D] mb-0.5 tabular-nums">
              Live Global Mascot Stage · {stage.transformationsCount} community transformations
            </p>
            <p className="text-sm sm:text-base font-semibold text-[#2D2622]">
              {previewActive ? 'Local Preview Look' : 'Current scene crafted by Supporter'}{' '}
              <span className="text-[#AC5338]">
                {previewActive ? 'Just You (Reverts in ' + previewSecondsLeft + 's)' : stage.supporterName}
              </span>
            </p>
            <p className="text-xs text-[#6B5E55] mt-0.5">
              {coatTheme.label} {speciesMeta.label} · {envMeta.label} · {actionMeta.label} · Tap mascot to wave
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleLivePreview}
              aria-pressed={previewActive}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                previewActive
                  ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                  : 'bg-[#E3ECE4] border-[#C6D8C8] hover:bg-[#D5E3D7] text-[#3A543D]'
              }`}
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>
                {previewActive ? `Previewing (${previewSecondsLeft}s)` : '5s Live Preview'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleOpenReshape}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 sm:px-5 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs sm:text-sm font-medium text-center max-w-full transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] sm:whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wand2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {reshapeOpen ? 'Close World-Shaper' : 'Reshape the World Mascot ($2–$5 Tip)'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Gentle Non-Intrusive Support Card After 5s Preview Ends or CTA Click */}
      {supportCardVisible && !reshapeOpen && (
        <SupporterPreviewPromptCard
          title={
            supportCardReason === 'ended'
              ? 'Your 5-second preview reverted to the live community scene'
              : 'Make this look live for every visitor worldwide'
          }
          subtitle={
            supportCardReason === 'ended'
              ? 'Loved testing locked coats & species? Support Sunbeam with any voluntary tip, then publish your scene live for everyone'
              : 'Support Sunbeam below and open the World-Shaper with your previewed species & coat pre-selected'
          }
          previewSummary={`${previewCoatMeta.label} ${previewSpeciesMeta.label} · ${previewEnvMeta.label}`}
          selectedAmount={supportCardAmount}
          onSelectAmount={setSupportCardAmount}
          onTipOpened={() => {
            onTipSupported?.();
            setTipOpened(true);
          }}
          onMakeItLive={() => handleOpenReshapeWithPreview(tipOpened)}
          makeItLiveLabel="Open World-Shaper & Publish"
          onDismiss={() => setSupportCardVisible(false)}
        />
      )}

      {/* Supporter World-Shaper Drawer */}
      {reshapeOpen && (
        <form
          onSubmit={handlePublish}
          className="border-t border-[#E4DACE] bg-[#FAF7F2] p-5 sm:p-7 space-y-5 animate-gentle-appear"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                Transform the Global Scene Live
              </h3>
              <p className="text-xs text-[#6B5E55]">
                Preview your scene live above, drop a $2 or $5 tip to support Sunbeam, and publish
                your creation for every visitor worldwide.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {([2, 5] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTipTier(tier)}
                  className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold tabular-nums cursor-pointer ${
                    tipTier === tier
                      ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                      : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622]'
                  }`}
                >
                  ${tier} Tip
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Species */}
            <div>
              <label className="block text-xs font-semibold text-[#2D2622] mb-1.5">
                1. Mascot Species
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {GLOBAL_MASCOT_SPECIES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDraftSpecies(s.id)}
                    className={`px-2.5 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer truncate ${
                      draftSpecies === s.id
                        ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Coat Color */}
            <div>
              <label className="block text-xs font-semibold text-[#2D2622] mb-1.5">
                2. Coat Theme
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {GLOBAL_MASCOT_COATS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDraftCoat(c.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer truncate ${
                      draftCoat === c.id
                        ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: c.primary }}
                    />
                    <span className="truncate">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Environment */}
            <div>
              <label className="block text-xs font-semibold text-[#2D2622] mb-1.5">
                3. Backdrop
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {GLOBAL_MASCOT_ENVS.map((env) => (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => setDraftEnv(env.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer truncate ${
                      draftEnv === env.id
                        ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622]'
                    }`}
                  >
                    {env.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Action State */}
            <div>
              <label className="block text-xs font-semibold text-[#2D2622] mb-1.5">
                4. Action Scene
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {GLOBAL_MASCOT_ACTIONS.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setDraftAction(act.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer truncate ${
                      draftAction === act.id
                        ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622]'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E4DACE] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex-1 max-w-sm">
              <label
                htmlFor="supporter-world-name"
                className="block text-xs font-semibold text-[#2D2622] mb-1.5"
              >
                Your Supporter Badge Name
              </label>
              <input
                id="supporter-world-name"
                type="text"
                maxLength={40}
                value={supporterName}
                onChange={(e) => setSupporterName(e.target.value)}
                placeholder="e.g., Maya from Tokyo"
                className="w-full rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#2D2622]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={SUPPORT_CONFIG.buyMeACoffeeUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleTipClick}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFFDF9] border border-[#AC5338] text-[#AC5338] hover:bg-[#F7E8E2] text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Buy Me a Tea (${tipTier})</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>

              <a
                href={`${SUPPORT_CONFIG.paypalUrl}/${tipTier}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleTipClick}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFFDF9] border border-[#7D9B82] text-[#3A543D] hover:bg-[#E3ECE4] text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                <span>PayPal ${tipTier}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>

              {!isSignedIn ? (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Sign in to Publish Live</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!tipOpened || publishing}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    tipOpened
                      ? 'bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] cursor-pointer'
                      : 'bg-[#E9E2D7] text-[#7D7066] cursor-not-allowed'
                  } disabled:opacity-80`}
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {publishing
                      ? 'Publishing...'
                      : tipOpened
                        ? 'I Supported — Self-Confirm & Publish ✨'
                        : 'Click Buy Me a Tea or PayPal Above to Unlock'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {tipOpened ? (
            <p className="text-xs font-medium text-[#3A543D]">
              Self-confirmed supporter unlock (honor system — external Buy Me a Coffee / PayPal tips
              are not verified server-side). Click &ldquo;I Supported — Self-Confirm &amp; Publish
              ✨&rdquo; to update the shared stage.
            </p>
          ) : (
            <p className="text-xs text-[#6B5E55]">
              Choose a supporter link above (Buy Me a Tea or PayPal) to unlock self-confirmed live
              publishing.
            </p>
          )}
          {feedback && (
            <p className="text-xs font-medium text-[#AC5338]" aria-live="polite">
              {feedback}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
