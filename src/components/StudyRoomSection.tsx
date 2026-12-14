import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BookOpen,
  Camera,
  Check,
  ClipboardList,
  CloudRain,
  Coffee,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Flame,
  Layers,
  Link2,
  LogIn,
  Maximize2,
  Minimize2,
  Music,
  Package,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Sparkles,
  Trash2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  STUDY_PACKS_CONFIG,
  WORLD_RADIO_PRESETS,
  buildSunbeamShareUrl,
  getLocalDateKey,
} from '../data/content';
import {
  CapsuleUnlockPeriod,
  PetGrowthStage,
  SanctuaryStudioState,
  StudyGoalsState,
  StudyPinboardItem,
  StudyPinboardKind,
  TimeCapsule,
} from '../services/sunbeamStore';
import { recordActivityHeatmapAction } from '../utils/activityHeatmap';
import { recordDailyStreakStep } from '../utils/dailyStreak';
import {
  StudyReceiptGoalStatus,
  buildTwitterIntentUrl,
  copyCanvasPngToClipboard,
  downloadCanvasAsPng,
  releaseCanvasMemory,
  renderStudySprintReceiptCanvas,
  revokeAllTrackedBlobUrls,
} from '../utils/studyAndLyricCards';
import { PlaygroundId } from './PlaygroundSection';
import { ProceduralAnimalSvg } from './ProceduralAnimals';
import { StudyKitComparisonCard } from './StudyKitComparisonCard';
import { StudyPacksDrawer } from './StudyPacksDrawer';
import { SupporterPackCheckoutModal } from './SupporterPackCheckoutModal';
import { TimeCapsuleSection } from './TimeCapsuleSection';
import { emitSunbeamPetEvent, playSfx, setStudyFocusHush } from '../utils/sfx';

interface StudyRoomSectionProps {
  user: User | null;
  studio: SanctuaryStudioState;
  studyGoals: StudyGoalsState;
  studyItems: StudyPinboardItem[];
  capsules: TimeCapsule[];
  onSignIn: () => void;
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
  onOpenPlaygroundTool: (tool: PlaygroundId) => void;
  onOpenBreatheReset: () => void;
  onAwardStudyXp?: (xp: number, sunDropsEarned?: number) => void;
  initialFocusPreset?: number;
  petGrowthStage?: PetGrowthStage;
  embedded?: boolean;
}

type FocusAtmosphereId = 'rainy_library' | 'tokyo_lofi' | 'classical_piano' | 'fireplace';

interface FocusAtmosphereOption {
  id: FocusAtmosphereId;
  label: string;
  shortLabel: string;
  mode: 'mixer' | 'radio';
  mixerPresetId?: 'rainy_study' | 'midnight_fire';
  radioPresetId?: string;
}

const FOCUS_ATMOSPHERE_OPTIONS: FocusAtmosphereOption[] = [
  {
    id: 'rainy_library',
    label: 'Rainy Library',
    shortLabel: 'Rainy Library',
    mode: 'mixer',
    mixerPresetId: 'rainy_study',
  },
  {
    id: 'tokyo_lofi',
    label: 'Tokyo Midnight Lo-Fi',
    shortLabel: 'Tokyo Lo-Fi',
    mode: 'radio',
    radioPresetId: 'rainy_lofi',
  },
  {
    id: 'classical_piano',
    label: 'Classical Piano',
    shortLabel: 'Classical Piano',
    mode: 'radio',
    radioPresetId: 'solo_piano',
  },
  {
    id: 'fireplace',
    label: 'Crackling Fireplace',
    shortLabel: 'Fireplace',
    mode: 'mixer',
    mixerPresetId: 'midnight_fire',
  },
];

async function compressImageUnder150Kb(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported image format.'));
    el.src = dataUrl;
  });

  const tryEncode = (maxDim: number, quality: number): string => {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  };

  // Strictly keep base64 dataUrl under ~185KB string (~138KB binary) so Firestore rules accept cleanly
  const attempts: [number, number][] = [
    [760, 0.8],
    [680, 0.68],
    [560, 0.56],
    [440, 0.45],
    [340, 0.35],
  ];
  for (const [dim, q] of attempts) {
    const encoded = tryEncode(dim, q);
    if (encoded.length <= 185000) {
      return encoded;
    }
  }
  return tryEncode(280, 0.3);
}

