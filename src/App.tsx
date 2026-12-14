import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  Gift,
  Heart,
  LogIn,
  LogOut,
  Menu,
  Music2,
  PawPrint,
  Search,
  Send,
  Share2,
  Sparkles,
  Timer,
  User as UserIcon,
  Volume2,
  Wind,
  X,
} from 'lucide-react';
import { BreatheResetModal } from './components/BreatheResetModal';
import { CatchTheFlamingoGame, FlamingoVictoryDetails } from './components/CatchTheFlamingoGame';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { CommunitySanctuarySection } from './components/CommunitySanctuarySection';
import { CommunitySunshineForest } from './components/CommunitySunshineForest';
import { CozyMilestoneBar } from './components/CozyMilestoneBar';
import { CozyRoomVisitModal } from './components/CozyRoomVisitModal';
import { CozySoundscapeMixer } from './components/CozySoundscapeMixer';
import { DailyCheckInCard } from './components/DailyCheckInCard';
import { DailyThreeStepStreak } from './components/DailyThreeStepStreak';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GoodNewsJoyFeed } from './components/GoodNewsJoyFeed';
import { HourlyCoopChallengeBanner } from './components/HourlyCoopChallengeBanner';
import { InstantJoyActivity } from './components/InstantJoyActivity';
import { KindnessRouletteSection } from './components/KindnessRouletteSection';
import { KindredMoodMatch } from './components/KindredMoodMatch';
import { LiveCozyCafeSection } from './components/LiveCozyCafeSection';
import { LiveGlobalMascotStage } from './components/LiveGlobalMascotStage';
import { NeighborhoodParkPlaydate } from './components/NeighborhoodParkPlaydate';
import { PersonalSpaceView } from './components/PersonalSpaceView';
import { PlaygroundId, PlaygroundSection } from './components/PlaygroundSection';
import {
  PocketSunbeamCraftModal,
  PocketSunbeamUnwrapModal,
} from './components/PocketSunbeamModal';
import { getPetGrowthStage } from './components/ProceduralAnimals';
import { RealWorldSideQuests } from './components/RealWorldSideQuests';
import { RewardModal } from './components/RewardModal';
import { ScreenVisitorRunner } from './components/ScreenVisitorRunner';
import { SharePostcardModal } from './components/SharePostcardModal';
import { StudyRoomSection } from './components/StudyRoomSection';
import { SupportTipBar } from './components/SupportTipBar';
import { DirectCozyRoomPanel } from './components/DirectCozyRoomPanel';
import { TableKeyHashLaunch, TableKeySection } from './components/TableKeySection';
import {
  StandaloneCountryPassportBar,
  TableMatchSection,
} from './components/TableMatchSection';
import { TimeCapsuleHomepageBanner } from './components/TimeCapsuleSection';
import { MoodConciergeChoice, TodaysSunbeamHub } from './components/TodaysSunbeamHub';
import { TriviaActivity } from './components/TriviaActivity';
import { WelcomeSpotlightOverlay } from './components/WelcomeSpotlightOverlay';
import { WorryShredderActivity } from './components/WorryShredderActivity';
import {
  COSMIC_RARE_PALETTES,
  ClassicVinylRecord,
  CozyRoomThemeId,
  FOREST_BASELINE_COUNT,
  GlobalMascotAction,
  GlobalMascotCoat,
  GlobalMascotEnv,
  GlobalMascotSpecies,
  QUOTE_REWARD,
  RECIPE_REWARD,
  RewardKind,
  SUPPORT_CONFIG,
  SanctuaryAccessory,
  SanctuaryBeakGradient,
  SanctuaryPattern,
  SanctuaryRitualId,
  SanctuarySpecies,
  VIDEO_REWARD,
  WorldCountryPostcard,
  buildSunbeamShareUrl,
  getSunbeamOriginUrl,
} from './data/content';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  handleGoogleRedirectResult,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  ActivityId,
  CapsuleUnlockPeriod,
  CosmeticUnlockCategory,
  CozyCornerRoom,
  DEFAULT_GLOBAL_MASCOT_STAGE,
  DailyOverrideConfig,
  EcosystemPoke,
  ForestFloraKind,
  ForestPlanting,
  GlobalMascotStage,
  PlaygroundProgress,
  ProgressRewardPatch,
  ReferralNudge,
  RoomWeather,
  SanctuaryStudioState,
  SavedJukeboxTrack,
  SavedSongProgress,
  StudyGoalsState,
  StudyPinboardItem,
  StudyPinboardKind,
  SunbeamCompanionState,
  SunshineForestMeta,
  TimeCapsule,
  UserBookmark,
  UserProfile,
  VerifiedReferral,
  addStarShardsToStudio,
  addStudyGoalCheckIn,
  applyCompanionAndQuestReward,
  applyGlobalMascotTransformation,
  careForCompanion,
  claimVerifiedReferral,
  completeSanctuaryRitual,
  createDefaultCompanionState,
  createDefaultSanctuaryState,
  createDefaultStudyGoalsState,
  createStudyPinboardItem,
  createTimeCapsule,
  deleteSavedSong,
  deleteStudyPinboardItem,
  deleteTimeCapsule,
  dismissEcosystemPoke,
  dismissReferralNudge,
  ensureCompanionState,
  ensurePlaygroundProgress,
  ensureSanctuaryStudioState,
  ensureStudyGoalsState,
  ensureSunshineForestMeta,
  ensureUserProfile,
  getYesterdayKey,
  mergePortableBackupToFirestore,
  migrateSanctuaryStudioFields,
  openTimeCapsule,
  plantInSunshineForest,
  readCachedDailyOverride,
  recordActivityCompletion,
  recordFlamingoVictory,
  removeJukeboxClassic,
  sanitizeFirestoreId,
  saveJukeboxClassic,
  saveCozyCornerRoom,
  saveLanguageSongLock,
  saveSanctuaryCustomization,
  saveStudyMainGoal,
  sendReferralNudge,
  subscribeDailyOverride,
  subscribeGlobalMascotStage,
  syncSharedCozyRoom,
  toggleStudyNoteDone,
  unlockSanctuaryCosmetic,
} from './services/sunbeamStore';
import { mergeActivityHeatmap, recordActivityHeatmapAction } from './utils/activityHeatmap';
import { DAILY_HIGH_SCORE_BONUS_SUN_DROPS } from './utils/arcadePersonalBests';
import { SunbeamPortableBackup } from './utils/backup';
import { triggerPastelConfetti } from './utils/confetti';
import { DEFAULT_ROOM_STARTER_ITEMS } from './utils/cozyRoomCanvas';
import { useLocalDateKey } from './utils/dailyRotation';
import { DailyStreakStepId, recordDailyStreakStep } from './utils/dailyStreak';
import { emitJoyPulse } from './utils/joyPulseBus';
import { emitSunbeamPetEvent, playSfx } from './utils/sfx';
import {
  clearPocketSunbeamFromUrl,
  decodePocketSunbeamFromLocation,
} from './utils/pocketSunbeam';
import { clearKeyHashFromLocation, extractHashRouteFromLocation } from './utils/tableKeyCodec';
import {
  DirectRoomMode,
  createDirectRoom,
  formatFriendlyDirectRoomError,
  inferRoomModeFromId,
} from './services/directRoomService';
import { getOrCreateVisitorSessionId } from './services/tableMatchService';
import { readCountryPassport } from './utils/countryPassport';
import {
  GuestForestStore,
  normalizeCapsules,
  normalizeCompanionState,
  normalizeGuestForest,
  normalizeSanctuaryStudio,
  normalizeSavedJukebox,
  normalizeSavedSongs,
  normalizeStudyGoals,
  normalizeStudyPinboardItems,
  safeReadStorageJson,
  safeReadStorageNumber,
  safeReadStorageString,
  safeRemoveStorageItem,
  safeWriteStorageJson,
  safeWriteStorageString,
} from './utils/storage';

const AdminConsoleModal = __SUNBEAM_INCLUDE_ADMIN__
  ? lazy(() => import('./components/AdminConsoleModal'))
  : null;

interface ActivityMeta {
  id: ActivityId;
  number: string;
  title: string;
  meta: string;
  description: string;
  rewardKind: RewardKind;
  rewardId: string;
  rewardTitle: string;
}

const ACTIVITIES: ActivityMeta[] = [
  {
    id: 'trivia',
    number: '01.',
    title: 'Feel-Good Trivia',
    meta: '3 quick questions · 1 min',
    description: 'Easy, heartwarming animal facts with zero pressure.',
    rewardKind: 'video',
    rewardId: VIDEO_REWARD.id,
    rewardTitle: VIDEO_REWARD.title,
  },
  {
    id: 'shredder',
    number: '02.',
    title: 'The Worry Shredder',
    meta: 'Type & let go · 30 sec',
    description: 'Write down a lingering stress and watch it dissolve away.',
    rewardKind: 'recipe',
    rewardId: RECIPE_REWARD.id,
    rewardTitle: RECIPE_REWARD.title,
  },
  {
    id: 'joy',
    number: '03.',
    title: 'Instant Joy',
    meta: 'Thoughtful note · 10 sec',
    description: 'Press once for a sincere compliment and soft confetti.',
    rewardKind: 'quote',
    rewardId: QUOTE_REWARD.id,
    rewardTitle: QUOTE_REWARD.title,
  },
];

type MainTab =
  | 'today'
  | 'playground'
  | 'study'
  | 'lounge'
  | 'ecosystem'
  | 'myspace';

const PRIMARY_NAV_TABS: { id: Exclude<MainTab, 'myspace'>; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'playground', label: 'Playground & Radio' },
  { id: 'study', label: 'Study Room' },
  { id: 'lounge', label: 'Lounge' },
  { id: 'ecosystem', label: 'Living Ecosystem' },
];

const GUEST_COMPANION_KEY = 'sunbeam_guest_companion_v1';
const GUEST_CAPSULES_KEY = 'sunbeam_guest_capsules_v1';
const GUEST_FOREST_KEY = 'sunbeam_guest_forest_v1';
const GUEST_SANCTUARY_KEY = 'sunbeam_guest_sanctuary_v1';
const GUEST_SAVED_SONGS_KEY = 'sunbeam_guest_saved_songs_v1';
const GUEST_JUKEBOX_KEY = 'sunbeam_guest_jukebox_v1';
const GUEST_STUDY_GOALS_KEY = 'sunbeam_guest_study_goals_v1';
const GUEST_STUDY_ITEMS_KEY = 'sunbeam_guest_study_items_v1';
const GUEST_ROOM_KEY = 'sunbeam_guest_room_v1';
const PENDING_REF_KEY = 'sunbeam_pending_ref_v1';
const INVITE_BONUS_KEY = 'sunbeam_invite_bonus_date_v1';


