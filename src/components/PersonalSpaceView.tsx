import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  Bath,
  BookOpen,
  Bookmark,
  Check,
  CloudRain,
  Coffee,
  Copy,
  Disc3,
  DoorOpen,
  Download,
  Droplets,
  Eye,
  Flame,
  Gem,
  Heart,
  Home,
  Library,
  Lock,
  LogIn,
  Moon,
  Music,
  Palette,
  Pencil,
  Play,
  Scissors,
  Share2,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  COZY_KITCHEN_QUESTS,
  COZY_ROOM_THEMES,
  COSMIC_RARE_PALETTES,
  CRYSTAL_GARDEN_META,
  CuratedRewardItem,
  CozyRoomThemeId,
  DAILY_QUESTS,
  FITNESS_LEGEND_QUESTS,
  LANGUAGE_SONGS,
  REWARD_CATALOG,
  RewardKind,
  SANCTUARY_ACCESSORIES,
  SANCTUARY_BEAK_GRADIENTS,
  SANCTUARY_EVOLUTION_MILESTONES,
  SANCTUARY_PATTERNS,
  SANCTUARY_SPECIES_LIST,
  SANCTUARY_STANDARD_PALETTES,
  SKILL_PLAY_QUESTS,
  STARTER_COLOR_HEXES,
  STUDY_PACKS_CONFIG,
  SUNBEAM_BADGES,
  SUPPORTER_COSMETIC_PERK,
  SUPPORT_CONFIG,
  SanctuaryAccessory,
  SanctuaryBeakGradient,
  SanctuaryPattern,
  SanctuaryRitualId,
  SanctuarySpecies,
  WORLD_RADIO_PRESETS,
  buildSunbeamShareUrl,
  getDailyRotatedIndex,
} from '../data/content';
import {
  CapsuleUnlockPeriod,
  CosmeticUnlockCategory,
  CozyCornerRoom,
  PlaygroundProgress,
  RoomWeather,
  SanctuaryStudioState,
  SavedJukeboxTrack,
  SavedSongProgress,
  StudyGoalsState,
  StudyPinboardItem,
  StudyPinboardKind,
  SunbeamCompanionState,
  TimeCapsule,
  UserBookmark,
  UserProfile,
  VerifiedReferral,
  getDateKey,
  getLastNDaysKeys,
  saveProfileDetails,
  toggleRewardBookmark,
} from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';
import {
  COZY_ROOM_H,
  COZY_ROOM_W,
  DEFAULT_ROOM_STARTER_ITEMS,
  InteractiveRoomPropKind,
  RoomMusicNoteParticle,
  RoomRainIntensity,
  RoomSteamCurlParticle,
  RoomWindowSkyMode,
  createWeatherDrops,
  drawCozyRoomScene,
  hitTestInteractiveRoomProp,
} from '../utils/cozyRoomCanvas';
import {
  ActivityHeatmapMap,
  getLast84DaysHeatmap,
  readActivityHeatmap,
  subscribeActivityHeatmap,
} from '../utils/activityHeatmap';
import {
  BackupImportDiffSummary,
  SunbeamPortableBackup,
  computeBackupDiffSummary,
  createSunbeamBackupJson,
  parseAndValidateBackup,
} from '../utils/backup';
import {
  PetReactionEventDetail,
  consumePendingSunbeamPetEvent,
  playPetChirp,
  playSfx,
} from '../utils/sfx';
import {
  normalizeArray,
  safeReadStorageJson,
  safeReadStorageNumber,
  safeWriteStorageString,
} from '../utils/storage';
import { containsInappropriateLanguage } from '../utils/moderation';
import { useLocalDateKey } from '../utils/dailyRotation';
import { DailyStreakStepId } from '../utils/dailyStreak';
import { DailyThreeStepStreak } from './DailyThreeStepStreak';
import { PlaygroundId } from './PlaygroundSection';
import { BedtimeLullabyModal } from './BedtimeLullabyModal';
import { BubbleBathModal } from './BubbleBathModal';
import { GroomingStationModal } from './GroomingStationModal';
import { NeighborhoodParkPlaydate } from './NeighborhoodParkPlaydate';
import { StudyKitComparisonCard } from './StudyKitComparisonCard';
import { StudyPacksDrawer } from './StudyPacksDrawer';
import { SupporterPackCheckoutModal } from './SupporterPackCheckoutModal';
import { StudyFuelEstimatorCard } from './StudyFuelEstimatorCard';
import {
  AnimalMood,
  AnimalReactionPose,
  ProceduralAnimalSvg,
  getPetGrowthStage,
} from './ProceduralAnimals';
import { StudyRoomSection } from './StudyRoomSection';
import {
  ActiveRadioMoodSnapshot,
  DISCOVERY_COMBOS,
  DiscoveryMissFeedback,
  RADIO_MOOD_CHANGE_EVENT,
  evaluateDiscoveryMissFeedback,
  getSilhouetteClueForCombo,
  readActiveRadioMood,
  readDiscoveredComboIds,
  resolveDiscoveryCombos,
  writeDiscoveredComboIds,
} from '../utils/discoveryCombos';
import {
  ARCADE_PB_LIST,
  ArcadePersonalBestsState,
  DAILY_HIGH_SCORE_BONUS_SUN_DROPS,
  formatArcadePbValue,
  hasClaimedDailyHighScoreBonusToday,
  readArcadePersonalBests,
  seedArcadePersonalBest,
  subscribeArcadePersonalBests,
} from '../utils/arcadePersonalBests';

type MySpaceSubTab = 'living' | 'study' | 'library' | 'crystals';

interface PersonalSpaceViewProps {
  user: User | null;
  profile: UserProfile | null;
  playgroundProgress: PlaygroundProgress | null;
  companion: SunbeamCompanionState;
  studio: SanctuaryStudioState;
  initialSubTab?: MySpaceSubTab;
  requestedTool?: 'fuel' | null;
  onConsumedRequestedTool?: () => void;
  studyGoals: StudyGoalsState;
  studyItems: StudyPinboardItem[];
  capsules: TimeCapsule[];
  savedRoom: CozyCornerRoom | null;
  bookmarks: UserBookmark[];
  savedSongs: SavedSongProgress[];
  savedJukebox: SavedJukeboxTrack[];
  referrals: VerifiedReferral[];
  shareRoomUrl?: string;
  onPreviewMyRoom?: () => void;
  onSignIn: () => void;
  signingIn: boolean;
  onOpenRewardItem: (kind: RewardKind, itemId: string) => void;
  onJumpToSection: (sectionId: string) => void;
  onOpenPlaygroundTool: (tool: PlaygroundId) => void;
  onSaveStudioCustomization: (
    patch: Partial<
      Pick<
        SanctuaryStudioState,
        | 'species'
        | 'petName'
        | 'primaryColor'
        | 'secondaryColor'
        | 'pattern'
        | 'accessory'
        | 'beakGradient'
        | 'supporterPerkUnlocked'
        | 'supporterAuraEnabled'
      >
    >,
  ) => void;
  onUnlockCosmetic?: (payload: {
    category: CosmeticUnlockCategory;
    itemId: string;
    sunDropsCost: number;
    starShardsCost: number;
    equipPatch?: Partial<
      Pick<
        SanctuaryStudioState,
        'species' | 'primaryColor' | 'secondaryColor' | 'pattern' | 'accessory' | 'beakGradient'
      >
    >;
  }) => Promise<void> | void;
  onOpenFlamingoGame: () => void;
  onPondQuestReward?: (xpEarned: number, sunDropsEarned: number, starShardsEarned?: number) => void;
  onOpenStudyRoom: () => void;
  onResumeSavedSong: (songId: string) => void;
  onDeleteSavedSong: (songId: string) => Promise<void>;
  onPlayJukeboxVinyl: (trackId: string) => void;
  onRemoveJukeboxVinyl: (trackId: string) => Promise<void>;
  onSendNudge: (friendUid: string) => Promise<void>;
  onCopyReferralLink: () => void;
  onCareCompanion: (action: 'feed' | 'water' | 'pet') => void;
  onCompleteSanctuaryRitual: (ritualId: SanctuaryRitualId) => void;
  onSaveMainGoal: (mainGoal: string) => Promise<void>;
  onLogCheckIn: (mood: 'forward' | 'struggled', note: string) => Promise<void>;
  onAddStudyItem: (item: {
    kind: StudyPinboardKind;
    title: string;
    body: string;
    backText?: string;
    imageDataUrl?: string;
  }) => Promise<void>;
  onToggleStudyItem: (itemId: string, nextDone: boolean) => Promise<void>;
  onDeleteStudyItem: (itemId: string) => Promise<void>;
  onCreateCapsule: (letter: string, period: CapsuleUnlockPeriod) => Promise<void>;
  onOpenCapsule: (capsuleId: string) => Promise<void>;
  onDeleteCapsule: (capsuleId: string) => Promise<void>;
  onOpenBreatheReset: () => void;
  onAwardStudyXp?: (xp: number, sunDropsEarned?: number) => void;
  onParkHighFiveReward?: (petName: string) => void;
  onImportBackupMerge?: (backup: SunbeamPortableBackup) => Promise<void> | void;
  onUpdateRoomAppearance?: (weather: RoomWeather, theme: CozyRoomThemeId) => void;
  onOpenShareCard: (highlight: string, statBadge?: string) => void;
}

const SIDE_QUEST_STORAGE_KEY = 'sunbeam_daily_side_quests_v1';