export function StudyRoomSection({
  user,
  studio,
  studyGoals,
  studyItems,
  capsules,
  onSignIn,
  onSaveMainGoal,
  onLogCheckIn,
  onAddStudyItem,
  onToggleStudyItem,
  onDeleteStudyItem,
  onCreateCapsule,
  onOpenCapsule,
  onDeleteCapsule,
  onOpenPlaygroundTool,
  onOpenBreatheReset,
  onAwardStudyXp,
  initialFocusPreset = 25,
  petGrowthStage = 'adult',
  embedded = false,
}: StudyRoomSectionProps) {
  const safeInitialPreset =
    Number.isFinite(initialFocusPreset) && initialFocusPreset >= 1 && initialFocusPreset <= 90
      ? Math.round(initialFocusPreset)
      : 25;
  // Customizable Pomodoro + Linked Audio State
  const [focusMinutes, setFocusMinutes] = useState(safeInitialPreset);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(safeInitialPreset * 60);
  const [running, setRunning] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [linkedAudio, setLinkedAudio] = useState<string>('none');
  const [packsOpen, setPacksOpen] = useState(false);
  const [packsSampleTab, setPacksSampleTab] = useState<'print' | 'markdown'>('print');
  const [checkoutPackOpen, setCheckoutPackOpen] = useState(false);
  const [copiedDeepLink, setCopiedDeepLink] = useState(false);
  const elapsedRunSecRef = useRef<number>(0);

  // Wave 25 Live Focus Room + Zen Fullscreen + Sprint Receipt PNG State
  const [activeAtmosphereId, setActiveAtmosphereId] = useState<FocusAtmosphereId | null>(null);
  const [liveAudioLabel, setLiveAudioLabel] = useState<string>('Quiet Desk');
  const [dimDistractions, setDimDistractions] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [lastCompletedSprint, setLastCompletedSprint] = useState<{
    minutes: number;
    goalStatus: StudyReceiptGoalStatus;
    atmosphereLabel: string;
    completedAtMs: number;
  } | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptGoalStatus, setReceiptGoalStatus] = useState<StudyReceiptGoalStatus>('forward');
  const [copiedReceiptText, setCopiedReceiptText] = useState(false);
  const [copiedReceiptImgState, setCopiedReceiptImgState] = useState<
    'idle' | 'copied' | 'unsupported'
  >('idle');
  const receiptCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const receiptCopyTimerRef = useRef<number | null>(null);
  const receiptTextTimerRef = useRef<number | null>(null);
  const deepLinkTimerRef = useRef<number | null>(null);
  const hadNativeFullscreenRef = useRef(false);
  const startedAudioInRoomRef = useRef(false);

  // Daily Goal Clipboard State
  const [goalDraft, setGoalDraft] = useState(studyGoals.mainGoal);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalSavedFlash, setGoalSavedFlash] = useState(false);
  const [checkInMood, setCheckInMood] = useState<'forward' | 'struggled'>('forward');
  const [checkInNote, setCheckInNote] = useState('');
  const [loggingCheckIn, setLoggingCheckIn] = useState(false);

  // Study Workspace Sub-Tabs: Notes | Flashcards | Photo Pinboard
  const [workspaceTab, setWorkspaceTab] = useState<StudyPinboardKind>('note');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [flippedCardIds, setFlippedCardIds] = useState<Record<string, boolean>>({});
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [photoKb, setPhotoKb] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [savingStudyItem, setSavingStudyItem] = useState(false);

  useEffect(() => {
    setGoalDraft(studyGoals.mainGoal);
  }, [studyGoals.mainGoal]);

  useEffect(() => {
    if (running) return;
    setFocusMinutes(safeInitialPreset);
    if (phase === 'focus') {
      setSecondsLeft(safeInitialPreset * 60);
    }
  }, [safeInitialPreset, running, phase]);

  // Hush game SFX while an active focus sprint runs, and restore on pause/unmount
  useEffect(() => {
    setStudyFocusHush(running && phase === 'focus');
    return () => {
      setStudyFocusHush(false);
    };
  }, [running, phase]);

  // Broadcast live timer pill updates across tabs
  useEffect(() => {
    const total = (phase === 'focus' ? focusMinutes : breakMinutes) * 60;
    window.dispatchEvent(
      new CustomEvent('sunbeam-focus-timer-tick', {
        detail: {
          active: running,
          remainingSec: secondsLeft,
          totalSec: total,
          phase,
          taskLabel: studyGoals.mainGoal?.trim() || 'Focus Sprint',
        },
      }),
    );
  }, [running, secondsLeft, phase, focusMinutes, breakMinutes, studyGoals.mainGoal]);

  useEffect(() => {
    return () => {
      window.dispatchEvent(
        new CustomEvent('sunbeam-focus-timer-tick', {
          detail: { active: false, remainingSec: 0, totalSec: 0, phase: 'focus', taskLabel: '' },
        }),
      );
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      elapsedRunSecRef.current += 1;
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playSfx('bell');
          const requiredFocusSec = Math.max(45, Math.floor(focusMinutes * 60 * 0.85));
          const verifiedRun = elapsedRunSecRef.current >= requiredFocusSec;
          elapsedRunSecRef.current = 0;

          if (phase === 'focus') {
            if (verifiedRun) {
              const inferredStatus: StudyReceiptGoalStatus =
                studyGoals.checkIns[0]?.mood === 'struggled' ? 'showing_up' : 'forward';
              const atmosphereSummary =
                FOCUS_ATMOSPHERE_OPTIONS.find((a) => a.id === activeAtmosphereId)?.label ??
                liveAudioLabel;
              setSessionsCompleted((s) => s + 1);
              setLastCompletedSprint({
                minutes: focusMinutes,
                goalStatus: inferredStatus,
                atmosphereLabel: atmosphereSummary,
                completedAtMs: Date.now(),
              });
              setReceiptGoalStatus(inferredStatus);
              onAwardStudyXp?.(20, 3);
              recordActivityHeatmapAction('study');
              recordDailyStreakStep('sprint');
              void onLogCheckIn(
                'forward',
                `Completed ${focusMinutes}m Focus Sprint${
                  studyGoals.mainGoal ? ` on "${studyGoals.mainGoal}"` : ''
                }`,
              );
              emitSunbeamPetEvent({
                type: 'study_sprint',
                text: `${studio.petName} kept watch for all ${focusMinutes}m! +3 Sun Drops earned!`,
                pose: 'perk',
              });
            }
            setPhase('break');
            return breakMinutes * 60;
          }
          setPhase('focus');
          return focusMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    running,
    phase,
    focusMinutes,
    breakMinutes,
    onAwardStudyXp,
    onLogCheckIn,
    studyGoals.mainGoal,
    studyGoals.checkIns,
    studio.petName,
    activeAtmosphereId,
    liveAudioLabel,
  ]);

  // Listen to active CozySoundscapeMixer audio state so receipts display exact live atmosphere
  useEffect(() => {
    const onAudioState = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          active?: boolean;
          playing?: boolean;
          radioActive?: boolean;
          activePreset?: string;
          activeRadioId?: string;
          atmosphereLabel?: string;
        }>
      ).detail;
      if (!detail) return;
      if (!detail.active) {
        startedAudioInRoomRef.current = false;
        setActiveAtmosphereId(null);
        setLiveAudioLabel('Quiet Desk');
        return;
      }
      if (detail.radioActive && detail.activeRadioId === 'rainy_lofi') {
        setActiveAtmosphereId('tokyo_lofi');
        setLiveAudioLabel('Tokyo Midnight Lo-Fi');
      } else if (detail.radioActive && detail.activeRadioId === 'solo_piano') {
        setActiveAtmosphereId('classical_piano');
        setLiveAudioLabel('Classical Piano');
      } else if (detail.playing && detail.activePreset === 'midnight_fire') {
        setActiveAtmosphereId('fireplace');
        setLiveAudioLabel('Crackling Fireplace');
      } else if (detail.playing && detail.activePreset === 'rainy_study') {
        setActiveAtmosphereId('rainy_library');
        setLiveAudioLabel('Rainy Library');
      } else if (detail.atmosphereLabel) {
        setLiveAudioLabel(detail.atmosphereLabel);
      }
    };
    window.addEventListener('sunbeam-audio-state', onAudioState);
    return () => window.removeEventListener('sunbeam-audio-state', onAudioState);
  }, []);

  // Fullscreen & Escape sync for Zen Focus Mode
  useEffect(() => {
    if (!zenMode) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        hadNativeFullscreenRef.current = false;
        setZenMode(false);
        if (typeof document !== 'undefined' && document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => undefined);
        }
      }
    };
    const onFullscreenChange = () => {
      if (hadNativeFullscreenRef.current && !document.fullscreenElement) {
        hadNativeFullscreenRef.current = false;
        setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [zenMode]);

  // Clean up Zen fullscreen, dimmed distraction state, and room-started atmosphere audio on tab switch / unmount
  useEffect(() => {
    return () => {
      setStudyFocusHush(false);
      setDimDistractions(false);
      setZenMode(false);
      hadNativeFullscreenRef.current = false;
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => undefined);
      }
      if (startedAudioInRoomRef.current) {
        startedAudioInRoomRef.current = false;
        window.dispatchEvent(
          new CustomEvent('sunbeam-focus-radio', {
            detail: { mode: 'stop' },
          }),
        );
      }
    };
  }, []);

  const receiptAtmosphereLabel =
    FOCUS_ATMOSPHERE_OPTIONS.find((a) => a.id === activeAtmosphereId)?.label ??
    (lastCompletedSprint?.atmosphereLabel && lastCompletedSprint.atmosphereLabel !== 'Quiet Desk'
      ? lastCompletedSprint.atmosphereLabel
      : liveAudioLabel);
  const receiptMinutes = lastCompletedSprint?.minutes ?? focusMinutes;

  useEffect(() => {
    if (!receiptModalOpen || !receiptCanvasRef.current) {
      revokeAllTrackedBlobUrls();
      return undefined;
    }
    const canvas = receiptCanvasRef.current;
    renderStudySprintReceiptCanvas(canvas, {
      sprintMinutes: receiptMinutes,
      sessionsCompleted,
      goalStatus: receiptGoalStatus,
      goalText: studyGoals.mainGoal,
      atmosphereLabel: receiptAtmosphereLabel,
      petName: studio.petName,
      species: studio.species,
      primaryColor: studio.primaryColor,
      secondaryColor: studio.secondaryColor,
      pattern: studio.pattern,
      accessory: studio.accessory,
      growthStage: petGrowthStage,
      dateLabel: getLocalDateKey(),
    });
    return () => {
      releaseCanvasMemory(canvas);
      revokeAllTrackedBlobUrls();
    };
  }, [
    receiptModalOpen,
    receiptMinutes,
    sessionsCompleted,
    receiptGoalStatus,
    studyGoals.mainGoal,
    receiptAtmosphereLabel,
    studio.petName,
    studio.species,
    studio.primaryColor,
    studio.secondaryColor,
    studio.pattern,
    studio.accessory,
    petGrowthStage,
  ]);

  useEffect(() => {
    return () => {
      if (receiptCopyTimerRef.current !== null) {
        window.clearTimeout(receiptCopyTimerRef.current);
        receiptCopyTimerRef.current = null;
      }
      if (receiptTextTimerRef.current !== null) {
        window.clearTimeout(receiptTextTimerRef.current);
        receiptTextTimerRef.current = null;
      }
      if (deepLinkTimerRef.current !== null) {
        window.clearTimeout(deepLinkTimerRef.current);
        deepLinkTimerRef.current = null;
      }
      revokeAllTrackedBlobUrls();
    };
  }, []);

  const applyFocusPreset = (mins: number) => {
    const clamped = Math.max(1, Math.min(90, mins));
    setFocusMinutes(clamped);
    if (phase === 'focus') {
      setSecondsLeft(clamped * 60);
      setRunning(false);
      elapsedRunSecRef.current = 0;
    }
  };

  const applyBreakPreset = (mins: number) => {
    const clamped = Math.max(1, Math.min(30, mins));
    setBreakMinutes(clamped);
    if (phase === 'break') {
      setSecondsLeft(clamped * 60);
      setRunning(false);
      elapsedRunSecRef.current = 0;
    }
  };

  const handleToggleTimer = () => {
    if (!running) {
      if (secondsLeft === 0) {
        setSecondsLeft((phase === 'focus' ? focusMinutes : breakMinutes) * 60);
        elapsedRunSecRef.current = 0;
      }
      if (phase === 'focus' && linkedAudio !== 'none') {
        startedAudioInRoomRef.current = true;
        window.dispatchEvent(
          new CustomEvent('sunbeam-focus-radio', {
            detail:
              linkedAudio === 'mixer'
                ? { mode: 'mixer' }
                : { mode: 'radio', presetId: linkedAudio },
          }),
        );
      }
      setRunning(true);
    } else {
      setRunning(false);
    }
  };

  const handleSelectFocusAtmosphere = (option: FocusAtmosphereOption) => {
    if (activeAtmosphereId === option.id) {
      startedAudioInRoomRef.current = false;
      window.dispatchEvent(
        new CustomEvent('sunbeam-focus-radio', {
          detail: { mode: 'stop' },
        }),
      );
      setActiveAtmosphereId(null);
      setLiveAudioLabel('Quiet Desk');
      setDimDistractions(false);
      return;
    }

    startedAudioInRoomRef.current = true;
    setActiveAtmosphereId(option.id);
    setLiveAudioLabel(option.label);
    setDimDistractions(true);
    window.dispatchEvent(
      new CustomEvent('sunbeam-focus-radio', {
        detail:
          option.mode === 'radio'
            ? {
                mode: 'radio',
                presetId: option.radioPresetId,
                silentDrawer: true,
                stopOther: true,
              }
            : {
                mode: 'mixer',
                mixerPresetId: option.mixerPresetId,
                silentDrawer: true,
                stopOther: true,
              },
      }),
    );
    playSfx('chime');
  };

  const handleToggleZenMode = (nextState?: boolean) => {
    const target = typeof nextState === 'boolean' ? nextState : !zenMode;
    setZenMode(target);
    if (typeof document !== 'undefined') {
      if (target) {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          void document.documentElement
            .requestFullscreen()
            .then(() => {
              hadNativeFullscreenRef.current = true;
            })
            .catch(() => {
              hadNativeFullscreenRef.current = false;
            });
        }
      } else {
        hadNativeFullscreenRef.current = false;
        if (document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().catch(() => undefined);
        }
      }
    }
  };

  const handleOpenReceiptModal = () => {
    const defaultStatus: StudyReceiptGoalStatus =
      lastCompletedSprint?.goalStatus ??
      (studyGoals.checkIns[0]?.mood === 'struggled' ? 'showing_up' : 'forward');
    setReceiptGoalStatus(defaultStatus);
    setCopiedReceiptImgState('idle');
    setCopiedReceiptText(false);
    setReceiptModalOpen(true);
  };

  const handleDownloadReceiptPng = async () => {
    const offscreen = receiptCanvasRef.current ? null : document.createElement('canvas');
    const targetCanvas = receiptCanvasRef.current ?? offscreen;
    if (!targetCanvas) return;
    try {
      renderStudySprintReceiptCanvas(targetCanvas, {
        sprintMinutes: receiptMinutes,
        sessionsCompleted,
        goalStatus: receiptGoalStatus,
        goalText: studyGoals.mainGoal,
        atmosphereLabel: receiptAtmosphereLabel,
        petName: studio.petName,
        species: studio.species,
        primaryColor: studio.primaryColor,
        secondaryColor: studio.secondaryColor,
        pattern: studio.pattern,
        accessory: studio.accessory,
        growthStage: petGrowthStage,
        dateLabel: getLocalDateKey(),
      });
      const ok = await downloadCanvasAsPng(
        targetCanvas,
        `sunbeam-focus-receipt-${getLocalDateKey()}.png`,
      );
      if (ok) playSfx('chime');
    } finally {
      if (offscreen) releaseCanvasMemory(offscreen);
    }
  };

  const handleCopyReceiptImage = async () => {
    if (!receiptCanvasRef.current) return;
    const result = await copyCanvasPngToClipboard(receiptCanvasRef.current);
    setCopiedReceiptImgState(result);
    if (result === 'copied') playSfx('chime');
    if (receiptCopyTimerRef.current !== null) {
      window.clearTimeout(receiptCopyTimerRef.current);
    }
    receiptCopyTimerRef.current = window.setTimeout(() => {
      setCopiedReceiptImgState('idle');
      receiptCopyTimerRef.current = null;
    }, 3200);
  };

  const receiptDeepUrl = buildSunbeamShareUrl(`/?tab=study&preset=${receiptMinutes}`);
  const receiptStatusCopy =
    receiptGoalStatus === 'forward' ? 'Moved Forward ✨' : 'Kept Showing Up 🌧️';
  const receiptShareText = `Just logged a ${receiptMinutes}m focus sprint beside ${studio.petName || 'Pippa'} on Sunbeam ☕🧾 ${receiptStatusCopy} · ${receiptAtmosphereLabel} #studytwt #vibecheck ${receiptDeepUrl}`;
  const receiptTweetHref = buildTwitterIntentUrl(receiptShareText);

  const handleCopyReceiptText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(receiptShareText);
      }
      setCopiedReceiptText(true);
      playSfx('chime');
      if (receiptTextTimerRef.current !== null) {
        window.clearTimeout(receiptTextTimerRef.current);
      }
      receiptTextTimerRef.current = window.setTimeout(() => {
        setCopiedReceiptText(false);
        receiptTextTimerRef.current = null;
      }, 2400);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleCopyStudyDeepLink = async () => {
    const deepUrl = buildSunbeamShareUrl(`/?tab=study&preset=${focusMinutes}`);
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(deepUrl);
      }
    } catch {
      // Clipboard optional in restricted previews
    }
    setCopiedDeepLink(true);
    if (deepLinkTimerRef.current !== null) {
      window.clearTimeout(deepLinkTimerRef.current);
    }
    deepLinkTimerRef.current = window.setTimeout(() => {
      setCopiedDeepLink(false);
      deepLinkTimerRef.current = null;
    }, 2600);
  };

  const handleExportStudyMarkdown = () => {
    const lines: string[] = [
      `# Sunbeam Study Notes (${getLocalDateKey()})`,
      '',
      `## Main Goal`,
      studyGoals.mainGoal ? `- ${studyGoals.mainGoal}` : '- (No pinned goal yet)',
      '',
      `## Homework Notes & Checklists (${notesList.length})`,
      ...(notesList.length > 0
        ? notesList.map(
            (n) =>
              `- [${n.done ? 'x' : ' '}] **${n.title}**${
                n.body ? ` — ${n.body.replace(/\n+/g, ' ')}` : ''
              }`,
          )
        : ['- (No homework notes added yet)']),
      '',
      `## Active Recall Flashcards (${flashcardsList.length})`,
      ...(flashcardsList.length > 0
        ? flashcardsList.map(
            (c, idx) => `${idx + 1}. **Q:** ${c.title}\n   **A:** ${c.backText || ''}`,
          )
        : ['- (No flashcards created yet)']),
      '',
      `## Recent Goal Check-Ins (${studyGoals.checkIns.length})`,
      ...(studyGoals.checkIns.length > 0
        ? studyGoals.checkIns.map(
            (ci) =>
              `- (${ci.dateKey} · ${ci.mood === 'forward' ? 'Moved Forward' : 'Struggled'}): ${ci.note}`,
          )
        : ['- (No check-ins logged yet)']),
      '',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sunbeam-study-notes-${getLocalDateKey()}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleSaveGoal = async (e: FormEvent) => {
    e.preventDefault();
    if (savingGoal || !goalDraft.trim()) return;
    setSavingGoal(true);
    try {
      await onSaveMainGoal(goalDraft);
      setGoalSavedFlash(true);
      window.setTimeout(() => setGoalSavedFlash(false), 2500);
    } finally {
      setSavingGoal(false);
    }
  };

  const handleLogCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    if (loggingCheckIn || !checkInNote.trim()) return;
    setLoggingCheckIn(true);
    try {
      await onLogCheckIn(checkInMood, checkInNote);
      setCheckInNote('');
      onAwardStudyXp?.(10);
    } finally {
      setLoggingCheckIn(false);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (savingStudyItem || !noteTitle.trim()) return;
    setSavingStudyItem(true);
    try {
      await onAddStudyItem({
        kind: 'note',
        title: noteTitle,
        body: noteBody,
      });
      setNoteTitle('');
      setNoteBody('');
    } finally {
      setSavingStudyItem(false);
    }
  };

  const handleAddFlashcard = async (e: FormEvent) => {
    e.preventDefault();
    if (savingStudyItem || !cardFront.trim() || !cardBack.trim()) return;
    setSavingStudyItem(true);
    try {
      await onAddStudyItem({
        kind: 'flashcard',
        title: cardFront,
        body: 'Study Flashcard',
        backText: cardBack,
      });
      setCardFront('');
      setCardBack('');
    } finally {
      setSavingStudyItem(false);
    }
  };

  const handlePhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      const compressed = await compressImageUnder150Kb(file);
      const estimatedKb = Math.round((compressed.length * 0.75) / 1024);
      setPhotoPreviewUrl(compressed);
      setPhotoKb(estimatedKb);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handlePinPhoto = async (e: FormEvent) => {
    e.preventDefault();
    if (savingStudyItem || !photoPreviewUrl || !photoTitle.trim()) return;
    setSavingStudyItem(true);
    try {
      await onAddStudyItem({
        kind: 'photo',
        title: photoTitle,
        body: photoCaption || 'Study desk reference snapshot',
        imageDataUrl: photoPreviewUrl,
      });
      setPhotoTitle('');
      setPhotoCaption('');
      setPhotoPreviewUrl('');
      setPhotoKb(null);
    } finally {
      setSavingStudyItem(false);
    }
  };

  const notesList = studyItems.filter((i) => i.kind === 'note');
  const flashcardsList = studyItems.filter((i) => i.kind === 'flashcard');
  const photosList = studyItems.filter((i) => i.kind === 'photo');

  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsDisplay = String(secondsLeft % 60).padStart(2, '0');
  const totalSec = (phase === 'focus' ? focusMinutes : breakMinutes) * 60;
  const progressPct = totalSec > 0 ? Math.round(((totalSec - secondsLeft) / totalSec) * 100) : 0;

  return (
    <section
      id={embedded ? undefined : 'study-room'}
      className={embedded ? 'space-y-6' : 'max-w-6xl mx-auto px-6 py-12 lg:py-16 space-y-8'}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#3A543D] mb-1.5">
            Study Room · Desk Companion, Clipboard &amp; Pinboard
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
            Your warm desk corner with {studio.petName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenReceiptModal}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Share My Session</span>
          </button>
          <button
            type="button"
            onClick={() => handleToggleZenMode(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
            <span>Zen Focus</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyStudyDeepLink()}
            title={`Copy direct link to Study Room (${focusMinutes}m preset)`}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedDeepLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                <span className="text-[#3A543D]">Link Copied</span>
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>
          {!user && (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview mode · Sign in to save across devices</span>
            </button>
          )}
        </div>
      </div>

      {/* Top Grid: Desk Companion + Pomodoro Left | Daily Goal Clipboard Right */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
        {/* Desk Companion + Customizable Pomodoro */}
        <div
          className={`rounded-2xl bg-[#FFFDF9] border p-5 sm:p-7 space-y-5 transition-all ${
            dimDistractions
              ? 'border-[#3A543D] ring-2 ring-[#3A543D]/20 shadow-md'
              : 'border-[#E4DACE]'
          }`}
        >
          {/* Cozy Wooden Study Desk Scene with Animal Companion */}
          <div className="relative rounded-2xl overflow-hidden border border-[#DFD5C6] bg-gradient-to-b from-[#EBF2EB] via-[#FAF5EC] to-[#E6D4BC] pt-5 px-5 pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5E55] mb-1">
              <span className="font-semibold text-[#3A543D]">
                {studio.petName} is studying beside you
              </span>
              <span className="tabular-nums">
                {phase === 'focus' ? 'Focus block' : 'Rest break'} · {sessionsCompleted} done
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative flex flex-col items-center">
                <ProceduralAnimalSvg
                  species={studio.species}
                  primaryColor={studio.primaryColor}
                  secondaryColor={studio.secondaryColor}
                  pattern={studio.pattern}
                  accessory={studio.accessory}
                  mood={running ? (phase === 'focus' ? 'determined' : 'happy') : 'sipping'}
                  className="w-32 h-32 drop-shadow-xs"
                />
              </div>

              <div className="flex-1 text-center sm:text-left pb-4 sm:pb-0">
                <div className="inline-flex items-center gap-1.5 mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPhase('focus');
                      setRunning(false);
                      setSecondsLeft(focusMinutes * 60);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      phase === 'focus'
                        ? 'bg-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FFFDF9]/80 border border-[#DFD5C6] text-[#6B5E55]'
                    }`}
                  >
                    Focus ({focusMinutes}m)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhase('break');
                      setRunning(false);
                      setSecondsLeft(breakMinutes * 60);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      phase === 'break'
                        ? 'bg-[#AC5338] text-[#FFFDF9]'
                        : 'bg-[#FFFDF9]/80 border border-[#DFD5C6] text-[#6B5E55]'
                    }`}
                  >
                    Break ({breakMinutes}m)
                  </button>
                </div>

                <p className="font-display text-5xl font-semibold text-[#2D2622] tabular-nums leading-none mb-3">
                  {minsDisplay}:{secsDisplay}
                </p>

                <div className="h-2 max-w-xs mx-auto sm:mx-0 rounded-full bg-[#DFD5C6] overflow-hidden mb-3">
                  <div
                    className="h-full bg-[#3A543D] transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={handleToggleTimer}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {running ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Start Timer</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      elapsedRunSecRef.current = 0;
                      setSecondsLeft((phase === 'focus' ? focusMinutes : breakMinutes) * 60);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-medium text-[#2D2622] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Warm Oak Desk Ledger Rim + Props */}
            <div className="mt-3 h-7 -mx-5 px-5 bg-[#C89F72] border-t-2 border-[#B38656] flex items-center justify-between text-[11px] text-[#3F2E1E] font-medium">
              <span className="inline-flex items-center gap-1.5">
                <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Warm Chamomile Mug</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Study Notebook Open</span>
              </span>
            </div>
          </div>

          {/* Customizable Focus & Break Duration Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B5E55]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-[#2D2622]">Focus:</span>
              {[15, 25, 45, 50].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => applyFocusPreset(m)}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer tabular-nums ${
                    focusMinutes === m
                      ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                      : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-[#2D2622]">Break:</span>
              {[5, 10, 15].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => applyBreakPreset(m)}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer tabular-nums ${
                    breakMinutes === m
                      ? 'bg-[#AC5338] border-[#AC5338] text-[#FFFDF9]'
                      : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          {/* Sprint Completed Receipt Ready Callout */}
          {lastCompletedSprint && (
            <div className="rounded-xl bg-[#E3ECE4]/80 border border-[#7D9B82] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-gentle-appear">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#294A2D]">
                  {lastCompletedSprint.minutes}m Sprint Complete · Focus Receipt Ready
                </p>
                <p className="text-[11px] text-[#3A543D] truncate">
                  {lastCompletedSprint.goalStatus === 'forward'
                    ? 'Moved Forward ✨'
                    : 'Kept Showing Up 🌧️'}{' '}
                  · {receiptAtmosphereLabel}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleOpenReceiptModal}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open Receipt PNG</span>
                </button>
                <a
                  href={receiptTweetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#7D9B82] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                  <span>Post to X</span>
                </a>
              </div>
            </div>
          )}

          {/* Live Focus Room: 1-Click Focus Atmosphere Bar */}
          <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2D2622] inline-flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                <span>1-Click Focus Atmosphere</span>
                {activeAtmosphereId && (
                  <span className="text-[11px] font-medium text-[#3A543D]">
                    · {liveAudioLabel}
                  </span>
                )}
              </span>

              <div className="flex items-center gap-2">
                {activeAtmosphereId && (
                  <button
                    type="button"
                    onClick={() => {
                      startedAudioInRoomRef.current = false;
                      window.dispatchEvent(
                        new CustomEvent('sunbeam-focus-radio', { detail: { mode: 'stop' } }),
                      );
                      setActiveAtmosphereId(null);
                      setLiveAudioLabel('Quiet Desk');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[11px] font-semibold text-[#6B5E55] cursor-pointer"
                  >
                    <VolumeX className="w-3 h-3" aria-hidden="true" />
                    <span>Silence</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDimDistractions((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    dimDistractions
                      ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                      : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  <span>{dimDistractions ? 'Room Dimmed' : 'Dim Distractions'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {FOCUS_ATMOSPHERE_OPTIONS.map((opt) => {
                const isActive = activeAtmosphereId === opt.id;
                const Icon =
                  opt.id === 'rainy_library'
                    ? CloudRain
                    : opt.id === 'fireplace'
                      ? Flame
                      : opt.id === 'classical_piano'
                        ? Music
                        : Radio;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectFocusAtmosphere(opt)}
                    className={`flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#E3ECE4] border-[#3A543D] text-[#294A2D]'
                        : 'bg-[#FFFDF9] border-[#DFD5C6] hover:bg-[#F2ECE1] text-[#2D2622]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-[#3A543D]' : 'text-[#AC5338]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Linked Focus Audio Preset Selector */}
          <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <label
              htmlFor="study-linked-audio"
              className="text-xs font-semibold text-[#2D2622] inline-flex items-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
              <span>Auto-start on Sprint (hushes game SFX):</span>
            </label>
            <select
              id="study-linked-audio"
              value={linkedAudio}
              onChange={(e) => setLinkedAudio(e.target.value)}
              className="rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-1.5 text-xs text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
            >
              <option value="none">Silent Focus (No auto-radio)</option>
              <option value="mixer">Rain &amp; Fireplace Mixer</option>
              {WORLD_RADIO_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.emoji} {preset.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Daily Goal Clipboard */}
        <div
          className={`relative rounded-2xl bg-[#FFFDF9] border-2 border-[#C89D6C] p-6 pt-8 shadow-xs transition-opacity duration-300 ${
            dimDistractions ? 'opacity-45 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
          }`}
        >
          {/* Tactile Wooden Clipboard Clip */}
          <div
            className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-28 h-6 rounded-t-lg rounded-b-md bg-[#A37B4E] border border-[#7E5D38] flex items-center justify-center shadow-xs"
            aria-hidden="true"
          >
            <div className="w-8 h-1.5 rounded-full bg-[#E5D3B3]" />
          </div>

          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#AC5338]">
              <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Daily Goal Clipboard</span>
            </span>
            {goalSavedFlash && (
              <span className="text-xs font-semibold text-[#3A543D]" aria-live="polite">
                Saved ✓
              </span>
            )}
          </div>

          <form onSubmit={handleSaveGoal} className="mb-5">
            <label htmlFor="study-main-goal" className="block text-xs text-[#6B5E55] mb-1.5">
              Main Study / Life Goal Right Now
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="study-main-goal"
                type="text"
                maxLength={160}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                placeholder="Write your main focus goal..."
                className="flex-1 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
              />
              <button
                type="submit"
                disabled={savingGoal || !goalDraft.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                {savingGoal ? 'Saving...' : 'Pin Goal'}
              </button>
            </div>
          </form>

          {/* Daily Check-In Logger */}
          <form onSubmit={handleLogCheckIn} className="pt-4 border-t border-[#EAE2D7] space-y-3">
            <p className="text-xs font-semibold text-[#2D2622]">Log Honest Progress Check-In</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCheckInMood('forward')}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  checkInMood === 'forward'
                    ? 'bg-[#E3ECE4] border-[#3A543D] text-[#3A543D]'
                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                }`}
              >
                Moved Forward ✨
              </button>
              <button
                type="button"
                onClick={() => setCheckInMood('struggled')}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  checkInMood === 'struggled'
                    ? 'bg-[#F7E8E2] border-[#AC5338] text-[#AC5338]'
                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
                }`}
              >
                Struggled Today 🌧️
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={220}
                value={checkInNote}
                onChange={(e) => setCheckInNote(e.target.value)}
                placeholder="Quick reflection (e.g., solved 5 tricky problems, or felt tired)..."
                aria-label="Progress check-in reflection"
                className="flex-1 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
              />
              <button
                type="submit"
                disabled={loggingCheckIn || !checkInNote.trim()}
                className="px-3.5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Log (+10 XP)
              </button>
            </div>
          </form>

          {/* Progress Timeline */}
          <div className="mt-5 pt-4 border-t border-[#EAE2D7]">
            <p className="text-xs font-medium text-[#6B5E55] mb-2.5">
              Recent Goal Timeline ({studyGoals.checkIns.length})
            </p>
            {studyGoals.checkIns.length === 0 ? (
              <p className="text-xs text-[#8C7F75]">
                No check-ins yet—both forward steps and honest struggles count here.
              </p>
            ) : (
              <ul className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                {studyGoals.checkIns.map((entry) => (
                  <li
                    key={entry.id}
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      entry.mood === 'forward'
                        ? 'bg-[#E3ECE4]/55 border-[#C6D8C8] text-[#2D2622]'
                        : 'bg-[#F7E8E2]/60 border-[#E4C2B7] text-[#2D2622]'
                    }`}
                  >
                    <p className="font-semibold mb-0.5 tabular-nums">
                      {entry.dateKey} ·{' '}
                      {entry.mood === 'forward' ? 'Moved Forward ✨' : 'Struggled Today 🌧️'}
                    </p>
                    <p className="text-[#574D46]">{entry.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Homework Notes, Flashcards & Compressed Photo Pinboard */}
      <div
        className={`rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-8 transition-opacity duration-300 ${
          dimDistractions ? 'opacity-45 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-[#3A543D] mb-1">
              Guest-Ready Homework Workspace · Local &amp; Cloud Synced
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622]">
              Notes, Flippable Flashcards &amp; Photo Pinboard
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportStudyMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
              <span>Export Notes (.md)</span>
            </button>
            <button
              type="button"
              onClick={() => setPacksOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-xs font-semibold text-[#3A543D] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Package className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Study Packs</span>
            </button>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F2ECE1]">
              <button
                type="button"
                onClick={() => setWorkspaceTab('note')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
                  workspaceTab === 'note'
                    ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                    : 'text-[#6B5E55]'
                }`}
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Notes ({notesList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceTab('flashcard')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
                  workspaceTab === 'flashcard'
                    ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                    : 'text-[#6B5E55]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Flashcards ({flashcardsList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceTab('photo')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
                  workspaceTab === 'photo'
                    ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                    : 'text-[#6B5E55]'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Photo Pinboard ({photosList.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sub-Tab 1: Homework Notes & Checklists */}
        {workspaceTab === 'note' && (
          <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-6">
            <form onSubmit={handleAddNote} className="space-y-3">
              <input
                type="text"
                maxLength={120}
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Task or subject title..."
                aria-label="Study note title"
                className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
              />
              <textarea
                rows={3}
                maxLength={400}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Key formulas, reading pages, or gentle reminders..."
                aria-label="Study note body"
                className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
              />
              <button
                type="submit"
                disabled={savingStudyItem || !noteTitle.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Note / Task</span>
              </button>
            </form>

            <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
              {notesList.length === 0 ? (
                <p className="text-sm text-[#6B5E55] py-6 text-center rounded-xl bg-[#FAF7F2] border border-[#EAE2D7]">
                  No homework notes yet—add a checklist item on the left.
                </p>
              ) : (
                notesList.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-xl border border-[#EFE7DA] bg-[#FAF7F2] px-4 py-3 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => void onToggleStudyItem(note.id, !note.done)}
                      className="flex items-start gap-2.5 text-left flex-1 cursor-pointer"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                          note.done
                            ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                            : 'bg-[#FFFDF9] border-[#C9BCAE]'
                        }`}
                      >
                        {note.done && <Check className="w-3 h-3" aria-hidden="true" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            note.done ? 'line-through text-[#8C7F75]' : 'text-[#2D2622]'
                          }`}
                        >
                          {note.title}
                        </p>
                        {note.body && (
                          <p className="text-xs text-[#6B5E55] mt-0.5 whitespace-pre-wrap">
                            {note.body}
                          </p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete study note"
                      onClick={() => void onDeleteStudyItem(note.id)}
                      className="p-1 text-[#8C7F75] hover:text-[#AC5338] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Sub-Tab 2: Flippable Flashcards */}
        {workspaceTab === 'flashcard' && (
          <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-6">
            <form onSubmit={handleAddFlashcard} className="space-y-3">
              <input
                type="text"
                maxLength={120}
                value={cardFront}
                onChange={(e) => setCardFront(e.target.value)}
                placeholder="Front (Question, vocab word, or term)..."
                aria-label="Flashcard front prompt"
                className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
              />
              <textarea
                rows={3}
                maxLength={300}
                value={cardBack}
                onChange={(e) => setCardBack(e.target.value)}
                placeholder="Back (Answer or concise explanation)..."
                aria-label="Flashcard back answer"
                className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
              />
              <button
                type="submit"
                disabled={savingStudyItem || !cardFront.trim() || !cardBack.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create Flashcard</span>
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[290px] overflow-y-auto pr-1">
              {flashcardsList.length === 0 ? (
                <p className="sm:col-span-2 text-sm text-[#6B5E55] py-6 text-center rounded-xl bg-[#FAF7F2] border border-[#EAE2D7]">
                  Add a flashcard on the left, then click any card to flip between prompt and answer.
                </p>
              ) : (
                flashcardsList.map((card) => {
                  const isFlipped = Boolean(flippedCardIds[card.id]);
                  return (
                    <div
                      key={card.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between min-h-[125px] transition-colors ${
                        isFlipped
                          ? 'bg-[#E3ECE4]/75 border-[#7D9B82]'
                          : 'bg-[#FAF7F2] border-[#E4DACE]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setFlippedCardIds((prev) => ({
                            ...prev,
                            [card.id]: !prev[card.id],
                          }))
                        }
                        className="text-left flex-1 cursor-pointer"
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B5E55] mb-1">
                          {isFlipped ? 'Answer · Click to flip' : 'Prompt · Click to flip'}
                        </p>
                        <p className="text-sm font-medium text-[#2D2622] leading-snug">
                          {isFlipped ? card.backText : card.title}
                        </p>
                      </button>
                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          aria-label="Delete flashcard"
                          onClick={() => void onDeleteStudyItem(card.id)}
                          className="text-[#8C7F75] hover:text-[#AC5338] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Sub-Tab 3: Canvas-Compressed Photo Pinboard */}
        {workspaceTab === 'photo' && (
          <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-6">
            <form onSubmit={handlePinPhoto} className="space-y-3">
              <p className="text-xs text-[#6B5E55]">
                Select a diagram, handwritten summary, or inspiration snap—automatically compressed under 150 KB in your browser.
              </p>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handlePhotoFileChange(e)}
                aria-label="Upload study photo"
                className="block w-full text-xs text-[#6B5E55] file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-[#DFD5C6] file:text-xs file:font-semibold file:bg-[#FAF7F2] file:text-[#2D2622] hover:file:bg-[#F2ECE1]"
              />
              {photoPreviewUrl && (
                <div className="flex items-center gap-3 rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-2.5">
                  <img
                    src={photoPreviewUrl}
                    alt="Compressed study preview"
                    className="w-16 h-16 rounded-lg object-cover border border-[#DFD5C6]"
                  />
                  <div className="text-xs text-[#3A543D] font-medium">
                    Ready to pin ({photoKb ?? 0} KB JPEG)
                  </div>
                </div>
              )}
              {photoError && <p className="text-xs text-[#AC5338]">{photoError}</p>}

              <input
                type="text"
                maxLength={120}
                value={photoTitle}
                onChange={(e) => setPhotoTitle(e.target.value)}
                placeholder="Photo label (e.g., Biology Mind Map)..."
                aria-label="Photo pin title"
                className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
              />
              <input
                type="text"
                maxLength={200}
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder="Short caption (optional)..."
                aria-label="Photo pin caption"
                className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2 text-xs sm:text-sm text-[#2D2622]"
              />
              <button
                type="submit"
                disabled={savingStudyItem || !photoPreviewUrl || !photoTitle.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pin Photo to Board</span>
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
              {photosList.length === 0 ? (
                <p className="sm:col-span-2 text-sm text-[#6B5E55] py-6 text-center rounded-xl bg-[#FAF7F2] border border-[#EAE2D7]">
                  Pin whiteboard diagrams, formula sheets, or cozy desk photos here.
                </p>
              ) : (
                photosList.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#E4DACE] bg-[#FAF7F2] overflow-hidden flex flex-col"
                  >
                    {item.imageDataUrl && (
                      <img
                        src={item.imageDataUrl}
                        alt={item.title}
                        className="w-full h-32 object-cover border-b border-[#E4DACE]"
                      />
                    )}
                    <div className="p-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#2D2622] truncate">{item.title}</p>
                        <p className="text-[11px] text-[#6B5E55] truncate">{item.body}</p>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete pinned photo"
                        onClick={() => void onDeleteStudyItem(item.id)}
                        className="p-1 text-[#8C7F75] hover:text-[#AC5338] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Sample vs. Full Study & Lyric Kit Comparison (Zero-Login Sample Inspection + Admin Storefront Aware) */}
        <StudyKitComparisonCard
          variant="wide"
          onInspectSample={(view = 'markdown') => {
            setPacksSampleTab(view);
            setPacksOpen(true);
          }}
          onOpenFullKitCheckout={() => setCheckoutPackOpen(true)}
        />

        {/* Quick Break Shortcuts */}
        <div className="mt-5 pt-5 border-t border-[#EAE2D7] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#6B5E55]">Study Break Shortcuts:</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenPlaygroundTool('language')}
              className="px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#E3ECE4] text-xs font-medium text-[#2D2622] cursor-pointer"
            >
              Sing &amp; Learn Lyrics
            </button>
            <button
              type="button"
              onClick={() => onOpenPlaygroundTool('room')}
              className="px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#E3ECE4] text-xs font-medium text-[#2D2622] cursor-pointer"
            >
              Customize Cozy Corner
            </button>
            <button
              type="button"
              onClick={onOpenBreatheReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#7D9B82] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-xs font-medium text-[#3A543D] cursor-pointer"
            >
              <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              <span>60s Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Time Capsule to Future Me Integrated Inside Study Room */}
      <div
        className={`transition-opacity duration-300 ${
          dimDistractions ? 'opacity-45 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
        }`}
      >
        <TimeCapsuleSection
          capsules={capsules}
          onCreateCapsule={onCreateCapsule}
          onOpenCapsule={onOpenCapsule}
          onDeleteCapsule={onDeleteCapsule}
        />
      </div>

      {/* Fullscreen Zen Focus Sanctuary Overlay */}
      {zenMode && (
        <div
          className="fixed inset-0 z-50 bg-[#1B221C] text-[#FAF7F2] flex flex-col justify-between p-4 sm:p-8 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Zen Focus Sanctuary"
        >
          {/* Top Bar */}
          <div className="flex items-start sm:items-center justify-between gap-2.5 min-w-0">
            <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1 sm:pt-0">
              <span className="text-[11px] sm:text-xs font-semibold text-[#B9D0BC] tracking-wide uppercase">
                Sunbeam Zen Focus · {phase === 'focus' ? 'Focus Block' : 'Rest Break'}
              </span>
              <span className="text-xs text-[#91A393]" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[#DFD5C6] truncate max-w-full">{liveAudioLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => handleToggleZenMode(false)}
              aria-label="Exit Zen Focus Mode"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-[#FAF7F2]/25 bg-[#FAF7F2]/12 hover:bg-[#FAF7F2]/20 text-xs font-semibold text-[#FAF7F2] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Exit</span>
              <span className="hidden sm:inline">Exit Zen Mode (Esc)</span>
            </button>
          </div>

          {/* Centerpiece: Desk Pet + Countdown Timer + Goal Clipboard Line */}
          <div className="my-auto py-5 sm:py-8 flex flex-col items-center text-center max-w-xl mx-auto w-full space-y-5 sm:space-y-6 min-w-0">
            <ProceduralAnimalSvg
              species={studio.species}
              primaryColor={studio.primaryColor}
              secondaryColor={studio.secondaryColor}
              pattern={studio.pattern}
              accessory={studio.accessory}
              mood={running ? (phase === 'focus' ? 'determined' : 'happy') : 'sipping'}
              className="w-28 h-28 sm:w-44 sm:h-44 drop-shadow-md shrink-0"
            />

            <div className="space-y-3 w-full min-w-0">
              <p className="font-display text-5xl sm:text-8xl font-semibold text-[#FAF7F2] tabular-nums tracking-tight leading-none">
                {minsDisplay}:{secsDisplay}
              </p>

              <div className="h-2 max-w-xs sm:max-w-sm mx-auto rounded-full bg-[#FAF7F2]/15 overflow-hidden">
                <div
                  className="h-full bg-[#8DB893] transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Active Goal Clipboard Line */}
            <div className="rounded-2xl border border-[#FAF7F2]/15 bg-[#FAF7F2]/5 px-4 py-3 sm:px-5 sm:py-4 w-full min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B9D0BC] mb-1">
                Active Goal Clipboard
              </p>
              <p className="font-display text-base sm:text-xl text-[#FFFDF9] break-words">
                {studyGoals.mainGoal?.trim() || 'Quiet focus block — show up gently.'}
              </p>
            </div>

            {/* Timer Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleToggleTimer}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 sm:px-6 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                {running ? (
                  <>
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    <span>Pause Focus</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Start Focus</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  elapsedRunSecRef.current = 0;
                  setSecondsLeft((phase === 'focus' ? focusMinutes : breakMinutes) * 60);
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#FAF7F2]/20 bg-[#FAF7F2]/10 hover:bg-[#FAF7F2]/15 text-[#FAF7F2] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Bottom 1-Click Atmosphere Strip inside Zen Focus */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 w-full max-w-xl mx-auto">
            {FOCUS_ATMOSPHERE_OPTIONS.map((opt) => {
              const active = activeAtmosphereId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectFocusAtmosphere(opt)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors truncate ${
                    active
                      ? 'bg-[#3A543D] border-[#8DB893] text-[#FFFDF9]'
                      : 'bg-[#FAF7F2]/5 border-[#FAF7F2]/15 text-[#DFD5C6] hover:bg-[#FAF7F2]/15'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Study Sprint Receipt PNG & X Share Modal */}
      {receiptModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#2D2622]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="study-receipt-modal-title"
          onClick={() => setReceiptModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FFFDF9] border border-[#DFD5C6] p-4 sm:p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3
                  id="study-receipt-modal-title"
                  className="font-display text-lg font-semibold text-[#2D2622] break-words"
                >
                  Sunbeam Focus Receipt
                </h3>
                <p className="text-xs text-[#6B5E55]">
                  Save or post your focus receipt beside {studio.petName} (#studytwt)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModalOpen(false)}
                aria-label="Close Focus Receipt modal"
                className="w-10 h-10 rounded-full border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] flex items-center justify-center text-[#2D2622] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Goal Status Selector before Exporting */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReceiptGoalStatus('forward')}
                className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  receiptGoalStatus === 'forward'
                    ? 'bg-[#E3ECE4] border-[#3A543D] text-[#3A543D]'
                    : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#6B5E55]'
                }`}
              >
                Moved Forward ✨
              </button>
              <button
                type="button"
                onClick={() => setReceiptGoalStatus('showing_up')}
                className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  receiptGoalStatus === 'showing_up'
                    ? 'bg-[#F7E8E2] border-[#AC5338] text-[#AC5338]'
                    : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#6B5E55]'
                }`}
              >
                Kept Showing Up 🌧️
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#E4DACE] bg-[#EAE0D2] max-w-[300px] mx-auto">
              <canvas
                ref={receiptCanvasRef}
                className="w-full h-auto block"
                aria-label="Generated Sunbeam Focus Receipt PNG"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => void handleDownloadReceiptPng()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2F4632] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Download PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyReceiptImage()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
                  >
                    {copiedReceiptImgState === 'copied' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3A543D] shrink-0" aria-hidden="true" />
                        <span>Image Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#AC5338] shrink-0" aria-hidden="true" />
                        <span>Copy Image</span>
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={receiptTweetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleCopyReceiptImage()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold w-full sm:w-auto"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Image + Open X</span>
                </a>
              </div>

              {copiedReceiptImgState === 'copied' && (
                <p className="text-[11px] font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-3 py-2">
                  2x Retina PNG copied! Paste (Ctrl/Cmd + V) directly into your X post.
                </p>
              )}
              {copiedReceiptImgState === 'unsupported' && (
                <p className="text-[11px] font-medium text-[#7A5410] bg-[#FBF2DC] border border-[#E5D39E] rounded-xl px-3 py-2">
                  Image clipboard copy was blocked by this browser—tap Download PNG above to attach your receipt in X.
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleCopyReceiptText()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C5047] hover:text-[#2D2622] cursor-pointer py-1"
                >
                  {copiedReceiptText ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                      <span>Copied Caption!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Caption Text Only</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <StudyPacksDrawer
        isOpen={packsOpen}
        defaultOpenPrintPreview
        defaultSampleTab={packsSampleTab}
        onClose={() => setPacksOpen(false)}
      />

      <SupporterPackCheckoutModal
        isOpen={checkoutPackOpen}
        pack={STUDY_PACKS_CONFIG[0]}
        onClose={() => setCheckoutPackOpen(false)}
        onOpenPrintPacks={() => setPacksOpen(true)}
      />
    </section>
  );
}