function parseInitialDeepLink(): {
  tab: MainTab;
  tool: PlaygroundId | null;
  studyPreset: number;
  mySpaceSubTab: 'living' | 'study' | 'library' | 'crystals';
  mySpaceTool: 'fuel' | null;
  isDeepLinked: boolean;
} {
  const fallback = {
    tab: 'today' as MainTab,
    tool: null,
    studyPreset: 25,
    mySpaceSubTab: 'living' as const,
    mySpaceTool: null,
    isDeepLinked: false,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const params = new URLSearchParams(window.location.search);
    const rawTab = (params.get('tab') ?? '').trim().toLowerCase();
    const rawTool = (params.get('tool') ?? '').trim().toLowerCase();
    const rawPreset = Number(params.get('preset'));

    const validTabs: Record<string, MainTab> = {
      today: 'today',
      playground: 'playground',
      study: 'study',
      lounge: 'lounge',
      ecosystem: 'ecosystem',
      myspace: 'myspace',
      sanctuary: 'myspace',
    };
    const validTools: Record<string, PlaygroundId> = {
      lyrics: 'language',
      language: 'language',
      sing: 'language',
      radio: 'radio',
      internet: 'internet',
      fidget: 'fidget',
      room: 'room',
      cloudhop: 'cloudhop',
      memory: 'memory',
      asteroids: 'asteroids',
      kindness: 'kindness',
      fireplace: 'fireplace',
    };

    const resolvedTool = validTools[rawTool] ?? null;
    const isFuelDeepLink = rawTool === 'fuel' || rawTool === 'energy' || rawTool === 'studyfuel';
    const hashRoute = extractHashRouteFromLocation();
    const resolvedTab: MainTab = hashRoute
      ? 'lounge'
      : validTabs[rawTab] ?? (isFuelDeepLink ? 'myspace' : resolvedTool ? 'playground' : 'today');
    const resolvedPreset =
      Number.isFinite(rawPreset) && rawPreset >= 1 && rawPreset <= 90
        ? Math.round(rawPreset)
        : 25;
    const mySpaceSubTab = isFuelDeepLink ? ('study' as const) : ('living' as const);
    const mySpaceTool = isFuelDeepLink ? ('fuel' as const) : null;

    const isDeepLinked = Boolean(
      hashRoute ||
        validTabs[rawTab] ||
        resolvedTool ||
        isFuelDeepLink ||
        params.has('preset'),
    );
    return {
      tab: resolvedTab,
      tool: resolvedTool,
      studyPreset: resolvedPreset,
      mySpaceSubTab,
      mySpaceTool,
      isDeepLinked,
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const initialDeepLink = useMemo(() => parseInitialDeepLink(), []);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>(initialDeepLink.tab);
  const [requestedPlaygroundTool, setRequestedPlaygroundTool] = useState<PlaygroundId | null>(
    initialDeepLink.tool,
  );
  const [requestedStudyPreset] = useState<number>(initialDeepLink.studyPreset);
  const [mySpaceInitialSubTab] = useState<'living' | 'study' | 'library' | 'crystals'>(
    initialDeepLink.mySpaceSubTab,
  );
  const [requestedMySpaceTool, setRequestedMySpaceTool] = useState<'fuel' | null>(
    initialDeepLink.mySpaceTool,
  );
  const [requestedSongId, setRequestedSongId] = useState<string | null>(null);
  const [requestedCustomSong, setRequestedCustomSong] = useState<{
    title: string;
    language: string;
    lines: string[];
    key: number;
  } | null>(null);
  const [requestedVinylId, setRequestedVinylId] = useState<string | null>(null);
  const [flamingoGameOpen, setFlamingoGameOpen] = useState(false);

  const [globalMascotStage, setGlobalMascotStage] = useState<GlobalMascotStage>(
    DEFAULT_GLOBAL_MASCOT_STAGE,
  );
  const [dailyOverride, setDailyOverride] = useState<DailyOverrideConfig | null>(() =>
    readCachedDailyOverride(),
  );
  const [studioDoc, setStudioDoc] = useState<SanctuaryStudioState | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [playgroundProgress, setPlaygroundProgress] = useState<PlaygroundProgress | null>(null);
  const [savedRoom, setSavedRoom] = useState<CozyCornerRoom | null>(null);
  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);
  const [companionDoc, setCompanionDoc] = useState<SunbeamCompanionState | null>(null);
  const [capsulesDoc, setCapsulesDoc] = useState<TimeCapsule[]>([]);
  const [forestMetaDoc, setForestMetaDoc] = useState<SunshineForestMeta | null>(null);
  const [forestPlantingsDoc, setForestPlantingsDoc] = useState<ForestPlanting[]>([]);

  const [savedSongsDoc, setSavedSongsDoc] = useState<SavedSongProgress[]>([]);
  const [savedJukeboxDoc, setSavedJukeboxDoc] = useState<SavedJukeboxTrack[]>([]);
  const [studyGoalsDoc, setStudyGoalsDoc] = useState<StudyGoalsState | null>(null);
  const [studyItemsDoc, setStudyItemsDoc] = useState<StudyPinboardItem[]>([]);
  const [referralsDoc, setReferralsDoc] = useState<VerifiedReferral[]>([]);
  const [unreadNudges, setUnreadNudges] = useState<ReferralNudge[]>([]);
  const [ecosystemPokes, setEcosystemPokes] = useState<EcosystemPoke[]>([]);
  const [referralUnlockedNotice, setReferralUnlockedNotice] = useState<string | null>(null);

  const [guestCompanion, setGuestCompanion] = useState<SunbeamCompanionState>(() =>
    safeReadStorageJson(
      GUEST_COMPANION_KEY,
      createDefaultCompanionState('guest'),
      normalizeCompanionState,
    ),
  );
  const [guestCapsules, setGuestCapsules] = useState<TimeCapsule[]>(() =>
    safeReadStorageJson(GUEST_CAPSULES_KEY, [], normalizeCapsules),
  );
  const [guestForest, setGuestForest] = useState<GuestForestStore>(() =>
    safeReadStorageJson(
      GUEST_FOREST_KEY,
      { totalPlanted: FOREST_BASELINE_COUNT, plantings: [] },
      normalizeGuestForest,
    ),
  );
  const [guestStudio, setGuestStudio] = useState<SanctuaryStudioState>(() =>
    safeReadStorageJson(
      GUEST_SANCTUARY_KEY,
      createDefaultSanctuaryState('guest'),
      normalizeSanctuaryStudio,
    ),
  );
  const [guestSavedSongs, setGuestSavedSongs] = useState<SavedSongProgress[]>(() =>
    safeReadStorageJson<SavedSongProgress[]>(GUEST_SAVED_SONGS_KEY, [], normalizeSavedSongs),
  );
  const [guestJukebox, setGuestJukebox] = useState<SavedJukeboxTrack[]>(() =>
    safeReadStorageJson<SavedJukeboxTrack[]>(GUEST_JUKEBOX_KEY, [], normalizeSavedJukebox),
  );
  const [guestStudyGoals, setGuestStudyGoals] = useState<StudyGoalsState>(() =>
    safeReadStorageJson(
      GUEST_STUDY_GOALS_KEY,
      createDefaultStudyGoalsState('guest'),
      normalizeStudyGoals,
    ),
  );
  const [guestStudyItems, setGuestStudyItems] = useState<StudyPinboardItem[]>(() =>
    safeReadStorageJson<StudyPinboardItem[]>(GUEST_STUDY_ITEMS_KEY, [], normalizeStudyPinboardItems),
  );
  const [guestRoom, setGuestRoom] = useState<CozyCornerRoom | null>(() =>
    safeReadStorageJson<CozyCornerRoom | null>(GUEST_ROOM_KEY, null, (v) =>
      v && typeof v === 'object' && Array.isArray((v as CozyCornerRoom).items)
        ? (v as CozyCornerRoom)
        : null,
    ),
  );

  const [activeActivity, setActiveActivity] = useState<ActivityId>('trivia');
  const [localCompleted, setLocalCompleted] = useState<Record<ActivityId, boolean>>({
    trivia: false,
    shredder: false,
    joy: false,
  });

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [tableMatchActive, setTableMatchActive] = useState(false);
  const [tableKeyActive, setTableKeyActive] = useState(false);
  const [tableKeyPayoffFocused, setTableKeyPayoffFocused] = useState(false);
  const [tableMatchExpandedInPayoff, setTableMatchExpandedInPayoff] = useState(false);
  const [activeDirectRoomId, setActiveDirectRoomId] = useState<string | null>(() => {
    const route = extractHashRouteFromLocation();
    if (
      (route?.kind === 'chatroom' || route?.kind === 'grouproom') &&
      /^[a-zA-Z0-9_-]{4,128}$/.test(route.roomId)
    ) {
      return route.roomId;
    }
    return null;
  });
  const [creatingDirectRoom, setCreatingDirectRoom] = useState(false);
  const [creatingGroupRoom, setCreatingGroupRoom] = useState(false);
  const [directRoomError, setDirectRoomError] = useState<string | null>(() => {
    const route = extractHashRouteFromLocation();
    if (
      (route?.kind === 'chatroom' || route?.kind === 'grouproom') &&
      !/^[a-zA-Z0-9_-]{4,128}$/.test(route.roomId)
    ) {
      return 'This Cozy Room link appears incomplete or invalid.';
    }
    return null;
  });
  const [tableKeyHashLaunch, setTableKeyHashLaunch] = useState<TableKeyHashLaunch | null>(() => {
    const route = extractHashRouteFromLocation();
    if (!route || route.kind === 'chatroom' || route.kind === 'grouproom') return null;
    return {
      kind: route.kind,
      value: route.kind === 'key' ? route.token : route.roomId,
      nonce: Date.now(),
    };
  });
  const [focusTimerBanner, setFocusTimerBanner] = useState<{
    active: boolean;
    remainingSec: number;
    totalSec: number;
    phase: 'focus' | 'break';
    taskLabel: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalSupportOnly, setModalSupportOnly] = useState(false);
  const [modalReward, setModalReward] = useState<RewardKind>('video');
  const [modalItemId, setModalItemId] = useState<string | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareHighlight, setShareHighlight] = useState('Taking a quiet moment to smile today.');
  const [shareStatBadge, setShareStatBadge] = useState<string | undefined>(undefined);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [goldenHourActive, setGoldenHourActive] = useState(false);
  const [breatheOpen, setBreatheOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [craftPocketOpen, setCraftPocketOpen] = useState(false);
  const [incomingPocketGift, setIncomingPocketGift] = useState(() =>
    decodePocketSunbeamFromLocation(),
  );
  const [visitingRoomUid, setVisitingRoomUid] = useState<string | null>(() => {
    try {
      const roomParam = new URLSearchParams(window.location.search).get('room');
      return roomParam && /^[a-zA-Z0-9_-]{4,128}$/.test(roomParam) ? roomParam : null;
    } catch {
      return null;
    }
  });
  const [hasSupportedToday, setHasSupportedToday] = useState(false);
  const [tipBoostCount, setTipBoostCount] = useState(0);
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  const [todayDrawers, setTodayDrawers] = useState<{
    challenges: boolean;
    activities: boolean;
    community: boolean;
  }>({
    challenges: false,
    activities: false,
    community: false,
  });

  const [firstActionNotice, setFirstActionNotice] = useState<{
    drops: number;
    reasonLabel: string;
  } | null>(null);
  const firstActionShownRef = useRef<boolean>(
    safeReadStorageString('sunbeam_first_action_prompt_v1') === '1',
  );
  const firstActionTimerRef = useRef<number | null>(null);

  const inviteTimerRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const claimedRitualsLockRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      if (inviteTimerRef.current !== null) {
        window.clearTimeout(inviteTimerRef.current);
      }
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      if (firstActionTimerRef.current !== null) {
        window.clearTimeout(firstActionTimerRef.current);
      }
    };
  }, []);

  // Capture verified friend referral ?ref=UID on load
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const refParam = params.get('ref');
      if (refParam && /^[a-zA-Z0-9_-]{4,128}$/.test(refParam)) {
        safeWriteStorageString(PENDING_REF_KEY, refParam);
        params.delete('ref');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore query / storage issues
    }
  }, []);

  // Hidden Admin Console trigger (?admin=armulisxd or Ctrl+Shift+Alt+A), stripped in clean HTML export
  useEffect(() => {
    if (!__SUNBEAM_INCLUDE_ADMIN__) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'armulisxd') {
      setAdminOpen(true);
    }

    const handleAdminShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleAdminShortcut);
    return () => window.removeEventListener('keydown', handleAdminShortcut);
  }, []);

  // Global Command Palette (Ctrl/Cmd + K, ignores shortcuts inside typing fields)
  useEffect(() => {
    const handlePaletteShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        const target = e.target as HTMLElement | null;
        const activeEl = document.activeElement as HTMLElement | null;
        const isTypingTarget = (el: HTMLElement | null) =>
          Boolean(
            el &&
              (el.tagName === 'INPUT' ||
                el.tagName === 'TEXTAREA' ||
                el.tagName === 'SELECT' ||
                el.isContentEditable),
          );
        if (isTypingTarget(target) || isTypingTarget(activeEl)) {
          return;
        }
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handlePaletteShortcut);
    return () => window.removeEventListener('keydown', handlePaletteShortcut);
  }, []);

  // Broadcast live Study Room Focus Sprint timer across tabs
  useEffect(() => {
    const handleFocusTick = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          active?: boolean;
          remainingSec?: number;
          totalSec?: number;
          phase?: 'focus' | 'break';
          taskLabel?: string;
        }>
      ).detail;
      if (!detail || !detail.active) {
        setFocusTimerBanner(null);
        return;
      }
      setFocusTimerBanner({
        active: true,
        remainingSec: Math.max(0, Number(detail.remainingSec ?? 0)),
        totalSec: Math.max(1, Number(detail.totalSec ?? 1)),
        phase: detail.phase === 'break' ? 'break' : 'focus',
        taskLabel: typeof detail.taskLabel === 'string' ? detail.taskLabel : 'Focus Sprint',
      });
    };
    window.addEventListener('sunbeam-focus-timer-tick', handleFocusTick);
    return () => window.removeEventListener('sunbeam-focus-timer-tick', handleFocusTick);
  }, []);

  // Listen for quick-launch playground events (e.g., Space Fidget from bottom-left bar)
  useEffect(() => {
    const handleOpenPlaygroundTool = (event: Event) => {
      const detail = (event as CustomEvent<PlaygroundId>).detail;
      if (detail) {
        setRequestedPlaygroundTool(detail);
        setActiveTab('playground');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('sunbeam-open-playground-tool', handleOpenPlaygroundTool);
    return () =>
      window.removeEventListener('sunbeam-open-playground-tool', handleOpenPlaygroundTool);
  }, []);

  // Clear invalid initial #chatroom= or #grouproom= hash cleanly without erasing the friendly banner
  useEffect(() => {
    const route = extractHashRouteFromLocation();
    if (
      (route?.kind === 'chatroom' || route?.kind === 'grouproom') &&
      !/^[a-zA-Z0-9_-]{4,128}$/.test(route.roomId)
    ) {
      clearKeyHashFromLocation();
    }
  }, []);

  // Listen for #key=, #keyroom=, #chatroom=, or #grouproom= hash route changes
  useEffect(() => {
    const onHashChange = () => {
      const route = extractHashRouteFromLocation();
      if (!route) return;
      if (route.kind === 'chatroom' || route.kind === 'grouproom') {
        if (!/^[a-zA-Z0-9_-]{4,128}$/.test(route.roomId)) {
          clearKeyHashFromLocation();
          setDirectRoomError('This Cozy Room link appears incomplete or invalid.');
          setActiveDirectRoomId(null);
        } else {
          setDirectRoomError(null);
          setActiveDirectRoomId(route.roomId);
        }
        setActiveTab('lounge');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setActiveDirectRoomId(null);
      setDirectRoomError(null);
      setTableKeyHashLaunch({
        kind: route.kind,
        value: route.kind === 'key' ? route.token : route.roomId,
        nonce: Date.now(),
      });
      setActiveTab('lounge');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persist guest companion & capsules
  useEffect(() => {
    safeWriteStorageJson(GUEST_COMPANION_KEY, guestCompanion);
  }, [guestCompanion]);

  useEffect(() => {
    safeWriteStorageJson(GUEST_CAPSULES_KEY, guestCapsules);
  }, [guestCapsules]);

  useEffect(() => {
    safeWriteStorageJson(GUEST_FOREST_KEY, guestForest);
  }, [guestForest]);

  useEffect(() => {
    safeWriteStorageJson(GUEST_SANCTUARY_KEY, guestStudio);
  }, [guestStudio]);

  useEffect(() => {
    safeWriteStorageJson(GUEST_SAVED_SONGS_KEY, guestSavedSongs);
  }, [guestSavedSongs]);

  useEffect(() => {
    safeWriteStorageJson(GUEST_JUKEBOX_KEY, guestJukebox);
  }, [guestJukebox]);

  useEffect(() => {
    safeWriteStorageJson(GUEST_STUDY_GOALS_KEY, guestStudyGoals);
  }, [guestStudyGoals]);

  useEffect(() => {
    safeWriteStorageJson(GUEST_STUDY_ITEMS_KEY, guestStudyItems);
  }, [guestStudyItems]);

  useEffect(() => {
    safeWriteStorageJson(GUEST_ROOM_KEY, guestRoom);
  }, [guestRoom]);

  // Subscribe to public shared Live Global Mascot Stage for all visitors
  useEffect(() => {
    const unsubGlobal = subscribeGlobalMascotStage(setGlobalMascotStage);
    const unsubDailyOverride = subscribeDailyOverride(setDailyOverride);
    return () => {
      unsubGlobal();
      unsubDailyOverride();
    };
  }, []);

  // Listen for Firebase Auth state & handle Google redirect sign-in on return
  useEffect(() => {
    void handleGoogleRedirectResult().catch((error) => {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code && !code.includes('popup-closed-by-user') && !code.includes('cancelled')) {
        setAuthError(
          error instanceof Error ? error.message : 'Unable to finish Google sign-in right now.',
        );
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setPlaygroundProgress(null);
        setSavedRoom(null);
        setBookmarks([]);
        setCompanionDoc(null);
        setStudioDoc(null);
        setCapsulesDoc([]);
        setForestMetaDoc(null);
        setForestPlantingsDoc([]);
        setSavedSongsDoc([]);
        setSavedJukeboxDoc([]);
        setStudyGoalsDoc(null);
        setStudyItemsDoc([]);
        setReferralsDoc([]);
        setUnreadNudges([]);
        setEcosystemPokes([]);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;
  const emailVerified = user?.emailVerified ?? false;

  // Ensure docs exist & subscribe to live Firestore snapshots
  useEffect(() => {
    if (!authReady || !user || !uid || !emailVerified) return;

    let cancelled = false;
    void ensureUserProfile(user)
      .then(async () => {
        if (cancelled) return;
        try {
          const pendingRef = safeReadStorageString(PENDING_REF_KEY);
          if (pendingRef) {
            if (pendingRef !== uid) {
              const claimed = await claimVerifiedReferral(user, pendingRef);
              if (claimed && !cancelled) {
                setReferralUnlockedNotice(
                  'Your friend earned a glowing crystal in their Garden, and you received +40 Seeds & +5 Sun Drops!',
                );
                void applyCompanionAndQuestReward(uid, null, {
                  seedsEarned: 40,
                  sunDropsEarned: 5,
                  badgeIds: ['ocean_friend'],
                });
              }
            }
            safeRemoveStorageItem(PENDING_REF_KEY);
          }
        } catch {
          // Ignore referral claim error
        }
      })
      .catch((err) => {
        if (!cancelled) console.error(err);
      });
    void ensurePlaygroundProgress(uid).catch((err) => {
      if (!cancelled) console.error(err);
    });
    void ensureCompanionState(uid).catch((err) => {
      if (!cancelled) console.error(err);
    });
    void ensureSanctuaryStudioState(uid).catch((err) => {
      if (!cancelled) console.error(err);
    });
    void ensureStudyGoalsState(uid).catch((err) => {
      if (!cancelled) console.error(err);
    });

    const profileRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      },
    );

    const playgroundRef = doc(db, 'users', uid, 'progress', 'playground');
    const unsubPlayground = onSnapshot(
      playgroundRef,
      (snap) => {
        if (snap.exists()) {
          setPlaygroundProgress(snap.data() as PlaygroundProgress);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}/progress/playground`);
      },
    );

    const companionRef = doc(db, 'users', uid, 'companion', 'state');
    const unsubCompanion = onSnapshot(
      companionRef,
      (snap) => {
        if (snap.exists()) {
          setCompanionDoc(snap.data() as SunbeamCompanionState);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}/companion/state`);
      },
    );

    const roomRef = doc(db, 'users', uid, 'rooms', 'cozyCorner');
    const unsubRoom = onSnapshot(
      roomRef,
      (snap) => {
        if (snap.exists()) {
          setSavedRoom(snap.data() as CozyCornerRoom);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}/rooms/cozyCorner`);
      },
    );

    const bookmarksQuery = query(
      collection(db, 'users', uid, 'bookmarks'),
      where('userId', '==', uid),
      limit(50),
    );
    const unsubBookmarks = onSnapshot(
      bookmarksQuery,
      (snap) => {
        setBookmarks(snap.docs.map((d) => d.data() as UserBookmark));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/bookmarks`);
      },
    );

    const capsulesQuery = query(
      collection(db, 'users', uid, 'timeCapsules'),
      where('userId', '==', uid),
      limit(25),
    );
    const unsubCapsules = onSnapshot(
      capsulesQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as TimeCapsule)
          .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setCapsulesDoc(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/timeCapsules`);
      },
    );

    void ensureSunshineForestMeta().catch((err) => {
      if (!cancelled) console.error(err);
    });

    const forestMetaRef = doc(db, 'sunshineForest', 'meta');
    const unsubForestMeta = onSnapshot(
      forestMetaRef,
      (snap) => {
        if (snap.exists()) {
          setForestMetaDoc(snap.data() as SunshineForestMeta);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'sunshineForest/meta');
      },
    );

    const forestPlantingsQuery = query(
      collection(db, 'sunshineForest', 'meta', 'plantings'),
      where('kind', 'in', ['sunflower', 'tree', 'mushroom']),
      limit(50),
    );
    const unsubForestPlantings = onSnapshot(
      forestPlantingsQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as ForestPlanting)
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
          .slice(0, 40);
        setForestPlantingsDoc(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'sunshineForest/meta/plantings');
      },
    );

    const studioRef = doc(db, 'users', uid, 'sanctuary', 'studio');
    const unsubStudio = onSnapshot(
      studioRef,
      (snap) => {
        if (snap.exists()) {
          setStudioDoc(migrateSanctuaryStudioFields(snap.data() as Partial<SanctuaryStudioState>, uid));
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}/sanctuary/studio`);
      },
    );

    const savedSongsQuery = query(
      collection(db, 'users', uid, 'savedSongs'),
      where('userId', '==', uid),
      limit(40),
    );
    const unsubSavedSongs = onSnapshot(
      savedSongsQuery,
      (snap) => {
        setSavedSongsDoc(snap.docs.map((d) => d.data() as SavedSongProgress));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/savedSongs`);
      },
    );

    const jukeboxQuery = query(
      collection(db, 'users', uid, 'jukebox'),
      where('userId', '==', uid),
      limit(40),
    );
    const unsubJukebox = onSnapshot(
      jukeboxQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as SavedJukeboxTrack)
          .sort((a, b) => b.savedAtMs - a.savedAtMs);
        setSavedJukeboxDoc(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/jukebox`);
      },
    );

    const studyGoalsRef = doc(db, 'users', uid, 'study', 'goals');
    const unsubStudyGoals = onSnapshot(
      studyGoalsRef,
      (snap) => {
        if (snap.exists()) {
          setStudyGoalsDoc(snap.data() as StudyGoalsState);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}/study/goals`);
      },
    );

    const studyItemsQuery = query(
      collection(db, 'users', uid, 'studyItems'),
      where('userId', '==', uid),
      limit(60),
    );
    const unsubStudyItems = onSnapshot(
      studyItemsQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as StudyPinboardItem)
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setStudyItemsDoc(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/studyItems`);
      },
    );

    const referralsQuery = query(
      collection(db, 'referrals'),
      where('referrerUid', '==', uid),
      limit(30),
    );
    const unsubReferrals = onSnapshot(
      referralsQuery,
      (snap) => {
        setReferralsDoc(snap.docs.map((d) => d.data() as VerifiedReferral));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'referrals');
      },
    );

    const nudgesQuery = query(
      collection(db, 'referralNudges'),
      where('toUserId', '==', uid),
      where('read', '==', false),
      limit(10),
    );
    const unsubNudges = onSnapshot(
      nudgesQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as ReferralNudge)
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setUnreadNudges(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'referralNudges');
      },
    );

    const ecoPokesQuery = query(
      collection(db, 'ecosystemPokes'),
      where('toUserId', '==', uid),
      limit(10),
    );
    const unsubEcoPokes = onSnapshot(
      ecoPokesQuery,
      (snap) => {
        const rows = snap.docs
          .map((d) => d.data() as EcosystemPoke)
          .filter((p) => !p.read)
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setEcosystemPokes(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'ecosystemPokes');
      },
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubPlayground();
      unsubCompanion();
      unsubRoom();
      unsubBookmarks();
      unsubCapsules();
      unsubForestMeta();
      unsubForestPlantings();
      unsubStudio();
      unsubSavedSongs();
      unsubJukebox();
      unsubStudyGoals();
      unsubStudyItems();
      unsubReferrals();
      unsubNudges();
      unsubEcoPokes();
    };
  }, [authReady, user, uid, emailVerified]);

  const activeCompanion = useMemo(
    () => (user && companionDoc ? companionDoc : guestCompanion),
    [user, companionDoc, guestCompanion],
  );

  const activeStudio = useMemo(
    () => (user && studioDoc ? studioDoc : guestStudio),
    [user, studioDoc, guestStudio],
  );

  const activeCapsules = useMemo(
    () => (user ? capsulesDoc : guestCapsules),
    [user, capsulesDoc, guestCapsules],
  );

  const activeSavedSongs = useMemo(
    () => (user ? savedSongsDoc : guestSavedSongs),
    [user, savedSongsDoc, guestSavedSongs],
  );

  const activeSavedJukebox = useMemo(
    () => (user ? savedJukeboxDoc : guestJukebox),
    [user, savedJukeboxDoc, guestJukebox],
  );

  const activeStudyGoals = useMemo(
    () => (user && studyGoalsDoc ? studyGoalsDoc : guestStudyGoals),
    [user, studyGoalsDoc, guestStudyGoals],
  );

  const activeStudyItems = useMemo(
    () => (user ? studyItemsDoc : guestStudyItems),
    [user, studyItemsDoc, guestStudyItems],
  );

  const activeSavedRoom = user ? savedRoom : guestRoom;

  const forestTotalPlanted = forestMetaDoc?.totalPlanted ?? guestForest.totalPlanted;
  const forestPlantings = user ? forestPlantingsDoc : guestForest.plantings;

  const readyCapsules = useMemo(() => {
    const now = Date.now();
    return activeCapsules.filter((c) => !c.opened && c.unlockAtMs <= now);
  }, [activeCapsules]);

  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(
          msg.includes('HTTPS')
            ? msg
            : 'Sign-in could not be completed. Please try again.',
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const todayKey = useLocalDateKey();
  const yesterdayKey = getYesterdayKey();
  const persistedToday =
    profile && profile.todayActivitiesDate === todayKey ? profile.todayActivities : [];

  const isActivityCompleted = (id: ActivityId): boolean =>
    localCompleted[id] || persistedToday.includes(id);

  const completedCount = ACTIVITIES.filter((a) => isActivityCompleted(a.id)).length;

  const petGrowthStage = useMemo(() => {
    const pondXp = safeReadStorageNumber('sunbeam_pond_xp_v1', 0, 0);
    const totalXp = pondXp + Math.max(0, activeStudio.bondingDays - 1) * 15;
    return getPetGrowthStage(totalXp).stage;
  }, [activeStudio.bondingDays]);

  const awardProgress = (patch: ProgressRewardPatch) => {
    const multiplier = goldenHourActive ? 2 : 1;
    const boostedPatch: ProgressRewardPatch = {
      ...patch,
      seedsEarned: patch.seedsEarned ? patch.seedsEarned * multiplier : undefined,
      sunDropsEarned: patch.sunDropsEarned ? patch.sunDropsEarned * multiplier : undefined,
    };

    if (boostedPatch.seedsEarned || boostedPatch.questId) {
      emitJoyPulse('ritual', 'Completed a cozy daily ritual');
      if (boostedPatch.questId) {
        recordActivityHeatmapAction('quest');
      }
    }

    if ((boostedPatch.sunDropsEarned ?? 0) > 0 && !firstActionShownRef.current) {
      firstActionShownRef.current = true;
      safeWriteStorageString('sunbeam_first_action_prompt_v1', '1');
      const reasonLabel = boostedPatch.lyricMysterySolved
        ? 'Lyric Mystery solved!'
        : boostedPatch.riddleSolved
          ? 'Cozy Riddle solved!'
          : boostedPatch.questId
            ? 'Daily step complete!'
            : 'First Sun Drops earned!';
      setFirstActionNotice({
        drops: boostedPatch.sunDropsEarned ?? 0,
        reasonLabel,
      });
      if (firstActionTimerRef.current !== null) {
        window.clearTimeout(firstActionTimerRef.current);
      }
      firstActionTimerRef.current = window.setTimeout(() => {
        setFirstActionNotice(null);
        firstActionTimerRef.current = null;
      }, 12000);
    }

    if (user && uid) {
      void applyCompanionAndQuestReward(uid, companionDoc, boostedPatch);
      return;
    }

    setGuestCompanion((prev) => {
      const existingQuests = prev.questDateKey === todayKey ? prev.completedQuests : [];
      const nextQuests = boostedPatch.questId
        ? Array.from(new Set([...existingQuests, boostedPatch.questId])).slice(0, 5)
        : existingQuests;

      const extraBadges = [...(boostedPatch.badgeIds ?? [])];
      if (nextQuests.length >= 3) {
        extraBadges.push('seed_harvester');
      }

      const nextBadges = Array.from(new Set([...prev.unlockedBadges, ...extraBadges])).slice(0, 20);
      const nextLyric =
        prev.ritualDateKey === todayKey
          ? Boolean(prev.lyricMysterySolved || boostedPatch.lyricMysterySolved)
          : Boolean(boostedPatch.lyricMysterySolved);
      const nextRiddle =
        prev.ritualDateKey === todayKey
          ? Boolean(prev.riddleSolved || boostedPatch.riddleSolved)
          : Boolean(boostedPatch.riddleSolved);

      return {
        ...prev,
        sunDrops: prev.sunDrops + (boostedPatch.sunDropsEarned ?? 0),
        seedsXp: prev.seedsXp + (boostedPatch.seedsEarned ?? 0),
        questDateKey: todayKey,
        completedQuests: nextQuests,
        unlockedBadges: nextBadges,
        ritualDateKey: todayKey,
        lyricMysterySolved: nextLyric,
        riddleSolved: nextRiddle,
      };
    });
  };

  const sproutForestItem = async (
    kind: ForestFloraKind,
    planterName: string,
    wish: string,
  ) => {
    const x = 75 + Math.round(Math.random() * 840);
    const y = 185 + Math.round(Math.random() * 175);
    if (user && uid && emailVerified) {
      await plantInSunshineForest(uid, planterName, kind, wish, x, y);
      return;
    }
    const localPlant: ForestPlanting = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorId: 'guest',
      planterName: planterName.slice(0, 30) || 'Friend',
      kind,
      wish: wish.slice(0, 50),
      x,
      y,
      createdAtMs: Date.now(),
    };
    setGuestForest((prev) => ({
      totalPlanted: prev.totalPlanted + 1,
      plantings: [localPlant, ...prev.plantings].slice(0, 40),
    }));
  };

  const handleSupportSprout = () => {
    setHasSupportedToday(true);
    setTipBoostCount((c) => c + 1);
    void sproutForestItem(
      'sunflower',
      profile?.displayName ?? 'Supporter',
      'Keeping Sunbeam cozy and ad-free!',
    );
  };

  const getVerifiedInviteUrl = () =>
    user && uid ? buildSunbeamShareUrl(`/?ref=${uid}`) : getSunbeamOriginUrl();

  const handleCopyReferralLink = async () => {
    const inviteUrl = getVerifiedInviteUrl();
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(inviteUrl);
      }
    } catch {
      // Clipboard optional
    }
    setInviteFeedback(`Verified Crystal Invite copied: ${inviteUrl}`);
    if (inviteTimerRef.current !== null) {
      window.clearTimeout(inviteTimerRef.current);
    }
    inviteTimerRef.current = window.setTimeout(() => setInviteFeedback(null), 5000);
  };

  const handleInviteFriend = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);

    const inviteUrl = getVerifiedInviteUrl();
    const inviteMessage = `Hey! I found a cozy, ad-free corner of the internet called Sunbeam. Join via my invite link to bloom a Crystal in my Garden & adopt a Sanctuary companion: ${inviteUrl}`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(inviteMessage);
      }
    } catch {
      // Clipboard may be restricted in some previews; still award feedback
    }

    const alreadyClaimedToday = safeReadStorageString(INVITE_BONUS_KEY) === todayKey;
    safeWriteStorageString(INVITE_BONUS_KEY, todayKey);

    if (!alreadyClaimedToday) {
      awardProgress({
        seedsEarned: 25,
        sunDropsEarned: 4,
      });
      setInviteFeedback(
        `Invite copied (${inviteUrl}) · +4 Double Sun Drops gifted to ${activeCompanion.name}!`,
      );
    } else {
      setInviteFeedback(`Warm invite copied with ${inviteUrl}!`);
    }
    if (inviteTimerRef.current !== null) {
      window.clearTimeout(inviteTimerRef.current);
    }
    inviteTimerRef.current = window.setTimeout(() => setInviteFeedback(null), 5000);
  };

  const handleCompleteActivity = async (activityId: ActivityId, rewardKind: RewardKind) => {
    setLocalCompleted((prev) => ({ ...prev, [activityId]: true }));
    setModalSupportOnly(false);
    setModalReward(rewardKind);
    setModalItemId(null);
    setModalOpen(true);

    const nextStreak = profile
      ? profile.lastCheckInDate === todayKey
        ? profile.streakCount
        : profile.lastCheckInDate === yesterdayKey
          ? profile.streakCount + 1
          : 1
      : 1;

    const badges = ['first_sunbeam'];
    if (activityId === 'shredder') badges.push('cloud_clearer');
    if (nextStreak >= 7) badges.push('sunshine_keeper');

    awardProgress({
      seedsEarned: 20,
      sunDropsEarned: 2,
      badgeIds: badges,
    });
    recordDailyStreakStep('challenge', nextStreak);
    window.dispatchEvent(new CustomEvent('sunbeam-coop-contribute', { detail: 1 }));

    void sproutForestItem(
      activityId === 'shredder' ? 'mushroom' : 'sunflower',
      profile?.displayName ?? 'Visitor',
      'Completed a calm daily joy activity.',
    );

    if (user && profile) {
      await recordActivityCompletion(user.uid, profile, activityId);
    }
  };

  const handleOpenReward = (rewardKind: RewardKind, itemId: string | null = null) => {
    setModalSupportOnly(false);
    setModalReward(rewardKind);
    setModalItemId(itemId);
    setModalOpen(true);
  };

  const handleOpenShareCard = (highlight: string, statBadge?: string) => {
    setShareHighlight(highlight);
    setShareStatBadge(statBadge);
    setShareOpen(true);
  };

  const handleCareCompanion = (action: 'feed' | 'water' | 'pet') => {
    recordActivityHeatmapAction('care');
    recordDailyStreakStep('care', profile?.streakCount ?? 0);
    if (user && uid) {
      void careForCompanion(uid, companionDoc, action);
    } else {
      setGuestCompanion((prev) => {
        const cost = action === 'pet' ? 0 : 1;
        if (prev.sunDrops < cost) return prev;
        const gainedXp = action === 'pet' ? 6 : 15;
        const nextXp = prev.affectionXp + gainedXp;
        return {
          ...prev,
          sunDrops: Math.max(0, prev.sunDrops - cost),
          affectionXp: nextXp,
          level: Math.floor(nextXp / 40) + 1,
          lastCareDate: todayKey,
        };
      });
    }
  };

  const handleCreateCapsule = async (letter: string, period: CapsuleUnlockPeriod) => {
    if (user && uid) {
      await createTimeCapsule(uid, letter, period);
      return;
    }
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 180;
    const newCapsule: TimeCapsule = {
      id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: 'guest',
      letter: letter.trim().slice(0, 600),
      unlockPeriod: period,
      unlockAtMs: Date.now() + days * 24 * 60 * 60 * 1000,
      opened: false,
    };
    setGuestCapsules((prev) => [newCapsule, ...prev]);
  };

  const handleOpenCapsule = async (capsuleId: string) => {
    if (user && uid) {
      await openTimeCapsule(uid, capsuleId);
      return;
    }
    setGuestCapsules((prev) =>
      prev.map((c) => (c.id === capsuleId ? { ...c, opened: true } : c)),
    );
  };

  const handleDeleteCapsule = async (capsuleId: string) => {
    if (user && uid) {
      await deleteTimeCapsule(uid, capsuleId);
      return;
    }
    setGuestCapsules((prev) => prev.filter((c) => c.id !== capsuleId));
  };

  const switchTab = (nextTab: MainTab) => {
    setActiveTab(nextTab);
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (id: string) => {
    if (id === 'activities' || id === 'today') {
      switchTab('today');
      return;
    }
    if (id === 'sanctuary') {
      switchTab('myspace');
      return;
    }
    if (id === 'playground') {
      switchTab('playground');
      return;
    }
    if (id === 'study' || id === 'study-room') {
      switchTab('study');
      return;
    }
    if (id === 'cafe' || id === 'community') {
      switchTab('lounge');
      return;
    }
    if (id === 'forest' || id === 'ecosystem') {
      switchTab('ecosystem');
      return;
    }
    if (id === 'my-space' || id === 'myspace') {
      switchTab('myspace');
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const celebrateSupportClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    handleSupportSprout();
  };

  const handlePublishGlobalStage = async (patch: {
    species: GlobalMascotSpecies;
    coatColor: GlobalMascotCoat;
    environment: GlobalMascotEnv;
    actionState: GlobalMascotAction;
    supporterName: string;
    tipTier: 2 | 5;
  }) => {
    await applyGlobalMascotTransformation(patch, globalMascotStage.transformationsCount);
    handleSupportSprout();
  };

  const shareRoomUrl = user && uid ? buildSunbeamShareUrl(`/?room=${uid}`) : getSunbeamOriginUrl();

  const handleOpenMyRoomPreview = () => {
    setVisitingRoomUid(user && uid ? uid : 'local_preview');
  };

  const handleCloseRoomVisit = () => {
    setVisitingRoomUid(null);
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('room')) {
        params.delete('room');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore history manipulation issues
    }
  };

  const awardStarShards = (shardsEarned: number) => {
    const clean = Math.max(0, Math.round(shardsEarned));
    if (clean <= 0) return;
    if (user && uid) {
      void addStarShardsToStudio(uid, studioDoc, clean);
    } else {
      setGuestStudio((prev) => ({
        ...prev,
        starShards: (prev.starShards ?? 0) + clean,
      }));
    }
  };

  const handleStreakMilestoneCheckIn = (newStreak: number) => {
    const isMilestone =
      newStreak === 3 ||
      newStreak === 7 ||
      newStreak === 14 ||
      (newStreak >= 21 && newStreak % 10 === 0);
    if (!isMilestone) return;

    const claimKey = `sunbeam_streak_shard_${uid ?? 'guest'}_${todayKey}_${newStreak}`;
    try {
      if (window.localStorage.getItem(claimKey)) return;
      window.localStorage.setItem(claimKey, '1');
    } catch {
      // ignore storage lock
    }
    const shards = newStreak >= 7 ? 2 : 1;
    awardStarShards(shards);
    playSfx('stage_clear');
    emitSunbeamPetEvent({
      type: 'streak_milestone',
      text: `${newStreak}-day streak milestone! Earned +${shards} Star Shard${shards === 1 ? '' : 's'} ⭐!`,
      pose: 'perk',
    });
  };

  const handleSaveStudioCustomization = (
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
  ) => {
    if (user && uid) {
      void saveSanctuaryCustomization(uid, studioDoc, patch);
      if (emailVerified) {
        const mergedStudio: SanctuaryStudioState = {
          ...activeStudio,
          ...patch,
          petName:
            patch.petName !== undefined
              ? patch.petName.trim().slice(0, 30) || 'Pippa'
              : activeStudio.petName,
        };
        void syncSharedCozyRoom(
          uid,
          profile?.displayName ?? user.displayName ?? 'Cozy Host',
          activeSavedRoom?.weather ?? 'rainy',
          activeSavedRoom?.items && activeSavedRoom.items.length > 0
            ? activeSavedRoom.items
            : DEFAULT_ROOM_STARTER_ITEMS,
          mergedStudio,
          activeSavedRoom?.theme ?? 'attic_loft',
        );
      }
    } else {
      setGuestStudio((prev) => ({
        ...prev,
        ...patch,
        petName: patch.petName !== undefined ? patch.petName.trim().slice(0, 30) || 'Pippa' : prev.petName,
      }));
    }
  };

  const handleQuickRoomAppearance = (weather: RoomWeather, theme: CozyRoomThemeId) => {
    const currentItems =
      activeSavedRoom?.items && activeSavedRoom.items.length > 0
        ? activeSavedRoom.items
        : DEFAULT_ROOM_STARTER_ITEMS;

    if (user && uid) {
      void saveCozyCornerRoom(uid, weather, currentItems, theme);
      if (emailVerified) {
        void syncSharedCozyRoom(
          uid,
          profile?.displayName ?? user.displayName ?? 'Cozy Host',
          weather,
          currentItems,
          activeStudio,
          theme,
        );
      }
    } else {
      setGuestRoom({
        userId: 'guest',
        weather,
        theme,
        items: currentItems,
      });
    }
  };

  const handlePracticeCountrySong = (country: WorldCountryPostcard) => {
    if (country.singLearnSongId) {
      setRequestedSongId(country.singLearnSongId);
      setRequestedCustomSong(null);
    } else {
      setRequestedSongId(null);
      setRequestedCustomSong({
        title: `${country.famousSongTitle} (${country.name})`,
        language: country.songLanguage,
        lines: [country.sampleLyricLine || country.famousSongTitle],
        key: Date.now(),
      });
    }
    setRequestedPlaygroundTool('language');
    switchTab('playground');
  };

  const handleUnlockSanctuaryCosmetic = async (payload: {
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
  }) => {
    if (user && uid) {
      await unlockSanctuaryCosmetic(uid, studioDoc, companionDoc, payload);
      return;
    }

    const dropCost = Math.max(0, Math.round(payload.sunDropsCost));
    const shardCost = Math.max(0, Math.round(payload.starShardsCost));
    if (guestCompanion.sunDrops < dropCost || guestStudio.starShards < shardCost) {
      throw new Error('Not enough Sun Drops or Star Shards.');
    }

    if (dropCost > 0) {
      setGuestCompanion((prev) => ({
        ...prev,
        sunDrops: Math.max(0, prev.sunDrops - dropCost),
      }));
    }

    setGuestStudio((prev) => {
      const nextSpecies = [...prev.unlockedSpecies];
      const nextPalettes = [...prev.unlockedPalettes];
      const nextCosmic = [...prev.unlockedCosmicColors];
      const nextPatterns = [...prev.unlockedPatterns];
      const nextAccessories = [...prev.unlockedAccessories];
      const nextBeaks = [...prev.unlockedBeakGradients];

      if (payload.category === 'species' && !nextSpecies.includes(payload.itemId as SanctuarySpecies)) {
        nextSpecies.push(payload.itemId as SanctuarySpecies);
      } else if (payload.category === 'palette') {
        const hex = payload.itemId.toLowerCase();
        if (!nextPalettes.includes(hex)) nextPalettes.push(hex);
      } else if (payload.category === 'cosmic_palette') {
        const cosmic = COSMIC_RARE_PALETTES.find((c) => c.id === payload.itemId);
        if (cosmic) {
          if (!nextCosmic.includes(cosmic.id)) nextCosmic.push(cosmic.id);
          const hex = cosmic.primaryHex.toLowerCase();
          if (!nextPalettes.includes(hex)) nextPalettes.push(hex);
        }
      } else if (payload.category === 'pattern' && !nextPatterns.includes(payload.itemId as SanctuaryPattern)) {
        nextPatterns.push(payload.itemId as SanctuaryPattern);
      } else if (payload.category === 'accessory' && !nextAccessories.includes(payload.itemId as SanctuaryAccessory)) {
        nextAccessories.push(payload.itemId as SanctuaryAccessory);
      } else if (
        payload.category === 'beak_gradient' &&
        !nextBeaks.includes(payload.itemId as SanctuaryBeakGradient)
      ) {
        nextBeaks.push(payload.itemId as SanctuaryBeakGradient);
      }

      return {
        ...prev,
        ...payload.equipPatch,
        starShards: Math.max(0, prev.starShards - shardCost),
        unlockedSpecies: nextSpecies,
        unlockedPalettes: nextPalettes,
        unlockedCosmicColors: nextCosmic,
        unlockedPatterns: nextPatterns,
        unlockedAccessories: nextAccessories,
        unlockedBeakGradients: nextBeaks,
      };
    });
  };

  const handleCompleteSanctuaryRitual = (ritualId: SanctuaryRitualId) => {
    const lockKey = `${uid ?? 'guest'}:${todayKey}:${ritualId}`;
    const alreadyDoneToday =
      claimedRitualsLockRef.current.has(lockKey) ||
      (activeStudio.ritualDateKey === todayKey &&
        activeStudio.completedRitualsToday.includes(ritualId));
    if (alreadyDoneToday) {
      return;
    }
    claimedRitualsLockRef.current.add(lockKey);

    recordActivityHeatmapAction('care');
    recordDailyStreakStep('care', profile?.streakCount ?? 0);
    if (user && uid) {
      void completeSanctuaryRitual(uid, studioDoc, ritualId);
    } else {
      setGuestStudio((prev) => {
        const prior = prev.ritualDateKey === todayKey ? prev.completedRitualsToday : [];
        const nextRituals = Array.from(new Set([...prior, ritualId])).slice(0, 3);
        const alreadyBondedToday = prev.lastBondDate === todayKey;
        const nextBond = alreadyBondedToday
          ? Math.max(1, prev.bondingDays)
          : Math.min(3650, (prev.bondingDays ?? 0) + 1);
        const nextHistory = Array.from(new Set([...prev.careHistoryDates, todayKey])).slice(-30);
        return {
          ...prev,
          completedRitualsToday: nextRituals,
          ritualDateKey: todayKey,
          bondingDays: nextBond,
          lastBondDate: todayKey,
          careHistoryDates: nextHistory,
        };
      });
    }

    awardProgress({
      seedsEarned: 15,
      sunDropsEarned: 2,
      badgeIds: ['first_sunbeam'],
    });
    void sproutForestItem(
      'sunflower',
      profile?.displayName ?? activeStudio.petName,
      `Cared for ${activeStudio.petName} in the Sanctuary!`,
    );
  };

  const handleFlamingoVictory = (
    score: number,
    unlockedColorId: string | null,
    details?: FlamingoVictoryDetails,
  ) => {
    recordActivityHeatmapAction('game');
    const shardsEarned = details?.starShardsEarned ?? 0;
    const cosmicMatch = unlockedColorId
      ? COSMIC_RARE_PALETTES.find((c) => c.id === unlockedColorId)
      : undefined;

    if (user && uid) {
      void recordFlamingoVictory(uid, studioDoc, score, unlockedColorId, shardsEarned);
    } else {
      setGuestStudio((prev) => ({
        ...prev,
        flamingoWins: (prev.flamingoWins ?? 0) + 1,
        flamingoBestScore: Math.max(prev.flamingoBestScore ?? 0, score),
        starShards: (prev.starShards ?? 0) + shardsEarned,
        unlockedCosmicColors: unlockedColorId
          ? Array.from(new Set([...prev.unlockedCosmicColors, unlockedColorId])).slice(0, 8)
          : prev.unlockedCosmicColors,
        unlockedPalettes: cosmicMatch
          ? Array.from(new Set([...prev.unlockedPalettes, cosmicMatch.primaryHex.toLowerCase()])).slice(0, 30)
          : prev.unlockedPalettes,
      }));
    }

    awardProgress({
      seedsEarned: 40,
      sunDropsEarned: 50,
      badgeIds: ['cloud_clearer'],
    });
    void sproutForestItem(
      'sunflower',
      profile?.displayName ?? activeStudio.petName,
      'Rescued the Milky Way Flamingo!',
    );
  };

  const handleDailyHighScoreBonus = (summaryLabel: string) => {
    awardProgress({
      seedsEarned: 20,
      sunDropsEarned: DAILY_HIGH_SCORE_BONUS_SUN_DROPS,
    });
    triggerPastelConfetti();
    emitSunbeamPetEvent({
      type: 'custom_unlock',
      text: `New Personal Best in ${summaryLabel}! +${DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Sun Drops Daily Bonus 🏆`,
      pose: 'hop',
    });
  };

  const handleImportBackupMerge = async (backup: SunbeamPortableBackup) => {
    mergeActivityHeatmap(backup.activityHeatmap);

    if (user && uid) {
      await mergePortableBackupToFirestore(
        uid,
        {
          companion: companionDoc,
          studio: studioDoc,
          studyGoals: studyGoalsDoc,
          studyItems: studyItemsDoc,
          savedSongs: savedSongsDoc,
        },
        backup,
        profile?.displayName ?? user.displayName ?? 'Cozy Host',
      );
      return;
    }

    setGuestCompanion((prev) => ({
      ...prev,
      sunDrops: Math.max(prev.sunDrops, backup.sunDrops),
      affectionXp: Math.max(prev.affectionXp, backup.companion.affectionXp),
      seedsXp: Math.max(prev.seedsXp, backup.companion.seedsXp),
      level: Math.max(prev.level, backup.companion.level),
      unlockedBadges: Array.from(
        new Set([...prev.unlockedBadges, ...(backup.companion.unlockedBadges ?? [])]),
      ).slice(0, 20),
    }));

    // Never overwrite supporter perks, uid, email, or admin fields on import
    setGuestStudio((prev) => ({
      ...prev,
      starShards: Math.max(prev.starShards ?? 0, backup.starShards),
      unlockedCosmicColors: Array.from(
        new Set([...prev.unlockedCosmicColors, ...backup.studio.unlockedCosmicColors]),
      ).slice(0, 8),
      unlockedSpecies: Array.from(
        new Set([...prev.unlockedSpecies, ...backup.studio.unlockedSpecies]),
      ).slice(0, 16),
      unlockedPalettes: Array.from(
        new Set([...prev.unlockedPalettes, ...backup.studio.unlockedPalettes]),
      ).slice(0, 30),
      unlockedPatterns: Array.from(
        new Set([...prev.unlockedPatterns, ...backup.studio.unlockedPatterns]),
      ).slice(0, 10),
      unlockedAccessories: Array.from(
        new Set([...prev.unlockedAccessories, ...backup.studio.unlockedAccessories]),
      ).slice(0, 12),
      unlockedBeakGradients: Array.from(
        new Set([...prev.unlockedBeakGradients, ...backup.studio.unlockedBeakGradients]),
      ).slice(0, 8),
      bondingDays: Math.max(prev.bondingDays ?? 1, backup.studio.bondingDays),
      lastBondDate: prev.lastBondDate || backup.studio.lastBondDate,
      careHistoryDates: Array.from(
        new Set([...prev.careHistoryDates, ...backup.studio.careHistoryDates]),
      ).slice(-30),
      flamingoWins: Math.max(prev.flamingoWins ?? 0, backup.studio.flamingoWins),
      flamingoBestScore: Math.max(prev.flamingoBestScore ?? 0, backup.studio.flamingoBestScore),
    }));

    setGuestStudyGoals((prev) => {
      const mergedCheckIns = [...prev.checkIns];
      for (const chk of backup.studyGoals.checkIns) {
        if (
          !mergedCheckIns.some(
            (e) => e.id === chk.id || (e.dateKey === chk.dateKey && e.note === chk.note),
          )
        ) {
          mergedCheckIns.push(chk);
        }
      }
      return {
        ...prev,
        mainGoal: prev.mainGoal || backup.studyGoals.mainGoal,
        checkIns: mergedCheckIns.slice(0, 20),
      };
    });

    setGuestStudyItems((prev) => {
      const incoming: StudyPinboardItem[] = backup.studyItems
        .filter(
          (it) =>
            !prev.some(
              (e) => e.id === it.id || (e.title === it.title && e.kind === it.kind),
            ),
        )
        .map((it) => ({
          id: it.id,
          userId: 'guest',
          kind: it.kind,
          title: it.title,
          body: it.body,
          backText: it.backText,
          done: it.done,
          imageDataUrl: '',
          createdAtMs: it.createdAtMs,
        }));
      return [...incoming, ...prev].slice(0, 60);
    });

    setGuestSavedSongs((prev) => {
      const incoming = backup.savedSongs
        .filter((s) => !prev.some((e) => e.songId === s.songId))
        .map((s) => ({ ...s, userId: 'guest' }));
      return [...incoming, ...prev].slice(0, 40);
    });

    if (backup.room) {
      setGuestRoom({
        userId: 'guest',
        weather: backup.room.weather,
        theme: backup.room.theme,
        items: backup.room.items,
      });
    }
  };

  const handleMoodAction = (mood: MoodConciergeChoice) => {
    if (mood === 'stressed') {
      setBreatheOpen(true);
      return;
    }
    if (mood === 'bored') {
      switchTab('playground');
      return;
    }
    if (mood === 'focus') {
      window.dispatchEvent(new CustomEvent('sunbeam-activate-focus'));
      switchTab('study');
      return;
    }
    switchTab('lounge');
  };

  const handleOpenDirectRoomId = (roomId: string) => {
    const clean = roomId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!/^[a-zA-Z0-9_-]{4,128}$/.test(clean)) {
      setDirectRoomError('This 1-on-1 room link appears incomplete or invalid.');
      return;
    }
    setDirectRoomError(null);
    setActiveDirectRoomId(clean);
    setActiveTab('lounge');
    try {
      const url = new URL(window.location.href);
      const hashKey = inferRoomModeFromId(clean) === 'group' ? 'grouproom' : 'chatroom';
      url.hash = `${hashKey}=${clean}`;
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history restrictions
    }
    window.setTimeout(() => {
      document.getElementById('direct-cozy-room')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleStartDirectRoom = async (roomMode: DirectRoomMode = 'direct') => {
    if (roomMode === 'group') {
      if (creatingGroupRoom) return;
      setCreatingGroupRoom(true);
    } else {
      if (creatingDirectRoom) return;
      setCreatingDirectRoom(true);
    }
    setDirectRoomError(null);
    try {
      const passport = readCountryPassport();
      const created = await createDirectRoom({
        visitorId: getOrCreateVisitorSessionId(),
        label: profile?.displayName ?? activeStudio.petName ?? 'Host',
        countryCode: passport.homeCountryCode || 'WLD',
        roomMode,
        pet: {
          species: activeStudio.species,
          petName: activeStudio.petName || 'Pippa',
          primaryColor: activeStudio.primaryColor,
          secondaryColor: activeStudio.secondaryColor,
          pattern: activeStudio.pattern,
          accessory: activeStudio.accessory,
        },
      });
      playSfx('chime');
      handleOpenDirectRoomId(created.id);
    } catch (err) {
      setDirectRoomError(formatFriendlyDirectRoomError(err));
    } finally {
      if (roomMode === 'group') {
        setCreatingGroupRoom(false);
      } else {
        setCreatingDirectRoom(false);
      }
    }
  };

  const handleSurpriseMe = () => {
    const pick = Math.floor(Math.random() * 5);
    if (pick === 0) {
      setFlamingoGameOpen(true);
    } else if (pick === 1) {
      window.dispatchEvent(new CustomEvent('sunbeam-open-radio'));
    } else if (pick === 2) {
      setRequestedPlaygroundTool('internet');
      switchTab('playground');
    } else if (pick === 3) {
      setRequestedPlaygroundTool('fidget');
      switchTab('playground');
    } else {
      setActiveTab('today');
      setTodayDrawers((prev) => ({ ...prev, activities: true }));
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = window.setTimeout(() => {
        document.getElementById('kindred-mood')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  };

  const toggleTodayDrawer = (drawer: 'challenges' | 'activities' | 'community') => {
    setTodayDrawers((prev) => ({ ...prev, [drawer]: !prev[drawer] }));
  };

  const handlePlayTodayChallenge = () => {
    setTodayDrawers((prev) => ({ ...prev, challenges: true }));
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      document.getElementById('today-challenges-drawer')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  // Wave 2 Handlers (Language Lab Lock, Retro Jukebox, Study Room, Referrals)
  const handleSaveSongLock = async (payload: {
    songId: string;
    title: string;
    artist: string;
    language: string;
    youtubeId: string;
    isCustom: boolean;
    customLines: string[];
    masteredLineIds: string[];
    isCompleted: boolean;
  }) => {
    if (user && uid) {
      await saveLanguageSongLock(uid, payload);
      return;
    }
    const safeId = sanitizeFirestoreId(payload.songId, `song_${Date.now()}`);
    setGuestSavedSongs((prev) => {
      const nextEntry: SavedSongProgress = {
        userId: 'guest',
        songId: safeId,
        title: payload.title,
        artist: payload.artist,
        language: payload.language,
        youtubeId: payload.youtubeId,
        isCustom: payload.isCustom,
        customLines: payload.customLines,
        masteredLineIds: payload.masteredLineIds,
        isCompleted: payload.isCompleted,
      };
      const others = prev.filter((s) => s.songId !== safeId);
      return [nextEntry, ...others].slice(0, 30);
    });
  };

  const handleDeleteSavedSong = async (songId: string) => {
    if (user && uid) {
      await deleteSavedSong(uid, songId);
      return;
    }
    setGuestSavedSongs((prev) => prev.filter((s) => s.songId !== songId));
  };

  const handleSaveJukeboxClassic = async (vinyl: ClassicVinylRecord) => {
    if (user && uid) {
      await saveJukeboxClassic(uid, {
        trackId: vinyl.id,
        title: vinyl.title,
        artist: vinyl.artist,
        year: vinyl.year,
        youtubeId: vinyl.youtubeId,
        story: vinyl.story,
      });
      return;
    }
    setGuestJukebox((prev) => {
      if (prev.some((t) => t.trackId === vinyl.id)) return prev;
      const entry: SavedJukeboxTrack = {
        userId: 'guest',
        trackId: vinyl.id,
        title: vinyl.title,
        artist: vinyl.artist,
        year: vinyl.year,
        youtubeId: vinyl.youtubeId,
        story: vinyl.story,
        savedAtMs: Date.now(),
      };
      return [entry, ...prev].slice(0, 30);
    });
  };

  const handleRemoveJukeboxVinyl = async (trackId: string) => {
    if (user && uid) {
      await removeJukeboxClassic(uid, trackId);
      return;
    }
    setGuestJukebox((prev) => prev.filter((t) => t.trackId !== trackId));
  };

  const handleSaveStudyMainGoal = async (mainGoal: string) => {
    if (user && uid) {
      await saveStudyMainGoal(uid, studyGoalsDoc, mainGoal);
      return;
    }
    setGuestStudyGoals((prev) => ({ ...prev, mainGoal: mainGoal.trim().slice(0, 160) }));
  };

  const handleLogStudyCheckIn = async (mood: 'forward' | 'struggled', note: string) => {
    if (user && uid) {
      await addStudyGoalCheckIn(uid, studyGoalsDoc, mood, note);
      return;
    }
    setGuestStudyGoals((prev) => ({
      ...prev,
      checkIns: [
        {
          id: `chk_${Date.now()}`,
          dateKey: todayKey,
          mood,
          note: note.trim().slice(0, 220),
        },
        ...prev.checkIns,
      ].slice(0, 20),
    }));
  };

  const handleAddStudyItem = async (item: {
    kind: StudyPinboardKind;
    title: string;
    body: string;
    backText?: string;
    imageDataUrl?: string;
  }) => {
    if (user && uid) {
      await createStudyPinboardItem(uid, item);
      return;
    }
    const localItem: StudyPinboardItem = {
      id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: 'guest',
      kind: item.kind,
      title: item.title.trim().slice(0, 120),
      body: item.body.trim().slice(0, 400),
      backText: (item.backText ?? '').trim().slice(0, 300),
      done: false,
      imageDataUrl: (item.imageDataUrl ?? '').slice(0, 210000),
      createdAtMs: Date.now(),
    };
    setGuestStudyItems((prev) => [localItem, ...prev].slice(0, 50));
  };

  const handleToggleStudyItem = async (itemId: string, nextDone: boolean) => {
    if (user && uid) {
      await toggleStudyNoteDone(uid, itemId, nextDone);
      return;
    }
    setGuestStudyItems((prev) =>
      prev.map((row) => (row.id === itemId ? { ...row, done: nextDone } : row)),
    );
  };

  const handleDeleteStudyItem = async (itemId: string) => {
    if (user && uid) {
      await deleteStudyPinboardItem(uid, itemId);
      return;
    }
    setGuestStudyItems((prev) => prev.filter((row) => row.id !== itemId));
  };

  const [audioHeaderState, setAudioHeaderState] = useState<{ active: boolean; expanded: boolean }>({
    active: false,
    expanded: false,
  });

  useEffect(() => {
    const onAudioState = (ev: Event) => {
      const detail = (ev as CustomEvent<{ active?: boolean; expanded?: boolean }>).detail;
      setAudioHeaderState({
        active: Boolean(detail?.active),
        expanded: Boolean(detail?.expanded),
      });
    };
    window.addEventListener('sunbeam-audio-state', onAudioState);
    return () => window.removeEventListener('sunbeam-audio-state', onAudioState);
  }, []);

  const handleSendNudge = async (friendUid: string) => {
    if (!user || !uid) return;
    await sendReferralNudge(uid, profile?.displayName ?? user.displayName ?? 'A Friend', friendUid);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2D2622] flex flex-col overflow-x-clip">
      {/* Top Bar — 5 concise primary tabs + My Space & Profile right + slide-out drawer <900px */}
      <header className="w-full border-b border-[#E5DDD0] bg-[#FAF7F2]/95 sticky top-0 z-30 backdrop-blur-xs">
        <div className="max-w-[1440px] mx-auto px-2 sm:px-5 py-2.5 flex items-center justify-between gap-1 sm:gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="min-[900px]:hidden inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => switchTab('today')}
              className="font-display text-[17px] sm:text-xl font-semibold tracking-tight text-[#2D2622] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3A543D]"
            >
              Sunbeam
            </button>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden min-[900px]:flex items-center gap-3 xl:gap-4 text-xs xl:text-[13px] font-medium text-[#6B5E55]"
          >
            {PRIMARY_NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
                    isActive
                      ? 'text-[#2D2622] font-semibold underline decoration-[#AC5338] decoration-2 underline-offset-4'
                      : 'hover:text-[#2D2622]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('sunbeam-toggle-audio-drawer'))}
              aria-expanded={audioHeaderState.expanded}
              aria-label="Open Cozy Audio and Live Radio"
              title="Cozy Audio & Live Radio"
              className={`md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                audioHeaderState.active
                  ? 'border-[#E5D39E] bg-[#2D2622] text-[#E5B869]'
                  : 'border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622]'
              }`}
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Quick jump search (Ctrl or Cmd + K)"
              title="Quick jump (Ctrl/Cmd + K)"
              className="inline-flex items-center justify-center gap-1.5 w-9 h-10 sm:w-auto sm:min-h-[40px] sm:px-2.5 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#6B5E55] hover:text-[#2D2622] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden xl:inline text-[10px] font-sans px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#E5DDD0] text-[#8E7F74]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => switchTab('myspace')}
              className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'myspace'
                  ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                  : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>My Space</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="hidden min-[900px]:inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#6B5E55] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{profile?.displayName?.split(' ')[0] ?? 'Signed in'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn || !authReady}
                className="hidden min-[900px]:inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{signingIn ? '...' : 'Sign in'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setBreatheOpen(true)}
              className="hidden min-[900px]:inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#7D9B82] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              <span>60s Reset</span>
            </button>

            <a
              href={SUPPORT_CONFIG.buyMeACoffeeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={celebrateSupportClick}
              className="inline-flex items-center gap-1 min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-[11px] sm:text-xs font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AC5338]"
            >
              <Coffee className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Buy Me a Tea</span>
              <span className="sm:hidden">Tea</span>
            </a>

            <a
              href={SUPPORT_CONFIG.paypalUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={celebrateSupportClick}
              className="hidden min-[900px]:inline-flex items-center gap-1 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] hover:bg-[#E3ECE4] text-[#3A543D] text-xs font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D]"
            >
              <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>PayPal</span>
            </a>
          </div>
        </div>
      </header>

      {/* Slide-Out Mobile & Tablet Navigation Drawer (<900px) */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 min-[900px]:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#2D2622]/45 backdrop-blur-[2px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-[82%] max-w-[320px] h-full bg-[#FAF7F2] border-r border-[#E4DACE] shadow-2xl p-5 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
                <span className="font-display text-xl font-semibold text-[#2D2622]">Sunbeam</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-[#2D2622] cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-1.5">
                {PRIMARY_NAV_TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => switchTab(tab.id)}
                      className={`w-full text-left min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#3A543D] text-[#FFFDF9]'
                          : 'bg-[#FFFDF9] border border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => switchTab('myspace')}
                  className={`w-full flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'myspace'
                      ? 'bg-[#AC5338] text-[#FFFDF9]'
                      : 'bg-[#FFFDF9] border border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
                  }`}
                >
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                  <span>My Cozy Home &amp; Pet</span>
                </button>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-[#E5DDD0] space-y-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    void handleSignOut();
                  }}
                  className="w-full flex items-center justify-between min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] text-xs font-semibold text-[#6B5E55] cursor-pointer"
                >
                  <span className="truncate">
                    Signed in as {profile?.displayName?.split(' ')[0] ?? 'Friend'}
                  </span>
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    void handleSignIn();
                  }}
                  disabled={signingIn || !authReady}
                  className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  window.dispatchEvent(new CustomEvent('sunbeam-toggle-audio-drawer'));
                }}
                className="md:hidden w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#453B35] bg-[#2D2622] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-[#E5B869]" aria-hidden="true" />
                <span>Cozy Audio &amp; Live Radio</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  setBreatheOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#7D9B82] bg-[#E3ECE4] text-[#3A543D] text-xs font-semibold cursor-pointer"
              >
                <Wind className="w-4 h-4" aria-hidden="true" />
                <span>60-Second Calm Reset</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <a
                  href={SUPPORT_CONFIG.buyMeACoffeeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={celebrateSupportClick}
                  className="flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#AC5338] text-[#FFFDF9] text-xs font-semibold"
                >
                  <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tea Tip</span>
                </a>
                <a
                  href={SUPPORT_CONFIG.paypalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={celebrateSupportClick}
                  className="flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] text-[#3A543D] text-xs font-semibold"
                >
                  <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                  <span>PayPal</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      )}

      {authError && (
        <div className="bg-[#F7E8E2] border-b border-[#D9A797] px-6 py-2.5 text-center text-xs text-[#2D2622]">
          {authError}
        </div>
      )}

      {referralUnlockedNotice && (
        <div className="bg-[#E3ECE4] border-b border-[#7D9B82] px-6 py-2.5 flex items-center justify-center gap-3 text-xs font-medium text-[#3A543D]">
          <span>{referralUnlockedNotice}</span>
          <button
            type="button"
            onClick={() => setReferralUnlockedNotice(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {unreadNudges.length > 0 && (
        <div className="bg-[#FBF2DC] border-b border-[#E5D39E] px-6 py-2.5 flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-[#7A5410] animate-gentle-appear">
          <span>
            {unreadNudges[0].fromName} sent you a Warm Nudge 👋 — wishing you bright focus and gentle energy today!
          </span>
          <button
            type="button"
            onClick={() => void dismissReferralNudge(unreadNudges[0].id)}
            className="px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#E5D39E] text-[#2D2622] font-semibold cursor-pointer"
          >
            Wave Back &amp; Dismiss
          </button>
        </div>
      )}

      {ecosystemPokes.length > 0 && (
        <div className="bg-[#E3ECE4] border-b border-[#7D9B82] px-6 py-2.5 flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-[#3A543D] animate-gentle-appear">
          <span>
            {ecosystemPokes[0].fromName} watered your {ecosystemPokes[0].elementKind} in the Living Ecosystem 💧👋
          </span>
          <button
            type="button"
            onClick={() => void dismissEcosystemPoke(ecosystemPokes[0].id)}
            className="px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#7D9B82] text-[#2D2622] font-semibold cursor-pointer"
          >
            Thank &amp; Dismiss
          </button>
        </div>
      )}

      <main id="top" className="flex-1">
        {activeTab === 'today' && (
          <ErrorBoundary key="today" inline sectionName="Today">
            {/* Above-the-Fold Essentials: (1) One-line value prop, (2) Live Global Mascot Stage, (3) 3 instant actions */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                <h1
                  className="font-display font-semibold tracking-tight text-[#2D2622] leading-tight text-balance"
                  style={{ fontSize: 'clamp(1.45rem, 2.5vw, 2.1rem)' }}
                >
                  A quiet, ad-free corner to breathe, play, and brighten your day.
                </h1>
                <p className="text-xs text-[#6B5E55] whitespace-nowrap shrink-0">
                  Ad-free · No paywalls · Worldwide cozy stage
                </p>
              </div>

              <LiveGlobalMascotStage
                stage={globalMascotStage}
                isSignedIn={Boolean(user)}
                defaultSupporterName={profile?.displayName ?? user?.displayName ?? 'Cozy Supporter'}
                onSignIn={handleSignIn}
                onPublishStage={handlePublishGlobalStage}
                onTipSupported={handleSupportSprout}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={handlePlayTodayChallenge}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-2xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Play today’s challenge</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('sunbeam-open-radio'))}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-2xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Music2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Tune world radio</span>
                </button>

                <button
                  type="button"
                  onClick={() => switchTab('myspace')}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-2xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <PawPrint className="w-4 h-4 text-[#AC5338] shrink-0" aria-hidden="true" />
                  <span>Meet your pet</span>
                </button>
              </div>

              {inviteFeedback && (
                <p
                  className="text-xs font-medium text-[#3A543D] animate-gentle-appear"
                  aria-live="polite"
                >
                  {inviteFeedback}
                </p>
              )}

              {/* Daily 3-Step Sunbeam Streak + Milestone Badges */}
              <DailyThreeStepStreak
                compact
                externalStreakCount={profile?.streakCount ?? 0}
                externalLastCheckInDate={profile?.lastCheckInDate}
                onJumpToStep={(step: DailyStreakStepId) => {
                  if (step === 'challenge') {
                    handlePlayTodayChallenge();
                  } else if (step === 'sprint') {
                    switchTab('study');
                  } else {
                    switchTab('myspace');
                  }
                }}
                onOpenShareCard={handleOpenShareCard}
              />

              {/* Ready Time Capsules surface immediately if unlocked */}
              <TimeCapsuleHomepageBanner
                readyCapsules={readyCapsules}
                onOpenCapsule={handleOpenCapsule}
              />
            </section>

            {/* Collapsed Expandable Drawers for Secondary Today Modules */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 space-y-4">
              {/* Drawer 1: Today's Challenge, Co-Op & Daily Check-In */}
              <div
                id="today-challenges-drawer"
                className="rounded-2xl border border-[#E4DACE] bg-[#FFFDF9] overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={todayDrawers.challenges}
                  onClick={() => toggleTodayDrawer('challenges')}
                  className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#3A543D] mb-0.5">
                      Daily Challenges &amp; Streak
                    </p>
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-[#2D2622]">
                      Co-Op Goal, Check-In, Lyric Mystery &amp; Riddle
                    </h2>
                    <p className="text-xs text-[#6B5E55] truncate mt-0.5">
                      Log your daily streak, contribute to the hourly golden-hour milestone, and solve today’s puzzles.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] text-xs font-semibold text-[#2D2622] whitespace-nowrap shrink-0">
                    <span>{todayDrawers.challenges ? 'Collapse' : 'Expand'}</span>
                    {todayDrawers.challenges ? (
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {todayDrawers.challenges && (
                  <div className="border-t border-[#E5DDD0] bg-[#FAF7F2]/60">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
                      <HourlyCoopChallengeBanner
                        user={user}
                        onGoldenHourChange={setGoldenHourActive}
                        onQuickSparkReward={() =>
                          awardProgress({
                            seedsEarned: 5,
                            sunDropsEarned: 1,
                          })
                        }
                      />

                      <div className="mt-6">
                        <DailyCheckInCard
                          user={user}
                          profile={profile}
                          onSignIn={handleSignIn}
                          signingIn={signingIn}
                          onStreakCheckIn={handleStreakMilestoneCheckIn}
                        />
                      </div>
                    </div>

                    <TodaysSunbeamHub
                      user={user}
                      companionState={activeCompanion}
                      dailyOverride={dailyOverride}
                      onSignIn={handleSignIn}
                      onLyricMysterySolved={() => {
                        awardProgress({
                          seedsEarned: 25,
                          sunDropsEarned: 2,
                          badgeIds: ['first_sunbeam'],
                          lyricMysterySolved: true,
                        });
                        void sproutForestItem(
                          'sunflower',
                          profile?.displayName ?? 'Visitor',
                          'Solved today’s Lyric Mystery!',
                        );
                      }}
                      onRiddleSolved={() => {
                        awardProgress({
                          questId: 'riddle',
                          seedsEarned: 35,
                          sunDropsEarned: 4,
                          badgeIds: ['first_sunbeam'],
                          riddleSolved: true,
                        });
                        void sproutForestItem(
                          'tree',
                          profile?.displayName ?? 'Visitor',
                          'Solved today’s Cozy Riddle!',
                        );
                      }}
                      onPollVoted={() => {
                        awardProgress({
                          seedsEarned: 15,
                          sunDropsEarned: 2,
                          badgeIds: ['first_sunbeam'],
                        });
                      }}
                      onOpenSecretReward={(kind) => handleOpenReward(kind, null)}
                      onOpenShareCard={handleOpenShareCard}
                      onMoodAction={handleMoodAction}
                    />
                  </div>
                )}
              </div>

              {/* Drawer 2: Calm Activities & Kindred Mood Notes */}
              <div
                id="activities"
                className="rounded-2xl border border-[#E4DACE] bg-[#FFFDF9] overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={todayDrawers.activities}
                  onClick={() => toggleTodayDrawer('activities')}
                  className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#3A543D] mb-0.5 tabular-nums">
                      Interactive Joy · {completedCount} of {ACTIVITIES.length} done today
                    </p>
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-[#2D2622]">
                      Trivia, Worry Shredder, Instant Joy &amp; Peer Notes
                    </h2>
                    <p className="text-xs text-[#6B5E55] truncate mt-0.5">
                      Gentle 1-minute resets plus anonymous encouragement matched to your mood.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] text-xs font-semibold text-[#2D2622] whitespace-nowrap shrink-0">
                    <span>{todayDrawers.activities ? 'Collapse' : 'Expand'}</span>
                    {todayDrawers.activities ? (
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {todayDrawers.activities && (
                  <div className="border-t border-[#E5DDD0] bg-[#F4EFE6]/70 p-5 sm:p-8 space-y-6">
                    <div
                      className="grid grid-cols-1 md:grid-cols-3 gap-4"
                      role="tablist"
                      aria-label="Joy activities"
                    >
                      {ACTIVITIES.map((item) => {
                        const isActive = activeActivity === item.id;
                        const isDone = isActivityCompleted(item.id);

                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setActiveActivity(item.id)}
                            className={`text-left rounded-2xl p-5 border transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D] ${
                              isActive
                                ? 'bg-[#FFFDF9] border-[#3A543D] shadow-xs'
                                : 'bg-[#FAF7F2] border-[#E4DACE] hover:border-[#C9BCAE] hover:bg-[#FFFDF9]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2 text-xs">
                              <span className="text-[#6B5E55] tabular-nums">{item.meta}</span>
                              {isDone && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#3A543D] whitespace-nowrap shrink-0">
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Done</span>
                                </span>
                              )}
                            </div>
                            <h3 className="text-lg font-semibold text-[#2D2622] mb-1.5">
                              {item.number} {item.title}
                            </h3>
                            <p className="text-sm text-[#6B5E55] leading-relaxed">{item.description}</p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-10">
                      {activeActivity === 'trivia' && (
                        <TriviaActivity
                          onComplete={() => handleCompleteActivity('trivia', 'video')}
                        />
                      )}
                      {activeActivity === 'shredder' && (
                        <WorryShredderActivity
                          onComplete={() => handleCompleteActivity('shredder', 'recipe')}
                        />
                      )}
                      {activeActivity === 'joy' && (
                        <InstantJoyActivity
                          onComplete={() => handleCompleteActivity('joy', 'quote')}
                        />
                      )}
                    </div>

                    <div id="kindred-mood">
                      <KindredMoodMatch
                        user={user}
                        displayName={profile?.displayName ?? user?.displayName ?? 'Warm Neighbor'}
                        onSignIn={handleSignIn}
                        onShared={() =>
                          awardProgress({
                            seedsEarned: 10,
                            sunDropsEarned: 1,
                          })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Drawer 3: Side Quests, Kindness Roulette, Good News & Sharing */}
              <div
                id="today-community-drawer"
                className="rounded-2xl border border-[#E4DACE] bg-[#FFFDF9] overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={todayDrawers.community}
                  onClick={() => toggleTodayDrawer('community')}
                  className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#AC5338] mb-0.5">
                      Explore &amp; Connect
                    </p>
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-[#2D2622]">
                      Side Quests, Kindness Roulette, Good News &amp; Invites
                    </h2>
                    <p className="text-xs text-[#6B5E55] truncate mt-0.5">
                      Spin a kindness prompt, browse hopeful news, share a postcard, or launch Surprise Me.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] text-xs font-semibold text-[#2D2622] whitespace-nowrap shrink-0">
                    <span>{todayDrawers.community ? 'Collapse' : 'Expand'}</span>
                    {todayDrawers.community ? (
                      <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {todayDrawers.community && (
                  <div className="border-t border-[#E5DDD0]">
                    <div className="px-5 sm:px-6 py-4 bg-[#FAF7F2] border-b border-[#E5DDD0] flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleSurpriseMe}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E5D39E] bg-[#FBF2DC] hover:bg-[#F6E8C2] text-[#7A5410] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        <span>Surprise Me</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleOpenShareCard(
                            `Keeping a ${profile?.streakCount ?? 1}-day streak warm with ${activeCompanion.name}.`,
                          )
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                        <span>Share My Card</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCraftPocketOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D9A797] bg-[#F7E8E2] hover:bg-[#F1DAD1] text-[#AC5338] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Gift className="w-4 h-4" aria-hidden="true" />
                        <span>Pocket Sunbeam Gift</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleInviteFriend}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] hover:bg-[#E3ECE4] text-[#3A543D] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="w-4 h-4" aria-hidden="true" />
                        <span>Invite Friend (2x Drops)</span>
                      </button>
                    </div>

                    <RealWorldSideQuests
                      dailyOverride={dailyOverride}
                      onQuestCompleted={() =>
                        awardProgress({
                          seedsEarned: 30,
                          sunDropsEarned: 10,
                          badgeIds: ['first_sunbeam'],
                        })
                      }
                      onStatChallengeWin={(summary) => {
                        awardProgress({
                          seedsEarned: 25,
                          sunDropsEarned: 35,
                          badgeIds: ['first_sunbeam'],
                        });
                        window.dispatchEvent(new CustomEvent('sunbeam-coop-contribute', { detail: 1 }));
                        void sproutForestItem(
                          'sunflower',
                          profile?.displayName ?? activeStudio.petName,
                          summary,
                        );
                      }}
                      onDailyHighScoreBonus={handleDailyHighScoreBonus}
                      onOpenRewardsCatalog={() => handleOpenReward('video', null)}
                      onOpenShareCard={handleOpenShareCard}
                    />

                    <KindnessRouletteSection
                      isSignedIn={Boolean(user && emailVerified)}
                      onActCompleted={() => {
                        awardProgress({
                          seedsEarned: 30,
                          sunDropsEarned: 25,
                          badgeIds: ['first_sunbeam'],
                        });
                        void sproutForestItem(
                          'sunflower',
                          profile?.displayName ?? 'Warm Neighbor',
                          'Completed a Random Act of Kindness!',
                        );
                      }}
                      onTipClicked={handleSupportSprout}
                    />

                    <GoodNewsJoyFeed
                      user={user}
                      displayName={profile?.displayName ?? user?.displayName ?? activeStudio.petName}
                      onSignIn={handleSignIn}
                      onTrendReacted={(trendTitle) => {
                        awardProgress({
                          seedsEarned: 20,
                          sunDropsEarned: 15,
                          badgeIds: ['first_sunbeam'],
                        });
                        void sproutForestItem(
                          'sunflower',
                          profile?.displayName ?? activeStudio.petName,
                          `Shared joy with: ${trendTitle.slice(0, 32)}`,
                        );
                      }}
                      onOpenGratitudeWall={() => switchTab('lounge')}
                    />
                  </div>
                )}
              </div>
            </section>
          </ErrorBoundary>
        )}

        {activeTab === 'playground' && (
          <ErrorBoundary key="playground" inline sectionName="Playground & Radio">
            <PlaygroundSection
              user={user}
              displayName={profile?.displayName ?? user?.displayName ?? activeStudio.petName}
              studio={activeStudio}
              progress={playgroundProgress}
              savedRoom={activeSavedRoom}
              savedSongs={activeSavedSongs}
              savedJukeboxIds={activeSavedJukebox.map((t) => t.trackId)}
              shareRoomUrl={shareRoomUrl}
              onPreviewMyRoom={handleOpenMyRoomPreview}
              requestedTool={requestedPlaygroundTool}
              requestedSongId={requestedSongId}
              requestedCustomSong={requestedCustomSong}
              requestedVinylId={requestedVinylId}
              dailyOverride={dailyOverride}
              onSignIn={handleSignIn}
              onLanguageProgress={(completedSongId) => {
                recordActivityHeatmapAction('song');
                recordDailyStreakStep('challenge', profile?.streakCount ?? 0);
                awardProgress({
                  questId: 'song',
                  seedsEarned: completedSongId ? 35 : 15,
                  sunDropsEarned: completedSongId ? 3 : 1,
                  badgeIds: ['lyric_explorer'],
                });
              }}
              onSaveSongLock={handleSaveSongLock}
              onSaveJukeboxClassic={handleSaveJukeboxClassic}
              onSupportUnlocked={handleSupportSprout}
              onAwardTriviaXp={(xp) =>
                awardProgress({
                  seedsEarned: xp,
                  sunDropsEarned: 1,
                })
              }
              onArcadeProgress={(cleared) => {
                recordActivityHeatmapAction('game');
                const totalCleared = (playgroundProgress?.asteroidsCleared ?? 0) + cleared;
                awardProgress({
                  seedsEarned: 15,
                  sunDropsEarned: totalCleared >= 10 ? 2 : 1,
                  badgeIds: totalCleared >= 10 ? ['cloud_clearer'] : [],
                });
              }}
              onCloudHopFinish={(score, dropsCollected, starShardsEarned = 0) => {
                recordActivityHeatmapAction('game');
                awardProgress({
                  seedsEarned: Math.max(10, Math.min(40, Math.round(score / 40))),
                  sunDropsEarned: Math.max(1, dropsCollected),
                });
                if (starShardsEarned > 0) {
                  awardStarShards(starShardsEarned);
                }
              }}
              onDailyHighScoreBonus={handleDailyHighScoreBonus}
              onMemoryReward={(xpEarned, sunDropsEarned) => {
                recordActivityHeatmapAction('game');
                awardProgress({
                  seedsEarned: xpEarned,
                  sunDropsEarned,
                });
              }}
              onRoomSaved={(weather, items, theme: CozyRoomThemeId = 'attic_loft') => {
                recordActivityHeatmapAction('quest');
                awardProgress({
                  seedsEarned: 25,
                  sunDropsEarned: 2,
                  badgeIds: ['cozy_architect'],
                });
                if (user && uid && emailVerified) {
                  void syncSharedCozyRoom(
                    uid,
                    profile?.displayName ?? user.displayName ?? 'Cozy Host',
                    weather,
                    items,
                    activeStudio,
                    theme,
                  );
                } else {
                  setGuestRoom({
                    userId: 'guest',
                    weather,
                    theme,
                    items,
                  });
                }
              }}
              onOpenShareCard={handleOpenShareCard}
              onFireplaceReleased={() =>
                awardProgress({
                  seedsEarned: 15,
                  sunDropsEarned: 1,
                })
              }
              onOpenFlamingoGame={() => setFlamingoGameOpen(true)}
            />
          </ErrorBoundary>
        )}

        {activeTab === 'study' && (
          <ErrorBoundary key="study" inline sectionName="Study Room">
            <StudyRoomSection
              user={user}
              studio={activeStudio}
              studyGoals={activeStudyGoals}
              studyItems={activeStudyItems}
              capsules={activeCapsules}
              initialFocusPreset={requestedStudyPreset}
              petGrowthStage={petGrowthStage}
              onSignIn={handleSignIn}
              onSaveMainGoal={handleSaveStudyMainGoal}
              onLogCheckIn={handleLogStudyCheckIn}
              onAddStudyItem={handleAddStudyItem}
              onToggleStudyItem={handleToggleStudyItem}
              onDeleteStudyItem={handleDeleteStudyItem}
              onCreateCapsule={handleCreateCapsule}
              onOpenCapsule={handleOpenCapsule}
              onDeleteCapsule={handleDeleteCapsule}
              onOpenPlaygroundTool={(tool) => {
                setRequestedPlaygroundTool(tool);
                switchTab('playground');
              }}
              onOpenBreatheReset={() => setBreatheOpen(true)}
              onAwardStudyXp={(xp, sunDropsEarned = 1) =>
                awardProgress({
                  seedsEarned: xp,
                  sunDropsEarned,
                })
              }
            />
          </ErrorBoundary>
        )}

        {activeTab === 'lounge' && (
          <ErrorBoundary key="lounge" inline sectionName="Lounge">
            <div className="pb-24 sm:pb-32">
              <div className="py-8 sm:py-10 bg-[#FAF7F2]">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                  {directRoomError && (
                    <div
                      role="status"
                      className="lg:col-span-2 rounded-2xl border border-[#E2B7A9] bg-[#F7E8E2] px-4 py-3 text-xs font-medium text-[#AC5338] flex flex-wrap items-center justify-between gap-2 min-w-0"
                    >
                      <span className="break-words">{directRoomError}</span>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={creatingDirectRoom}
                          onClick={() => void handleStartDirectRoom('direct')}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {creatingDirectRoom ? 'Opening...' : 'Start Fresh 1-on-1 Room'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDirectRoomError(null)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#E2B7A9] bg-[#FFFDF9] text-[11px] font-semibold text-[#AC5338] cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  )}

                  {activeDirectRoomId && (
                    <div className="lg:col-span-2 order-1">
                      <DirectCozyRoomPanel
                        roomId={activeDirectRoomId}
                        studio={activeStudio}
                        growthStage={petGrowthStage}
                        onExitRoom={() => setActiveDirectRoomId(null)}
                        onStartFreshRoom={(mode) =>
                          void handleStartDirectRoom(mode ?? inferRoomModeFromId(activeDirectRoomId))
                        }
                        creatingFreshRoom={creatingDirectRoom || creatingGroupRoom}
                        onAwardSunDrops={(drops) =>
                          awardProgress({ sunDropsEarned: drops, seedsEarned: drops })
                        }
                      />
                    </div>
                  )}

                  <div
                    className={
                      activeDirectRoomId
                        ? 'lg:col-span-2 order-3'
                        : tableMatchActive
                          ? 'lg:col-span-2 order-1'
                          : tableKeyActive
                            ? 'lg:col-span-2 order-2'
                            : 'order-1'
                    }
                  >
                    {!activeDirectRoomId &&
                    !tableMatchActive &&
                    tableKeyPayoffFocused &&
                    !tableMatchExpandedInPayoff ? (
                      <div className="rounded-2xl border border-[#DFD5C6] bg-[#FFFDF9] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs sm:text-sm text-[#5C5047]">
                          <span className="font-semibold text-[#2D2622]">Table Match</span> ·
                          Collapsed while your Table Key room &amp; score are in focus.
                        </div>
                        <button
                          type="button"
                          onClick={() => setTableMatchExpandedInPayoff(true)}
                          className="px-3.5 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
                        >
                          Show Table Match
                        </button>
                      </div>
                    ) : !activeDirectRoomId ? (
                      <TableMatchSection
                        embedded
                        hidePassportStrip
                        studio={activeStudio}
                        growthStage={petGrowthStage}
                        onActivePhaseChange={setTableMatchActive}
                        onRoundFinished={(partnerCountry) => {
                          awardProgress({
                            seedsEarned: partnerCountry ? 20 : 10,
                            sunDropsEarned: partnerCountry ? 3 : 1,
                          });
                        }}
                      />
                    ) : null}
                  </div>

                  <div
                    className={
                      activeDirectRoomId
                        ? 'lg:col-span-2 order-2'
                        : tableKeyActive
                          ? 'lg:col-span-2 order-1'
                          : tableMatchActive
                            ? 'lg:col-span-2 order-2'
                            : 'order-2'
                    }
                  >
                    <TableKeySection
                      studio={activeStudio}
                      growthStage={petGrowthStage}
                      hashLaunch={tableKeyHashLaunch}
                      onActiveModeChange={(isActive) => {
                        setTableKeyActive(isActive);
                        if (isActive) setActiveDirectRoomId(null);
                      }}
                      onPayoffFocusChange={(focused) => {
                        setTableKeyPayoffFocused(focused);
                        if (focused) setTableMatchExpandedInPayoff(false);
                      }}
                      onRoomCompleted={() => {
                        awardProgress({
                          seedsEarned: 15,
                          sunDropsEarned: 2,
                        });
                      }}
                      onStartDirectRoom={() => void handleStartDirectRoom('direct')}
                      creatingDirectRoom={creatingDirectRoom}
                      onStartGroupRoom={() => void handleStartDirectRoom('group')}
                      creatingGroupRoom={creatingGroupRoom}
                      onOpenDirectRoomId={handleOpenDirectRoomId}
                      onDeletedDirectRoomId={(deletedId) => {
                        if (activeDirectRoomId === deletedId) {
                          clearKeyHashFromLocation();
                          setActiveDirectRoomId(null);
                        }
                      }}
                      onClearedAllDirectRooms={() => {
                        if (activeDirectRoomId) {
                          clearKeyHashFromLocation();
                          setActiveDirectRoomId(null);
                        }
                      }}
                    />
                  </div>

                  <div className="lg:col-span-2 order-4 pb-4">
                    <StandaloneCountryPassportBar
                      studio={activeStudio}
                      growthStage={petGrowthStage}
                    />
                  </div>
                </div>
              </div>

              <LiveCozyCafeSection
                user={user}
                displayName={profile?.displayName ?? user?.displayName ?? 'Cozy Guest'}
                avatarKind={activeCompanion.species}
                studio={activeStudio}
                onSignIn={handleSignIn}
                signingIn={signingIn}
              />

              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <NeighborhoodParkPlaydate
                  user={user}
                  ownerName={profile?.displayName ?? user?.displayName ?? 'Sunbeam Neighbor'}
                  bioBadge={
                    profile && profile.streakCount >= 3
                      ? `${profile.streakCount}-Day Streak Keeper`
                      : `${activeStudio.bondingDays}-Day Companion Bond`
                  }
                  studio={activeStudio}
                  growthStage={petGrowthStage}
                  onSignIn={handleSignIn}
                  onHighFiveReward={() =>
                    awardProgress({
                      seedsEarned: 10,
                      sunDropsEarned: 2,
                    })
                  }
                />
              </div>

              <CommunitySanctuarySection
                user={user}
                profile={profile}
                bookmarks={bookmarks}
                onSignIn={handleSignIn}
                onBottleSent={() => {
                  awardProgress({
                    questId: 'bottle',
                    seedsEarned: 30,
                    sunDropsEarned: 3,
                    badgeIds: ['ocean_friend'],
                  });
                  void sproutForestItem('mushroom', profile?.displayName ?? 'Visitor', 'Cast a Kindness Bottle to sea!');
                }}
                signingIn={signingIn}
              />
            </div>
          </ErrorBoundary>
        )}

        {activeTab === 'ecosystem' && (
          <ErrorBoundary key="ecosystem" inline sectionName="Living Ecosystem">
            <CommunitySunshineForest
              user={user}
              totalPlanted={forestTotalPlanted}
              plantings={forestPlantings}
              canDedicate={
                hasSupportedToday ||
                (activeCompanion.questDateKey === todayKey && activeCompanion.completedQuests.length >= 3)
              }
              defaultPlanterName={profile?.displayName ?? 'Sunbeam Friend'}
              onDedicateFlora={async (kind, planterName, wish) => {
                await sproutForestItem(kind, planterName, wish);
              }}
              onSupportUnlocked={handleSupportSprout}
              onWaveSent={() =>
                awardProgress({
                  seedsEarned: 10,
                  sunDropsEarned: 2,
                })
              }
              onPracticeCountrySong={handlePracticeCountrySong}
            />
          </ErrorBoundary>
        )}

        {activeTab === 'myspace' && (
          <ErrorBoundary key="myspace" inline sectionName="My Space">
            <PersonalSpaceView
              user={user}
              profile={profile}
              playgroundProgress={playgroundProgress}
              companion={activeCompanion}
              studio={activeStudio}
              initialSubTab={mySpaceInitialSubTab}
              requestedTool={requestedMySpaceTool}
              onConsumedRequestedTool={() => setRequestedMySpaceTool(null)}
              studyGoals={activeStudyGoals}
              studyItems={activeStudyItems}
              capsules={activeCapsules}
              savedRoom={activeSavedRoom}
              bookmarks={bookmarks}
              savedSongs={activeSavedSongs}
              savedJukebox={activeSavedJukebox}
              referrals={referralsDoc}
              shareRoomUrl={shareRoomUrl}
              onPreviewMyRoom={handleOpenMyRoomPreview}
              onSignIn={handleSignIn}
              signingIn={signingIn}
              onOpenRewardItem={(kind, itemId) => handleOpenReward(kind, itemId)}
              onJumpToSection={scrollToSection}
              onOpenPlaygroundTool={(tool) => {
                setRequestedPlaygroundTool(tool);
                switchTab('playground');
              }}
              onSaveStudioCustomization={handleSaveStudioCustomization}
              onUpdateRoomAppearance={handleQuickRoomAppearance}
              onUnlockCosmetic={handleUnlockSanctuaryCosmetic}
              onOpenFlamingoGame={() => setFlamingoGameOpen(true)}
              onPondQuestReward={(xpEarned, sunDropsEarned, starShardsEarned = 0) => {
                recordActivityHeatmapAction('quest');
                awardProgress({
                  seedsEarned: xpEarned,
                  sunDropsEarned,
                  badgeIds: ['first_sunbeam'],
                });
                if (starShardsEarned > 0) {
                  awardStarShards(starShardsEarned);
                }
              }}
              onResumeSavedSong={(songId) => {
                setRequestedSongId(songId);
                setRequestedPlaygroundTool('language');
                switchTab('playground');
              }}
              onDeleteSavedSong={handleDeleteSavedSong}
              onPlayJukeboxVinyl={(trackId) => {
                setRequestedVinylId(trackId);
                setRequestedPlaygroundTool('radio');
                switchTab('playground');
              }}
              onRemoveJukeboxVinyl={handleRemoveJukeboxVinyl}
              onSendNudge={handleSendNudge}
              onCopyReferralLink={handleCopyReferralLink}
              onOpenStudyRoom={() => switchTab('study')}
              onCareCompanion={handleCareCompanion}
              onCompleteSanctuaryRitual={handleCompleteSanctuaryRitual}
              onSaveMainGoal={handleSaveStudyMainGoal}
              onLogCheckIn={handleLogStudyCheckIn}
              onAddStudyItem={handleAddStudyItem}
              onToggleStudyItem={handleToggleStudyItem}
              onDeleteStudyItem={handleDeleteStudyItem}
              onCreateCapsule={handleCreateCapsule}
              onOpenCapsule={handleOpenCapsule}
              onDeleteCapsule={handleDeleteCapsule}
              onOpenBreatheReset={() => setBreatheOpen(true)}
              onAwardStudyXp={(xp, sunDropsEarned = 1) =>
                awardProgress({
                  seedsEarned: xp,
                  sunDropsEarned,
                })
              }
              onParkHighFiveReward={() =>
                awardProgress({
                  seedsEarned: 10,
                  sunDropsEarned: 2,
                })
              }
              onImportBackupMerge={handleImportBackupMerge}
              onOpenShareCard={handleOpenShareCard}
            />
          </ErrorBoundary>
        )}

        {/* Dual-Option Support Sunbeam Tip Section — Shown on Today (plus header links) */}
        {activeTab === 'today' && (
          <section id="philosophy" className="border-t border-[#E5DDD0] bg-[#E3ECE4]/55 py-14 lg:py-16">
            <div className="max-w-4xl mx-auto px-6 text-center">
              <p className="text-xs font-medium text-[#3A543D] mb-2">
                Free of ads · Free of paywalls
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#2D2622] mb-4 text-balance">
                Support Sunbeam &amp; keep the kettle warm
              </h2>
              <p className="text-base text-[#6B5E55] leading-relaxed max-w-xl mx-auto mb-8">
                {SUPPORT_CONFIG.tipMessage}
              </p>

              <CozyMilestoneBar tipCountBoost={tipBoostCount} />

              <SupportTipBar onTipClicked={handleSupportSprout} />

              <div className="mt-8 pt-6 border-t border-[#C6D8C8] flex flex-col items-center gap-3">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setCraftPocketOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Gift className="w-4 h-4" aria-hidden="true" />
                    <span>Craft a Pocket Sunbeam (15s Gift Link)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleInviteFriend}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#7D9B82] bg-[#FFFDF9] hover:bg-[#FAF7F2] text-[#3A543D] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Send a Sunbeam to a Friend (Double Sun Drops)</span>
                  </button>
                </div>
                <p className="text-xs text-[#6B5E55]">
                  Shares a custom gift link or warm invite to {getSunbeamOriginUrl()} and gifts +4 Sun Drops to {activeCompanion.name}.
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Quiet Footer with extra bottom clearance for sticky Cozy Audio bar */}
      <footer className="border-t border-[#E5DDD0] bg-[#FAF7F2] pb-28 sm:pb-32">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#6B5E55]">
          <span className="font-display text-sm font-semibold text-[#2D2622]">Sunbeam</span>
          <p>Made to brighten ordinary days · No tracking, no ads</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {activeTab === 'today' && (
              <>
                <a
                  href={SUPPORT_CONFIG.buyMeACoffeeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={celebrateSupportClick}
                  className="inline-flex items-center gap-1 text-[#AC5338] font-medium hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buy Me a Tea</span>
                </a>
                <a
                  href={SUPPORT_CONFIG.paypalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={celebrateSupportClick}
                  className="inline-flex items-center gap-1 text-[#3A543D] font-medium hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>PayPal</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="hover:text-[#2D2622] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Back to top
            </button>
          </div>
        </div>
      </footer>

      {/* Sticky Collapsible Cozy Soundscape Mixer & Sunbeam Radio (Bottom-Left) */}
      <CozySoundscapeMixer />

      {/* Global Interactive Running Cat, Pet Visits, Sparkle & Confetti Overlay */}
      <ScreenVisitorRunner />

      {/* Catch the Flamingo — 3-Stage Milky Way Expedition */}
      <CatchTheFlamingoGame
        isOpen={flamingoGameOpen}
        studio={activeStudio}
        onClose={() => setFlamingoGameOpen(false)}
        onVictory={handleFlamingoVictory}
        onDailyHighScoreBonus={handleDailyHighScoreBonus}
        onTipClicked={handleSupportSprout}
        onOpenShareCard={handleOpenShareCard}
      />

      {/* 60-Second Panic/Stress Relief Breathing Modal */}
      <BreatheResetModal
        isOpen={breatheOpen}
        onClose={() => setBreatheOpen(false)}
        onJumpToPlayground={() => switchTab('playground')}
        onSupportClicked={handleSupportSprout}
      />

      {/* Reward & Dual-Option Support Modal */}
      <RewardModal
        isOpen={modalOpen}
        initialReward={modalReward}
        initialItemId={modalItemId}
        focusSupportOnly={modalSupportOnly}
        user={user}
        bookmarks={bookmarks}
        onSignIn={handleSignIn}
        onOpenShareCard={handleOpenShareCard}
        onVisitMySpace={() => switchTab('myspace')}
        onClose={() => setModalOpen(false)}
      />

      {/* Viral Share Your Sunshine 9:16 Story & 4:5 Postcard Modal */}
      <SharePostcardModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        displayName={profile?.displayName ?? 'Sunbeam Friend'}
        streakCount={profile?.streakCount ?? 1}
        seedsXp={activeCompanion.seedsXp}
        companionName={activeStudio.petName}
        species={activeStudio.species}
        accessory={activeStudio.accessory}
        primaryColor={activeStudio.primaryColor}
        secondaryColor={activeStudio.secondaryColor}
        pattern={activeStudio.pattern}
        growthStage={petGrowthStage}
        unlockedBadges={activeCompanion.unlockedBadges}
        highlight={shareHighlight}
        statBadge={shareStatBadge}
      />

      {/* Custom Pocket Sunbeam Gift Link Crafter */}
      <PocketSunbeamCraftModal
        isOpen={craftPocketOpen}
        defaultSenderName={profile?.displayName ?? user?.displayName ?? 'A Sunbeam Friend'}
        onClose={() => setCraftPocketOpen(false)}
        onGiftCrafted={() =>
          awardProgress({
            seedsEarned: 25,
            sunDropsEarned: 4,
          })
        }
      />

      {/* Full-Screen Incoming Pocket Sunbeam Gift Box Unwrapping */}
      <PocketSunbeamUnwrapModal
        gift={incomingPocketGift}
        onExplore={() => {
          clearPocketSunbeamFromUrl();
          setIncomingPocketGift(null);
        }}
        onCraftOwn={() => {
          clearPocketSunbeamFromUrl();
          setIncomingPocketGift(null);
          setCraftPocketOpen(true);
        }}
      />

      {/* Wave 4: Invite-a-Friend Cozy Room Visit & Guestbook Modal (?room=<uid>) */}
      <CozyRoomVisitModal
        roomOwnerUid={visitingRoomUid}
        currentUser={user}
        currentUserName={profile?.displayName ?? user?.displayName ?? 'Visiting Friend'}
        localRoomFallback={activeSavedRoom}
        localStudioFallback={activeStudio}
        onSignIn={handleSignIn}
        onClose={handleCloseRoomVisit}
      />

      {/* Global Command Palette (Ctrl/Cmd + K) */}
      <CommandPaletteModal
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        studio={activeStudio}
        savedSongs={activeSavedSongs}
        onSelectTab={(tab) => switchTab(tab)}
        onLaunchPlayground={(tool) => {
          setRequestedPlaygroundTool(tool);
          switchTab('playground');
        }}
        onSelectRadioPreset={(presetId) => {
          window.dispatchEvent(new CustomEvent('sunbeam-open-radio', { detail: { presetId } }));
        }}
        onOpenFlamingoGame={() => setFlamingoGameOpen(true)}
        onOpenPetCare={() => {
          switchTab('myspace');
          if (scrollTimerRef.current !== null) {
            window.clearTimeout(scrollTimerRef.current);
          }
          scrollTimerRef.current = window.setTimeout(() => {
            document.getElementById('my-space')?.scrollIntoView({ behavior: 'smooth' });
          }, 80);
        }}
        onStartStudySprint={() => {
          switchTab('study');
        }}
        onOpenBreatheReset={() => setBreatheOpen(true)}
        onResumeSavedSong={(songId) => {
          setRequestedSongId(songId);
          setRequestedPlaygroundTool('language');
          switchTab('playground');
        }}
      />

      {/* Subtle Non-Blocking First-Action Prompt (Share PNG Card or Visit My Space) */}
      {firstActionNotice && (
        <aside
          role="status"
          aria-live="polite"
          className={`fixed right-3 md:right-4 z-30 w-[min(340px,calc(100vw-24px))] rounded-2xl border border-[#C6D8C8] bg-[#FFFDF9]/95 backdrop-blur-xs p-3.5 shadow-xl animate-gentle-appear ${
            focusTimerBanner?.active && activeTab !== 'study'
              ? 'bottom-28 md:bottom-16'
              : 'bottom-4 md:bottom-5'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#3A543D] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#AC5338] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  +{firstActionNotice.drops} Sun Drops · {firstActionNotice.reasonLabel}
                </span>
              </p>
              <p className="text-[11px] text-[#5C5047] mt-0.5 leading-snug">
                Save a 2x PNG keepsake or care for your companion in My Space.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFirstActionNotice(null)}
              aria-label="Dismiss first reward prompt"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#EAE2D7] bg-[#FAF7F2] text-[#6B5E55] hover:text-[#2D2622] shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const reason = firstActionNotice.reasonLabel;
                setFirstActionNotice(null);
                handleOpenShareCard(reason);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>Share PNG Card</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFirstActionNotice(null);
                switchTab('myspace');
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
            >
              <PawPrint className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Visit My Space</span>
            </button>
          </div>
        </aside>
      )}

      {/* Live Focus Timer Pill across tabs */}
      {focusTimerBanner?.active && activeTab !== 'study' && (
        <button
          type="button"
          onClick={() => switchTab('study')}
          title={`Focus sprint running: ${focusTimerBanner.taskLabel} — click to return to Study Room`}
          className="fixed bottom-14 right-3 md:bottom-4 md:right-4 z-30 inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border border-[#7D9B82] bg-[#E3ECE4]/95 hover:bg-[#D5E3D7] text-[#2D2622] shadow-lg backdrop-blur-xs text-xs font-semibold cursor-pointer animate-gentle-appear"
        >
          <Timer className="w-3.5 h-3.5 text-[#3A543D] animate-pulse" aria-hidden="true" />
          <span className="tabular-nums">
            {focusTimerBanner.phase === 'focus' ? 'Focus' : 'Break'}{' '}
            {String(Math.floor(focusTimerBanner.remainingSec / 60)).padStart(2, '0')}:
            {String(focusTimerBanner.remainingSec % 60).padStart(2, '0')}
          </span>
          <span className="hidden sm:inline max-w-[140px] truncate font-normal text-[#6B5E55]">
            · {focusTimerBanner.taskLabel}
          </span>
        </button>
      )}

      {/* Wave 4: 15-Second First-Time Visitor Spotlight Tour */}
      <WelcomeSpotlightOverlay
        suppressed={Boolean(
          incomingPocketGift ||
            visitingRoomUid ||
            adminOpen ||
            commandPaletteOpen ||
            initialDeepLink.isDeepLinked,
        )}
        onJumpToTab={(tab) => switchTab(tab)}
        onOpenWorldRadio={() => window.dispatchEvent(new CustomEvent('sunbeam-open-radio'))}
      />

      {/* Hidden Admin Control Center (tree-shaken out in clean HTML export) */}
      {__SUNBEAM_INCLUDE_ADMIN__ && AdminConsoleModal && adminOpen && (
        <Suspense fallback={null}>
          <AdminConsoleModal
            isOpen={adminOpen}
            user={user}
            onSignIn={handleSignIn}
            onClose={() => setAdminOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