function CrystalGardenSvg({ referrals }: { referrals: VerifiedReferral[] }) {
  const slots = [
    { x: 95, y: 112, scale: 1.05 },
    { x: 185, y: 98, scale: 1.15 },
    { x: 275, y: 114, scale: 0.95 },
    { x: 365, y: 102, scale: 1.1 },
    { x: 455, y: 115, scale: 1.0 },
  ];

  return (
    <svg
      viewBox="0 0 550 165"
      className="w-full h-40 rounded-xl border border-[#DFD5C6] bg-gradient-to-b from-[#FAF5EC] via-[#F2ECE0] to-[#E3D7C4]"
      aria-label="Sunbeam Referral Crystal Garden"
    >
      <ellipse cx="275" cy="18" rx="180" ry="38" fill="#FFF7DA" opacity="0.65" />
      <path d="M0 128 Q140 112 275 126 T550 122 L550 165 L0 165 Z" fill="#C9D8C6" />
      <path d="M0 138 Q180 128 360 140 T550 136 L550 165 L0 165 Z" fill="#8EA88E" />

      {slots.map((slot, idx) => {
        const ref = referrals[idx];
        const meta = ref ? CRYSTAL_GARDEN_META[ref.crystalKind] : null;
        if (!meta) {
          return (
            <g
              key={idx}
              transform={`translate(${slot.x}, ${slot.y}) scale(${slot.scale})`}
              opacity="0.32"
            >
              <polygon
                points="0,-46 16,-14 11,16 -11,16 -16,-14"
                fill="none"
                stroke="#8C7F75"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <circle cx="0" cy="18" r="14" fill="#9E8F82" opacity="0.2" />
            </g>
          );
        }

        return (
          <g key={ref.referredUid} transform={`translate(${slot.x}, ${slot.y}) scale(${slot.scale})`}>
            <ellipse cx="0" cy="18" rx="22" ry="8" fill={meta.glowHex} />
            <polygon
              points="0,-52 18,-16 12,18 -12,18 -18,-16"
              fill={meta.primaryHex}
              stroke="#2D2622"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <polygon points="0,-52 18,-16 0,-10" fill={meta.facetHex} opacity="0.82" />
            <polygon
              points="-20,18 -14,-20 -6,18"
              fill={meta.primaryHex}
              opacity="0.88"
              stroke="#2D2622"
              strokeWidth="1"
            />
            <polygon
              points="18,18 22,-12 9,18"
              fill={meta.facetHex}
              opacity="0.9"
              stroke="#2D2622"
              strokeWidth="1"
            />
            <text
              x="0"
              y="34"
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#2D2622"
            >
              {ref.referredName.slice(0, 12)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const POND_XP_STORAGE_KEY = 'sunbeam_pond_xp_v1';
const POND_COMBO_DECAY_MS = 3800;

interface PondTarget {
  id: number;
  kind: 'koi' | 'berry' | 'butterfly' | 'decoy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  tint: string;
}

interface PreviewCosmeticState {
  label: string;
  patch: Partial<
    Pick<
      SanctuaryStudioState,
      'species' | 'primaryColor' | 'secondaryColor' | 'pattern' | 'accessory' | 'beakGradient'
    >
  >;
  endsAt: number;
}

const INITIAL_POND_TARGETS: PondTarget[] = [
  { id: 1, kind: 'koi', x: 24, y: 62, vx: 11, vy: 4, tint: '#E8855E' },
  { id: 2, kind: 'koi', x: 74, y: 68, vx: -12, vy: -5, tint: '#F4C458' },
  { id: 3, kind: 'berry', x: 18, y: 26, vx: 7, vy: 3, tint: '#7A68C8' },
  { id: 4, kind: 'berry', x: 82, y: 28, vx: -7, vy: -3, tint: '#5F7ED6' },
  { id: 5, kind: 'butterfly', x: 40, y: 24, vx: 14, vy: 6, tint: '#F4B886' },
  { id: 6, kind: 'butterfly', x: 64, y: 22, vx: -13, vy: 5, tint: '#C3B1E1' },
  { id: 7, kind: 'decoy', x: 52, y: 74, vx: 8, vy: -3, tint: '#DFF4F6' },
  { id: 8, kind: 'decoy', x: 38, y: 56, vx: -9, vy: 3, tint: '#DFF4F6' },
];

const POND_QUEST_DEFS: {
  id: 'koi' | 'berry' | 'butterfly';
  label: string;
  targetCount: number;
  rewardXp: number;
  rewardDrops: number;
}[] = [
  { id: 'koi', label: 'Catch 5 darting koi in the pond 🐟', targetCount: 5, rewardXp: 30, rewardDrops: 4 },
  { id: 'berry', label: 'Gather 4 bobbing star-berries 🫐', targetCount: 4, rewardXp: 25, rewardDrops: 4 },
  { id: 'butterfly', label: 'Catch 3 fluttering butterflies 🦋', targetCount: 3, rewardXp: 30, rewardDrops: 5 },
];

const ROOM_FLOOR_WAYPOINTS: { x: number; y: number }[] = [
  { x: 50, y: 6.5 },
  { x: 35, y: 11.5 },
  { x: 64, y: 9.5 },
  { x: 48, y: 14 },
  { x: 28, y: 8 },
  { x: 70, y: 7 },
];

export function PersonalSpaceView({
  user,
  profile,
  playgroundProgress,
  companion,
  studio,
  initialSubTab,
  requestedTool,
  onConsumedRequestedTool,
  studyGoals,
  studyItems,
  capsules,
  savedRoom,
  bookmarks,
  savedSongs,
  savedJukebox,
  referrals,
  shareRoomUrl,
  onPreviewMyRoom,
  onSignIn,
  signingIn,
  onOpenRewardItem,
  onJumpToSection,
  onOpenPlaygroundTool,
  onSaveStudioCustomization,
  onUnlockCosmetic,
  onOpenFlamingoGame,
  onPondQuestReward,
  onOpenStudyRoom,
  onResumeSavedSong,
  onDeleteSavedSong,
  onPlayJukeboxVinyl,
  onRemoveJukeboxVinyl,
  onSendNudge,
  onCopyReferralLink,
  onCareCompanion,
  onCompleteSanctuaryRitual,
  onSaveMainGoal,
  onLogCheckIn,
  onAddStudyItem,
  onToggleStudyItem,
  onDeleteStudyItem,
  onCreateCapsule,
  onOpenCapsule,
  onDeleteCapsule,
  onOpenBreatheReset,
  onAwardStudyXp,
  onParkHighFiveReward,
  onImportBackupMerge,
  onUpdateRoomAppearance,
  onOpenShareCard,
}: PersonalSpaceViewProps) {
  const [subTab, setSubTab] = useState<MySpaceSubTab>(() =>
    requestedTool === 'fuel' ? 'study' : initialSubTab ?? 'living',
  );

  useEffect(() => {
    if (requestedTool !== 'fuel') return;
    setSubTab('study');
    const timer = window.setTimeout(() => {
      document
        .getElementById('daily-energy-fuel-card')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onConsumedRequestedTool?.();
    }, 90);
    return () => window.clearTimeout(timer);
  }, [requestedTool, onConsumedRequestedTool]);
  const [arcadePbs, setArcadePbs] = useState<ArcadePersonalBestsState>(() =>
    readArcadePersonalBests(),
  );

  useEffect(() => {
    setArcadePbs(readArcadePersonalBests());
    return subscribeArcadePersonalBests(setArcadePbs);
  }, []);

  useEffect(() => {
    if ((playgroundProgress?.arcadeBestScore ?? 0) > 0) {
      seedArcadePersonalBest('asteroids', playgroundProgress!.arcadeBestScore);
    }
    if (studio.flamingoBestScore > 0) {
      seedArcadePersonalBest('flamingo', studio.flamingoBestScore);
    }
  }, [playgroundProgress, studio.flamingoBestScore]);

  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [bioDraft, setBioDraft] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [bookmarkFilter, setBookmarkFilter] = useState<
    'all' | 'video' | 'recipe' | 'quote' | 'bottle'
  >('all');
  const [nudgedUids, setNudgedUids] = useState<Record<string, boolean>>({});
  const [copiedLinkToast, setCopiedLinkToast] = useState(false);
  const [copiedRoomToast, setCopiedRoomToast] = useState(false);

  // 12-week activity heatmap + portable JSON backup state
  const [heatmapMap, setHeatmapMap] = useState<ActivityHeatmapMap>(() => readActivityHeatmap());
  const [backupOpen, setBackupOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<SunbeamPortableBackup | null>(null);
  const [importDiff, setImportDiff] = useState<BackupImportDiffSummary | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importingBackup, setImportingBackup] = useState(false);
  const [backupStatusMsg, setBackupStatusMsg] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Room + Companion interactive feedback inside Living Room tab
  const roomCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hearts, setHearts] = useState<{ id: number; xOffset: number; glyph: 'heart' | 'note' }[]>([]);
  const [careFeedback, setCareFeedback] = useState<string | null>(null);
  const [petMood, setPetMood] = useState<AnimalMood>('happy');
  const [petReactionPose, setPetReactionPose] = useState<AnimalReactionPose>('idle');
  const [petSpeechBubble, setPetSpeechBubble] = useState<string | null>(null);
  const [eyeLookOffset, setEyeLookOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [petRoomPos, setPetRoomPos] = useState<{ x: number; y: number }>({ x: 50, y: 6.5 });
  const [petFacing, setPetFacing] = useState<1 | -1>(1);
  const [petBlinking, setPetBlinking] = useState(false);
  const [petStepOffsetY, setPetStepOffsetY] = useState(0);
  const [petIsHovered, setPetIsHovered] = useState(false);
  const [roomSkyMode, setRoomSkyMode] = useState<RoomWindowSkyMode>('auto');
  const [roomRainIntensity, setRoomRainIntensity] = useState<RoomRainIntensity>('gentle');
  const [roomLampOn, setRoomLampOn] = useState(true);
  const [hoveredRoomProp, setHoveredRoomProp] = useState<InteractiveRoomPropKind | null>(null);
  const [roomPropFeedback, setRoomPropFeedback] = useState<string | null>(null);

  const eyeLookRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const poseResetRef = useRef<number | null>(null);
  const bubbleResetRef = useRef<number | null>(null);
  const propFeedbackResetRef = useRef<number | null>(null);
  const petMoodRef = useRef<AnimalMood>(petMood);
  const petReactionRef = useRef<AnimalReactionPose>(petReactionPose);
  const petHoveredRef = useRef(petIsHovered);
  const roomSkyModeRef = useRef<RoomWindowSkyMode>(roomSkyMode);
  const roomRainIntensityRef = useRef<RoomRainIntensity>(roomRainIntensity);
  const roomLampOnRef = useRef<boolean>(roomLampOn);
  const hoveredRoomPropRef = useRef<InteractiveRoomPropKind | null>(hoveredRoomProp);
  const roomMusicNotesRef = useRef<RoomMusicNoteParticle[]>([]);
  const roomSteamPuffsRef = useRef<RoomSteamCurlParticle[]>([]);
  const lastHoverChirpAtRef = useRef<number>(0);
  const petClickCycleRef = useRef<number>(0);
  const roomPointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const lastRoomPropTapAtRef = useRef<number>(0);

  // Consolidated Sanctuary Studio Customizer & Preview state
  const [customizerTab, setCustomizerTab] = useState<'species' | 'colors' | 'style'>('species');
  const [colorTarget, setColorTarget] = useState<'primary' | 'secondary'>('primary');
  const [editingPetName, setEditingPetName] = useState(false);
  const [petNameDraft, setPetNameDraft] = useState(studio.petName);
  const [petNameError, setPetNameError] = useState<string | null>(null);
  const [previewCosmetic, setPreviewCosmetic] = useState<PreviewCosmeticState | null>(null);
  const [previewSecsLeft, setPreviewSecsLeft] = useState(0);
  const [shopNotice, setShopNotice] = useState<string | null>(null);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [bathModalOpen, setBathModalOpen] = useState(false);
  const [groomModalOpen, setGroomModalOpen] = useState(false);
  const [lullabyModalOpen, setLullabyModalOpen] = useState(false);
  const [studySampleOpen, setStudySampleOpen] = useState(false);
  const [studySampleTab, setStudySampleTab] = useState<'print' | 'markdown'>('print');
  const [kitCheckoutOpen, setKitCheckoutOpen] = useState(false);
  const lullabyWakeTimerRef = useRef<number | null>(null);

  // Discovery Combos (Room + Weather + Pet + Radio Mood)
  const [activeRadioMood, setActiveRadioMood] = useState<ActiveRadioMoodSnapshot>(() =>
    readActiveRadioMood(),
  );
  const [discoveredComboIds, setDiscoveredComboIds] = useState<string[]>(() =>
    readDiscoveredComboIds(),
  );
  const [discoveryNotice, setDiscoveryNotice] = useState<string | null>(null);
  const [discoveryMissFeedback, setDiscoveryMissFeedback] =
    useState<DiscoveryMissFeedback | null>(null);
  const [showAllDiscoveries, setShowAllDiscoveries] = useState(false);

  // Interactive Living Koi Pond & Garden Quest state
  const [pondXp, setPondXp] = useState<number>(() =>
    safeReadStorageNumber(POND_XP_STORAGE_KEY, 0, 0),
  );
  const [pondQuestIdx, setPondQuestIdx] = useState(0);
  const [pondQuestProgress, setPondQuestProgress] = useState(0);
  const [pondPetPos, setPondPetPos] = useState<{ x: number; y: number }>({ x: 50, y: 66 });
  const [pondFeedback, setPondFeedback] = useState<string | null>(null);
  const [pondCombo, setPondCombo] = useState(0);
  const [pondMaxCombo, setPondMaxCombo] = useState(0);
  const [pondComboRatio, setPondComboRatio] = useState(0);
  const [spookRipple, setSpookRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const [pondTargets, setPondTargets] = useState<PondTarget[]>(INITIAL_POND_TARGETS);
  const comboExpiresAtRef = useRef<number>(0);

  const triggerPetReaction = (pose: AnimalReactionPose, bubble?: string, durationMs = 2400) => {
    setPetReactionPose(pose);
    if (poseResetRef.current) window.clearTimeout(poseResetRef.current);
    poseResetRef.current = window.setTimeout(() => setPetReactionPose('idle'), 650);

    if (bubble) {
      setPetSpeechBubble(bubble);
      if (bubbleResetRef.current) window.clearTimeout(bubbleResetRef.current);
      bubbleResetRef.current = window.setTimeout(() => setPetSpeechBubble(null), durationMs);
    }
  };

  useEffect(() => {
    const pending = consumePendingSunbeamPetEvent();
    if (pending) {
      triggerPetReaction(pending.pose ?? 'perk', pending.text, 3800);
    }
    const handleEvent = (e: Event) => {
      const detail = (e as CustomEvent<PetReactionEventDetail>).detail;
      if (detail?.text) {
        triggerPetReaction(detail.pose ?? 'perk', detail.text, 3800);
      }
    };
    window.addEventListener('sunbeam-pet-event', handleEvent);
    return () => {
      window.removeEventListener('sunbeam-pet-event', handleEvent);
      if (poseResetRef.current) window.clearTimeout(poseResetRef.current);
      if (bubbleResetRef.current) window.clearTimeout(bubbleResetRef.current);
      if (propFeedbackResetRef.current) window.clearTimeout(propFeedbackResetRef.current);
      if (lullabyWakeTimerRef.current) window.clearTimeout(lullabyWakeTimerRef.current);
    };
  }, []);

  // 5-second temporary cosmetic preview timer
  useEffect(() => {
    if (!previewCosmetic) {
      setPreviewSecsLeft(0);
      return;
    }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((previewCosmetic.endsAt - Date.now()) / 1000));
      setPreviewSecsLeft(remaining);
      if (remaining <= 0) {
        setPreviewCosmetic(null);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [previewCosmetic]);

  const startCosmeticPreview = (
    label: string,
    patch: PreviewCosmeticState['patch'],
  ) => {
    playSfx('chime');
    setPreviewCosmetic({
      label,
      patch,
      endsAt: Date.now() + 5000,
    });
    triggerPetReaction('perk', `Ooo, trying on ${label}!`, 2600);
  };

  useEffect(() => {
    if (profile) {
      setNameDraft(profile.displayName);
      setBioDraft(profile.bio);
    }
  }, [profile]);

  useEffect(() => {
    setPetNameDraft(studio.petName);
  }, [studio.petName]);

  useEffect(() => {
    safeWriteStorageString(POND_XP_STORAGE_KEY, String(pondXp));
  }, [pondXp]);

  useEffect(() => {
    return subscribeActivityHeatmap(setHeatmapMap);
  }, []);

  useEffect(() => {
    eyeLookRef.current = eyeLookOffset;
  }, [eyeLookOffset]);

  useEffect(() => {
    petMoodRef.current = petMood;
  }, [petMood]);

  useEffect(() => {
    petReactionRef.current = petReactionPose;
  }, [petReactionPose]);

  useEffect(() => {
    petHoveredRef.current = petIsHovered;
  }, [petIsHovered]);

  useEffect(() => {
    roomSkyModeRef.current = roomSkyMode;
  }, [roomSkyMode]);

  useEffect(() => {
    roomRainIntensityRef.current = roomRainIntensity;
  }, [roomRainIntensity]);

  useEffect(() => {
    roomLampOnRef.current = roomLampOn;
  }, [roomLampOn]);

  useEffect(() => {
    hoveredRoomPropRef.current = hoveredRoomProp;
  }, [hoveredRoomProp]);

  // Natural periodic eye blinking while hanging out in the room
  useEffect(() => {
    if (subTab !== 'living' || typeof window === 'undefined') return undefined;
    let blinkTimeout: number | null = null;
    const scheduleBlink = () => {
      const waitMs = 2800 + Math.round(Math.random() * 2400);
      blinkTimeout = window.setTimeout(() => {
        if (!document.hidden && petMoodRef.current !== 'sleeping') {
          setPetBlinking(true);
          window.setTimeout(() => setPetBlinking(false), 150);
        }
        scheduleBlink();
      }, waitMs);
    };
    scheduleBlink();
    return () => {
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
    };
  }, [subTab]);

  // Living room floor waypoint roaming loop (pauses when hovered, sleeping, or reacting)
  useEffect(() => {
    if (subTab !== 'living' || typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    let wpIdx = 0;
    let curX = 50;
    let curY = 6.5;
    let pauseUntil = performance.now() + 1800;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (
        !document.hidden &&
        petMoodRef.current !== 'sleeping' &&
        petReactionRef.current === 'idle' &&
        !petHoveredRef.current
      ) {
        if (now >= pauseUntil) {
          const target = ROOM_FLOOR_WAYPOINTS[wpIdx];
          const dx = target.x - curX;
          const dy = target.y - curY;
          const dist = Math.hypot(dx, dy);

          if (dist < 0.7) {
            curX = target.x;
            curY = target.y;
            setPetStepOffsetY(0);
            wpIdx = (wpIdx + 1 + Math.floor(Math.random() * 2)) % ROOM_FLOOR_WAYPOINTS.length;
            pauseUntil = now + 2600 + Math.random() * 2200;
          } else {
            const speed = 7.2; // % of room per second
            const step = Math.min(dist, speed * dt);
            curX += (dx / dist) * step;
            curY += (dy / dist) * step;
            if (Math.abs(dx) > 0.15) {
              setPetFacing(dx >= 0 ? 1 : -1);
            }
            const stride = Math.abs(Math.sin(now * 0.011)) * 4.5;
            setPetStepOffsetY(stride);
            setPetRoomPos({ x: curX, y: curY });
          }
        } else {
          setPetStepOffsetY(0);
        }
      } else {
        setPetStepOffsetY(0);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [subTab]);

  const activeRoomWeather = savedRoom?.weather ?? 'rainy';
  const activeRoomTheme = savedRoom?.theme ?? 'attic_loft';
  const activeRoomItems = useMemo(
    () =>
      savedRoom?.items && savedRoom.items.length > 0
        ? savedRoom.items
        : DEFAULT_ROOM_STARTER_ITEMS,
    [savedRoom],
  );

  // Room weather & pet ambient loop (visibility-aware)
  useEffect(() => {
    if (subTab !== 'living') return;
    let rafId = 0;
    const drops = createWeatherDrops(56);

    const render = (now: number) => {
      if (typeof document === 'undefined' || !document.hidden) {
        // Prune expired particle bursts smoothly without triggering React renders
        if (roomMusicNotesRef.current.length > 0) {
          roomMusicNotesRef.current = roomMusicNotesRef.current.filter(
            (n) => now - n.birthMs <= 2650,
          );
        }
        if (roomSteamPuffsRef.current.length > 0) {
          roomSteamPuffsRef.current = roomSteamPuffsRef.current.filter(
            (s) => now - s.birthMs <= 2250,
          );
        }

        const canvas = roomCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            drawCozyRoomScene(
              ctx,
              activeRoomWeather,
              activeRoomItems,
              drops,
              now,
              null,
              activeRoomTheme,
              eyeLookRef.current,
              {
                skyMode: roomSkyModeRef.current,
                rainIntensity: roomRainIntensityRef.current,
                lampOn: roomLampOnRef.current,
                musicNotes: roomMusicNotesRef.current,
                steamPuffs: roomSteamPuffsRef.current,
                hoveredProp: hoveredRoomPropRef.current,
              },
            );
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [subTab, activeRoomWeather, activeRoomItems, activeRoomTheme]);

  // Listen for active radio mood updates for Discovery Combos
  useEffect(() => {
    const onMoodChange = (event: Event) => {
      const detail = (event as CustomEvent<ActiveRadioMoodSnapshot>).detail;
      if (detail?.presetId) {
        setActiveRadioMood(detail);
      } else {
        setActiveRadioMood(readActiveRadioMood());
      }
    };
    window.addEventListener(RADIO_MOOD_CHANGE_EVENT, onMoodChange);
    return () => window.removeEventListener(RADIO_MOOD_CHANGE_EVENT, onMoodChange);
  }, []);

  const matchedCombosNow = useMemo(
    () =>
      resolveDiscoveryCombos({
        room: activeRoomTheme,
        weather: activeRoomWeather,
        species: (previewCosmetic?.patch.species ?? studio.species) as SanctuarySpecies,
        radioMood: activeRadioMood.presetId,
      }),
    [activeRoomTheme, activeRoomWeather, previewCosmetic?.patch.species, studio.species, activeRadioMood.presetId],
  );

  const handleDiscoverCurrentBlend = (silentAuto = false) => {
    const activeIngredients = {
      room: activeRoomTheme,
      weather: activeRoomWeather,
      species: (previewCosmetic?.patch.species ?? studio.species) as SanctuarySpecies,
      radioMood: activeRadioMood.presetId,
    };

    if (matchedCombosNow.length === 0) {
      if (!silentAuto) {
        const miss = evaluateDiscoveryMissFeedback(activeIngredients, discoveredComboIds);
        setDiscoveryMissFeedback(miss);
        setDiscoveryNotice(
          miss?.summaryText ||
            'No new discovery yet — try changing Room Style, Weather, Companion, or Radio Mood!',
        );
      }
      return;
    }
    const newlyUnlocked = matchedCombosNow.filter((c) => !discoveredComboIds.includes(c.id));
    if (newlyUnlocked.length === 0) {
      if (!silentAuto) {
        const top = matchedCombosNow[0];
        const miss = evaluateDiscoveryMissFeedback(activeIngredients, discoveredComboIds);
        setDiscoveryMissFeedback(miss);
        setDiscoveryNotice(
          `Already discovered ${top.emoji} "${top.title}". ${miss ? miss.summaryText : 'All 24 combos unlocked!'}`,
        );
      }
      return;
    }

    const unlockedItem = newlyUnlocked[0];
    const nextIds = [...discoveredComboIds, unlockedItem.id];
    setDiscoveredComboIds(nextIds);
    writeDiscoveredComboIds(nextIds);
    setDiscoveryMissFeedback(null);
    setDiscoveryNotice(
      `Discovered ${unlockedItem.emoji} ${unlockedItem.title}! +${unlockedItem.sunDropsBonus} Sun Drops`,
    );
    playSfx('stage_clear');
    triggerPastelConfetti();
    triggerPetReaction('perk', `${unlockedItem.emoji} New discovery: ${unlockedItem.title}!`, 3000);
    onPondQuestReward?.(12, unlockedItem.sunDropsBonus, 0);
  };

  // Auto-discover new combos gently whenever the user explores room/weather/radio mood in My Space
  useEffect(() => {
    if (subTab !== 'living') return;
    const newlyUnlocked = matchedCombosNow.filter((c) => !discoveredComboIds.includes(c.id));
    if (newlyUnlocked.length > 0) {
      const timer = window.setTimeout(() => {
        const first = newlyUnlocked[0];
        const nextIds = [...readDiscoveredComboIds(), first.id];
        const unique = Array.from(new Set(nextIds));
        setDiscoveredComboIds(unique);
        writeDiscoveredComboIds(unique);
        setDiscoveryMissFeedback(null);
        setDiscoveryNotice(
          `Discovered ${first.emoji} ${first.title}! +${first.sunDropsBonus} Sun Drops`,
        );
        playSfx('chime');
        onPondQuestReward?.(12, first.sunDropsBonus, 0);
      }, 350);
      return () => window.clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab, activeRoomTheme, activeRoomWeather, studio.species, activeRadioMood.presetId]);

  // Living Koi Pond rAF swim/flutter physics + combo decay timer
  useEffect(() => {
    if (subTab !== 'living') return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (typeof document === 'undefined' || !document.hidden) {
        setPondTargets((prev) =>
          prev.map((t) => {
            const isWater = t.kind === 'koi' || t.kind === 'decoy';
            const minY = isWater ? 52 : 14;
            const maxY = isWater ? 86 : 41;
            const speedCap = t.kind === 'koi' ? 19 : t.kind === 'butterfly' ? 21 : t.kind === 'decoy' ? 11 : 10;

            // Gentle wandering curve
            const jitterX = (Math.random() - 0.5) * (t.kind === 'butterfly' ? 28 : 12) * dt;
            const jitterY = (Math.random() - 0.5) * (t.kind === 'butterfly' ? 22 : 9) * dt;
            let vx = t.vx + jitterX;
            let vy = t.vy + jitterY;

            // Gently damp spook burst back toward natural swim speed
            const speed = Math.hypot(vx, vy);
            if (speed > speedCap) {
              const damp = Math.max(speedCap, speed * (1 - 1.8 * dt));
              vx = (vx / speed) * damp;
              vy = (vy / speed) * damp;
            } else if (speed < 4) {
              vx = (vx >= 0 ? 1 : -1) * 6;
            }

            let nx = t.x + vx * dt;
            let ny = t.y + vy * dt;

            if (nx < 9) {
              nx = 9;
              vx = Math.abs(vx);
            } else if (nx > 91) {
              nx = 91;
              vx = -Math.abs(vx);
            }
            if (ny < minY) {
              ny = minY;
              vy = Math.abs(vy);
            } else if (ny > maxY) {
              ny = maxY;
              vy = -Math.abs(vy);
            }

            return { ...t, x: nx, y: ny, vx, vy };
          }),
        );

        if (comboExpiresAtRef.current > 0) {
          const left = comboExpiresAtRef.current - Date.now();
          if (left <= 0) {
            comboExpiresAtRef.current = 0;
            setPondCombo(0);
            setPondComboRatio(0);
          } else {
            setPondComboRatio(Math.min(1, left / POND_COMBO_DECAY_MS));
          }
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [subTab]);

  const dateKey = useLocalDateKey();
  const completedSideQuests = useMemo<string[]>(() => {
    const parsed = safeReadStorageJson<{ dateKey?: string; done?: string[] }>(
      SIDE_QUEST_STORAGE_KEY,
      {},
    );
    return parsed?.dateKey === dateKey ? normalizeArray<string>(parsed.done, 20) : [];
  }, [dateKey]);

  const todaysSideQuests = useMemo(
    () => [
      {
        id: COZY_KITCHEN_QUESTS[getDailyRotatedIndex(dateKey, COZY_KITCHEN_QUESTS.length, 'kitchen')].id,
        category: 'Cozy Kitchen',
        title: COZY_KITCHEN_QUESTS[getDailyRotatedIndex(dateKey, COZY_KITCHEN_QUESTS.length, 'kitchen')].title,
      },
      {
        id: SKILL_PLAY_QUESTS[getDailyRotatedIndex(dateKey, SKILL_PLAY_QUESTS.length, 'skill')].id,
        category: 'Skill & Play',
        title: SKILL_PLAY_QUESTS[getDailyRotatedIndex(dateKey, SKILL_PLAY_QUESTS.length, 'skill')].title,
      },
      {
        id: FITNESS_LEGEND_QUESTS[getDailyRotatedIndex(dateKey, FITNESS_LEGEND_QUESTS.length, 'legend')].id,
        category: 'Movement',
        title: FITNESS_LEGEND_QUESTS[getDailyRotatedIndex(dateKey, FITNESS_LEGEND_QUESTS.length, 'legend')].title,
      },
    ],
    [dateKey],
  );

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || savingProfile) return;
    setSavingProfile(true);
    try {
      await saveProfileDetails(user.uid, nameDraft, bioDraft);
      setEditing(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCopyInvite = () => {
    onCopyReferralLink();
    setCopiedLinkToast(true);
    window.setTimeout(() => setCopiedLinkToast(false), 3000);
  };

  const handleNudgeFriend = async (friendUid: string) => {
    await onSendNudge(friendUid);
    setNudgedUids((prev) => ({ ...prev, [friendUid]: true }));
    window.setTimeout(() => {
      setNudgedUids((prev) => ({ ...prev, [friendUid]: false }));
    }, 3500);
  };

  const spawnHearts = (glyph: 'heart' | 'note' | 'mix' = 'heart') => {
    const id = Date.now() + Math.random();
    const chosen: 'heart' | 'note' =
      glyph === 'mix' ? (Math.random() > 0.45 ? 'heart' : 'note') : glyph;
    setHearts((prev) => [
      ...prev.slice(-6),
      { id, xOffset: (Math.random() - 0.5) * 48, glyph: chosen },
    ]);
    window.setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id !== id));
    }, 950);
  };

  const showRoomPropMessage = (msg: string) => {
    setRoomPropFeedback(msg);
    if (propFeedbackResetRef.current) {
      window.clearTimeout(propFeedbackResetRef.current);
    }
    propFeedbackResetRef.current = window.setTimeout(() => {
      setRoomPropFeedback(null);
    }, 3200);
  };

  const getRoomCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = roomCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      cx: ((clientX - rect.left) / rect.width) * COZY_ROOM_W,
      cy: ((clientY - rect.top) / rect.height) * COZY_ROOM_H,
    };
  };

  const triggerRoomPropAtClientPoint = (clientX: number, clientY: number) => {
    const pt = getRoomCanvasPoint(clientX, clientY);
    if (!pt) return;
    const hit = hitTestInteractiveRoomProp(pt.cx, pt.cy, activeRoomItems);
    if (!hit) return;

    const now = performance.now();
    if (hit.kind === 'window') {
      const cycle: RoomWindowSkyMode[] = ['auto', 'golden', 'night', 'day'];
      const nextSky = cycle[(cycle.indexOf(roomSkyMode) + 1) % cycle.length];
      const nextRain: RoomRainIntensity =
        nextSky === 'night'
          ? 'heavy'
          : nextSky === 'golden'
            ? roomRainIntensity === 'heavy'
              ? 'gentle'
              : 'heavy'
            : 'gentle';
      setRoomSkyMode(nextSky);
      setRoomRainIntensity(nextRain);
      playSfx('chime');

      const skyLabel =
        nextSky === 'golden'
          ? `Golden-hour glow outside${nextRain === 'heavy' ? ' · Brisk rain' : ''}`
          : nextSky === 'night'
            ? 'Starlit night sky & heavy rain outside'
            : nextSky === 'day'
              ? 'Crisp sunlit daytime outside'
              : 'Window synced to your room weather';
      showRoomPropMessage(skyLabel);
      triggerPetReaction(
        'head_tilt',
        nextSky === 'night'
          ? 'Ooh, rain on the glass...'
          : nextSky === 'golden'
            ? 'Golden hour!'
            : undefined,
        2200,
      );
      return;
    }

    if (hit.kind === 'lamp') {
      const nextLampOn = !roomLampOn;
      setRoomLampOn(nextLampOn);
      playSfx('lamp');
      showRoomPropMessage(
        nextLampOn ? 'Desk lamp warm glow & dust motes ON' : 'Desk lamp dimmed for cozy twilight',
      );
      return;
    }

    if (hit.kind === 'vinyl') {
      const tints = ['#AC5338', '#3A543D', '#C78B36', '#5A6794'];
      const freshNotes: RoomMusicNoteParticle[] = Array.from({ length: 6 }, (_, idx) => ({
        id: now + idx + Math.random(),
        x: hit.x - 4 + (idx - 2.5) * 6,
        y: hit.y - 26 - (idx % 2) * 8,
        vx: -0.45 + idx * 0.24,
        vy: -0.68 - Math.random() * 0.35,
        birthMs: now + idx * 95,
        glyph: idx % 2 === 0 ? '♪' : '♫',
        tint: tints[idx % tints.length],
      }));
      roomMusicNotesRef.current = [...roomMusicNotesRef.current.slice(-18), ...freshNotes];
      playSfx('vinyl');
      spawnHearts('note');
      triggerPetReaction('head_tilt', '♪ Vibing to the gramophone!', 2300);
      showRoomPropMessage('Gramophone spinning · ♪ Floating notes');
      return;
    }

    if (hit.kind === 'mug') {
      const freshSteam: RoomSteamCurlParticle[] = Array.from({ length: 6 }, (_, idx) => ({
        id: now + idx + Math.random(),
        x: hit.x + 3 + (idx - 2.5) * 4.5,
        y: hit.y - 22,
        vx: (idx - 2.5) * 0.18,
        vy: -1,
        birthMs: now + idx * 80,
        phase: idx * 0.9,
      }));
      roomSteamPuffsRef.current = [...roomSteamPuffsRef.current.slice(-18), ...freshSteam];
      playSfx('espresso');
      triggerPetReaction('perk', 'Warm tea steam curls~ ☕', 2200);
      showRoomPropMessage('Fresh tea steamed in your cozy mug');
    }
  };

  const handleRoomCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    roomPointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleRoomCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = roomPointerDownRef.current;
    roomPointerDownRef.current = null;
    if (!start) return;
    const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (dist > 12) return;
    lastRoomPropTapAtRef.current = performance.now();
    triggerRoomPropAtClientPoint(e.clientX, e.clientY);
  };

  const handleRoomCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (performance.now() - lastRoomPropTapAtRef.current < 450) {
      return;
    }
    triggerRoomPropAtClientPoint(e.clientX, e.clientY);
  };

  const handlePetHoverEnter = () => {
    setPetIsHovered(true);
    if (petMoodRef.current === 'sleeping') return;
    const now = Date.now();
    if (now - lastHoverChirpAtRef.current > 2200) {
      lastHoverChirpAtRef.current = now;
      playPetChirp(displayPet.species, 'curious');
      if (petReactionRef.current === 'idle') {
        triggerPetReaction('head_tilt', undefined, 1600);
      }
    }
  };

  const handlePetCompanion = (e: React.MouseEvent<HTMLElement>) => {
    if (lullabyWakeTimerRef.current) {
      window.clearTimeout(lullabyWakeTimerRef.current);
      lullabyWakeTimerRef.current = null;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    playPetChirp(displayPet.species, 'pat');
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
    spawnHearts('mix');
    setPetMood('happy');

    const cycleIdx = petClickCycleRef.current % 4;
    petClickCycleRef.current += 1;
    const reactions: { pose: AnimalReactionPose; bubble: string; note: string }[] = [
      {
        pose: 'hop',
        bubble: 'Happy hop! Thank you!',
        note: `${studio.petName} gives an excited happy hop! +6 Affection XP`,
      },
      {
        pose: 'head_tilt',
        bubble: 'Curious head tilt~ ♪',
        note: `${studio.petName} tilts their head & chirps back! +6 Affection XP`,
      },
      {
        pose: 'stretch',
        bubble: 'Biiig cozy stretch~',
        note: `${studio.petName} does a big cozy stretch on the rug! +6 Affection XP`,
      },
      {
        pose: 'perk',
        bubble: 'Purr~ best friend energy ♥',
        note: `${studio.petName} beams happily beside you! +6 Affection XP`,
      },
    ];
    const picked = reactions[cycleIdx];
    triggerPetReaction(picked.pose, picked.bubble);
    onCareCompanion('pet');
    setCareFeedback(picked.note);
    window.setTimeout(() => setPetMood('happy'), 1800);
  };

  const handleQuickCare = (
    action: 'feed' | 'water',
    label: string,
    e: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (lullabyWakeTimerRef.current) {
      window.clearTimeout(lullabyWakeTimerRef.current);
      lullabyWakeTimerRef.current = null;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    playSfx('chime');
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
    spawnHearts();
    setPetMood('sipping');
    triggerPetReaction('beak_snap', `Yum! ${label} hits the spot!`);
    onCareCompanion(action);
    setCareFeedback(`${studio.petName} enjoyed ${label}! +15 Affection XP`);
    window.setTimeout(() => setPetMood('happy'), 1800);
  };

  const last14Days = getLastNDaysKeys(14);
  const heatmapCells = useMemo(() => getLast84DaysHeatmap(heatmapMap), [heatmapMap]);
  const totalHeatmapActions = useMemo(
    () => heatmapCells.reduce((sum, c) => sum + c.count, 0),
    [heatmapCells],
  );

  const handleExportJsonBackup = () => {
    const json = createSunbeamBackupJson({
      sunDrops: companion.sunDrops,
      starShards: studio.starShards,
      companion,
      studio,
      studyGoals,
      studyItems,
      savedSongs,
      room: savedRoom,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sunbeam-backup-${getDateKey()}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupStatusMsg('Portable .json backup exported cleanly (no auth or supporter flags).');
    playSfx('chime');
  };

  const handleBackupFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setBackupStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      const diff = computeBackupDiffSummary(
        {
          sunDrops: companion.sunDrops,
          starShards: studio.starShards,
          studio,
          studyGoals,
          studyItems,
          savedSongs,
        },
        parsed,
      );
      setPendingImport(parsed);
      setImportDiff(diff);
    } catch (err) {
      setPendingImport(null);
      setImportDiff(null);
      setImportError(err instanceof Error ? err.message : 'Could not read backup file.');
    }
  };

  const handleConfirmImportMerge = async () => {
    if (!pendingImport || !onImportBackupMerge) return;
    setImportingBackup(true);
    setImportError(null);
    try {
      await onImportBackupMerge(pendingImport);
      setPendingImport(null);
      setImportDiff(null);
      setBackupStatusMsg('Backup merged cleanly into your Sunbeam space!');
      playSfx('stage_clear');
      triggerPastelConfetti();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Unable to merge backup.');
    } finally {
      setImportingBackup(false);
    }
  };
  const filteredBookmarks = bookmarks.filter((b) =>
    bookmarkFilter === 'all' ? true : b.kind === bookmarkFilter,
  );
  const savedBottles = bookmarks.filter((b) => b.kind === 'bottle');
  const completedSongIds = playgroundProgress?.completedSongIds ?? [];
  const completedSongs = LANGUAGE_SONGS.filter((s) => completedSongIds.includes(s.id));
  const personalReferralUrl = user
    ? buildSunbeamShareUrl(`/?ref=${user.uid}`)
    : buildSunbeamShareUrl('/?ref=preview');
  const isCrystalKeeper = referrals.length >= 1;
  const totalGrowthXp = pondXp + Math.max(0, studio.bondingDays - 1) * 15;
  const petGrowthMeta = getPetGrowthStage(totalGrowthXp);
  const petGrowthStage = petGrowthMeta.stage;
  const stageBadgeLabel =
    petGrowthStage === 'adult'
      ? 'Full-Grown Guardian ✨'
      : petGrowthStage === 'juvenile'
        ? 'Juvenile Explorer 🌱'
        : 'Baby Sprout 🐣';
  const activePondQuest = POND_QUEST_DEFS[pondQuestIdx % POND_QUEST_DEFS.length];
  const currentSpeciesMeta =
    SANCTUARY_SPECIES_LIST.find((s) => s.id === studio.species) ?? SANCTUARY_SPECIES_LIST[0];
  const bondingDays = Math.max(1, studio.bondingDays);
  const evolutionPercent = Math.min(100, Math.round((bondingDays / 30) * 100));

  // Display pet reflects temporary 5-second preview when active
  const displayPet = useMemo(
    () => ({
      species: previewCosmetic?.patch.species ?? studio.species,
      primaryColor: previewCosmetic?.patch.primaryColor ?? studio.primaryColor,
      secondaryColor: previewCosmetic?.patch.secondaryColor ?? studio.secondaryColor,
      pattern: previewCosmetic?.patch.pattern ?? studio.pattern,
      accessory: previewCosmetic?.patch.accessory ?? studio.accessory,
      beakGradient: previewCosmetic?.patch.beakGradient ?? studio.beakGradient,
    }),
    [previewCosmetic, studio],
  );

  // Unlock ownership helpers (preserving starter items + migrated items)
  const isSpeciesUnlocked = (id: SanctuarySpecies) =>
    id === 'flamingo' || id === studio.species || studio.unlockedSpecies.includes(id);

  const isHexUnlocked = (hex: string) => {
    const low = hex.toLowerCase();
    return (
      STARTER_COLOR_HEXES.some((s) => s.toLowerCase() === low) ||
      studio.primaryColor.toLowerCase() === low ||
      studio.secondaryColor.toLowerCase() === low ||
      studio.unlockedPalettes.some((p) => p.toLowerCase() === low)
    );
  };

  const isCosmicUnlocked = (id: string, primaryHex: string) =>
    studio.unlockedCosmicColors.includes(id) || isHexUnlocked(primaryHex);

  const isPatternUnlocked = (id: SanctuaryPattern) =>
    id === 'solid' || id === studio.pattern || studio.unlockedPatterns.includes(id);

  const isAccessoryUnlocked = (id: SanctuaryAccessory) =>
    id === 'none' ||
    id === 'flower_crown' ||
    id === studio.accessory ||
    studio.unlockedAccessories.includes(id);

  const isBeakUnlocked = (id: SanctuaryBeakGradient) =>
    id === 'sunset_classic' ||
    id === studio.beakGradient ||
    studio.unlockedBeakGradients.includes(id);

  const handleUnlockCosmeticItem = async (payload: {
    category: CosmeticUnlockCategory;
    itemId: string;
    label: string;
    sunDropsCost: number;
    starShardsCost: number;
    equipPatch?: PreviewCosmeticState['patch'];
  }) => {
    if (companion.sunDrops < payload.sunDropsCost || studio.starShards < payload.starShardsCost) {
      playSfx('combo_break');
      setShopNotice(
        `Need ${payload.sunDropsCost} Sun Drops & ${payload.starShardsCost} Star Shards for ${payload.label}.`,
      );
      return;
    }
    setUnlockingId(`${payload.category}:${payload.itemId}`);
    setShopNotice(null);
    try {
      await onUnlockCosmetic?.({
        category: payload.category,
        itemId: payload.itemId,
        sunDropsCost: payload.sunDropsCost,
        starShardsCost: payload.starShardsCost,
        equipPatch: payload.equipPatch,
      });
      setPreviewCosmetic(null);
      playSfx('purchase_unlock');
      triggerPastelConfetti();
      triggerPetReaction('perk', `Woohoo! Unlocked ${payload.label}!`, 3200);
      setShopNotice(`Unlocked & equipped ${payload.label}! ✨`);
    } finally {
      setUnlockingId(null);
    }
  };

  const handleSavePetName = (e: FormEvent) => {
    e.preventDefault();
    const clean = petNameDraft.trim();
    if (!clean) {
      setPetNameError('Enter a cozy name for your companion.');
      return;
    }
    if (containsInappropriateLanguage(clean)) {
      setPetNameError('Please keep pet names gentle and friendly.');
      return;
    }
    setPetNameError(null);
    onSaveStudioCustomization({ petName: clean.slice(0, 30) });
    setEditingPetName(false);
  };

  // Clicking empty water/grass spooks & scatters nearby targets + breaks combo
  const handlePondBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const clickY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    setSpookRipple({ x: clickX, y: clickY, id: Date.now() });
    window.setTimeout(() => setSpookRipple(null), 550);

    playSfx('combo_break');
    comboExpiresAtRef.current = 0;
    setPondCombo(0);
    setPondComboRatio(0);

    setPondTargets((prev) =>
      prev.map((t) => {
        const dx = t.x - clickX;
        const dy = t.y - clickY;
        const dist = Math.max(4, Math.hypot(dx, dy));
        if (dist > 45) return t;
        const burst = 44;
        return {
          ...t,
          vx: (dx / dist) * burst,
          vy: (dy / dist) * burst,
        };
      }),
    );

    triggerPetReaction('droop', `Splash! Empty tap spooked the pond—combo reset!`);
    setPondFeedback(`Missed target! Nearby critters scattered & combo broke.`);
  };

  const handleTapPondTarget = (target: PondTarget, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setPondPetPos({ x: target.x, y: target.y });

    // Relocate tapped item with fresh velocity vector
    setPondTargets((prev) =>
      prev.map((item) => {
        if (item.id !== target.id) return item;
        const nx = 14 + Math.round(Math.random() * 72);
        const ny =
          item.kind === 'koi' || item.kind === 'decoy'
            ? 56 + Math.round(Math.random() * 26)
            : 16 + Math.round(Math.random() * 22);
        const angle = Math.random() * Math.PI * 2;
        const spd = item.kind === 'koi' ? 14 : item.kind === 'butterfly' ? 16 : 9;
        return { ...item, x: nx, y: ny, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd };
      }),
    );

    if (target.kind === 'decoy') {
      playSfx('combo_break');
      comboExpiresAtRef.current = 0;
      setPondCombo(0);
      setPondComboRatio(0);
      triggerPetReaction('droop', `Tricked by a bubble decoy! Combo broken.`);
      setPondFeedback(`Fake ripple decoy! Watch for real fish/berries—combo reset.`);
      return;
    }

    const nextCombo = pondCombo + 1;
    setPondCombo(nextCombo);
    setPondMaxCombo((prev) => Math.max(prev, nextCombo));
    comboExpiresAtRef.current = Date.now() + POND_COMBO_DECAY_MS;
    setPondComboRatio(1);

    playSfx(target.kind === 'koi' ? 'splash' : 'combo_up', nextCombo);
    const pose: AnimalReactionPose =
      target.kind === 'koi'
        ? 'splash'
        : studio.species === 'toucan' || studio.species === 'flamingo'
          ? 'beak_snap'
          : 'hop';

    const gainedXp = 6 + Math.min(8, nextCombo * 2);
    setPondXp((xp) => xp + gainedXp);

    if (target.kind === activePondQuest.id) {
      const nextCount = pondQuestProgress + 1;
      if (nextCount >= activePondQuest.targetCount) {
        triggerPastelConfetti(rect.left + rect.width / 2, rect.top);
        playSfx('stage_clear');
        const bonusXp = activePondQuest.rewardXp;
        const shardEarned = nextCombo >= 4 ? 1 : 0;
        setPondXp((xp) => xp + bonusXp);
        onPondQuestReward?.(bonusXp, activePondQuest.rewardDrops, shardEarned);
        triggerPetReaction(
          'perk',
          shardEarned > 0
            ? `${nextCombo}x Combo Quest Clear! +1 Star Shard! 🌟`
            : `Quest Clear! +${activePondQuest.rewardDrops} Sun Drops!`,
          3200,
        );
        setPondFeedback(
          `Quest Complete (${nextCombo}x combo)! +${bonusXp} Pond XP, +${activePondQuest.rewardDrops} Drops${
            shardEarned > 0 ? ' & +1 Star Shard 🌟' : ''
          }!`,
        );
        setPondQuestProgress(0);
        setPondQuestIdx((i) => (i + 1) % POND_QUEST_DEFS.length);
      } else {
        setPondQuestProgress(nextCount);
        triggerPetReaction(pose, `${nextCombo}x Combo! Nice catch!`);
        setPondFeedback(
          `${studio.petName} caught ${target.kind} (${nextCount}/${activePondQuest.targetCount}) · ${nextCombo}x Combo · +${gainedXp} XP`,
        );
      }
    } else {
      triggerPetReaction(pose, `${nextCombo}x Combo!`);
      setPondFeedback(
        `${studio.petName} tagged ${target.kind} (${nextCombo}x combo)! Focus on ${activePondQuest.id}s for quest clear.`,
      );
    }
  };

  const ritualsToday = studio.ritualDateKey === dateKey ? studio.completedRitualsToday : [];
  const questsCompletedToday =
    companion.questDateKey === dateKey ? companion.completedQuests : [];

  const handleToggleSaved = async (
    bm: UserBookmark,
    action: 'like' | 'bookmark',
  ) => {
    if (!user) return;
    const catalogItem: CuratedRewardItem = REWARD_CATALOG.find((c) => c.id === bm.itemId) ?? {
      id: bm.itemId,
      kind: bm.kind,
      title: bm.title,
      subtitle: bm.kind,
    };
    await toggleRewardBookmark(user.uid, catalogItem, action, bm);
  };

  return (
    <section
      id="my-space"
      className="border-t border-[#E5DDD0] bg-[#FAF7F2] py-12 lg:py-16 pb-24"
    >
      <div className="max-w-6xl mx-auto px-6 space-y-6">
        {/* Warm Guest Preview Banner with 1-Click Save */}
        {!user && (
          <div className="rounded-2xl border border-[#C6D8C8] bg-gradient-to-r from-[#E3ECE4]/90 via-[#FFFDF9] to-[#F7E8E2]/80 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#3A543D] mb-1">
                Interactive Cozy Home · Guest Preview Mode
              </p>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#2D2622]">
                Explore your living room, {studio.petName}, study desk &amp; saved library freely
              </h2>
              <p className="text-xs sm:text-sm text-[#6B5E55] mt-1">
                Sign in anytime with one click to sync your room, custom pet, bookmarks, songs, and
                Crystal Garden across every device.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{signingIn ? 'Signing in...' : 'Sign in with Google to Save Forever'}</span>
            </button>
          </div>
        )}

        {/* Unified Personal Header & Live Progress Summary */}
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <div>
              <p className="text-xs font-medium text-[#3A543D] mb-1.5">
                My Cozy Home · {studio.petName}’s Sanctuary · {stageBadgeLabel}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] mb-1.5">
                {user
                  ? `Welcome home, ${profile?.displayName ?? user?.displayName ?? 'Cozy Guest'}`
                  : `Cozy Home of ${profile?.displayName ?? 'Cozy Guest'}`}
              </h2>
              <p className="text-sm text-[#6B5E55] leading-relaxed max-w-xl">
                {profile?.bio ||
                  `Your custom ${studio.species} ${studio.petName} is relaxing on the rug beside your desk, books, and radio crate.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenShareCard(
                    `${profile?.streakCount ?? 1}-day streak · Caring for ${studio.petName} in Sunbeam`,
                  )
                }
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Share My Card</span>
              </button>
              {user && profile && (
                <button
                  type="button"
                  onClick={() => setEditing((prev) => !prev)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{editing ? 'Cancel' : 'Edit profile'}</span>
                </button>
              )}
            </div>
          </div>

          {editing && user && (
            <form
              onSubmit={handleSaveProfile}
              className="mt-6 pt-6 border-t border-[#EAE2D7] grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-medium text-[#6B5E55] mb-1.5"
                >
                  Display name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  minLength={1}
                  maxLength={50}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-4 py-2.5 text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-bio"
                  className="block text-xs font-medium text-[#6B5E55] mb-1.5"
                >
                  Cozy bio
                </label>
                <input
                  id="profile-bio"
                  type="text"
                  maxLength={160}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-4 py-2.5 text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-medium transition-colors cursor-pointer"
                >
                  {savingProfile ? 'Saving...' : 'Save profile'}
                </button>
              </div>
            </form>
          )}

          {/* 4-column Progress KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-6 border-t border-[#EAE2D7]">
            <div>
              <p className="text-xs text-[#6B5E55] mb-1">Current streak</p>
              <p className="font-display text-2xl font-semibold text-[#2D2622] tabular-nums inline-flex items-center gap-1.5">
                <Flame className="w-5 h-5 text-[#AC5338]" aria-hidden="true" />
                <span>{profile?.streakCount ?? 1} days</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B5E55] mb-1">Sun Drops &amp; Star Shards</p>
              <p className="font-display text-xl sm:text-2xl font-semibold text-[#3A543D] tabular-nums inline-flex flex-wrap items-center gap-1.5">
                <Sun className="w-5 h-5 text-[#C2862B]" aria-hidden="true" />
                <span>{companion.sunDrops} drops</span>
                <span className="text-[#AC5338] inline-flex items-center gap-1">
                  · <Star className="w-4 h-4 fill-[#F4C458] text-[#D8962E]" aria-hidden="true" />{' '}
                  {studio.starShards} shards
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B5E55] mb-1">Sanctuary Bond</p>
              <p className="font-display text-2xl font-semibold text-[#AC5338] tabular-nums">
                {studio.bondingDays} {studio.bondingDays === 1 ? 'day' : 'days'} with {studio.petName}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B5E55] mb-1">Saved Library</p>
              <p className="font-display text-2xl font-semibold text-[#2D2622] tabular-nums">
                {savedSongs.length} songs · {savedJukebox.length} vinyls
              </p>
            </div>
          </div>

          <div className="mt-5 pt-5 border-t border-[#EAE2D7]">
            <DailyThreeStepStreak
              externalStreakCount={profile?.streakCount ?? 0}
              externalLastCheckInDate={profile?.lastCheckInDate}
              onJumpToStep={(step: DailyStreakStepId) => {
                if (step === 'challenge') {
                  onJumpToSection('today');
                } else if (step === 'sprint') {
                  setSubTab('study');
                } else {
                  setSubTab('living');
                }
              }}
              onOpenShareCard={onOpenShareCard}
            />
          </div>

          {profile && (
            <div className="mt-5 pt-5 border-t border-[#EAE2D7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#6B5E55]">Last 14 days</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {last14Days.map((dayKey) => {
                  const active = profile.recentCheckInDates.includes(dayKey);
                  return (
                    <div
                      key={dayKey}
                      title={`${dayKey}${active ? ' · Active' : ''}`}
                      className={`w-6 h-6 rounded-md flex items-center justify-center border ${
                        active
                          ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                          : 'bg-[#FAF7F2] border-[#EAE2D7] text-transparent'
                      }`}
                    >
                      <Check className="w-3 h-3" aria-hidden="true" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 12-Week Activity Heatmap + Portable JSON Backup */}
          <div className="mt-5 pt-5 border-t border-[#EAE2D7] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#3A543D]">
                  12-Week Warmth Heatmap ({totalHeatmapActions} cozy actions)
                </p>
                <p className="text-[11px] text-[#6B5E55]">
                  Pet care, games, songs, sprints &amp; daily quests
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBackupOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                <span>{backupOpen ? 'Close Backup (.json)' : 'Backup & Merge Import (.json)'}</span>
              </button>
            </div>

            <div className="overflow-x-auto pb-1">
              <div
                className="grid grid-flow-col grid-rows-7 gap-1 w-max"
                aria-label="12-week Sunbeam activity heatmap"
              >
                {heatmapCells.map((cell) => {
                  const tone =
                    cell.level === 0
                      ? 'bg-[#FAF7F2] border-[#EAE2D7]'
                      : cell.level === 1
                        ? 'bg-[#E3ECE4] border-[#C6D8C8]'
                        : cell.level === 2
                          ? 'bg-[#A7C3AA] border-[#7D9B82]'
                          : cell.level === 3
                            ? 'bg-[#5F8264] border-[#3A543D]'
                            : 'bg-[#3A543D] border-[#263829]';
                  return (
                    <div
                      key={cell.dateKey}
                      title={`${cell.dateKey}: ${cell.count} cozy ${cell.count === 1 ? 'action' : 'actions'}`}
                      className={`w-3.5 h-3.5 rounded-[3px] border ${tone}`}
                    />
                  );
                })}
              </div>
            </div>

            {backupOpen && (
              <div className="rounded-xl bg-[#FAF7F2] border border-[#DFD5C6] p-4 space-y-3 animate-gentle-appear">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#2D2622]">
                      Portable JSON Backup &amp; Merge Import
                    </p>
                    <p className="text-[11px] text-[#6B5E55]">
                      Save or merge pet state, Sun Drops, Star Shards, study notes, goals, saved songs, room layout &amp; heatmap.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportJsonBackup}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Export .json</span>
                    </button>
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                      <span>Choose .json to Merge</span>
                      <input
                        ref={backupInputRef}
                        type="file"
                        accept=".json,application/json"
                        onChange={(e) => void handleBackupFileSelect(e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {importError && (
                  <p className="text-xs font-medium text-[#AC5338]">{importError}</p>
                )}
                {backupStatusMsg && (
                  <p className="text-xs font-medium text-[#3A543D]">{backupStatusMsg}</p>
                )}

                {pendingImport && importDiff && (
                  <div className="rounded-xl bg-[#FFFDF9] border border-[#C6D8C8] p-3.5 space-y-2.5">
                    <p className="text-xs font-semibold text-[#3A543D]">
                      Merge Preview (from {pendingImport.exportedAt.slice(0, 10)})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#2D2622]">
                      <div className="rounded-lg bg-[#FAF7F2] px-2.5 py-1.5">
                        +{importDiff.newSpeciesCount} species · +{importDiff.newPalettesCount} colors
                      </div>
                      <div className="rounded-lg bg-[#FAF7F2] px-2.5 py-1.5">
                        +{importDiff.sunDropsDelta} Drops · +{importDiff.starShardsDelta} Shards
                      </div>
                      <div className="rounded-lg bg-[#FAF7F2] px-2.5 py-1.5">
                        +{importDiff.newSongsCount} songs · +{importDiff.newStudyItemsCount} notes
                      </div>
                      <div className="rounded-lg bg-[#FAF7F2] px-2.5 py-1.5">
                        {importDiff.heatmapDaysImported} heatmap days · {importDiff.roomItemsImported} room items
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPendingImport(null);
                          setImportDiff(null);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#DFD5C6] text-xs font-medium text-[#6B5E55] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={importingBackup}
                        onClick={() => void handleConfirmImportMerge()}
                        className="px-4 py-1.5 rounded-lg bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                      >
                        {importingBackup ? 'Merging...' : 'Confirm Safe Merge'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4 Clean Sub-Tabs inside My Space */}
          <div
            className="mt-6 pt-5 border-t border-[#EAE2D7] grid grid-cols-2 lg:grid-cols-4 gap-2"
            role="tablist"
            aria-label="My Space rooms"
          >
            {(
              [
                { id: 'living', label: 'My Living Room & Pet', icon: Home },
                { id: 'study', label: 'My Study Desk & Goals', icon: BookOpen },
                { id: 'library', label: 'My Library & Jukebox', icon: Library },
                { id: 'crystals', label: 'My Crystal Garden', icon: Gem },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubTab(item.id)}
                  className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9] shadow-xs'
                      : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SUB-TAB 1: MY LIVING ROOM & PET */}
        {subTab === 'living' && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
                <div>
                  <p className="text-xs font-medium text-[#AC5338] mb-1">
                    Unified Cozy Room &amp; Custom Companion · {activeRoomWeather} outside
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622]">
                    {studio.petName} is hanging out inside your decorated room
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {shareRoomUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (navigator.clipboard) {
                            await navigator.clipboard.writeText(shareRoomUrl);
                          }
                          setCopiedRoomToast(true);
                          window.setTimeout(() => setCopiedRoomToast(false), 3000);
                        } catch {
                          // Clipboard optional
                        }
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D9A797] bg-[#F7E8E2] hover:bg-[#F0D9D0] text-[#AC5338] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {copiedRoomToast ? 'Room Link Copied!' : 'Invite Friend to My Room'}
                      </span>
                    </button>
                  )}
                  {onPreviewMyRoom && (
                    <button
                      type="button"
                      onClick={onPreviewMyRoom}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <DoorOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open Guestbook</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-6 items-start">
                {/* Interactive Room Canvas + Roaming Custom Animal */}
                <div>
                  <div
                    className="relative rounded-2xl overflow-hidden border border-[#DFD5C6] bg-[#FAF7F2] touch-pan-y select-none"
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const centerX = rect.left + rect.width * (petRoomPos.x / 100);
                      const centerY = rect.top + rect.height * (1 - (petRoomPos.y + 14) / 100);
                      const nx = ((e.clientX - centerX) / (rect.width * 0.4)) * 2.1 * petFacing;
                      const ny = ((e.clientY - centerY) / (rect.height * 0.4)) * 1.5;
                      setEyeLookOffset({ x: nx, y: ny });

                      const pt = getRoomCanvasPoint(e.clientX, e.clientY);
                      if (pt) {
                        const hit = hitTestInteractiveRoomProp(pt.cx, pt.cy, activeRoomItems);
                        const nextKind = hit?.kind ?? null;
                        if (nextKind !== hoveredRoomPropRef.current) {
                          setHoveredRoomProp(nextKind);
                        }
                      }
                    }}
                    onPointerLeave={() => {
                      setEyeLookOffset({ x: 0, y: 0 });
                      setHoveredRoomProp(null);
                    }}
                  >
                    <canvas
                      ref={roomCanvasRef}
                      width={COZY_ROOM_W}
                      height={COZY_ROOM_H}
                      onPointerDown={handleRoomCanvasPointerDown}
                      onPointerUp={handleRoomCanvasPointerUp}
                      onPointerCancel={() => {
                        roomPointerDownRef.current = null;
                      }}
                      onClick={handleRoomCanvasClick}
                      title={
                        hoveredRoomProp === 'window'
                          ? 'Click window to switch sky & rain'
                          : hoveredRoomProp === 'lamp'
                            ? 'Click desk lamp to toggle glow'
                            : hoveredRoomProp === 'vinyl'
                              ? 'Click gramophone for floating notes'
                              : hoveredRoomProp === 'mug'
                                ? 'Click kettle & mug for fresh steam'
                                : undefined
                      }
                      className={`w-full h-auto block touch-pan-y select-none ${
                        hoveredRoomProp ? 'cursor-pointer' : ''
                      }`}
                    />

                    {/* Active 5s Cosmetic Preview Banner */}
                    {previewCosmetic && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        onPointerUp={(e) => e.stopPropagation()}
                        className="absolute top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#2D2622]/90 text-[#FFFDF9] text-xs shadow-md"
                      >
                        <span className="truncate font-medium">
                          Previewing <strong>{previewCosmetic.label}</strong> ({previewSecsLeft}s)
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewCosmetic(null)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFDF9]/15 hover:bg-[#FFFDF9]/25 text-[11px] font-semibold cursor-pointer shrink-0"
                        >
                          Revert
                        </button>
                      </div>
                    )}

                    {/* Living Roaming Companion Container */}
                    <div
                      style={{
                        left: `${petRoomPos.x}%`,
                        bottom: `${petRoomPos.y}%`,
                        transform: 'translateX(-50%)',
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onPointerUp={(e) => e.stopPropagation()}
                      onPointerEnter={handlePetHoverEnter}
                      onPointerLeave={() => setPetIsHovered(false)}
                      className="absolute z-20 w-[116px] sm:w-[144px]"
                    >
                      {/* Un-flipped Pet Personality Speech Bubble */}
                      {petSpeechBubble && (
                        <div className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 z-30 w-max max-w-[215px] px-3 py-1.5 rounded-2xl bg-[#FFFDF9]/95 border border-[#DFD5C6] shadow-md text-[11px] font-semibold text-[#2D2622] text-center animate-gentle-appear">
                          {petSpeechBubble}
                        </div>
                      )}

                      {/* Peaceful Zzz Indicator when settled to sleep */}
                      {petMood === 'sleeping' && (
                        <div
                          className="pointer-events-none absolute -top-5 right-1 z-25 flex items-center gap-0.5 text-xs font-bold text-[#5A6794] animate-bounce"
                          aria-hidden="true"
                        >
                          <span>Z</span>
                          <span className="text-[10px] opacity-80">z</span>
                          <span className="text-[9px] opacity-65">z</span>
                        </div>
                      )}

                      {/* Soft floor contact shadow directly beneath feet */}
                      <div
                        style={{
                          transform: `scale(${1 - petStepOffsetY * 0.03})`,
                        }}
                        className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 w-[66%] h-3 rounded-full bg-[#2D2622]/22 blur-[1.5px]"
                        aria-hidden="true"
                      />

                      <button
                        type="button"
                        onClick={handlePetCompanion}
                        aria-label={`Pet ${studio.petName}`}
                        style={{
                          transform: `translateY(${-petStepOffsetY}px)`,
                        }}
                        className="group relative w-full cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                      >
                        {hearts.map((h) => (
                          <span
                            key={h.id}
                            style={{ transform: `translateX(${h.xOffset}px)` }}
                            className="pointer-events-none absolute -top-4 left-1/2 animate-bounce text-[#AC5338]"
                          >
                            {h.glyph === 'note' ? (
                              <span className="font-serif text-base font-bold text-[#3A543D]" aria-hidden="true">
                                ♪
                              </span>
                            ) : (
                              <Heart className="w-5 h-5 fill-[#E58A9C]" aria-hidden="true" />
                            )}
                          </span>
                        ))}
                        <div
                          style={{
                            transform: `scaleX(${petFacing})`,
                          }}
                          className="transition-transform duration-200"
                        >
                          <ProceduralAnimalSvg
                            species={displayPet.species}
                            primaryColor={displayPet.primaryColor}
                            secondaryColor={displayPet.secondaryColor}
                            pattern={displayPet.pattern}
                            accessory={displayPet.accessory}
                            beakGradient={displayPet.beakGradient}
                            mood={petMood}
                            stage={petGrowthStage}
                            reactionPose={petReactionPose}
                            idleBreath
                            blinking={petBlinking}
                            lookOffset={eyeLookOffset}
                            supporterAura={Boolean(studio.supporterAuraEnabled)}
                            className="w-full h-auto drop-shadow-sm"
                          />
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5E55]">
                    <span>
                      Tap window, lamp, gramophone, mug, or {studio.petName} to interact
                    </span>
                    {(careFeedback || roomPropFeedback) && (
                      <span className="font-semibold text-[#3A543D] animate-gentle-appear">
                        {roomPropFeedback || careFeedback}
                      </span>
                    )}
                  </div>
                </div>

                {/* Tactile Care & Obvious Room / Weather Quick Switcher */}
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] p-4 space-y-3">
                    <p className="text-xs font-semibold text-[#3A543D]">
                      Care for {studio.petName} ({ritualsToday.length}/3 rituals today)
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      <button
                        type="button"
                        onClick={() => setBathModalOpen(true)}
                        className={`flex items-center justify-between gap-2 min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          ritualsToday.includes('wash')
                            ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                            : 'bg-[#FFFDF9] border-[#DFD5C6] hover:bg-[#F2ECE1] text-[#2D2622]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Bath className="w-4 h-4 text-[#5A8396]" aria-hidden="true" />
                          <span>Bubble Bath Mini-Game</span>
                        </span>
                        <span>{ritualsToday.includes('wash') ? 'Done today ✓' : '+2 Drops'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setGroomModalOpen(true)}
                        className={`flex items-center justify-between gap-2 min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          ritualsToday.includes('brush')
                            ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                            : 'bg-[#FFFDF9] border-[#DFD5C6] hover:bg-[#F2ECE1] text-[#2D2622]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Scissors className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                          <span>Grooming & Brushing</span>
                        </span>
                        <span>{ritualsToday.includes('brush') ? 'Done today ✓' : '+2 Drops'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLullabyModalOpen(true)}
                        className={`flex items-center justify-between gap-2 min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                          ritualsToday.includes('lullaby')
                            ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                            : 'bg-[#FFFDF9] border-[#DFD5C6] hover:bg-[#F2ECE1] text-[#2D2622]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Moon className="w-4 h-4 text-[#5A6794]" aria-hidden="true" />
                          <span>Bedtime Lullaby</span>
                        </span>
                        <span>{ritualsToday.includes('lullaby') ? 'Done today ✓' : '+2 Drops'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={(e) => handleQuickCare('feed', 'warm honey toast', e)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F7E8E2] text-xs font-medium text-[#2D2622] cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                        <span>Feed Treat</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleQuickCare('water', 'fresh chamomile', e)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#E3ECE4] text-xs font-medium text-[#2D2622] cursor-pointer"
                      >
                        <Droplets className="w-3.5 h-3.5 text-[#5A8396]" aria-hidden="true" />
                        <span>Pour Tea</span>
                      </button>
                    </div>
                  </div>

                  {/* Room Switcher + Weather Switcher right beside Decorate Room & Weather */}
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#2D2622]">
                        Room Style &amp; Outside Weather
                      </p>
                      <span className="text-[11px] font-medium text-[#3A543D]">Instant Switch</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {COZY_ROOM_THEMES.map((t) => {
                        const isActive = activeRoomTheme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              playSfx('chime');
                              onUpdateRoomAppearance?.(activeRoomWeather, t.id);
                            }}
                            title={t.subtitle}
                            className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold text-left cursor-pointer transition-colors ${
                              isActive
                                ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                                : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
                            }`}
                          >
                            <span className="block truncate">{t.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'sunny', label: 'Sunny', icon: Sun },
                          { id: 'rainy', label: 'Rainy', icon: CloudRain },
                          { id: 'snowy', label: 'Snowy', icon: Snowflake },
                        ] as const
                      ).map((w) => {
                        const WIcon = w.icon;
                        const active = activeRoomWeather === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              playSfx('chime');
                              onUpdateRoomAppearance?.(w.id, activeRoomTheme);
                            }}
                            className={`inline-flex items-center justify-center gap-1 min-h-[36px] px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                              active
                                ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                                : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55] hover:bg-[#F2ECE1]'
                            }`}
                          >
                            <WIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{w.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col gap-2 pt-1 border-t border-[#EAE2D7]">
                      <button
                        type="button"
                        onClick={() => onOpenPlaygroundTool('room')}
                        className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                      >
                        <Home className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Decorate Room &amp; Weather</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenFlamingoGame}
                        className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Catch the Flamingo (Milky Way)</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact Discovery Combos Shelf + Language Lyric & Study Kit Surface */}
              <div className="pt-5 border-t border-[#EAE2D7] grid grid-cols-1 lg:grid-cols-[1.35fr_0.65fr] gap-4">
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-[#AC5338]">
                        Discovery Shelf · {discoveredComboIds.length} / {DISCOVERY_COMBOS.length} discovered
                      </p>
                      <h4 className="font-display text-base font-semibold text-[#2D2622]">
                        Room + Weather + Companion + Radio Combos
                      </h4>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDiscoverCurrentBlend(false)}
                        className="px-3 py-1.5 rounded-lg bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
                      >
                        Blend Current
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAllDiscoveries((p) => !p)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[11px] font-medium text-[#2D2622] cursor-pointer"
                      >
                        {showAllDiscoveries ? 'Compact View' : `View All (${DISCOVERY_COMBOS.length})`}
                      </button>
                    </div>
                  </div>

                  {/* Active Recipe Slot Strip + Quick Radio Mood Switcher */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-1 rounded-md bg-[#FFFDF9] border border-[#E4DACE] font-medium text-[#2D2622]">
                      {COZY_ROOM_THEMES.find((t) => t.id === activeRoomTheme)?.label ?? activeRoomTheme}
                    </span>
                    <span className="text-[#8C7F75]">+</span>
                    <span className="px-2 py-1 rounded-md bg-[#FFFDF9] border border-[#E4DACE] font-medium text-[#2D2622] capitalize">
                      {activeRoomWeather}
                    </span>
                    <span className="text-[#8C7F75]">+</span>
                    <span className="px-2 py-1 rounded-md bg-[#FFFDF9] border border-[#E4DACE] font-medium text-[#2D2622]">
                      {currentSpeciesMeta.label}
                    </span>
                    <span className="text-[#8C7F75]">+</span>
                    <select
                      aria-label="Radio mood for discovery blend"
                      value={activeRadioMood.presetId}
                      onChange={(e) => {
                        const preset = WORLD_RADIO_PRESETS.find((p) => p.id === e.target.value);
                        if (preset) {
                          window.dispatchEvent(
                            new CustomEvent('sunbeam-open-radio', { detail: { presetId: preset.id } }),
                          );
                        }
                      }}
                      className="rounded-md border border-[#C6D8C8] bg-[#E3ECE4]/70 px-2 py-1 text-[11px] font-semibold text-[#3A543D] cursor-pointer"
                    >
                      {WORLD_RADIO_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.emoji} {p.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  {discoveryNotice && (
                    <div className="rounded-lg bg-[#E3ECE4]/80 border border-[#7D9B82] px-3 py-2 text-xs font-medium text-[#3A543D] space-y-1.5">
                      <p>{discoveryNotice}</p>
                      {discoveryMissFeedback && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {discoveryMissFeedback.hasRoomReq && (
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                discoveryMissFeedback.matchedRoom
                                  ? 'bg-[#3A543D] text-[#FFFDF9]'
                                  : 'bg-[#FFFDF9] border border-[#D9A797] text-[#AC5338]'
                              }`}
                            >
                              Room {discoveryMissFeedback.matchedRoom ? '✓' : '✗'}
                            </span>
                          )}
                          {discoveryMissFeedback.hasWeatherReq && (
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                discoveryMissFeedback.matchedWeather
                                  ? 'bg-[#3A543D] text-[#FFFDF9]'
                                  : 'bg-[#FFFDF9] border border-[#D9A797] text-[#AC5338]'
                              }`}
                            >
                              Weather {discoveryMissFeedback.matchedWeather ? '✓' : '✗'}
                            </span>
                          )}
                          {discoveryMissFeedback.hasSpeciesReq && (
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                discoveryMissFeedback.matchedSpecies
                                  ? 'bg-[#3A543D] text-[#FFFDF9]'
                                  : 'bg-[#FFFDF9] border border-[#D9A797] text-[#AC5338]'
                              }`}
                            >
                              Species {discoveryMissFeedback.matchedSpecies ? '✓' : '✗'}
                            </span>
                          )}
                          {discoveryMissFeedback.hasRadioReq && (
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                discoveryMissFeedback.matchedRadio
                                  ? 'bg-[#3A543D] text-[#FFFDF9]'
                                  : 'bg-[#FFFDF9] border border-[#D9A797] text-[#AC5338]'
                              }`}
                            >
                              Radio Mood {discoveryMissFeedback.matchedRadio ? '✓' : '✗'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3 Curated Silhouette Clues for Undiscovered Combos */}
                  {(() => {
                    const undiscovered = DISCOVERY_COMBOS.filter(
                      (c) => !discoveredComboIds.includes(c.id),
                    ).slice(0, 3);
                    if (undiscovered.length === 0) return null;
                    return (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold text-[#6B5E55]">
                          3 Silhouette Clues to Experiment Next
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          {undiscovered.map((combo, idx) => {
                            const clueSet = getSilhouetteClueForCombo(combo);
                            return (
                              <div
                                key={combo.id}
                                className="rounded-lg border border-dashed border-[#D2C6B4] bg-[#FFFDF9]/80 p-2.5 text-[11px] space-y-1"
                              >
                                <div className="flex items-center justify-between gap-1 font-semibold text-[#2D2622]">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span
                                      aria-hidden="true"
                                      className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#2D2622]/10 text-[#6B5E55] text-xs"
                                    >
                                      ?
                                    </span>
                                    <span>Silhouette #{idx + 1}</span>
                                  </span>
                                  <span className="text-[#AC5338] tabular-nums">
                                    +{combo.sunDropsBonus}💧
                                  </span>
                                </div>
                                <ul className="space-y-0.5 text-[10px] text-[#6B5E55] leading-snug">
                                  <li>· {clueSet.hintLines[0]}</li>
                                  <li>· {clueSet.hintLines[1]}</li>
                                  <li>· {clueSet.hintLines[2]}</li>
                                </ul>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Unlocked Collection Shelf (plus View All silhouettes) */}
                  {(showAllDiscoveries || discoveredComboIds.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[210px] overflow-y-auto pr-1">
                      {(showAllDiscoveries
                        ? DISCOVERY_COMBOS
                        : DISCOVERY_COMBOS.filter((c) => discoveredComboIds.includes(c.id))
                      ).map((combo) => {
                        const unlocked = discoveredComboIds.includes(combo.id);
                        const clueSet = unlocked ? null : getSilhouetteClueForCombo(combo);
                        return (
                          <div
                            key={combo.id}
                            className={`rounded-lg border p-2 text-[11px] ${
                              unlocked
                                ? 'bg-[#FFFDF9] border-[#7D9B82] text-[#2D2622]'
                                : 'bg-[#F2ECE1]/60 border-[#E4DACE] text-[#6B5E55]'
                            }`}
                          >
                            <p className="font-semibold truncate">
                              {unlocked
                                ? `${combo.emoji} ${combo.title}`
                                : `❓ Undiscovered Silhouette (+${combo.sunDropsBonus}💧)`}
                            </p>
                            <p className="text-[10px] text-[#6B5E55] truncate mt-0.5">
                              {unlocked ? combo.tagline : clueSet?.hintLines[0]}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Sample vs. Full Study & Lyric Kit Surface Inside My Space */}
                <StudyKitComparisonCard
                  variant="compact"
                  onInspectSample={(view = 'markdown') => {
                    setStudySampleTab(view);
                    setStudySampleOpen(true);
                  }}
                  onOpenFullKitCheckout={() => setKitCheckoutOpen(true)}
                />
              </div>
            </div>

            {/* CONSOLIDATED SANCTUARY STUDIO CUSTOMIZER & INTERACTIVE MMO KOI POND */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Left: Interactive Living Koi Pond & Garden Quests + Evolution Track */}
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#3A543D]">
                      Living Koi Pond &amp; Evolution · {stageBadgeLabel}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      {studio.petName}’s Koi Pond &amp; Garden
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {pondCombo > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#F7E8E2] border border-[#D9A797] text-xs font-bold text-[#AC5338] tabular-nums">
                        {pondCombo}x Combo
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-lg bg-[#E3ECE4] border border-[#C6D8C8] text-xs font-semibold text-[#3A543D] tabular-nums">
                      {totalGrowthXp} XP
                    </span>
                  </div>
                </div>

                {/* Active Pond Quest + Combo Decay Bar */}
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] px-3.5 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-[#AC5338]">
                        Active Quest · Reach 4x combo for +1 Star Shard 🌟
                      </p>
                      <p className="text-xs font-semibold text-[#2D2622]">{activePondQuest.label}</p>
                    </div>
                    <span className="text-xs font-semibold text-[#3A543D] tabular-nums shrink-0">
                      {pondQuestProgress}/{activePondQuest.targetCount}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#E9E1D4] overflow-hidden" aria-label="Combo timer">
                    <div
                      className="h-full bg-gradient-to-r from-[#E5AE58] to-[#AC5338] transition-[width] duration-75"
                      style={{ width: `${Math.round(pondComboRatio * 100)}%` }}
                    />
                  </div>
                </div>

                {/* Interactive Physics Pond & Garden Canvas */}
                <div
                  onClick={handlePondBackgroundClick}
                  className="relative h-[260px] rounded-2xl overflow-hidden border border-[#C6D8C8] bg-gradient-to-b from-[#E3F1E8] via-[#C6E2D5] to-[#7AB6BE] select-none cursor-crosshair"
                >
                  {/* Pond bank & lilypad decor */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[44%] bg-gradient-to-b from-[#DCEAD8] to-[#C8DFC6] border-b-4 border-[#B8CFB7]"
                    aria-hidden="true"
                  />
                  <div
                    className="pointer-events-none absolute left-[14%] bottom-[22%] w-12 h-6 rounded-full bg-[#689F73]/70 border border-[#3A543D]/40"
                    aria-hidden="true"
                  />
                  <div
                    className="pointer-events-none absolute right-[16%] bottom-[16%] w-14 h-7 rounded-full bg-[#689F73]/70 border border-[#3A543D]/40"
                    aria-hidden="true"
                  />

                  {/* Empty Water Spook Ripple */}
                  {spookRipple && (
                    <span
                      key={spookRipple.id}
                      style={{ left: `${spookRipple.x}%`, top: `${spookRipple.y}%` }}
                      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-2 border-[#FFFDF9]/85 animate-ping z-10"
                    />
                  )}

                  {/* Darting Koi, Star-Berries, Butterflies & Fake Decoy Ripples */}
                  {pondTargets.map((target) => (
                    <button
                      key={target.id}
                      type="button"
                      onClick={(e) => handleTapPondTarget(target, e)}
                      style={{ left: `${target.x}%`, top: `${target.y}%` }}
                      aria-label={
                        target.kind === 'decoy'
                          ? 'Bubble ripple decoy'
                          : `Catch moving ${target.kind}`
                      }
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center cursor-pointer z-10 transition-transform active:scale-90 ${
                        target.kind === 'decoy'
                          ? 'w-9 h-9 rounded-full border-2 border-dashed border-[#FFFDF9]/80 bg-[#A8DDE4]/45 text-xs text-[#2D2622]'
                          : 'w-10 h-10 rounded-full bg-[#FFFDF9]/90 hover:scale-110 border border-[#DFD5C6] shadow-xs text-lg'
                      }`}
                    >
                      {target.kind === 'koi'
                        ? '🐟'
                        : target.kind === 'berry'
                          ? '🫐'
                          : target.kind === 'butterfly'
                            ? '🦋'
                            : '🫧'}
                    </button>
                  ))}

                  {/* Moving Customized Pet in Pond Garden */}
                  <div
                    style={{ left: `${pondPetPos.x}%`, top: `${pondPetPos.y}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-[90px] transition-all duration-300 ease-out z-20"
                  >
                    <ProceduralAnimalSvg
                      species={displayPet.species}
                      primaryColor={displayPet.primaryColor}
                      secondaryColor={displayPet.secondaryColor}
                      pattern={displayPet.pattern}
                      accessory={displayPet.accessory}
                      beakGradient={displayPet.beakGradient}
                      mood={petMood}
                      stage={petGrowthStage}
                      reactionPose={petReactionPose}
                      supporterAura={Boolean(studio.supporterAuraEnabled)}
                      className="w-full h-auto drop-shadow"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5E55]">
                  <span>
                    {pondFeedback ||
                      `Avoid 🫧 decoy ripples & empty-water taps (they scatter fish & break combo)!`}
                  </span>
                  <span className="tabular-nums font-medium text-[#3A543D]">
                    Best Combo: {pondMaxCombo}x
                  </span>
                </div>

                {/* 30-Day Evolution Progress */}
                <div className="pt-3 border-t border-[#EAE2D7] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#2D2622]">
                      30-Day Habitat Evolution (Day {bondingDays}/30)
                    </span>
                    <span className="font-semibold text-[#3A543D] tabular-nums">
                      {evolutionPercent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#E9E1D4] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#7D9B82] via-[#E5B869] to-[#AC5338] transition-all duration-500"
                      style={{ width: `${evolutionPercent}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {SANCTUARY_EVOLUTION_MILESTONES.slice(0, 4).map((m) => {
                      const unlocked = bondingDays >= m.day;
                      return (
                        <div
                          key={m.day}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-1 ${
                            unlocked
                              ? 'bg-[#E3ECE4]/70 border-[#7D9B82] text-[#2D2622]'
                              : 'bg-[#FAF7F2] border-[#EAE2D7] text-[#6B5E55]'
                          }`}
                        >
                          <span className="truncate font-medium">{m.title}</span>
                          <span className="shrink-0 font-semibold">
                            {unlocked ? '✓' : `D${m.day}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Consolidated Earned Studio Customizer & Supporter Cosmetics */}
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Palette className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                      <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                        Studio Shop · {currentSpeciesMeta.label}
                      </h3>
                    </div>
                    <p className="text-[11px] text-[#6B5E55] mt-0.5">
                      Wallet: <strong className="text-[#3A543D]">{companion.sunDrops} Sun Drops</strong>{' '}
                      · <strong className="text-[#AC5338]">{studio.starShards} Star Shards</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPetNameDraft(studio.petName);
                      setEditingPetName((p) => !p);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] text-xs font-medium text-[#2D2622] cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>Rename {studio.petName}</span>
                  </button>
                </div>

                {shopNotice && (
                  <p className="rounded-xl bg-[#F7E8E2] border border-[#D9A797] px-3 py-2 text-xs font-medium text-[#2D2622]">
                    {shopNotice}
                  </p>
                )}

                {editingPetName && (
                  <form onSubmit={handleSavePetName} className="space-y-1.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={30}
                        value={petNameDraft}
                        onChange={(e) => setPetNameDraft(e.target.value)}
                        placeholder="Companion name..."
                        className="flex-1 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2D2622]"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                    {petNameError && <p className="text-xs text-[#AC5338]">{petNameError}</p>}
                  </form>
                )}

                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F2ECE1]" role="tablist">
                  {(
                    [
                      { id: 'species' as const, label: 'Species' },
                      { id: 'colors' as const, label: 'Coats & Cosmic' },
                      { id: 'style' as const, label: 'Style & Beaks' },
                    ]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={customizerTab === t.id}
                      onClick={() => setCustomizerTab(t.id)}
                      className={`py-2 text-xs font-medium rounded-lg cursor-pointer ${
                        customizerTab === t.id
                          ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                          : 'text-[#6B5E55]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* SPECIES TAB */}
                {customizerTab === 'species' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[320px] overflow-y-auto pr-1">
                    {SANCTUARY_SPECIES_LIST.map((sp) => {
                      const unlocked = isSpeciesUnlocked(sp.id);
                      const selected = studio.species === sp.id;
                      const affordable =
                        companion.sunDrops >= sp.sunDropsCost &&
                        studio.starShards >= sp.starShardsCost;
                      return (
                        <div
                          key={sp.id}
                          className={`p-2.5 rounded-xl border text-left transition-colors ${
                            selected
                              ? 'bg-[#E3ECE4] border-[#3A543D]'
                              : unlocked
                                ? 'bg-[#FAF7F2] border-[#E4DACE]'
                                : 'bg-[#FAF7F2]/80 border-[#EAE2D7]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="text-xs font-semibold text-[#2D2622]">{sp.label}</p>
                            {!unlocked ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#AC5338] tabular-nums">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                {sp.sunDropsCost}💧{sp.starShardsCost > 0 ? ` · ${sp.starShardsCost}⭐` : ''}
                              </span>
                            ) : selected ? (
                              <span className="text-[10px] font-semibold text-[#3A543D]">Equipped</span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-[#6B5E55] truncate mt-0.5">
                            {unlocked ? sp.tagline : sp.earnHint}
                          </p>
                          <div className="mt-2 flex items-center gap-1.5">
                            {unlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  playSfx('chime');
                                  onSaveStudioCustomization({ species: sp.id as SanctuarySpecies });
                                }}
                                className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  selected
                                    ? 'bg-[#3A543D] text-[#FFFDF9]'
                                    : 'bg-[#FFFDF9] border border-[#DFD5C6] hover:bg-[#F2ECE1] text-[#2D2622]'
                                }`}
                              >
                                {selected ? 'Active Pet' : 'Select'}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    startCosmeticPreview(sp.label, {
                                      species: sp.id,
                                      primaryColor: sp.defaultPrimary,
                                      secondaryColor: sp.defaultSecondary,
                                    })
                                  }
                                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[11px] font-medium text-[#2D2622] cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" aria-hidden="true" />
                                  <span>Preview (5s)</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={unlockingId === `species:${sp.id}`}
                                  onClick={() =>
                                    void handleUnlockCosmeticItem({
                                      category: 'species',
                                      itemId: sp.id,
                                      label: sp.label,
                                      sunDropsCost: sp.sunDropsCost,
                                      starShardsCost: sp.starShardsCost,
                                      equipPatch: {
                                        species: sp.id,
                                        primaryColor: sp.defaultPrimary,
                                        secondaryColor: sp.defaultSecondary,
                                      },
                                    })
                                  }
                                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                    affordable
                                      ? 'bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9]'
                                      : 'bg-[#EAE2D7] text-[#8C7F75]'
                                  }`}
                                >
                                  Unlock
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* COLORS & COSMIC TAB */}
                {customizerTab === 'colors' && (
                  <div className="space-y-3.5 max-h-[340px] overflow-y-auto pr-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setColorTarget('primary')}
                        className={`flex-1 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                          colorTarget === 'primary'
                            ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                            : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                        }`}
                      >
                        Primary Coat
                      </button>
                      <button
                        type="button"
                        onClick={() => setColorTarget('secondary')}
                        className={`flex-1 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                          colorTarget === 'secondary'
                            ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                            : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                        }`}
                      >
                        Secondary Accent
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {SANCTUARY_STANDARD_PALETTES.map((sw) => {
                        const unlocked = isHexUnlocked(sw.hex);
                        const activeHex =
                          colorTarget === 'primary' ? studio.primaryColor : studio.secondaryColor;
                        const active = activeHex.toLowerCase() === sw.hex.toLowerCase();
                        const affordable =
                          companion.sunDrops >= sw.sunDropsCost &&
                          studio.starShards >= sw.starShardsCost;
                        return (
                          <div
                            key={sw.hex}
                            className={`rounded-xl border p-2 ${
                              active ? 'border-[#2D2622] bg-[#E3ECE4]/50' : 'border-[#E4DACE] bg-[#FAF7F2]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <span
                                className="w-4 h-4 rounded-md border border-black/15 shrink-0"
                                style={{ backgroundColor: sw.hex }}
                              />
                              <span className="text-[11px] font-semibold text-[#2D2622] truncate">
                                {sw.name}
                              </span>
                            </div>
                            {unlocked ? (
                              <button
                                type="button"
                                onClick={() => {
                                  playSfx('chime');
                                  onSaveStudioCustomization(
                                    colorTarget === 'primary'
                                      ? { primaryColor: sw.hex }
                                      : { secondaryColor: sw.hex },
                                  );
                                }}
                                className={`w-full py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                                  active
                                    ? 'bg-[#3A543D] text-[#FFFDF9]'
                                    : 'bg-[#FFFDF9] border border-[#DFD5C6] text-[#2D2622]'
                                }`}
                              >
                                {active ? 'Equipped' : 'Apply Shade'}
                              </button>
                            ) : (
                              <div className="space-y-1">
                                <p className="text-[10px] text-[#6B5E55] truncate" title={sw.earnHint}>
                                  {sw.sunDropsCost}💧{sw.starShardsCost > 0 ? ` · ${sw.starShardsCost}⭐` : ''} · {sw.earnHint}
                                </p>
                                <div className="flex gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      startCosmeticPreview(
                                        sw.name,
                                        colorTarget === 'primary'
                                          ? { primaryColor: sw.hex }
                                          : { secondaryColor: sw.hex },
                                      )
                                    }
                                    className="px-1.5 py-1 rounded-md border border-[#DFD5C6] bg-[#FFFDF9] text-[10px] font-medium cursor-pointer"
                                    title="Preview 5s on pet"
                                  >
                                    5s
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUnlockCosmeticItem({
                                        category: 'palette',
                                        itemId: sw.hex,
                                        label: sw.name,
                                        sunDropsCost: sw.sunDropsCost,
                                        starShardsCost: sw.starShardsCost,
                                        equipPatch:
                                          colorTarget === 'primary'
                                            ? { primaryColor: sw.hex }
                                            : { secondaryColor: sw.hex },
                                      })
                                    }
                                    className={`flex-1 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                                      affordable
                                        ? 'bg-[#AC5338] text-[#FFFDF9]'
                                        : 'bg-[#EAE2D7] text-[#8C7F75]'
                                    }`}
                                  >
                                    Unlock
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-[#EAE2D7]">
                      <p className="text-xs font-semibold text-[#3A543D] mb-2">
                        Rare Cosmic Palettes (Expedition Win OR Earned Shop)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {COSMIC_RARE_PALETTES.map((c) => {
                          const unlocked = isCosmicUnlocked(c.id, c.primaryHex);
                          const affordable =
                            companion.sunDrops >= c.sunDropsCost &&
                            studio.starShards >= c.starShardsCost;
                          return (
                            <div
                              key={c.id}
                              className={`rounded-xl border p-2.5 ${
                                unlocked
                                  ? 'bg-[#FAF7F2] border-[#7D9B82]'
                                  : 'bg-[#FAF7F2]/80 border-[#EAE2D7]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D2622] truncate">
                                  <span
                                    className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                                    style={{ backgroundColor: c.primaryHex }}
                                  />
                                  <span className="truncate">{c.name}</span>
                                </span>
                                {!unlocked && (
                                  <span className="text-[10px] font-semibold text-[#AC5338] tabular-nums shrink-0">
                                    {c.sunDropsCost}💧·{c.starShardsCost}⭐
                                  </span>
                                )}
                              </div>
                              {!unlocked && (
                                <p className="text-[10px] text-[#6B5E55] mt-0.5 truncate">{c.earnHint}</p>
                              )}
                              <div className="mt-2 flex gap-1.5">
                                {unlocked ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playSfx('chime');
                                      onSaveStudioCustomization({
                                        primaryColor: c.primaryHex,
                                        secondaryColor: c.secondaryHex,
                                      });
                                    }}
                                    className="flex-1 py-1 rounded-lg bg-[#3A543D] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
                                  >
                                    Equip Cosmic
                                  </button>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        startCosmeticPreview(c.name, {
                                          primaryColor: c.primaryHex,
                                          secondaryColor: c.secondaryHex,
                                        })
                                      }
                                      className="px-2 py-1 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] text-[10px] font-medium cursor-pointer"
                                    >
                                      Preview (5s)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleUnlockCosmeticItem({
                                          category: 'cosmic_palette',
                                          itemId: c.id,
                                          label: c.name,
                                          sunDropsCost: c.sunDropsCost,
                                          starShardsCost: c.starShardsCost,
                                          equipPatch: {
                                            primaryColor: c.primaryHex,
                                            secondaryColor: c.secondaryHex,
                                          },
                                        })
                                      }
                                      className={`flex-1 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                                        affordable
                                          ? 'bg-[#AC5338] text-[#FFFDF9]'
                                          : 'bg-[#EAE2D7] text-[#8C7F75]'
                                      }`}
                                    >
                                      Unlock
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* STYLE, BEAKS & ACCESSORIES TAB */}
                {customizerTab === 'style' && (
                  <div className="space-y-3.5 max-h-[340px] overflow-y-auto pr-1">
                    <div>
                      <p className="text-xs font-semibold text-[#2D2622] mb-1.5">Coat Pattern</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {SANCTUARY_PATTERNS.map((pat) => {
                          const unlocked = isPatternUnlocked(pat.id);
                          const selected = studio.pattern === pat.id;
                          const affordable =
                            companion.sunDrops >= pat.sunDropsCost &&
                            studio.starShards >= pat.starShardsCost;
                          return (
                            <div
                              key={pat.id}
                              className={`rounded-xl border p-2 flex items-center justify-between gap-2 ${
                                selected ? 'bg-[#E3ECE4] border-[#3A543D]' : 'bg-[#FAF7F2] border-[#E4DACE]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#2D2622] truncate">{pat.label}</p>
                                {!unlocked && (
                                  <p className="text-[10px] text-[#6B5E55] truncate">
                                    {pat.sunDropsCost}💧{pat.starShardsCost > 0 ? ` · ${pat.starShardsCost}⭐` : ''} · {pat.earnHint}
                                  </p>
                                )}
                              </div>
                              {unlocked ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSfx('chime');
                                    onSaveStudioCustomization({ pattern: pat.id });
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 ${
                                    selected ? 'bg-[#3A543D] text-[#FFFDF9]' : 'bg-[#FFFDF9] border border-[#DFD5C6]'
                                  }`}
                                >
                                  {selected ? 'Active' : 'Use'}
                                </button>
                              ) : (
                                <div className="flex gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => startCosmeticPreview(pat.label, { pattern: pat.id })}
                                    className="px-1.5 py-1 rounded-md border border-[#DFD5C6] bg-[#FFFDF9] text-[10px] font-medium cursor-pointer"
                                  >
                                    5s
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUnlockCosmeticItem({
                                        category: 'pattern',
                                        itemId: pat.id,
                                        label: pat.label,
                                        sunDropsCost: pat.sunDropsCost,
                                        starShardsCost: pat.starShardsCost,
                                        equipPatch: { pattern: pat.id },
                                      })
                                    }
                                    className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                                      affordable ? 'bg-[#AC5338] text-[#FFFDF9]' : 'bg-[#EAE2D7] text-[#8C7F75]'
                                    }`}
                                  >
                                    Unlock
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-[#2D2622] mb-1.5">
                        Toucan &amp; Bird Beak Gradients
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {SANCTUARY_BEAK_GRADIENTS.map((bg) => {
                          const unlocked = isBeakUnlocked(bg.id);
                          const selected = studio.beakGradient === bg.id;
                          const affordable =
                            companion.sunDrops >= bg.sunDropsCost &&
                            studio.starShards >= bg.starShardsCost;
                          return (
                            <div
                              key={bg.id}
                              className={`rounded-xl border p-2 flex items-center justify-between gap-2 ${
                                selected ? 'bg-[#E3ECE4] border-[#3A543D]' : 'bg-[#FAF7F2] border-[#E4DACE]'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-5 h-5 rounded-md border border-black/15 shrink-0"
                                  style={{
                                    background: `linear-gradient(135deg, ${bg.stops[0]}, ${bg.stops[1]}, ${bg.stops[2]})`,
                                  }}
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#2D2622] truncate">{bg.label}</p>
                                  {!unlocked && (
                                    <p className="text-[10px] text-[#6B5E55] truncate">
                                      {bg.sunDropsCost}💧·{bg.starShardsCost}⭐
                                    </p>
                                  )}
                                </div>
                              </div>
                              {unlocked ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSfx('chime');
                                    onSaveStudioCustomization({ beakGradient: bg.id });
                                  }}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer shrink-0 ${
                                    selected ? 'bg-[#3A543D] text-[#FFFDF9]' : 'bg-[#FFFDF9] border border-[#DFD5C6]'
                                  }`}
                                >
                                  {selected ? 'Active' : 'Use'}
                                </button>
                              ) : (
                                <div className="flex gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      startCosmeticPreview(bg.label, { beakGradient: bg.id })
                                    }
                                    className="px-1.5 py-1 rounded-md border border-[#DFD5C6] bg-[#FFFDF9] text-[10px] font-medium cursor-pointer"
                                  >
                                    5s
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUnlockCosmeticItem({
                                        category: 'beak_gradient',
                                        itemId: bg.id,
                                        label: bg.label,
                                        sunDropsCost: bg.sunDropsCost,
                                        starShardsCost: bg.starShardsCost,
                                        equipPatch: { beakGradient: bg.id },
                                      })
                                    }
                                    className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                                      affordable ? 'bg-[#AC5338] text-[#FFFDF9]' : 'bg-[#EAE2D7] text-[#8C7F75]'
                                    }`}
                                  >
                                    Unlock
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-[#2D2622] mb-1.5">Accessories</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {SANCTUARY_ACCESSORIES.map((acc) => {
                          const unlocked = isAccessoryUnlocked(acc.id);
                          const selected = studio.accessory === acc.id;
                          const affordable =
                            companion.sunDrops >= acc.sunDropsCost &&
                            studio.starShards >= acc.starShardsCost;
                          return (
                            <div
                              key={acc.id}
                              className={`rounded-xl border p-2 flex items-center justify-between gap-2 ${
                                selected ? 'bg-[#F7E8E2] border-[#AC5338]' : 'bg-[#FAF7F2] border-[#E4DACE]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#2D2622] truncate">{acc.label}</p>
                                {!unlocked && (
                                  <p className="text-[10px] text-[#6B5E55] truncate">
                                    {acc.sunDropsCost}💧{acc.starShardsCost > 0 ? ` · ${acc.starShardsCost}⭐` : ''}
                                  </p>
                                )}
                              </div>
                              {unlocked ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSfx('chime');
                                    onSaveStudioCustomization({ accessory: acc.id });
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 ${
                                    selected ? 'bg-[#AC5338] text-[#FFFDF9]' : 'bg-[#FFFDF9] border border-[#DFD5C6]'
                                  }`}
                                >
                                  {selected ? 'Equipped' : 'Wear'}
                                </button>
                              ) : (
                                <div className="flex gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      startCosmeticPreview(acc.label, { accessory: acc.id })
                                    }
                                    className="px-1.5 py-1 rounded-md border border-[#DFD5C6] bg-[#FFFDF9] text-[10px] font-medium cursor-pointer"
                                  >
                                    5s
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUnlockCosmeticItem({
                                        category: 'accessory',
                                        itemId: acc.id,
                                        label: acc.label,
                                        sunDropsCost: acc.sunDropsCost,
                                        starShardsCost: acc.starShardsCost,
                                        equipPatch: { accessory: acc.id },
                                      })
                                    }
                                    className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                                      affordable ? 'bg-[#AC5338] text-[#FFFDF9]' : 'bg-[#EAE2D7] text-[#8C7F75]'
                                    }`}
                                  >
                                    Unlock
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Separate Honor-System Supporter Cosmetic Perk (Distinct from Gameplay Unlocks) */}
                <div className="pt-3 border-t border-[#EAE2D7] rounded-xl bg-gradient-to-r from-[#FFF7DF]/70 to-[#F7E8E2]/60 border p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#2D2622]">
                        {SUPPORTER_COSMETIC_PERK.label}
                      </p>
                      <p className="text-[11px] text-[#6B5E55]">
                        {SUPPORTER_COSMETIC_PERK.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !studio.supporterAuraEnabled;
                        playSfx(next ? 'purchase_unlock' : 'chime');
                        onSaveStudioCustomization({
                          supporterPerkUnlocked: true,
                          supporterAuraEnabled: next,
                        });
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        studio.supporterAuraEnabled
                          ? 'bg-[#D8962E] text-[#FFFDF9]'
                          : 'bg-[#FFFDF9] border border-[#DFD5C6] text-[#2D2622]'
                      }`}
                    >
                      {studio.supporterAuraEnabled ? 'Halo On ✓' : 'Toggle Honor Halo'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={SUPPORT_CONFIG.buyMeACoffeeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#DFD5C6] text-[11px] font-medium text-[#2D2622] hover:bg-[#FAF7F2]"
                    >
                      <Coffee className="w-3 h-3 text-[#AC5338]" aria-hidden="true" />
                      <span>Buy Me a Coffee</span>
                    </a>
                    <a
                      href={`${SUPPORT_CONFIG.paypalUrl}/5`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#DFD5C6] text-[11px] font-medium text-[#2D2622] hover:bg-[#FAF7F2]"
                    >
                      <Heart className="w-3 h-3 text-[#3A543D]" aria-hidden="true" />
                      <span>PayPal Tip</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom 2-Column Row inside Living Room: Daily Quests + Liked & Bookmarked */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <p className="text-xs font-medium text-[#3A543D] mb-0.5">Today’s Warmth</p>
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      Daily Sunbeam Quests ({questsCompletedToday.length}/{DAILY_QUESTS.length})
                    </h3>
                  </div>
                  <Sparkles className="w-5 h-5 text-[#AC5338]" aria-hidden="true" />
                </div>
                <div className="space-y-2.5">
                  {DAILY_QUESTS.map((quest) => {
                    const done = questsCompletedToday.includes(quest.id);
                    return (
                      <div
                        key={quest.id}
                        className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
                          done
                            ? 'bg-[#E3ECE4]/70 border-[#7D9B82]'
                            : 'bg-[#FAF7F2] border-[#EAE2D7]'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#2D2622]">{quest.title}</p>
                          <p className="text-xs text-[#6B5E55] tabular-nums">
                            +{quest.seedsReward} Seeds · +{quest.sunDropsReward} Drops
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            done ? 'text-[#3A543D]' : 'text-[#8C7F75]'
                          }`}
                        >
                          {done ? 'Done ✓' : 'Open Today'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      Liked &amp; bookmarked
                    </h3>
                    <p className="text-xs text-[#6B5E55] mt-0.5 tabular-nums">
                      {bookmarks.length} saved · {savedBottles.length} kindness bottles
                    </p>
                  </div>

                  <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F2ECE1]">
                    {(['all', 'video', 'recipe', 'quote', 'bottle'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setBookmarkFilter(tab)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-lg capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          bookmarkFilter === tab
                            ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                            : 'text-[#6B5E55] hover:text-[#2D2622]'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredBookmarks.length === 0 ? (
                  <div className="py-8 text-center rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] px-4">
                    <p className="text-sm text-[#6B5E55]">
                      {user
                        ? 'Like or bookmark any video, recipe, quote, or kindness bottle to keep it here.'
                        : 'Sign in with Google to save videos, recipes, quotes, and kindness bottles to your cozy shelf.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onJumpToSection('community')}
                      className="mt-3 text-xs font-semibold text-[#AC5338] hover:underline underline-offset-4 cursor-pointer"
                    >
                      Explore Kindness Bottles
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
                    {filteredBookmarks.map((bm) => (
                      <div
                        key={bm.itemId}
                        className="rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] p-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-[#6B5E55] capitalize mb-0.5">
                            {bm.kind}
                            {bm.liked ? ' · Liked' : ''}
                            {bm.bookmarked ? ' · Bookmarked' : ''}
                          </p>
                          {bm.kind === 'bottle' ? (
                            <p className="font-medium text-sm text-[#2D2622] break-words">
                              {bm.title}
                            </p>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenRewardItem(bm.kind as RewardKind, bm.itemId)}
                              className="font-semibold text-sm text-[#2D2622] hover:text-[#AC5338] truncate block text-left cursor-pointer"
                            >
                              {bm.title}
                            </button>
                          )}
                        </div>

                        {user && (
                          <div className="flex items-center gap-2 shrink-0">
                            {bm.kind !== 'bottle' && (
                              <button
                                type="button"
                                aria-label={bm.liked ? 'Unlike item' : 'Like item'}
                                onClick={() => void handleToggleSaved(bm, 'like')}
                                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                                  bm.liked
                                    ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                                    : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55]'
                                }`}
                              >
                                <Heart
                                  className={`w-3.5 h-3.5 ${bm.liked ? 'fill-current' : ''}`}
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={bm.bookmarked ? 'Remove bookmark' : 'Bookmark item'}
                              onClick={() => void handleToggleSaved(bm, 'bookmark')}
                              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                                bm.bookmarked
                                  ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                                  : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55]'
                              }`}
                            >
                              <Bookmark
                                className={`w-3.5 h-3.5 ${bm.bookmarked ? 'fill-current' : ''}`}
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Neighborhood Park Pet Playdates */}
            <NeighborhoodParkPlaydate
              user={user}
              ownerName={profile?.displayName ?? user?.displayName ?? 'Sunbeam Neighbor'}
              bioBadge={
                profile && profile.streakCount >= 3
                  ? `${profile.streakCount}-Day Streak Keeper`
                  : `${stageBadgeLabel}`
              }
              studio={studio}
              growthStage={petGrowthStage}
              onSignIn={onSignIn}
              onHighFiveReward={onParkHighFiveReward}
            />
          </div>
        )}

        {/* SUB-TAB 2: MY STUDY DESK & GOAL CLIPBOARD */}
        {subTab === 'study' && (
          <div className="space-y-6">
            {/* Study & Habit Desk Vignette + Adult Daily Energy & Hydration Planner */}
            <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
              {/* Animated Personal Study Desk & Goal Clipboard Companion Vignette */}
              <div className="rounded-2xl bg-gradient-to-r from-[#FAF3E6] via-[#FFFDF9] to-[#E3ECE4]/70 border border-[#DFD5C6] p-5 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-[0.85fr_1.15fr] gap-5 items-center">
                  <div className="relative rounded-2xl border border-[#DFD5C6] bg-gradient-to-b from-[#F5EBD8] to-[#DFC8A7] p-4 flex items-end justify-between overflow-hidden min-h-[156px]">
                    {/* Desk Lamp Glow */}
                    <div
                      className="pointer-events-none absolute -top-6 right-8 w-36 h-36 rounded-full bg-[#F4C458]/30 blur-xl"
                      aria-hidden="true"
                    />
                    {/* Pet companion keeping study company */}
                    <div className="relative z-10 w-[108px] shrink-0 transition-transform hover:scale-105">
                      <ProceduralAnimalSvg
                        species={displayPet.species}
                        primaryColor={displayPet.primaryColor}
                        secondaryColor={displayPet.secondaryColor}
                        pattern={displayPet.pattern}
                        accessory={displayPet.accessory}
                        beakGradient={displayPet.beakGradient}
                        mood="happy"
                        stage={petGrowthStage}
                        reactionPose={petReactionPose}
                        idleBreath
                        supporterAura={Boolean(studio.supporterAuraEnabled)}
                        className="w-full h-auto drop-shadow-sm"
                      />
                    </div>
                    {/* Cozy Oak Study Desk + Steaming Tea + Lamp */}
                    <div className="relative z-10 flex-1 pl-2 flex flex-col items-end justify-end">
                      <div className="w-full max-w-[180px] rounded-xl bg-[#B88B64] border-2 border-[#2D2622] px-3 py-2.5 shadow-sm">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#FFFDF9]">
                          <span>☕ Warm Tea</span>
                          <span>🛋️ Desk Lamp</span>
                        </div>
                        <div className="mt-1.5 h-2 rounded bg-[#8F6847]" />
                      </div>
                    </div>
                  </div>

                  {/* Pinned Goal Clipboard & Desk Status */}
                  <div className="rounded-xl bg-[#FFFDF9] border border-[#E4DACE] p-4 sm:p-5 space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#3A543D]">
                        Pinned Goal Clipboard · {studio.petName} is studying with you
                      </span>
                      <span className="text-[11px] font-medium text-[#AC5338] tabular-nums">
                        {studyGoals.checkIns.length} check-ins
                      </span>
                    </div>
                    <p className="font-display text-lg font-semibold text-[#2D2622] leading-snug">
                      “{studyGoals.mainGoal}”
                    </p>
                    <p className="text-xs text-[#6B5E55]">
                      Finish a real Pomodoro sprint below to earn Sun Drops, log progress automatically, and cheer on {studio.petName}!
                    </p>
                  </div>
                </div>
              </div>

              <StudyFuelEstimatorCard
                user={user}
                studio={studio}
                petGrowthStage={petGrowthStage}
                studyGoal={studyGoals.mainGoal}
                checkInsCount={studyGoals.checkIns.length}
              />
            </div>

            <StudyRoomSection
              embedded
              user={user}
              studio={studio}
              studyGoals={studyGoals}
              studyItems={studyItems}
              capsules={capsules}
              petGrowthStage={petGrowthStage}
              onSignIn={onSignIn}
              onSaveMainGoal={onSaveMainGoal}
              onLogCheckIn={onLogCheckIn}
              onAddStudyItem={onAddStudyItem}
              onToggleStudyItem={onToggleStudyItem}
              onDeleteStudyItem={onDeleteStudyItem}
              onCreateCapsule={onCreateCapsule}
              onOpenCapsule={onOpenCapsule}
              onDeleteCapsule={onDeleteCapsule}
              onOpenPlaygroundTool={onOpenPlaygroundTool}
              onOpenBreatheReset={onOpenBreatheReset}
              onAwardStudyXp={onAwardStudyXp}
            />
          </div>
        )}

        {/* SUB-TAB 3: MY SAVED LIBRARY & JUKEBOX */}
        {subTab === 'library' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Permanently Locked Language Songs */}
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <p className="text-xs font-medium text-[#3A543D] mb-0.5">Language Lab Locks</p>
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      Saved Songs &amp; Progress ({savedSongs.length})
                    </h3>
                  </div>
                  <Music className="w-5 h-5 text-[#AC5338]" aria-hidden="true" />
                </div>

                {savedSongs.length === 0 ? (
                  <div className="py-6 text-center rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] px-4">
                    <p className="text-sm text-[#6B5E55]">
                      Click “Save Song &amp; Progress Forever” inside Sing &amp; Learn Lab to keep any
                      curated or custom track locked here.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenPlaygroundTool('language')}
                      className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      <Music className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open Sing &amp; Learn Lab</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                    {savedSongs.map((song) => (
                      <div
                        key={song.songId}
                        className="rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-[#6B5E55] tabular-nums">
                            {song.language} · {song.masteredLineIds.length} lines mastered
                            {song.isCompleted ? ' · Complete ✓' : ''}
                          </p>
                          <p className="text-sm font-semibold text-[#2D2622] truncate">
                            {song.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onResumeSavedSong(song.songId)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-3 h-3" aria-hidden="true" />
                            <span>Resume</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${song.title}`}
                            onClick={() => void onDeleteSavedSong(song.songId)}
                            className="p-1.5 text-[#8C7F75] hover:text-[#AC5338] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Saved Retro Jukebox Vinyls */}
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <p className="text-xs font-medium text-[#AC5338] mb-0.5">
                      Old-School Vinyl Crate
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      My Jukebox Classics ({savedJukebox.length})
                    </h3>
                  </div>
                  <Disc3 className="w-5 h-5 text-[#AC5338]" aria-hidden="true" />
                </div>

                {savedJukebox.length === 0 ? (
                  <div className="py-6 text-center rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] px-4">
                    <p className="text-sm text-[#6B5E55]">
                      Spin classic records in GTA Retro Radio &amp; click “Save to My Jukebox ❤️” to
                      collect timeless songs here.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenPlaygroundTool('radio')}
                      className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AC5338] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      <Disc3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open Retro Radio</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                    {savedJukebox.map((vinyl) => (
                      <div
                        key={vinyl.trackId}
                        className="rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-[#6B5E55] tabular-nums">
                            {vinyl.artist} · {vinyl.year}
                          </p>
                          <p className="text-sm font-semibold text-[#2D2622] truncate">
                            {vinyl.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPlayJukeboxVinyl(vinyl.trackId)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap"
                          >
                            <Disc3 className="w-3 h-3" aria-hidden="true" />
                            <span>Spin</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${vinyl.title} from jukebox`}
                            onClick={() => void onRemoveJukeboxVinyl(vinyl.trackId)}
                            className="p-1.5 text-[#8C7F75] hover:text-[#AC5338] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Real-World Side Quests Summary */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <p className="text-xs font-medium text-[#AC5338] mb-0.5">Today’s Side Quests</p>
                  <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                    Unlocked Real-World Quests ({completedSideQuests.length}/3)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onOpenStudyRoom}
                  className="text-xs font-semibold text-[#3A543D] hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Open Study Room Timer
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {todaysSideQuests.map((q) => {
                  const done = completedSideQuests.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl border p-4 ${
                        done
                          ? 'bg-[#E3ECE4]/70 border-[#7D9B82]'
                          : 'bg-[#FAF7F2] border-[#EAE2D7]'
                      }`}
                    >
                      <p className="text-[11px] font-semibold text-[#6B5E55] mb-1">
                        {q.category} · {done ? 'Completed ✓' : 'Waiting Today'}
                      </p>
                      <p className="text-sm font-semibold text-[#2D2622]">{q.title}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Arcade Personal Bests & Real-World Benchmarks */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <p className="text-xs font-medium text-[#AC5338] mb-0.5">
                    Personal Records · +{DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Sun Drops 1x/Day on New PB
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                    Arcade Personal Bests &amp; Benchmarks
                  </h3>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-semibold shrink-0 ${
                    hasClaimedDailyHighScoreBonusToday(arcadePbs)
                      ? 'bg-[#E3ECE4] border-[#C6D8C8] text-[#3A543D]'
                      : 'bg-[#FBF2DC] border-[#E5C67E] text-[#7A5901]'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {hasClaimedDailyHighScoreBonusToday(arcadePbs)
                      ? `Daily PB Bonus Claimed (+${DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Drops)`
                      : `Beat any PB today (+${DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Drops)`}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ARCADE_PB_LIST.map((item) => {
                  const val = arcadePbs.bests[item.key];
                  const isRecordSet = val !== null;
                  return (
                    <div
                      key={item.key}
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-2 ${
                        isRecordSet
                          ? 'bg-[#E3ECE4]/55 border-[#C6D8C8]'
                          : 'bg-[#FAF7F2] border-[#EAE2D7]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#6B5E55]">
                          {item.lowerIsBetter ? 'Fastest Time' : 'Top Record'}
                        </p>
                        <p className="text-sm font-semibold text-[#2D2622] truncate">
                          {item.shortLabel}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold tabular-nums shrink-0 ${
                          isRecordSet ? 'text-[#3A543D]' : 'text-[#8C7F75]'
                        }`}
                      >
                        {formatArcadePbValue(item.key, val)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Illustrated Badges & Completed Language Songs */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <p className="text-xs font-medium text-[#3A543D] mb-1">Keepsake Emblems</p>
                  <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                    Badges &amp; Completed Language Songs
                  </h3>
                </div>
                <span className="text-xs text-[#6B5E55] tabular-nums">
                  {companion.unlockedBadges.length} of {SUNBEAM_BADGES.length} badges earned
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                {SUNBEAM_BADGES.map((badge) => {
                  const unlocked = companion.unlockedBadges.includes(badge.id);
                  return (
                    <div
                      key={badge.id}
                      className={`rounded-xl border p-4 transition-colors ${
                        unlocked
                          ? 'bg-[#E3ECE4]/70 border-[#7D9B82]'
                          : 'bg-[#FAF7F2]/80 border-[#EAE2D7] opacity-70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <Award
                          className={`w-5 h-5 ${unlocked ? 'text-[#AC5338]' : 'text-[#9A8E84]'}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-medium text-[#6B5E55]">
                          {unlocked ? 'Unlocked' : 'Locked'}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#2D2622] mb-0.5">{badge.title}</p>
                      <p className="text-xs text-[#6B5E55] leading-snug">{badge.description}</p>
                    </div>
                  );
                })}
              </div>

              {completedSongs.length > 0 && (
                <div className="pt-4 border-t border-[#EAE2D7]">
                  <p className="text-xs font-semibold text-[#3A543D] mb-2 inline-flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Songs completed in Sing &amp; Learn Lab:</span>
                  </p>
                  <div className="flex flex-wrap gap-3 text-xs text-[#2D2622]">
                    {completedSongs.map((s) => (
                      <span key={s.id} className="font-medium">
                        {s.title} ({s.language})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB 4: MY CRYSTAL GARDEN & REFERRALS */}
        {subTab === 'crystals' && (
          <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium text-[#AC5338] mb-1">
                  Verified Referral Crystal Garden ·{' '}
                  {isCrystalKeeper
                    ? 'Crystal Keeper Unlocked ✓'
                    : 'Invite 1 Friend to Unlock Crystal Keeper'}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622]">
                  Grow glowing crystals when real friends join
                </h3>
              </div>

              {user ? (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <code className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#DFD5C6] text-xs text-[#2D2622] max-w-[260px] truncate">
                    {personalReferralUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copiedLinkToast ? 'Invite Copied ✓' : 'Copy ?ref Invite'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Gem className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign in to unlock your personal ?ref= link</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-6 items-start">
              <div>
                <CrystalGardenSvg referrals={referrals} />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5E55]">
                  <span>
                    Exclusive Perk:{' '}
                    <strong className="text-[#3A543D]">
                      {isCrystalKeeper
                        ? 'Crystal Keeper Crown & +40 Seeds unlocked!'
                        : 'Verify 1 friend signup to unlock Crystal Keeper emblem'}
                    </strong>
                  </span>
                  <span className="tabular-nums">{referrals.length} verified friends</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF7F2] border border-[#EAE2D7] p-4">
                <p className="text-xs font-semibold text-[#3A543D] mb-3">
                  Invited Friends &amp; Warm Nudges ({referrals.length})
                </p>

                {referrals.length === 0 ? (
                  <p className="text-xs sm:text-sm text-[#6B5E55] leading-relaxed py-4">
                    Share your <code>?ref=</code> link above. Once a friend opens it and signs in
                    with Google, their faceted crystal appears in your garden and you can send them
                    warm encouragement nudges!
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[210px] overflow-y-auto pr-1">
                    {referrals.map((ref) => {
                      const meta = CRYSTAL_GARDEN_META[ref.crystalKind];
                      const alreadyNudged = Boolean(nudgedUids[ref.referredUid]);
                      return (
                        <div
                          key={ref.referredUid}
                          className="rounded-xl bg-[#FFFDF9] border border-[#E4DACE] px-3.5 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-[#2D2622]/25"
                              style={{ backgroundColor: meta.primaryHex }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#2D2622] truncate">
                                {ref.referredName}
                              </p>
                              <p className="text-[11px] text-[#6B5E55]">{meta.label}</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={alreadyNudged}
                            onClick={() => void handleNudgeFriend(ref.referredUid)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              alreadyNudged
                                ? 'bg-[#E3ECE4] text-[#3A543D]'
                                : 'bg-[#F7E8E2] hover:bg-[#EED6CD] text-[#AC5338]'
                            }`}
                          >
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>{alreadyNudged ? 'Nudge Sent ✓' : 'Send a Warm Nudge 👋'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <BubbleBathModal
        isOpen={bathModalOpen}
        petName={studio.petName}
        species={displayPet.species}
        primaryColor={displayPet.primaryColor}
        secondaryColor={displayPet.secondaryColor}
        pattern={displayPet.pattern}
        accessory={displayPet.accessory}
        beakGradient={displayPet.beakGradient}
        growthStage={petGrowthStage}
        supporterAura={Boolean(studio.supporterAuraEnabled)}
        alreadyClaimedToday={ritualsToday.includes('wash')}
        onClose={() => setBathModalOpen(false)}
        onCompleteBath={(wasFirstToday) => {
          if (lullabyWakeTimerRef.current) {
            window.clearTimeout(lullabyWakeTimerRef.current);
            lullabyWakeTimerRef.current = null;
          }
          spawnHearts();
          setPetMood('happy');
          triggerPetReaction('splash', `Sparkling fresh after a warm bubble bath!`);
          if (wasFirstToday) {
            onCompleteSanctuaryRitual('wash');
            setCareFeedback(`${studio.petName} loved the Bubble Bath! +2 Sun Drops & +15 Seeds`);
          } else {
            setCareFeedback(`${studio.petName} is sparkling clean! (Daily +2 Drops already claimed today)`);
          }
        }}
      />

      <GroomingStationModal
        isOpen={groomModalOpen}
        petName={studio.petName}
        species={displayPet.species}
        primaryColor={displayPet.primaryColor}
        secondaryColor={displayPet.secondaryColor}
        pattern={displayPet.pattern}
        accessory={displayPet.accessory}
        beakGradient={displayPet.beakGradient}
        growthStage={petGrowthStage}
        supporterAura={Boolean(studio.supporterAuraEnabled)}
        alreadyClaimedToday={ritualsToday.includes('brush')}
        onClose={() => setGroomModalOpen(false)}
        onCompleteGrooming={(wasFirstToday) => {
          if (lullabyWakeTimerRef.current) {
            window.clearTimeout(lullabyWakeTimerRef.current);
            lullabyWakeTimerRef.current = null;
          }
          spawnHearts();
          setPetMood('happy');
          triggerPetReaction('tail_swish', `Sleek, brushed & trimmed cleanly!`);
          if (wasFirstToday) {
            onCompleteSanctuaryRitual('brush');
            setCareFeedback(`${studio.petName} loved the Grooming Station! +2 Sun Drops & +15 Seeds`);
          } else {
            setCareFeedback(`${studio.petName} looks freshly groomed! (Daily +2 Drops already claimed today)`);
          }
        }}
      />

      <BedtimeLullabyModal
        isOpen={lullabyModalOpen}
        petName={studio.petName}
        species={displayPet.species}
        primaryColor={displayPet.primaryColor}
        secondaryColor={displayPet.secondaryColor}
        pattern={displayPet.pattern}
        accessory={displayPet.accessory}
        beakGradient={displayPet.beakGradient}
        growthStage={petGrowthStage}
        supporterAura={Boolean(studio.supporterAuraEnabled)}
        alreadyClaimedToday={ritualsToday.includes('lullaby')}
        onClose={() => setLullabyModalOpen(false)}
        onCompleteLullaby={(wasFirstToday) => {
          spawnHearts();
          setPetMood('sleeping');
          triggerPetReaction('perk', `Cozy and tucked in... Zzz`, 3600);
          if (lullabyWakeTimerRef.current) {
            window.clearTimeout(lullabyWakeTimerRef.current);
          }
          lullabyWakeTimerRef.current = window.setTimeout(() => {
            setPetMood('happy');
            lullabyWakeTimerRef.current = null;
          }, 6000);
          if (wasFirstToday) {
            onCompleteSanctuaryRitual('lullaby');
            setCareFeedback(`${studio.petName} drifted off peacefully! +2 Sun Drops & +15 Seeds`);
          } else {
            setCareFeedback(`${studio.petName} is tucked in peacefully! (Daily +2 Drops already claimed today)`);
          }
        }}
      />

      <StudyPacksDrawer
        isOpen={studySampleOpen}
        defaultOpenPrintPreview
        defaultSampleTab={studySampleTab}
        onClose={() => setStudySampleOpen(false)}
      />

      <SupporterPackCheckoutModal
        isOpen={kitCheckoutOpen}
        pack={STUDY_PACKS_CONFIG[0]}
        onClose={() => setKitCheckoutOpen(false)}
        onOpenPrintPacks={() => setStudySampleOpen(true)}
      />
    </section>
  );
}
