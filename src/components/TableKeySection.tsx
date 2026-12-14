import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flag,
  KeyRound,
  Link2,
  Lock,
  Repeat,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { buildSunbeamShareUrl } from '../data/content';
import {
  DEFAULT_KEY_PROMPT_IDS,
  PARTING_STAMPS,
  SAMPLE_TABLE_KEY_PAYLOAD,
  TABLE_KEY_PROMPT_BANK,
  findPartingStamp,
} from '../data/tableKeyData';
import {
  TABLE_MATCH_COUNTRIES,
  TableMatchCountry,
  WORLDWIDE_COUNTRY,
  findTableMatchCountry,
} from '../data/tableMatchData';
import { PetGrowthStage, SanctuaryStudioState } from '../services/sunbeamStore';
import {
  KeyRoom,
  buildLocalFallbackKeyRoom,
  clearAllRecentKeyRooms,
  createKeyRoomFromChallenge,
  deleteKeyRoomDoc,
  fetchKeyRoom,
  forgetRecentKeyRoom,
  formatFriendlyTableKeyError,
  getHiddenKeyRoomIds,
  getRecentKeyRooms,
  isKeyRoomExpired,
  rememberRecentKeyRoom,
  reportKeyRoom,
  subscribeKeyRoom,
  submitKeyRoomTurn1,
  submitKeyRoomTurn2,
  submitKeyRoomTurn3,
  unlockAppealKeyRoom,
} from '../services/tableKeyService';
import { getOrCreateVisitorSessionId } from '../services/tableMatchService';
import { triggerPastelConfetti } from '../utils/confetti';
import { assertCleanTableText } from '../utils/moderation';
import { playSfx } from '../utils/sfx';
import {
  buildTwitterIntentUrl,
  copyCanvasPngToClipboard,
  downloadCanvasAsPng,
  releaseCanvasMemory,
  revokeAllTrackedBlobUrls,
} from '../utils/studyAndLyricCards';
import {
  TranslateSourceCode,
  TranslateTargetCode,
  getTranslationLangName,
  readRoomTranslationPrefs,
  useAutoTranslateBatch,
  writeRoomTranslationPrefs,
} from '../utils/cozyTranslate';
import {
  RecentDirectRoomBookmark,
  clearAllRecentDirectRooms,
  deleteDirectRoomDoc,
  forgetRecentDirectRoom,
  getRecentDirectRooms,
  inferRoomModeFromId,
  parseChatroomLinkInput,
} from '../services/directRoomService';
import {
  COUNTRY_CHANGED_EVENT,
  readCountryPassport,
  savePassportHomeCountry,
} from '../utils/countryPassport';
import {
  TableKeyClashItem,
  TableKeyPayload,
  TableKeyQuestion,
  buildKeyRoomShareUrl,
  buildSelfContainedKeyRoomUrl,
  buildTableKeyShareUrl,
  clearKeyHashFromLocation,
  decodeSelfContainedKeyRoomToken,
  decodeTableKeyToken,
  encodeSelfContainedKeyRoomToken,
  isSelfContainedKeyRoomToken,
  renderTableKeyResultCanvas,
} from '../utils/tableKeyCodec';
import {
  SavedCreatedKeyEntry,
  buildReverseTableKeyPayload,
  computeRoomVibeFallback,
  computeTableKeyVibes,
  parseKeyRoomLinkInput,
  pickSuddenDeathQuestion,
  readCreatedTableKeys,
  removeCreatedTableKey,
  saveCreatedTableKey,
} from '../utils/tableKeyVibes';
import { CountryLabel } from './CountryFlagIcon';
import { ProceduralAnimalSvg } from './ProceduralAnimals';
import { RoomLanguageBar } from './RoomLanguageBar';
import { TranslatableNote } from './TranslatableNote';

export interface TableKeyHashLaunch {
  kind: 'key' | 'keyroom';
  value: string;
  nonce: number;
}

interface TableKeySectionProps {
  studio: SanctuaryStudioState;
  growthStage: PetGrowthStage;
  hashLaunch: TableKeyHashLaunch | null;
  onActiveModeChange?: (isActive: boolean) => void;
  onPayoffFocusChange?: (isFocused: boolean) => void;
  onRoomCompleted?: () => void;
  onStartDirectRoom?: () => void;
  creatingDirectRoom?: boolean;
  onStartGroupRoom?: () => void;
  creatingGroupRoom?: boolean;
  onOpenDirectRoomId?: (roomId: string) => void;
  onDeletedDirectRoomId?: (roomId: string) => void;
  onClearedAllDirectRooms?: () => void;
}

type KeyMode = 'home' | 'builder' | 'quiz' | 'results' | 'room';

interface EditableSlot {
  bankId: string;
  prompt: string;
  optionA: string;
  optionB: string;
  creatorAnswer: 0 | 1;
}

function buildInitialSlots(): EditableSlot[] {
  return DEFAULT_KEY_PROMPT_IDS.map((id, idx) => {
    const found = TABLE_KEY_PROMPT_BANK.find((p) => p.id === id) ?? TABLE_KEY_PROMPT_BANK[idx];
    return {
      bankId: found.id,
      prompt: found.prompt,
      optionA: found.options[0],
      optionB: found.options[1],
      creatorAnswer: 0,
    };
  });
}

function formatHoursLeft(expiresAtMs: number): string {
  const diffMs = Math.max(0, expiresAtMs - Date.now());
  const hrs = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hrs <= 1) return '<1h left';
  return `${hrs}h left`;
}

function formatExpiryTimestamp(expiresAtMs: number): string {
  try {
    return new Date(expiresAtMs).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function TableKeySection({
  studio,
  growthStage,
  hashLaunch,
  onActiveModeChange,
  onPayoffFocusChange,
  onRoomCompleted,
  onStartDirectRoom,
  creatingDirectRoom = false,
  onStartGroupRoom,
  creatingGroupRoom = false,
  onOpenDirectRoomId,
  onDeletedDirectRoomId,
  onClearedAllDirectRooms,
}: TableKeySectionProps) {
  const visitorId = useMemo(() => getOrCreateVisitorSessionId(), []);
  const initialCountry = useMemo<TableMatchCountry>(() => {
    const saved = readCountryPassport();
    if (saved.homeCountryCode) return findTableMatchCountry(saved.homeCountryCode);
    return WORLDWIDE_COUNTRY;
  }, []);

  const [myCountry, setMyCountry] = useState<TableMatchCountry>(initialCountry);
  const [mode, setMode] = useState<KeyMode>('home');
  const [isSamplePreview, setIsSamplePreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    const onCountryChanged = (ev: Event) => {
      const code = (ev as CustomEvent<string>).detail;
      if (typeof code === 'string') {
        setMyCountry(findTableMatchCountry(code));
      }
    };
    window.addEventListener(COUNTRY_CHANGED_EVENT, onCountryChanged);
    return () => window.removeEventListener(COUNTRY_CHANGED_EVENT, onCountryChanged);
  }, []);

  // Builder state (0 Firestore writes)
  const [creatorLabel, setCreatorLabel] = useState('');
  const [threshold, setThreshold] = useState<3 | 4>(3);
  const [slots, setSlots] = useState<EditableSlot[]>(() => buildInitialSlots());
  const [editingSlotIdx, setEditingSlotIdx] = useState<number | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copiedKeyLink, setCopiedKeyLink] = useState(false);

  // My Created Keys local history + #keyroom opener
  const [createdKeys, setCreatedKeys] = useState<SavedCreatedKeyEntry[]>(() =>
    readCreatedTableKeys(),
  );
  const [createdKeysOpen, setCreatedKeysOpen] = useState(false);
  const [copiedSavedKeyId, setCopiedSavedKeyId] = useState<string | null>(null);
  const [returnLinkInput, setReturnLinkInput] = useState('');
  const [returnLinkError, setReturnLinkError] = useState<string | null>(null);

  // Challenger Quiz state
  const [activePayload, setActivePayload] = useState<TableKeyPayload | null>(null);
  const [quizIndex, setQuizIndex] = useState(0);
  const [challengerAnswers, setChallengerAnswers] = useState<(0 | 1)[]>([]);
  const [challengerLabel, setChallengerLabel] = useState('');
  const [appealInput, setAppealInput] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [roomSaveFailed, setRoomSaveFailed] = useState(false);
  const [lastAppealAttempt, setLastAppealAttempt] = useState<string | null>(null);
  const [lastClashes, setLastClashes] = useState<TableKeyClashItem[]>([]);
  const [lastScore, setLastScore] = useState(0);

  // Sudden-Death Tie-Breaker + 1-Click Reverse Key states
  const [suddenDeathStatus, setSuddenDeathStatus] = useState<'idle' | 'won' | 'lost'>('idle');
  const [suddenDeathChoice, setSuddenDeathChoice] = useState<0 | 1 | null>(null);
  const [reverseKeyUrl, setReverseKeyUrl] = useState<string | null>(null);
  const [copiedReverseKey, setCopiedReverseKey] = useState(false);

  // Room state
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [room, setRoom] = useState<KeyRoom | null>(null);
  const [isLocalFallbackRoom, setIsLocalFallbackRoom] = useState(false);
  const [loadingRoom, setLoadingRoom] = useState(false);
  const [copiedRoomLink, setCopiedRoomLink] = useState(false);
  const [submittingTurn, setSubmittingTurn] = useState(false);

  // 3-Turn inputs + Source/Target Language Bar
  const initialRoomTranslatePrefs = useMemo(() => readRoomTranslationPrefs(), []);
  const [autoTranslateRoomEnabled, setAutoTranslateRoomEnabled] = useState(
    initialRoomTranslatePrefs.enabled,
  );
  const [roomSourceLang, setRoomSourceLang] = useState<TranslateSourceCode>(
    initialRoomTranslatePrefs.sourceLang,
  );
  const [roomTargetLang, setRoomTargetLang] = useState<TranslateTargetCode>(
    initialRoomTranslatePrefs.targetLang,
  );
  const [turn1Word, setTurn1Word] = useState('');
  const [turn2Line, setTurn2Line] = useState('');
  const [turn3Stamp, setTurn3Stamp] = useState(PARTING_STAMPS[0].id);
  const [turn3Line, setTurn3Line] = useState('');

  // PNG Result Modal
  const [pngModalOpen, setPngModalOpen] = useState(false);
  const [pngCopyStatus, setPngCopyStatus] = useState<'idle' | 'copied' | 'unsupported'>('idle');
  const [copiedShareText, setCopiedShareText] = useState(false);
  const sectionRootRef = useRef<HTMLDivElement | null>(null);
  const pngCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pngCopyTimerRef = useRef<number | null>(null);
  const roomCompletionRewardedRef = useRef<Set<string>>(new Set());
  const appealRef = useRef<HTMLDivElement | null>(null);
  const turn1Ref = useRef<HTMLDivElement | null>(null);
  const turn2Ref = useRef<HTMLDivElement | null>(null);
  const turn3Ref = useRef<HTMLDivElement | null>(null);
  const autoScrolledRoomKeyRef = useRef<string | null>(null);

  const myPet = useMemo(
    () => ({
      species: studio.species,
      petName: studio.petName || 'Pippa',
      primaryColor: studio.primaryColor,
      secondaryColor: studio.secondaryColor,
      pattern: studio.pattern,
      accessory: studio.accessory,
    }),
    [studio],
  );

  useEffect(() => {
    onActiveModeChange?.(mode !== 'home');
  }, [mode, onActiveModeChange]);

  const payoffFocused = useMemo(() => {
    if (mode === 'room') return true;
    if (mode === 'results' && activePayload) {
      return (
        lastScore === 5 ||
        lastScore >= activePayload.threshold ||
        suddenDeathStatus === 'won' ||
        Boolean(room)
      );
    }
    return false;
  }, [mode, activePayload, lastScore, suddenDeathStatus, room]);

  useEffect(() => {
    onPayoffFocusChange?.(payoffFocused);
  }, [payoffFocused, onPayoffFocusChange]);

  const syncSelfContainedHashIfNeeded = useCallback((updatedRoom: KeyRoom) => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.hash = `keyroom=${encodeSelfContainedKeyRoomToken(updatedRoom)}`;
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history restrictions
    }
  }, []);

  const loadCloudKeyRoom = useCallback(
    (targetRoomId: string) => {
      setErrorMsg(null);
      setNoticeMsg(null);
      setIsSamplePreview(false);
      setIsLocalFallbackRoom(false);
      setRoomSaveFailed(false);
      autoScrolledRoomKeyRef.current = null;
      setActiveRoomId(targetRoomId);
      setLoadingRoom(true);
      setMode('room');
      void fetchKeyRoom(targetRoomId)
        .then((fetched) => {
          setRoom(fetched);
          setLoadingRoom(false);
          if (!fetched) {
            setErrorMsg('This Table Key room could not be found.');
          } else {
            const role: 'creator' | 'challenger' =
              fetched.challengerVisitorId === visitorId ? 'challenger' : 'creator';
            rememberRecentKeyRoom({
              roomId: fetched.id,
              role,
              score: fetched.score,
              threshold: fetched.threshold,
              partnerCountryName:
                role === 'creator' ? fetched.challengerCountryName : fetched.creatorCountryName,
              partnerPetName:
                role === 'creator'
                  ? fetched.challengerPet.petName
                  : fetched.creatorPet.petName,
              expiresAtMs: fetched.expiresAtMs,
            });
          }
        })
        .catch((err) => {
          setLoadingRoom(false);
          setErrorMsg(
            formatFriendlyTableKeyError(err, 'Unable to open this Table Key room right now.'),
          );
        });
    },
    [visitorId],
  );

  // Handle incoming #key= or #keyroom= hash launches
  useEffect(() => {
    if (!hashLaunch) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setRoomSaveFailed(false);

    if (hashLaunch.kind === 'key') {
      const decoded = decodeTableKeyToken(hashLaunch.value);
      if (!decoded.ok) {
        clearKeyHashFromLocation();
        setActivePayload(null);
        setIsSamplePreview(false);
        setMode('home');
        setErrorMsg(decoded.error);
        return;
      }
      setIsSamplePreview(false);
      setIsLocalFallbackRoom(false);
      setRoom(null);
      setActiveRoomId(null);
      setActivePayload(decoded.payload);
      setQuizIndex(0);
      setChallengerAnswers([]);
      setLastClashes([]);
      setLastScore(0);
      setAppealInput('');
      setLastAppealAttempt(null);
      setSuddenDeathStatus('idle');
      setSuddenDeathChoice(null);
      setReverseKeyUrl(null);
      setCopiedReverseKey(false);
      setMode('quiz');
      window.setTimeout(() => {
        sectionRootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return;
    }

    if (hashLaunch.kind === 'keyroom') {
      const targetValue = hashLaunch.value;
      if (isSelfContainedKeyRoomToken(targetValue)) {
        const decodedRoom = decodeSelfContainedKeyRoomToken(targetValue);
        if (!decodedRoom.ok) {
          clearKeyHashFromLocation();
          setRoom(null);
          setActiveRoomId(null);
          setLoadingRoom(false);
          setMode('home');
          setErrorMsg(decodedRoom.error);
          return;
        }
        if (getHiddenKeyRoomIds().includes(decodedRoom.room.id)) {
          setErrorMsg('You hid this Table Key room earlier.');
          setMode('home');
          return;
        }
        setIsSamplePreview(false);
        setIsLocalFallbackRoom(true);
        autoScrolledRoomKeyRef.current = null;
        setActiveRoomId(decodedRoom.room.id);
        setRoom(decodedRoom.room);
        setLoadingRoom(false);
        setMode('room');
        return;
      }

      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(targetValue)) {
        clearKeyHashFromLocation();
        setRoom(null);
        setActiveRoomId(null);
        setLoadingRoom(false);
        setMode('home');
        setErrorMsg('This Table Key room link looks incomplete or damaged.');
        return;
      }

      if (getHiddenKeyRoomIds().includes(targetValue)) {
        setErrorMsg('You hid this Table Key room earlier.');
        setMode('home');
        return;
      }
      loadCloudKeyRoom(targetValue);
    }
  }, [hashLaunch, loadCloudKeyRoom]);

  // Live Firestore subscription when viewing an active cloud room (standalone or inline in results)
  useEffect(() => {
    if ((mode !== 'room' && mode !== 'results') || !activeRoomId || isLocalFallbackRoom) return;
    const unsub = subscribeKeyRoom(
      activeRoomId,
      (updated) => {
        setRoom(updated);
        setLoadingRoom(false);
      },
      (err) => {
        setLoadingRoom(false);
        setErrorMsg(
          formatFriendlyTableKeyError(err, 'Unable to refresh this Table Key room right now.'),
        );
      },
    );
    return () => unsub();
  }, [mode, activeRoomId, isLocalFallbackRoom]);

  // Reward once when a room finishes
  useEffect(() => {
    if (
      room &&
      room.status === 'finished' &&
      !roomCompletionRewardedRef.current.has(room.id)
    ) {
      roomCompletionRewardedRef.current.add(room.id);
      triggerPastelConfetti();
      playSfx('stage_clear');
      onRoomCompleted?.();
    }
  }, [room, onRoomCompleted]);

  const handleSelectCountry = (code: string) => {
    const next = findTableMatchCountry(code);
    setMyCountry(next);
    savePassportHomeCountry(next.code);
  };

  const resetToHome = () => {
    clearKeyHashFromLocation();
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsSamplePreview(false);
    setIsLocalFallbackRoom(false);
    setRoomSaveFailed(false);
    setLastAppealAttempt(null);
    setSuddenDeathStatus('idle');
    setSuddenDeathChoice(null);
    setReverseKeyUrl(null);
    setCopiedReverseKey(false);
    setActivePayload(null);
    setActiveRoomId(null);
    setRoom(null);
    setMode('home');
  };

  // Builder helpers (0 Firestore writes)
  const handleSlotBankPick = (slotIdx: number, bankId: string) => {
    const found = TABLE_KEY_PROMPT_BANK.find((p) => p.id === bankId);
    if (!found) return;
    setSlots((prev) =>
      prev.map((s, idx) =>
        idx === slotIdx
          ? {
              ...s,
              bankId: found.id,
              prompt: found.prompt,
              optionA: found.options[0],
              optionB: found.options[1],
            }
          : s,
      ),
    );
    setGeneratedUrl(null);
  };

  const handleUpdateSlotField = (
    slotIdx: number,
    field: 'prompt' | 'optionA' | 'optionB' | 'creatorAnswer',
    val: string | 0 | 1,
  ) => {
    setSlots((prev) =>
      prev.map((s, idx) => (idx === slotIdx ? { ...s, [field]: val } : s)),
    );
    setGeneratedUrl(null);
  };

  const buildValidatedPayloadFromBuilder = (): TableKeyPayload => {
    const cleanLabel = creatorLabel.trim()
      ? assertCleanTableText(creatorLabel, 'display label', 20)
      : '';

    const questions: TableKeyQuestion[] = slots.map((slot, idx) => {
      const cleanPrompt = assertCleanTableText(slot.prompt, `question #${idx + 1}`, 80);
      const cleanA = assertCleanTableText(slot.optionA, `question #${idx + 1} option A`, 40);
      const cleanB = assertCleanTableText(slot.optionB, `question #${idx + 1} option B`, 40);
      if (cleanPrompt.length < 4 || !cleanA || !cleanB) {
        throw new Error(`Question #${idx + 1} needs a prompt and two options.`);
      }
      return {
        bankId: slot.bankId,
        prompt: cleanPrompt,
        options: [cleanA, cleanB],
        creatorAnswer: slot.creatorAnswer,
      };
    });

    return {
      version: 1,
      displayLabel: cleanLabel,
      countryCode: myCountry.code,
      pet: myPet,
      questions,
      threshold,
    };
  };

  const handleGenerateKeyLink = () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const payload = buildValidatedPayloadFromBuilder();
      const shareUrl = buildTableKeyShareUrl(payload);
      setGeneratedUrl(shareUrl);
      setCreatedKeys(saveCreatedTableKey(payload, shareUrl));
      setCopiedKeyLink(false);
      playSfx('chime');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Check your questions and try again.');
    }
  };

  const handleCopyKeyLink = async () => {
    try {
      let url = generatedUrl;
      if (!url) {
        const payload = buildValidatedPayloadFromBuilder();
        url = buildTableKeyShareUrl(payload);
        setGeneratedUrl(url);
        setCreatedKeys(saveCreatedTableKey(payload, url));
      }
      await navigator.clipboard.writeText(url);
      setCopiedKeyLink(true);
      setNoticeMsg('Table Key link copied & saved to My Created Keys! Zero database space used.');
      window.setTimeout(() => setCopiedKeyLink(false), 2600);
    } catch {
      setErrorMsg('Copy failed — select and copy the link manually.');
    }
  };

  const handleCopySavedKey = async (entry: SavedCreatedKeyEntry) => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(entry.url);
      }
      setCopiedSavedKeyId(entry.id);
      playSfx('chime');
      window.setTimeout(() => setCopiedSavedKeyId(null), 2200);
    } catch {
      setErrorMsg('Unable to copy saved key link.');
    }
  };

  const handlePreviewSavedKey = (entry: SavedCreatedKeyEntry) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    const decoded = decodeTableKeyToken(entry.token);
    if (!decoded.ok) {
      setErrorMsg(decoded.error);
      return;
    }
    setIsSamplePreview(true);
    setIsLocalFallbackRoom(false);
    setRoom(null);
    setActiveRoomId(null);
    setActivePayload(decoded.payload);
    setQuizIndex(0);
    setChallengerAnswers([]);
    setLastClashes([]);
    setLastScore(0);
    setAppealInput('');
    setLastAppealAttempt(null);
    setSuddenDeathStatus('idle');
    setSuddenDeathChoice(null);
    setReverseKeyUrl(null);
    setCopiedReverseKey(false);
    setMode('quiz');
    playSfx('chime');
  };

  const handleDeleteSavedKey = (id: string) => {
    setCreatedKeys(removeCreatedTableKey(id));
  };

  const handleOpenReturnLink = (e: FormEvent) => {
    e.preventDefault();
    setReturnLinkError(null);
    const trimmedInput = returnLinkInput.trim();
    const directChatId = parseChatroomLinkInput(trimmedInput);
    if (directChatId && onOpenDirectRoomId) {
      setReturnLinkInput('');
      playSfx('chime');
      onOpenDirectRoomId(directChatId);
      return;
    }
    if (/#(?:chatroom|grouproom)(?:=|$)/i.test(trimmedInput) || /^(?:dr|gr)_/i.test(trimmedInput)) {
      setReturnLinkError('This Cozy Room or Group Hangout link appears incomplete or invalid.');
      return;
    }
    const parsed = parseKeyRoomLinkInput(trimmedInput);
    if (!parsed.ok) {
      setReturnLinkError(parsed.error);
      return;
    }
    const target = parsed.roomId;
    if (isSelfContainedKeyRoomToken(target)) {
      const decodedRoom = decodeSelfContainedKeyRoomToken(target);
      if (!decodedRoom.ok) {
        setReturnLinkError(decodedRoom.error);
        return;
      }
      if (getHiddenKeyRoomIds().includes(decodedRoom.room.id)) {
        setReturnLinkError('You hid this Table Key room earlier.');
        return;
      }
      setIsSamplePreview(false);
      setIsLocalFallbackRoom(true);
      autoScrolledRoomKeyRef.current = null;
      setActiveRoomId(decodedRoom.room.id);
      setRoom(decodedRoom.room);
      setLoadingRoom(false);
      setReturnLinkInput('');
      setMode('room');
      playSfx('chime');
      return;
    }
    if (getHiddenKeyRoomIds().includes(target)) {
      setReturnLinkError('You hid this Table Key room earlier.');
      return;
    }
    setReturnLinkInput('');
    loadCloudKeyRoom(target);
  };

  const handleTestMyKeyLink = () => {
    setErrorMsg(null);
    try {
      const payload = buildValidatedPayloadFromBuilder();
      setIsSamplePreview(true);
      setActivePayload(payload);
      setQuizIndex(0);
      setChallengerAnswers([]);
      setLastClashes([]);
      setLastScore(0);
      setAppealInput('');
      setSuddenDeathStatus('idle');
      setSuddenDeathChoice(null);
      setReverseKeyUrl(null);
      setCopiedReverseKey(false);
      setMode('quiz');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Check your questions first.');
    }
  };

  const handleTrySampleKey = () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsSamplePreview(true);
    setActivePayload(SAMPLE_TABLE_KEY_PAYLOAD);
    setQuizIndex(0);
    setChallengerAnswers([]);
    setLastClashes([]);
    setLastScore(0);
    setAppealInput('');
    setSuddenDeathStatus('idle');
    setSuddenDeathChoice(null);
    setReverseKeyUrl(null);
    setCopiedReverseKey(false);
    setMode('quiz');
    playSfx('chime');
  };

  // Challenger quiz progression
  const attemptCreateCloudRoom = useCallback(
    async (
      payload: TableKeyPayload,
      clashes: TableKeyClashItem[],
      score: number,
      appealText?: string,
      openRoomOnSuccess = false,
      clutchUnlocked = false,
    ) => {
      setCreatingRoom(true);
      setRoomSaveFailed(false);
      setErrorMsg(null);
      try {
        const created = await createKeyRoomFromChallenge({
          payload,
          clashes,
          score,
          challengerVisitorId: visitorId,
          challengerLabel,
          challengerCountryCode: myCountry.code,
          challengerPet: myPet,
          appealLine: appealText,
          clutchUnlocked,
        });
        setRoom(created);
        setActiveRoomId(created.id);
        setIsLocalFallbackRoom(false);
        setRoomSaveFailed(false);
        if (openRoomOnSuccess) {
          setMode('room');
          playSfx('chime');
        } else {
          triggerPastelConfetti();
          playSfx('stage_clear');
        }
      } catch (err) {
        setRoom(null);
        setRoomSaveFailed(true);
        setErrorMsg(
          formatFriendlyTableKeyError(
            err,
            'Could not save your Table Key Room to shared storage right now.',
          ),
        );
      } finally {
        setCreatingRoom(false);
      }
    },
    [visitorId, challengerLabel, myCountry.code, myPet],
  );

  const finalizeChallenge = useCallback(
    async (payload: TableKeyPayload, answers: (0 | 1)[]) => {
      const clashes: TableKeyClashItem[] = payload.questions.map((q, idx) => {
        const picked = answers[idx] ?? 0;
        return {
          index: idx,
          prompt: q.prompt,
          creatorChoice: q.options[q.creatorAnswer],
          challengerChoice: q.options[picked],
          matched: picked === q.creatorAnswer,
        };
      });
      const score = clashes.filter((c) => c.matched).length;
      setLastClashes(clashes);
      setLastScore(score);
      setRoom(null);
      setActiveRoomId(null);
      setIsLocalFallbackRoom(false);
      setRoomSaveFailed(false);
      setLastAppealAttempt(null);
      setSuddenDeathStatus('idle');
      setSuddenDeathChoice(null);
      setReverseKeyUrl(null);
      setCopiedReverseKey(false);
      setMode('results');

      if (isSamplePreview) {
        if (score >= payload.threshold) {
          triggerPastelConfetti();
          playSfx('stage_clear');
        } else {
          playSfx('chime');
        }
        return;
      }

      if (score >= payload.threshold) {
        await attemptCreateCloudRoom(payload, clashes, score, undefined, false, false);
      } else {
        playSfx('chime');
      }
    },
    [attemptCreateCloudRoom, isSamplePreview],
  );

  const handleRetryCreateRoom = async () => {
    if (!activePayload || creatingRoom) return;
    await attemptCreateCloudRoom(
      activePayload,
      lastClashes,
      lastScore,
      lastAppealAttempt ?? undefined,
      Boolean(lastAppealAttempt),
      suddenDeathStatus === 'won',
    );
  };

  const handleOpenSelfContainedFallbackRoom = () => {
    if (!activePayload) return;
    setErrorMsg(null);
    try {
      const localRoom = buildLocalFallbackKeyRoom({
        payload: activePayload,
        clashes: lastClashes,
        score: lastScore,
        challengerVisitorId: visitorId,
        challengerLabel,
        challengerCountryCode: myCountry.code,
        challengerPet: myPet,
        appealLine: lastAppealAttempt ?? undefined,
        clutchUnlocked: suddenDeathStatus === 'won',
      });
      setIsLocalFallbackRoom(true);
      setRoomSaveFailed(false);
      setRoom(localRoom);
      setActiveRoomId(localRoom.id);
      syncSelfContainedHashIfNeeded(localRoom);
      setMode('room');
      playSfx('chime');
    } catch (err) {
      setErrorMsg(
        formatFriendlyTableKeyError(err, 'Could not build your self-contained #keyroom link.'),
      );
    }
  };

  const suddenDeathPrompt = useMemo(
    () => (activePayload ? pickSuddenDeathQuestion(activePayload) : null),
    [activePayload],
  );

  const handleAnswerSuddenDeath = async (choiceIdx: 0 | 1) => {
    if (!activePayload || !suddenDeathPrompt || suddenDeathStatus !== 'idle' || creatingRoom) {
      return;
    }
    setSuddenDeathChoice(choiceIdx);
    const won = choiceIdx === suddenDeathPrompt.hostPick;
    if (won) {
      setSuddenDeathStatus('won');
      triggerPastelConfetti();
      playSfx('stage_clear');
      if (!isSamplePreview) {
        await attemptCreateCloudRoom(
          activePayload,
          lastClashes,
          lastScore,
          undefined,
          false,
          true,
        );
      }
    } else {
      setSuddenDeathStatus('lost');
      playSfx('chime');
    }
  };

  const handleCreateReverseKey = async () => {
    if (!activePayload) return;
    setErrorMsg(null);
    try {
      const reversePayload = buildReverseTableKeyPayload({
        sourcePayload: activePayload,
        challengerAnswers,
        challengerLabel,
        challengerCountryCode: myCountry.code,
        challengerPet: myPet,
      });
      const url = buildTableKeyShareUrl(reversePayload);
      setReverseKeyUrl(url);
      setCreatedKeys(saveCreatedTableKey(reversePayload, url));
      setCopiedReverseKey(false);
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopiedReverseKey(true);
        window.setTimeout(() => setCopiedReverseKey(false), 2600);
      }
      playSfx('chime');
    } catch {
      setErrorMsg('Generated your reverse #key link below—select and copy it to reply.');
    }
  };

  const handleAnswerQuestion = (choiceIdx: 0 | 1) => {
    if (!activePayload) return;
    playSfx('bell');
    const nextAnswers = [...challengerAnswers];
    nextAnswers[quizIndex] = choiceIdx;
    setChallengerAnswers(nextAnswers);

    if (quizIndex + 1 < activePayload.questions.length) {
      setQuizIndex(quizIndex + 1);
    } else {
      void finalizeChallenge(activePayload, nextAnswers);
    }
  };

  const handleSendAppeal = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePayload || creatingRoom) return;
    setLastAppealAttempt(appealInput);
    await attemptCreateCloudRoom(activePayload, lastClashes, lastScore, appealInput, true, false);
  };

  const handleCopyRoomUrl = async (targetRoom: KeyRoom) => {
    try {
      const url = isLocalFallbackRoom
        ? buildSelfContainedKeyRoomUrl(targetRoom)
        : buildKeyRoomShareUrl(targetRoom.id);
      await navigator.clipboard.writeText(url);
      setCopiedRoomLink(true);
      window.setTimeout(() => setCopiedRoomLink(false), 2600);
    } catch {
      setErrorMsg('Unable to copy room link.');
    }
  };

  // Room role resolution
  const myRole: 'creator' | 'challenger' | 'spectator' = useMemo(() => {
    if (!room) return 'challenger';
    if (room.challengerVisitorId === visitorId) return 'challenger';
    if (!room.creatorVisitorId || room.creatorVisitorId === visitorId) return 'creator';
    return 'spectator';
  }, [room, visitorId]);

  const handleUnlockAppeal = async () => {
    if (!room || submittingTurn) return;
    setSubmittingTurn(true);
    setErrorMsg(null);
    const prevRoom = room;
    try {
      if (isLocalFallbackRoom) {
        if (visitorId === room.challengerVisitorId) {
          throw new Error('Only the Table Key Host can unlock an appealed room.');
        }
        const updated: KeyRoom = {
          ...room,
          status: 'active',
          creatorVisitorId: visitorId,
          updatedAtMs: Date.now(),
        };
        setRoom(updated);
        syncSelfContainedHashIfNeeded(updated);
        playSfx('stage_clear');
        return;
      }
      if (room.status === 'appeal_pending' && visitorId !== room.challengerVisitorId) {
        setRoom({
          ...room,
          status: 'active',
          creatorVisitorId: visitorId,
          updatedAtMs: Date.now(),
        });
      }
      await unlockAppealKeyRoom(prevRoom, visitorId);
      playSfx('stage_clear');
    } catch (err) {
      setRoom(prevRoom);
      setErrorMsg(formatFriendlyTableKeyError(err, 'Unable to unlock this room.'));
    } finally {
      setSubmittingTurn(false);
    }
  };

  const handleSubmitTurn1 = async (e: FormEvent) => {
    e.preventDefault();
    if (!room || myRole === 'spectator' || submittingTurn) return;
    setSubmittingTurn(true);
    setErrorMsg(null);
    const prevRoom = room;
    const rawWord = turn1Word;
    try {
      const trimmedWord = rawWord.trim();
      if (!trimmedWord || /\s/.test(trimmedWord)) {
        throw new Error('Enter a single word without spaces.');
      }
      const cleanWord = assertCleanTableText(trimmedWord, '1-word answer', 24);
      const optimisticRoom: KeyRoom = {
        ...room,
        updatedAtMs: Date.now(),
        ...(myRole === 'creator'
          ? {
              creatorVisitorId: room.creatorVisitorId || visitorId,
              turn1CreatorWord: cleanWord,
            }
          : {
              turn1ChallengerWord: cleanWord,
            }),
      };
      if (isLocalFallbackRoom) {
        if (room.status !== 'active') throw new Error('This room is not active.');
        if (isKeyRoomExpired(room)) throw new Error('This Table Key room expired after 24 hours.');
        setRoom(optimisticRoom);
        syncSelfContainedHashIfNeeded(optimisticRoom);
        setTurn1Word('');
        playSfx('chime');
        return;
      }
      setRoom(optimisticRoom);
      setTurn1Word('');
      playSfx('chime');
      await submitKeyRoomTurn1(prevRoom, myRole, visitorId, rawWord);
    } catch (err) {
      setRoom(prevRoom);
      setTurn1Word(rawWord);
      setErrorMsg(formatFriendlyTableKeyError(err, 'Check your 1-word answer.'));
    } finally {
      setSubmittingTurn(false);
    }
  };

  const handleSubmitTurn2 = async (e: FormEvent) => {
    e.preventDefault();
    if (!room || myRole === 'spectator' || submittingTurn) return;
    setSubmittingTurn(true);
    setErrorMsg(null);
    const prevRoom = room;
    const rawLine = turn2Line;
    try {
      const cleanLine = assertCleanTableText(rawLine, 'defense line', 120);
      if (cleanLine.length < 2) {
        throw new Error('Write a short line (2–120 chars) to defend your pick.');
      }
      const optimisticRoom: KeyRoom = {
        ...room,
        updatedAtMs: Date.now(),
        ...(myRole === 'creator'
          ? {
              creatorVisitorId: room.creatorVisitorId || visitorId,
              turn2CreatorLine: cleanLine,
            }
          : {
              turn2ChallengerLine: cleanLine,
            }),
      };
      if (isLocalFallbackRoom) {
        if (room.status !== 'active') throw new Error('This room is not active.');
        if (isKeyRoomExpired(room)) throw new Error('This Table Key room expired after 24 hours.');
        setRoom(optimisticRoom);
        syncSelfContainedHashIfNeeded(optimisticRoom);
        setTurn2Line('');
        playSfx('chime');
        return;
      }
      setRoom(optimisticRoom);
      setTurn2Line('');
      playSfx('chime');
      await submitKeyRoomTurn2(prevRoom, myRole, visitorId, rawLine);
    } catch (err) {
      setRoom(prevRoom);
      setTurn2Line(rawLine);
      setErrorMsg(formatFriendlyTableKeyError(err, 'Check your defense line.'));
    } finally {
      setSubmittingTurn(false);
    }
  };

  const handleSubmitTurn3 = async (e: FormEvent) => {
    e.preventDefault();
    if (!room || myRole === 'spectator' || submittingTurn) return;
    setSubmittingTurn(true);
    setErrorMsg(null);
    const prevRoom = room;
    const rawLine = turn3Line;
    try {
      const validStamp = PARTING_STAMPS.find((s) => s.id === turn3Stamp)?.id ?? '';
      if (!validStamp) throw new Error('Pick a parting reaction stamp first.');
      const cleanLine = rawLine.trim()
        ? assertCleanTableText(rawLine, 'parting note', 120)
        : '';
      const creatorDone = myRole === 'creator' ? true : Boolean(room.turn3CreatorStamp);
      const challengerDone = myRole === 'challenger' ? true : Boolean(room.turn3ChallengerStamp);
      const optimisticRoom: KeyRoom = {
        ...room,
        status: creatorDone && challengerDone ? 'finished' : 'active',
        updatedAtMs: Date.now(),
        ...(myRole === 'creator'
          ? {
              creatorVisitorId: room.creatorVisitorId || visitorId,
              turn3CreatorStamp: validStamp,
              turn3CreatorLine: cleanLine,
            }
          : {
              turn3ChallengerStamp: validStamp,
              turn3ChallengerLine: cleanLine,
            }),
      };
      if (isLocalFallbackRoom) {
        if (room.status !== 'active') throw new Error('This room is not active.');
        if (isKeyRoomExpired(room)) throw new Error('This Table Key room expired after 24 hours.');
        setRoom(optimisticRoom);
        syncSelfContainedHashIfNeeded(optimisticRoom);
        setTurn3Line('');
        playSfx('chime');
        return;
      }
      setRoom(optimisticRoom);
      setTurn3Line('');
      playSfx('chime');
      await submitKeyRoomTurn3(prevRoom, myRole, visitorId, turn3Stamp, rawLine);
    } catch (err) {
      setRoom(prevRoom);
      setTurn3Line(rawLine);
      setErrorMsg(formatFriendlyTableKeyError(err, 'Unable to save parting stamp.'));
    } finally {
      setSubmittingTurn(false);
    }
  };

  const handleReportRoom = async () => {
    if (!room) return;
    try {
      await reportKeyRoom(room);
    } catch {
      // Hidden locally even if offline
    }
    setNoticeMsg('Reported and hidden from your view.');
    resetToHome();
  };

  const activeVibes = useMemo(() => {
    if (activePayload) {
      return computeTableKeyVibes({
        questions: activePayload.questions,
        challengerAnswers,
        score: lastScore,
        threshold: activePayload.threshold,
        creatorSeed: activePayload.displayLabel || activePayload.pet.petName,
        challengerSeed: challengerLabel || myPet.petName,
      });
    }
    if (room) {
      return computeRoomVibeFallback({
        score: room.score,
        creatorPetName: room.creatorPet.petName,
        challengerPetName: room.challengerPet.petName,
      });
    }
    return null;
  }, [activePayload, challengerAnswers, lastScore, challengerLabel, myPet.petName, room]);

  // PNG Result rendering (works from either Results breakdown or inside an active Room)
  const pngSummary = useMemo(() => {
    if (room && !activePayload) {
      const roomVibes = computeRoomVibeFallback({
        score: room.score,
        creatorPetName: room.creatorPet.petName,
        challengerPetName: room.challengerPet.petName,
      });
      return {
        score: room.score,
        threshold: room.threshold,
        unlocked: room.status !== 'appeal_pending',
        creatorLabel: room.creatorLabel,
        creatorCountryCode: room.creatorCountryCode,
        creatorPet: room.creatorPet,
        creatorArchetype: roomVibes.creator.title,
        challengerLabel: room.challengerLabel,
        challengerCountryCode: room.challengerCountryCode,
        challengerPet: room.challengerPet,
        challengerArchetype: roomVibes.challenger.title,
        compatibilityTitle: roomVibes.compatibility.title,
        suddenDeathClutched: suddenDeathStatus === 'won',
        biggestClashPrompt: room.clashPrompt,
        biggestClashCreatorChoice: room.clashCreatorChoice,
        biggestClashChallengerChoice: room.clashChallengerChoice,
      };
    }
    if (activePayload) {
      const split = lastClashes.find((c) => !c.matched);
      const unlocked =
        lastScore >= activePayload.threshold ||
        suddenDeathStatus === 'won' ||
        (Boolean(room) && room?.status !== 'appeal_pending');
      return {
        score: lastScore,
        threshold: activePayload.threshold,
        unlocked,
        creatorLabel: activePayload.displayLabel,
        creatorCountryCode: activePayload.countryCode,
        creatorPet: activePayload.pet,
        creatorArchetype: activeVibes?.creator.title,
        challengerLabel: challengerLabel.trim().slice(0, 20),
        challengerCountryCode: myCountry.code,
        challengerPet: myPet,
        challengerArchetype: activeVibes?.challenger.title,
        compatibilityTitle: activeVibes?.compatibility.title,
        suddenDeathClutched: suddenDeathStatus === 'won',
        biggestClashPrompt:
          split?.prompt ?? activePayload.questions[0]?.prompt ?? '5/5 Alignment',
        biggestClashCreatorChoice:
          split?.creatorChoice ?? activePayload.questions[0]?.options[activePayload.questions[0].creatorAnswer] ?? '',
        biggestClashChallengerChoice:
          split?.challengerChoice ?? activePayload.questions[0]?.options[challengerAnswers[0] ?? 0] ?? '',
      };
    }
    return null;
  }, [
    room,
    activePayload,
    lastClashes,
    lastScore,
    challengerLabel,
    myCountry.code,
    myPet,
    challengerAnswers,
    activeVibes,
    suddenDeathStatus,
  ]);

  useEffect(() => {
    if (!pngModalOpen || !pngCanvasRef.current || !pngSummary) {
      revokeAllTrackedBlobUrls();
      return undefined;
    }
    const canvas = pngCanvasRef.current;
    setPngCopyStatus('idle');
    renderTableKeyResultCanvas(canvas, {
      ...pngSummary,
      growthStage,
    });
    return () => {
      releaseCanvasMemory(canvas);
      revokeAllTrackedBlobUrls();
    };
  }, [pngModalOpen, pngSummary, growthStage]);

  useEffect(() => {
    return () => {
      if (pngCopyTimerRef.current !== null) {
        window.clearTimeout(pngCopyTimerRef.current);
        pngCopyTimerRef.current = null;
      }
      if (shareTextTimerRef.current !== null) {
        window.clearTimeout(shareTextTimerRef.current);
        shareTextTimerRef.current = null;
      }
      revokeAllTrackedBlobUrls();
    };
  }, []);

  const handleDownloadPng = async () => {
    if (!pngCanvasRef.current) return;
    const ok = await downloadCanvasAsPng(pngCanvasRef.current, 'sunbeam-table-key-result.png');
    if (ok) playSfx('chime');
  };

  const handleCopyPng = async () => {
    if (!pngCanvasRef.current) return;
    const res = await copyCanvasPngToClipboard(pngCanvasRef.current);
    setPngCopyStatus(res);
    if (res === 'copied') {
      playSfx('chime');
    }
    if (pngCopyTimerRef.current !== null) {
      window.clearTimeout(pngCopyTimerRef.current);
    }
    pngCopyTimerRef.current = window.setTimeout(() => {
      setPngCopyStatus('idle');
      pngCopyTimerRef.current = null;
    }, 3200);
  };

  const tableKeyShareUrl = useMemo(() => {
    if (reverseKeyUrl) return reverseKeyUrl;
    if (activePayload && !isSamplePreview) {
      return buildTableKeyShareUrl(activePayload);
    }
    if (generatedUrl) return generatedUrl;
    return buildSunbeamShareUrl('/?tab=lounge');
  }, [reverseKeyUrl, activePayload, isSamplePreview, generatedUrl]);

  const tableKeyShareText = useMemo(() => {
    if (!pngSummary) {
      return `Try this 5-question Table Key on Sunbeam Lounge ☀️ #vibecheck #longdistance ${tableKeyShareUrl}`;
    }
    const hostName = pngSummary.creatorLabel?.trim() || 'a Sunbeam host';
    const shortPrompt = pngSummary.biggestClashPrompt.slice(0, 48).trim();
    const myArchetype = pngSummary.challengerArchetype || 'Table Challenger';
    const pairing = pngSummary.compatibilityTitle || 'Table Pairing';
    if (pngSummary.score === 5) {
      return `Got "${myArchetype}" · ${pairing} (5/5!) on ${hostName}'s Sunbeam Table Key ☀️ #vibecheck #longdistance ${tableKeyShareUrl}`;
    }
    if (pngSummary.suddenDeathClutched) {
      return `Got "${myArchetype}" · ${pairing} & clutched the Sudden-Death Tie-Breaker on ${hostName}'s Sunbeam Table Key ⚡ #vibecheck #longdistance ${tableKeyShareUrl}`;
    }
    if (pngSummary.unlocked) {
      return `Got "${myArchetype}" · ${pairing} (${pngSummary.score}/5) on ${hostName}'s Sunbeam Table Key — biggest clash: "${shortPrompt}" ☀️ #vibecheck #longdistance ${tableKeyShareUrl}`;
    }
    return `Got "${myArchetype}" · ${pairing} (${pngSummary.score}/5) on ${hostName}'s Sunbeam Table Key — clash: "${shortPrompt}" ☀️ #vibecheck #longdistance ${tableKeyShareUrl}`;
  }, [pngSummary, tableKeyShareUrl]);

  const tableKeyTweetHref = buildTwitterIntentUrl(tableKeyShareText);

  const shareTextTimerRef = useRef<number | null>(null);

  const handleCopyShareText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(tableKeyShareText);
      }
      setCopiedShareText(true);
      playSfx('chime');
      if (shareTextTimerRef.current !== null) {
        window.clearTimeout(shareTextTimerRef.current);
      }
      shareTextTimerRef.current = window.setTimeout(() => {
        setCopiedShareText(false);
        shareTextTimerRef.current = null;
      }, 2400);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const [recentRefreshNonce, setRecentRefreshNonce] = useState(0);

  useEffect(() => {
    const onRecentChanged = () => {
      setRecentRefreshNonce((n) => n + 1);
    };
    window.addEventListener('sunbeam-recent-rooms-changed', onRecentChanged);
    return () => window.removeEventListener('sunbeam-recent-rooms-changed', onRecentChanged);
  }, []);

  const recentRooms = useMemo(
    () => getRecentKeyRooms(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, room?.id, recentRefreshNonce],
  );
  const recentDirectRooms = useMemo<RecentDirectRoomBookmark[]>(
    () => getRecentDirectRooms(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, creatingDirectRoom, creatingGroupRoom, recentRefreshNonce],
  );

  const handleDeleteRecentDirectRoom = (targetRoomId: string) => {
    forgetRecentDirectRoom(targetRoomId);
    setRecentRefreshNonce((n) => n + 1);
    onDeletedDirectRoomId?.(targetRoomId);
    playSfx('hop');
    void deleteDirectRoomDoc(targetRoomId);
  };

  const handleDeleteRecentKeyRoom = (targetRoomId: string) => {
    forgetRecentKeyRoom(targetRoomId);
    if (activeRoomId === targetRoomId) {
      setRoom(null);
      setActiveRoomId(null);
      setMode('home');
    }
    setRecentRefreshNonce((n) => n + 1);
    playSfx('hop');
    void deleteKeyRoomDoc(targetRoomId);
  };

  const handleClearAllRecentRooms = () => {
    const directSnapshot = [...recentDirectRooms];
    const keySnapshot = [...recentRooms];
    clearAllRecentDirectRooms();
    clearAllRecentKeyRooms();
    setRecentRefreshNonce((n) => n + 1);
    onClearedAllDirectRooms?.();
    if (activeRoomId && keySnapshot.some((k) => k.roomId === activeRoomId)) {
      setRoom(null);
      setActiveRoomId(null);
      setMode('home');
    }
    playSfx('chime');
    for (const item of directSnapshot) {
      void deleteDirectRoomDoc(item.roomId);
    }
    for (const item of keySnapshot) {
      void deleteKeyRoomDoc(item.roomId);
    }
  };

  const roomTranslatableTexts = useMemo(() => {
    if (!room) return [];
    return [
      room.appealLine,
      room.turn1CreatorWord,
      room.turn1ChallengerWord,
      room.turn2CreatorLine,
      room.turn2ChallengerLine,
      room.turn3CreatorLine,
      room.turn3ChallengerLine,
    ].filter(Boolean);
  }, [room]);

  useEffect(() => {
    writeRoomTranslationPrefs({
      enabled: autoTranslateRoomEnabled,
      sourceLang: roomSourceLang,
      targetLang: roomTargetLang,
    });
  }, [autoTranslateRoomEnabled, roomSourceLang, roomTargetLang]);

  const handleSwapRoomLanguages = () => {
    if (roomSourceLang === 'auto' || roomSourceLang === roomTargetLang) return;
    const prevSource = roomSourceLang;
    const prevTarget = roomTargetLang;
    setRoomSourceLang(prevTarget);
    setRoomTargetLang(prevSource);
  };

  const { results: roomTranslations, translating: translatingRoom } = useAutoTranslateBatch(
    roomTranslatableTexts,
    autoTranslateRoomEnabled && Boolean(room),
    roomSourceLang,
    roomTargetLang,
  );
  const hasRoomTranslationFallback = useMemo(
    () => autoTranslateRoomEnabled && Object.values(roomTranslations).some((r) => r.fallbackUsed),
    [autoTranslateRoomEnabled, roomTranslations],
  );

  const creatorCountryInfo = activePayload
    ? findTableMatchCountry(activePayload.countryCode)
    : room
      ? findTableMatchCountry(room.creatorCountryCode)
      : myCountry;

  const challengerCountryInfo = room
    ? findTableMatchCountry(room.challengerCountryCode)
    : myCountry;

  const myTurn1Done = room
    ? myRole === 'challenger'
      ? Boolean(room.turn1ChallengerWord)
      : Boolean(room.turn1CreatorWord)
    : false;
  const partnerTurn1Word = room
    ? myRole === 'challenger'
      ? room.turn1CreatorWord
      : room.turn1ChallengerWord
    : '';
  const myTurn1Word = room
    ? myRole === 'challenger'
      ? room.turn1ChallengerWord
      : room.turn1CreatorWord
    : '';

  const myTurn2Line = room
    ? myRole === 'challenger'
      ? room.turn2ChallengerLine
      : room.turn2CreatorLine
    : '';
  const partnerTurn2Line = room
    ? myRole === 'challenger'
      ? room.turn2CreatorLine
      : room.turn2ChallengerLine
    : '';

  const myTurn3StampId = room
    ? myRole === 'challenger'
      ? room.turn3ChallengerStamp
      : room.turn3CreatorStamp
    : '';
  const myTurn3Line = room
    ? myRole === 'challenger'
      ? room.turn3ChallengerLine
      : room.turn3CreatorLine
    : '';
  const partnerTurn3StampId = room
    ? myRole === 'challenger'
      ? room.turn3CreatorStamp
      : room.turn3ChallengerStamp
    : '';
  const partnerTurn3Line = room
    ? myRole === 'challenger'
      ? room.turn3CreatorLine
      : room.turn3ChallengerLine
    : '';

  const turnStatusInfo = useMemo(() => {
    if (!room) return null;
    if (room.status === 'hidden' || isKeyRoomExpired(room)) return null;
    if (room.status === 'appeal_pending') {
      const isMyTurn = myRole !== 'challenger';
      return {
        target: 'appeal' as const,
        isMyTurn,
        label: isMyTurn
          ? 'Your turn: Accept appeal & unlock room'
          : 'Waiting on creator to review your appeal',
      };
    }
    if (room.status === 'finished') {
      return {
        target: 'done' as const,
        isMyTurn: false,
        label: 'All 3 turns complete',
      };
    }
    if (myRole !== 'spectator') {
      if (!myTurn1Done) {
        return {
          target: 'turn1' as const,
          isMyTurn: true,
          label: 'Your turn (Turn 1 of 3 · Blind Mind Meld)',
        };
      }
      if (!myTurn2Line) {
        return {
          target: 'turn2' as const,
          isMyTurn: true,
          label: 'Your turn (Turn 2 of 3 · Defend Your Clash)',
        };
      }
      if (!myTurn3StampId) {
        return {
          target: 'turn3' as const,
          isMyTurn: true,
          label: 'Your turn (Turn 3 of 3 · Parting Stamp)',
        };
      }
    }
    const pendingStep = !partnerTurn1Word ? 1 : !partnerTurn2Line ? 2 : 3;
    const pendingTarget = !partnerTurn1Word
      ? ('turn1' as const)
      : !partnerTurn2Line
        ? ('turn2' as const)
        : ('turn3' as const);
    return {
      target: pendingTarget,
      isMyTurn: false,
      label:
        myRole === 'challenger'
          ? `Waiting on creator (Turn ${pendingStep} of 3)`
          : `Waiting on challenger (Turn ${pendingStep} of 3)`,
    };
  }, [
    room,
    myRole,
    myTurn1Done,
    myTurn2Line,
    myTurn3StampId,
    partnerTurn1Word,
    partnerTurn2Line,
  ]);

  // Auto-jump smoothly to the next pending turn when #keyroom=... opens
  useEffect(() => {
    if (mode !== 'room' || loadingRoom || !room || !turnStatusInfo) return;
    if (turnStatusInfo.target === 'done') return;
    const key = `${room.id}:${turnStatusInfo.target}`;
    if (autoScrolledRoomKeyRef.current === key) return;

    const targetEl =
      turnStatusInfo.target === 'appeal'
        ? appealRef.current
        : turnStatusInfo.target === 'turn1'
          ? turn1Ref.current
          : turnStatusInfo.target === 'turn2'
            ? turn2Ref.current
            : turn3Ref.current;
    if (!targetEl) return;

    autoScrolledRoomKeyRef.current = key;
    const timer = window.setTimeout(() => {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [mode, loadingRoom, room, turnStatusInfo]);

  const renderUnlockedRoomPanel = (activeRoom: KeyRoom, inlineResults: boolean) => {
    const roomShareUrl = isLocalFallbackRoom
      ? buildSelfContainedKeyRoomUrl(activeRoom)
      : buildKeyRoomShareUrl(activeRoom.id);
    const roomReturnShareText =
      activeRoom.status === 'appeal_pending'
        ? `Sent a 1-line appeal (${activeRoom.score}/5) on our Sunbeam Table Key! Open our room here: ${roomShareUrl}`
        : `Unlocked our Sunbeam Table Key (${activeRoom.score}/5)! Play Turn 1–3 back here: ${roomShareUrl}`;
    const roomReturnTweetHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      roomReturnShareText,
    )}`;
    const copyConfirmLabel =
      myRole === 'challenger'
        ? 'Copied! Send this link back to Host'
        : 'Copied! Send this link back to Challenger';
    const copyIdleLabel = isLocalFallbackRoom
      ? 'Copy Return Link (#keyroom=...)'
      : 'Copy Return Link (#keyroom=...)';

    return (
      <div
        className={
          inlineResults
            ? 'rounded-2xl border-2 border-[#3A543D] bg-[#FAF7F2] p-4 sm:p-5 pb-20 sm:pb-20 space-y-4 min-w-0'
            : 'space-y-5 pb-20 min-w-0'
        }
      >
        {inlineResults && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DFD5C6]">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#3A543D]">
                <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Your Table Key Room is Unlocked · Play 3 Quick Turns</span>
              </p>
              <p className="text-xs text-[#5C5047] mt-0.5">
                Play Turn 1–3 right here, then copy or post your{' '}
                <code className="font-mono text-[11px]">#keyroom=</code> link back to{' '}
                {activeRoom.creatorLabel || 'Host'}.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#E3ECE4] text-[#3A543D] text-[11px] font-semibold shrink-0">
              24h Private Room
            </span>
          </div>
        )}

        {/* Room Top Pair Strip + Share Return Link + Post to X + Report */}
        <div
          className={`rounded-2xl border border-[#E4DACE] ${
            inlineResults ? 'bg-[#FFFDF9]' : 'bg-[#FAF7F2]'
          } p-3.5 sm:p-4 space-y-4 min-w-0`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="px-2.5 py-1 rounded-lg bg-[#E3ECE4] text-[#3A543D] text-xs font-semibold tabular-nums">
                Score {activeRoom.score}/5
              </span>
              <span
                title={`Room closes at ${formatExpiryTimestamp(activeRoom.expiresAtMs)}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#E4DACE] text-[11px] font-medium text-[#6B5E55]"
              >
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  Expires {formatExpiryTimestamp(activeRoom.expiresAtMs)} ·{' '}
                  {formatHoursLeft(activeRoom.expiresAtMs)}
                </span>
              </span>
              {turnStatusInfo && (
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    turnStatusInfo.isMyTurn
                      ? 'bg-[#AC5338] text-[#FFFDF9]'
                      : 'bg-[#FFFDF9] border border-[#E4DACE] text-[#3A543D]'
                  }`}
                >
                  {turnStatusInfo.label}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              <button
                type="button"
                onClick={() => void handleCopyRoomUrl(activeRoom)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer max-w-full"
              >
                {copiedRoomLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="text-left break-words">{copyConfirmLabel}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{copyIdleLabel}</span>
                  </>
                )}
              </button>

              <a
                href={roomReturnTweetHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] whitespace-nowrap max-w-full"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#3A543D] shrink-0" aria-hidden="true" />
                <span>Post Return Link to X</span>
              </a>

              <RoomLanguageBar
                compact
                enabled={autoTranslateRoomEnabled}
                sourceLang={roomSourceLang}
                targetLang={roomTargetLang}
                onToggleEnabled={() => setAutoTranslateRoomEnabled((prev) => !prev)}
                onChangeSource={setRoomSourceLang}
                onChangeTarget={setRoomTargetLang}
                onSwap={handleSwapRoomLanguages}
              />

              <button
                type="button"
                onClick={() => setPngModalOpen(true)}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-xs font-semibold text-[#2D2622] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PNG</span>
              </button>

              <button
                type="button"
                onClick={() => void handleReportRoom()}
                aria-label="Report this Table Key room"
                className="inline-flex items-center gap-1 min-h-[44px] px-2.5 py-2 rounded-xl border border-[#E2B7A9] bg-[#F7E8E2] text-[11px] font-semibold text-[#AC5338] cursor-pointer"
              >
                <Flag className="w-3 h-3" aria-hidden="true" />
                <span>Report</span>
              </button>
            </div>
          </div>

          {autoTranslateRoomEnabled && translatingRoom && (
            <p className="text-[11px] text-[#6B5E55]">
              Translating partner notes to {getTranslationLangName(roomTargetLang)}...
            </p>
          )}
          {hasRoomTranslationFallback && !translatingRoom && (
            <p className="text-[11px] text-[#6B5E55]">
              Translation unavailable — showing original.
            </p>
          )}

          {isLocalFallbackRoom && (
            <p className="rounded-xl border border-[#C6D8C8] bg-[#E3ECE4]/70 px-3 py-2 text-[11px] font-medium text-[#3A543D] break-words">
              Self-contained room link active: your turns are encoded directly into the #keyroom URL—copy the updated link after finishing Turn 1 so {activeRoom.creatorLabel || 'Host'} receives your move.
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#C6D8C8] bg-[#FAF7F2] p-3 flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-xl bg-[#FFFDF9] border border-[#E4DACE] p-1 shrink-0">
                <ProceduralAnimalSvg
                  species={activeRoom.creatorPet.species}
                  primaryColor={activeRoom.creatorPet.primaryColor}
                  secondaryColor={activeRoom.creatorPet.secondaryColor}
                  pattern={activeRoom.creatorPet.pattern}
                  accessory={activeRoom.creatorPet.accessory}
                  mood="happy"
                  stage={growthStage}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#3A543D] truncate">
                  <CountryLabel
                    code={creatorCountryInfo.code}
                    name={activeRoom.creatorLabel || 'Host'}
                  />
                </p>
                <p className="text-sm font-semibold text-[#2D2622] truncate">
                  {activeRoom.creatorPet.petName}
                </p>
                <p className="text-[11px] text-[#6B5E55] truncate">
                  Host{creatorCountryInfo.code !== 'WLD' ? ` · ${creatorCountryInfo.name}` : ''}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#D9A797] bg-[#FAF7F2] p-3 flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-xl bg-[#FFFDF9] border border-[#E4DACE] p-1 shrink-0">
                <ProceduralAnimalSvg
                  species={activeRoom.challengerPet.species}
                  primaryColor={activeRoom.challengerPet.primaryColor}
                  secondaryColor={activeRoom.challengerPet.secondaryColor}
                  pattern={activeRoom.challengerPet.pattern}
                  accessory={activeRoom.challengerPet.accessory}
                  mood="happy"
                  stage={growthStage}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#AC5338] truncate">
                  <CountryLabel
                    code={challengerCountryInfo.code}
                    name={activeRoom.challengerLabel || 'Challenger'}
                  />
                </p>
                <p className="text-sm font-semibold text-[#2D2622] truncate">
                  {activeRoom.challengerPet.petName}
                </p>
                <p className="text-[11px] text-[#6B5E55] truncate">
                  Challenger
                  {challengerCountryInfo.code !== 'WLD' ? ` · ${challengerCountryInfo.name}` : ''}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Appeal Pending View */}
        {activeRoom.status === 'appeal_pending' && (
          <div
            ref={appealRef}
            className={`rounded-2xl border p-4 sm:p-5 space-y-3 min-w-0 ${
              turnStatusInfo?.target === 'appeal' && turnStatusInfo.isMyTurn
                ? 'border-[#3A543D] ring-2 ring-[#3A543D]/30 bg-[#FBF2DC]'
                : 'border-[#E5D39E] bg-[#FBF2DC]'
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-wide text-[#7A5410]">
              Appeal Sent ({activeRoom.score}/5 · threshold {activeRoom.threshold}/5)
            </p>
            <div className="text-sm sm:text-base font-medium text-[#2D2622] break-words">
              <TranslatableNote
                text={activeRoom.appealLine}
                enabled={autoTranslateRoomEnabled}
                translations={roomTranslations}
                quoteWrapped
              />
            </div>

            {myRole === 'challenger' ? (
              <div className="space-y-2 pt-1">
                <p className="text-xs text-[#5C5047]">
                  Send this room link to {activeRoom.creatorLabel || 'Host'}—they can unlock the 3-turn
                  room right from their browser.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyRoomUrl(activeRoom)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    {copiedRoomLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{copyConfirmLabel}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Copy Return Link (#keyroom=...)</span>
                      </>
                    )}
                  </button>
                  <a
                    href={roomReturnTweetHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                    <span>Post Return Link to X</span>
                  </a>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={submittingTurn}
                onClick={() => void handleUnlockAppeal()}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Unlock className="w-4 h-4" aria-hidden="true" />
                <span>Accept Appeal &amp; Unlock Room</span>
              </button>
            )}
          </div>
        )}

        {/* Active / Finished 3 Structured Turns */}
        {(activeRoom.status === 'active' || activeRoom.status === 'finished') && (
          <div className="space-y-4 min-w-0">
            {activeRoom.status === 'active' && (
              <div className="rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-4 py-2.5 text-xs text-[#5C5047] flex flex-wrap items-center justify-between gap-2">
                <span>
                  Play your 3 turns live or asynchronously—nothing fakes a bot reply. Share the{' '}
                  <code className="font-mono text-[11px]">#keyroom=</code> link so{' '}
                  {myRole === 'challenger'
                    ? `${activeRoom.creatorLabel || 'Host'} can finish their side within 24h.`
                    : 'the other person can finish their side within 24h.'}
                </span>
              </div>
            )}

            {/* TURN 1: BLIND MIND MELD */}
            <div
              ref={turn1Ref}
              className={`rounded-2xl border p-4 sm:p-5 space-y-3 min-w-0 ${
                turnStatusInfo?.target === 'turn1' && turnStatusInfo.isMyTurn
                  ? 'border-[#3A543D] ring-2 ring-[#3A543D]/30 bg-[#FFFDF9]'
                  : 'border-[#E4DACE] bg-[#FFFDF9]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#3A543D]">
                  Turn 1 of 3 · Blind Mind Meld
                </span>
                {activeRoom.turn1CreatorWord &&
                  activeRoom.turn1ChallengerWord &&
                  activeRoom.turn1CreatorWord.toLowerCase() ===
                    activeRoom.turn1ChallengerWord.toLowerCase() && (
                    <span className="px-2 py-0.5 rounded-md bg-[#FBF2DC] text-[#7A5410] text-[11px] font-bold">
                      Exact Match!
                    </span>
                  )}
              </div>
              <h4 className="font-display text-lg font-semibold text-[#2D2622] break-words">
                {activeRoom.meldPrompt}
              </h4>

              {!myTurn1Done && myRole !== 'spectator' && activeRoom.status === 'active' ? (
                <form onSubmit={handleSubmitTurn1} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={turn1Word}
                    onChange={(e) => setTurn1Word(e.target.value)}
                    placeholder="1 word (no spaces or links)"
                    aria-label="Turn 1 Mind Meld word"
                    className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                  />
                  <button
                    type="submit"
                    disabled={submittingTurn || !turn1Word.trim()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lock 1 Word</span>
                  </button>
                </form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#C6D8C8] bg-[#FAF7F2] p-3 min-w-0">
                    <p className="text-[11px] font-semibold text-[#3A543D]">Your word</p>
                    <div className="font-display text-xl font-semibold text-[#2D2622] break-words">
                      <TranslatableNote
                        text={myTurn1Word}
                        fallbackText="—"
                        enabled={autoTranslateRoomEnabled}
                        translations={roomTranslations}
                      />
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E4DACE] bg-[#FAF7F2] p-3 min-w-0">
                    <p className="text-[11px] font-semibold text-[#AC5338]">Partner’s word</p>
                    <div className="font-display text-xl font-semibold text-[#2D2622] break-words">
                      {!myTurn1Done && partnerTurn1Word ? (
                        'Locked (enter yours to reveal)'
                      ) : (
                        <TranslatableNote
                          text={partnerTurn1Word}
                          fallbackText="Waiting for async turn..."
                          enabled={autoTranslateRoomEnabled}
                          translations={roomTranslations}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* TURN 2: DEFEND YOUR CLASH */}
            <div
              ref={turn2Ref}
              className={`rounded-2xl border p-4 sm:p-5 space-y-3 min-w-0 ${
                turnStatusInfo?.target === 'turn2' && turnStatusInfo.isMyTurn
                  ? 'border-[#3A543D] ring-2 ring-[#3A543D]/30 bg-[#FFFDF9]'
                  : 'border-[#E4DACE] bg-[#FFFDF9]'
              }`}
            >
              <span className="text-xs font-semibold text-[#AC5338] block">
                Turn 2 of 3 · Defend Your Clash
              </span>
              <h4 className="font-display text-lg font-semibold text-[#2D2622] break-words">
                {activeRoom.clashPrompt}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#C6D8C8] bg-[#FAF7F2] p-3 min-w-0">
                  <p className="font-semibold text-[#3A543D] mb-0.5 break-words">
                    {activeRoom.creatorLabel || 'Host'}: {activeRoom.clashCreatorChoice}
                  </p>
                  <div className="text-[#2D2622] italic break-words">
                    <TranslatableNote
                      text={activeRoom.turn2CreatorLine}
                      fallbackText="No defense line yet"
                      enabled={autoTranslateRoomEnabled}
                      translations={roomTranslations}
                      quoteWrapped
                    />
                  </div>
                </div>
                <div className="rounded-xl border border-[#D9A797] bg-[#FAF7F2] p-3 min-w-0">
                  <p className="font-semibold text-[#AC5338] mb-0.5 break-words">
                    {activeRoom.challengerLabel || 'Challenger'}: {activeRoom.clashChallengerChoice}
                  </p>
                  <div className="text-[#2D2622] italic break-words">
                    <TranslatableNote
                      text={activeRoom.turn2ChallengerLine}
                      fallbackText="No defense line yet"
                      enabled={autoTranslateRoomEnabled}
                      translations={roomTranslations}
                      quoteWrapped
                    />
                  </div>
                </div>
              </div>

              {!myTurn2Line && myRole !== 'spectator' && activeRoom.status === 'active' && (
                <form onSubmit={handleSubmitTurn2} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={120}
                    value={turn2Line}
                    onChange={(e) => setTurn2Line(e.target.value)}
                    placeholder="Defend your pick in 1 line (max 120 chars, no links)"
                    aria-label="Turn 2 clash defense"
                    className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2 text-xs sm:text-sm text-[#2D2622]"
                  />
                  <button
                    type="submit"
                    disabled={submittingTurn || turn2Line.trim().length < 2}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Post Defense
                  </button>
                </form>
              )}
            </div>

            {/* TURN 3: PARTING STAMP */}
            <div
              ref={turn3Ref}
              className={`rounded-2xl border p-4 sm:p-5 space-y-3 min-w-0 ${
                turnStatusInfo?.target === 'turn3' && turnStatusInfo.isMyTurn
                  ? 'border-[#3A543D] ring-2 ring-[#3A543D]/30 bg-[#FFFDF9]'
                  : 'border-[#E4DACE] bg-[#FFFDF9]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#3A543D]">
                  Turn 3 of 3 · Parting Stamp
                </span>
                {activeRoom.status === 'finished' && (
                  <span className="px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D] text-[11px] font-bold">
                    Room Locked &amp; Complete
                  </span>
                )}
              </div>

              {!myTurn3StampId && myRole !== 'spectator' && activeRoom.status === 'active' ? (
                <form onSubmit={handleSubmitTurn3} className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {PARTING_STAMPS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setTurn3Stamp(st.id)}
                        className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                          turn3Stamp === st.id
                            ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                            : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#2D2622]'
                        }`}
                      >
                        <span>{st.emoji}</span>
                        <span>{st.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={turn3Line}
                      onChange={(e) => setTurn3Line(e.target.value)}
                      placeholder="Optional parting sign-off (<= 120 chars)"
                      aria-label="Turn 3 optional sign-off"
                      className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2 text-xs sm:text-sm text-[#2D2622]"
                    />
                    <button
                      type="submit"
                      disabled={submittingTurn}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Leave Parting Stamp
                    </button>
                  </div>
                </form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-[#C6D8C8] bg-[#FAF7F2] p-3 min-w-0">
                    <p className="font-semibold text-[#3A543D] mb-1">Your stamp</p>
                    {myTurn3StampId ? (
                      <>
                        <p className="text-sm font-semibold text-[#2D2622]">
                          {findPartingStamp(myTurn3StampId)?.emoji}{' '}
                          {findPartingStamp(myTurn3StampId)?.label ?? myTurn3StampId}
                        </p>
                        {myTurn3Line && (
                          <div className="mt-1 text-[#5C5047] italic break-words">
                            <TranslatableNote
                              text={myTurn3Line}
                              enabled={autoTranslateRoomEnabled}
                              translations={roomTranslations}
                              quoteWrapped
                            />
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-[#6B5E55]">Waiting...</p>
                    )}
                  </div>
                  <div className="rounded-xl border border-[#E4DACE] bg-[#FAF7F2] p-3 min-w-0">
                    <p className="font-semibold text-[#AC5338] mb-1">Partner’s stamp</p>
                    {partnerTurn3StampId ? (
                      <>
                        <p className="text-sm font-semibold text-[#2D2622]">
                          {findPartingStamp(partnerTurn3StampId)?.emoji}{' '}
                          {findPartingStamp(partnerTurn3StampId)?.label ?? partnerTurn3StampId}
                        </p>
                        {partnerTurn3Line && (
                          <div className="mt-1 text-[#5C5047] italic break-words">
                            <TranslatableNote
                              text={partnerTurn3Line}
                              enabled={autoTranslateRoomEnabled}
                              translations={roomTranslations}
                              quoteWrapped
                            />
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-[#6B5E55]">
                        Send the room link so they can finish Turn 3!
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Copy Return Link + Post Return Link to X CTA */}
              {activeRoom.status === 'active' &&
                (myTurn1Done || Boolean(myTurn2Line) || Boolean(myTurn3StampId)) &&
                (!partnerTurn1Word || !partnerTurn2Line || !partnerTurn3StampId) && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4DACE]">
                    <p className="text-[11px] text-[#6B5E55]">
                      Your turns are saved. Send this <code className="font-mono">#keyroom=</code>{' '}
                      link back so {activeRoom.creatorLabel || 'Host'} can answer too:
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyRoomUrl(activeRoom)}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                      >
                        {copiedRoomLink ? (
                          <>
                            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{copyConfirmLabel}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Copy Return Link (#keyroom=...)</span>
                          </>
                        )}
                      </button>
                      <a
                        href={roomReturnTweetHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                        <span>Post Return Link to X</span>
                      </a>
                    </div>
                  </div>
                )}

              {activeRoom.status === 'finished' && (
                <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-[#E4DACE]">
                  <button
                    type="button"
                    onClick={() => setPngModalOpen(true)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Share Table Key Result PNG</span>
                  </button>
                  <a
                    href={tableKeyTweetHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                    <span>Post to X</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareText()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                  >
                    {copiedShareText ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                        <span>Copied Share Text!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#6B5E55]" aria-hidden="true" />
                        <span>Share Text</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={resetToHome}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-xs font-semibold text-[#2D2622] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Make Your Own Key</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      id="table-key-section"
      ref={sectionRootRef}
      className={`scroll-mt-20 rounded-3xl border border-[#DFD5C6] bg-[#FFFDF9] p-4 sm:p-7 shadow-xs min-w-0 max-w-full overflow-x-hidden ${
        mode === 'home' ? 'h-full flex flex-col justify-between' : ''
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D] mb-1">
            <KeyRound className="w-4 h-4 text-[#AC5338] shrink-0" aria-hidden="true" />
            <span>For Friends, Classmates &amp; Bio Links · Zero Sign-Up</span>
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622]">
            Table Key
          </h2>
          <p className="text-xs sm:text-sm text-[#6B5E55] mt-1 max-w-xl">
            Pick 5 quick prompts &amp; set a pass threshold (3/5 or 4/5). Creating a link saves zero
            data—only people who finish your quiz unlock a room.
          </p>
        </div>

        {mode !== 'home' && (
          <button
            type="button"
            onClick={resetToHome}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[#E2B7A9] bg-[#F7E8E2] px-4 py-3 text-xs font-medium text-[#AC5338] flex flex-wrap items-center justify-between gap-2.5"
        >
          <span>{errorMsg}</span>
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'results' && roomSaveFailed && activePayload && !room && !isSamplePreview && (
              <>
                <button
                  type="button"
                  disabled={creatingRoom}
                  onClick={() => void handleRetryCreateRoom()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>{creatingRoom ? 'Retrying...' : 'Retry'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenSelfContainedFallbackRoom}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#3A543D] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-[11px] font-semibold cursor-pointer"
                >
                  <KeyRound className="w-3 h-3" aria-hidden="true" />
                  <span>Open Self-Contained #keyroom Link</span>
                </button>
              </>
            )}
            {mode === 'room' &&
              activeRoomId &&
              !isLocalFallbackRoom &&
              !isSelfContainedKeyRoomToken(activeRoomId) &&
              !room && (
                <button
                  type="button"
                  onClick={() => loadCloudKeyRoom(activeRoomId)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
          </div>
        </div>
      )}

      {noticeMsg && (
        <div className="mb-4 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] px-4 py-2.5 text-xs font-medium text-[#3A543D]">
          {noticeMsg}
        </div>
      )}

      {/* MODE 1: HOME LAUNCHER */}
      {mode === 'home' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-1 shrink-0">
                <ProceduralAnimalSvg
                  species={myPet.species}
                  primaryColor={myPet.primaryColor}
                  secondaryColor={myPet.secondaryColor}
                  pattern={myPet.pattern}
                  accessory={myPet.accessory}
                  mood="happy"
                  stage={growthStage}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#3A543D] flex flex-wrap items-center gap-1.5">
                  <CountryLabel code={myCountry.code} name={myCountry.name} />
                  <span aria-hidden="true">·</span>
                  <span>{myPet.petName}</span>
                </p>
                <p className="text-sm font-semibold text-[#2D2622]">
                  5-Question Taste &amp; Habit Gate
                </p>
                <p className="text-xs text-[#6B5E55]">
                  Share on Discord, class chats, or your bio link.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setNoticeMsg(null);
                setIsSamplePreview(false);
                setMode('builder');
              }}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-3 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer shadow-xs"
            >
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Create a Table Key Link</span>
            </button>

            {onStartDirectRoom ? (
              <button
                type="button"
                disabled={creatingDirectRoom}
                onClick={onStartDirectRoom}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-60 text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer shadow-xs"
              >
                <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {creatingDirectRoom ? 'Opening 1-on-1 Room...' : 'Start Direct 1-on-1 Room 🔗'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTrySampleKey}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-3 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#AC5338] shrink-0" aria-hidden="true" />
                <span>Try a sample Table Key</span>
              </button>
            )}

            {onStartGroupRoom && (
              <button
                type="button"
                disabled={creatingGroupRoom}
                onClick={onStartGroupRoom}
                className="sm:col-span-2 w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-3 rounded-xl border-2 border-[#3A543D] bg-[#E3ECE4] hover:bg-[#D5E3D7] disabled:opacity-60 text-[#29422C] text-xs sm:text-sm font-semibold cursor-pointer shadow-xs"
              >
                <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {creatingGroupRoom
                    ? 'Opening Group Hangout...'
                    : 'Start Group Hangout Room (Up to 8 Friends) 👥'}
                </span>
              </button>
            )}
          </div>

          {onStartDirectRoom && (
            <button
              type="button"
              onClick={handleTrySampleKey}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#AC5338] shrink-0" aria-hidden="true" />
              <span>Try a sample 5-question Table Key</span>
            </button>
          )}

          {(recentRooms.length > 0 || recentDirectRooms.length > 0) && (
            <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-3.5 space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <p className="text-[11px] font-semibold text-[#6B5E55]">
                  Your Recent Rooms (24h window)
                </p>
                <button
                  type="button"
                  onClick={handleClearAllRecentRooms}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E2B7A9] bg-[#FFFDF9] hover:bg-[#F7E8E2] text-xs font-semibold text-[#AC5338] cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear All Rooms</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2 min-w-0">
                {recentDirectRooms.map((item) => {
                  const isGroup =
                    (item.roomMode ?? inferRoomModeFromId(item.roomId)) === 'group';
                  const roomLabel = item.creatorLabel || item.creatorPetName;
                  return (
                    <div
                      key={item.roomId}
                      className={`inline-flex items-stretch rounded-xl border bg-[#FFFDF9] overflow-hidden min-w-0 max-w-full ${
                        isGroup ? 'border-[#AC5338]/40' : 'border-[#C6D8C8]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenDirectRoomId?.(item.roomId)}
                        className="inline-flex items-center gap-1.5 min-h-[42px] pl-3 pr-2.5 py-1.5 hover:bg-[#E3ECE4]/70 text-xs font-medium text-[#2D2622] cursor-pointer min-w-0"
                      >
                        {isGroup ? (
                          <Users className="w-3.5 h-3.5 text-[#AC5338] shrink-0" aria-hidden="true" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5 text-[#3A543D] shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">
                          {isGroup ? 'Group (8)' : '1-on-1'} · {roomLabel}
                        </span>
                        <span className="text-[10px] text-[#6B5E55] shrink-0">
                          {formatHoursLeft(item.expiresAtMs)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecentDirectRoom(item.roomId)}
                        aria-label={`Delete ${isGroup ? 'group' : '1-on-1'} room ${roomLabel}`}
                        title="Delete room"
                        className="inline-flex items-center justify-center min-w-[44px] min-h-[42px] px-2 border-l border-[#E4DACE] text-[#8A7D73] hover:text-[#AC5338] hover:bg-[#F7E8E2] cursor-pointer shrink-0 transition-colors"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
                {recentRooms.map((item) => (
                  <div
                    key={item.roomId}
                    className="inline-flex items-stretch rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] overflow-hidden min-w-0 max-w-full"
                  >
                    <button
                      type="button"
                      onClick={() => loadCloudKeyRoom(item.roomId)}
                      className="inline-flex items-center gap-1.5 min-h-[42px] pl-3 pr-2.5 py-1.5 hover:bg-[#F2ECE1] text-xs font-medium text-[#2D2622] cursor-pointer min-w-0"
                    >
                      <span className="truncate">
                        {item.partnerPetName} ({item.score}/5)
                      </span>
                      <span className="text-[10px] text-[#6B5E55] shrink-0">
                        {formatHoursLeft(item.expiresAtMs)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRecentKeyRoom(item.roomId)}
                      aria-label={`Delete Table Key room ${item.partnerPetName}`}
                      title="Delete room"
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[42px] px-2 border-l border-[#E4DACE] text-[#8A7D73] hover:text-[#AC5338] hover:bg-[#F7E8E2] cursor-pointer shrink-0 transition-colors"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Local 'My Created Keys' Drawer + Quick #keyroom Return Link Opener */}
          <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] overflow-hidden min-w-0">
            <button
              type="button"
              onClick={() => setCreatedKeysOpen((prev) => !prev)}
              aria-expanded={createdKeysOpen}
              className="w-full flex items-center justify-between gap-2 min-h-[46px] px-4 py-2.5 text-left text-xs font-semibold text-[#2D2622] hover:bg-[#F2ECE1]/60 cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0 truncate">
                <KeyRound className="w-3.5 h-3.5 text-[#3A543D] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  My Created Keys ({createdKeys.length}) · Open Friend Return Link
                </span>
              </span>
              {createdKeysOpen ? (
                <ChevronUp className="w-4 h-4 text-[#6B5E55] shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#6B5E55] shrink-0" aria-hidden="true" />
              )}
            </button>

            {createdKeysOpen && (
              <div className="border-t border-[#E4DACE] p-3.5 sm:p-4 space-y-3.5 bg-[#FFFDF9] min-w-0">
                <form onSubmit={handleOpenReturnLink} className="space-y-1.5 min-w-0">
                  <label
                    htmlFor="tk-return-link-input"
                    className="block text-[11px] font-semibold text-[#3A543D]"
                  >
                    Paste Friend’s #keyroom, #chatroom, or #grouproom Link
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2 min-w-0">
                    <input
                      id="tk-return-link-input"
                      type="text"
                      value={returnLinkInput}
                      onChange={(e) => {
                        setReturnLinkInput(e.target.value);
                        if (returnLinkError) setReturnLinkError(null);
                      }}
                      placeholder="Paste #keyroom=..., #chatroom=..., #grouproom=..., or room ID"
                      className="flex-1 min-w-0 min-h-[42px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3 py-2 text-xs text-[#2D2622]"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open Room</span>
                    </button>
                  </div>
                  {returnLinkError && (
                    <p className="text-[11px] font-medium text-[#AC5338] break-words">
                      {returnLinkError}
                    </p>
                  )}
                </form>

                <div className="space-y-2 min-w-0">
                  <p className="text-[11px] font-semibold text-[#6B5E55]">
                    Links Created on This Device (saved locally)
                  </p>
                  {createdKeys.length === 0 ? (
                    <p className="text-xs text-[#6B5E55]">
                      No Table Keys generated yet—create one or reverse a friend’s quiz to track it here.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                      {createdKeys.map((entry) => {
                        const entryCountry = findTableMatchCountry(entry.countryCode);
                        const isCopied = copiedSavedKeyId === entry.id;
                        return (
                          <div
                            key={entry.id}
                            className="rounded-xl border border-[#E4DACE] bg-[#FAF7F2] p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2 min-w-0"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#2D2622] truncate">
                                {entry.displayLabel}
                              </p>
                              <p className="text-[11px] text-[#6B5E55] truncate">
                                {entry.petName} · {entryCountry.name} · {entry.threshold}/5 gate ·{' '}
                                {new Date(entry.createdAtMs).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleCopySavedKey(entry)}
                                className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Copy #key</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePreviewSavedKey(entry)}
                                className="inline-flex items-center justify-center min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Test
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSavedKey(entry.id)}
                                aria-label={`Remove ${entry.displayLabel}`}
                                className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg border border-[#E2B7A9] bg-[#F7E8E2] text-[#AC5338] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: BUILDER (0 FIRESTORE WRITES) */}
      {mode === 'builder' && (
        <div className="space-y-5 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[0.95fr_1.3fr_1fr] gap-3">
            <div className="min-w-0">
              <label
                htmlFor="tk-creator-label"
                className="block text-xs font-semibold text-[#2D2622] mb-1"
              >
                Optional Label (max 20 chars)
              </label>
              <input
                id="tk-creator-label"
                type="text"
                maxLength={20}
                value={creatorLabel}
                onChange={(e) => {
                  setCreatorLabel(e.target.value);
                  setGeneratedUrl(null);
                }}
                placeholder="e.g., Sam · Bio 202"
                className="w-full min-h-[42px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3 py-2 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="tk-country"
                className="block text-xs font-semibold text-[#2D2622] mb-1"
              >
                Your Country
              </label>
              <select
                id="tk-country"
                value={myCountry.code}
                onChange={(e) => handleSelectCountry(e.target.value)}
                className="w-full min-w-0 min-h-[42px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3 py-2 text-xs sm:text-sm text-[#2D2622]"
              >
                <option value={WORLDWIDE_COUNTRY.code}>Worldwide (Select your country)</option>
                {TABLE_MATCH_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <span className="block text-xs font-semibold text-[#2D2622] mb-1">
                Pass Threshold
              </span>
              <div className="grid grid-cols-2 gap-2">
                {([3, 4] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setThreshold(val);
                      setGeneratedUrl(null);
                    }}
                    className={`min-h-[42px] py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      threshold === val
                        ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#2D2622]'
                    }`}
                  >
                    {val} / 5 to Pass
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 5 Prompts */}
          <div className="space-y-3">
            {slots.map((slot, idx) => {
              const isEditing = editingSlotIdx === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-3.5 sm:p-4 space-y-3 min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#AC5338]">
                      Prompt {idx + 1} of 5
                    </span>
                    <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 min-w-0">
                      <select
                        aria-label={`Swap prompt ${idx + 1} from bank`}
                        value={slot.bankId}
                        onChange={(e) => handleSlotBankPick(idx, e.target.value)}
                        className="flex-1 sm:flex-none w-full sm:max-w-[220px] min-w-0 min-h-[40px] rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-2.5 py-1.5 text-[11px] text-[#2D2622]"
                      >
                        {TABLE_KEY_PROMPT_BANK.map((bankItem) => (
                          <option key={bankItem.id} value={bankItem.id}>
                            {bankItem.prompt.slice(0, 38)}...
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setEditingSlotIdx(isEditing ? null : idx)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] text-[11px] font-semibold text-[#3A543D] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isEditing ? 'Done editing' : 'Customize text'}
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        maxLength={80}
                        value={slot.prompt}
                        onChange={(e) => handleUpdateSlotField(idx, 'prompt', e.target.value)}
                        placeholder="Question text (max 80 chars, no links)"
                        className="w-full min-h-[40px] rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs sm:text-sm text-[#2D2622]"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          maxLength={40}
                          value={slot.optionA}
                          onChange={(e) => handleUpdateSlotField(idx, 'optionA', e.target.value)}
                          placeholder="Option A (max 40 chars)"
                          className="min-h-[40px] rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs text-[#2D2622]"
                        />
                        <input
                          type="text"
                          maxLength={40}
                          value={slot.optionB}
                          onChange={(e) => handleUpdateSlotField(idx, 'optionB', e.target.value)}
                          placeholder="Option B (max 40 chars)"
                          className="min-h-[40px] rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs text-[#2D2622]"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm font-semibold text-[#2D2622] break-words">{slot.prompt}</p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {([0, 1] as const).map((optIdx) => {
                      const label = optIdx === 0 ? slot.optionA : slot.optionB;
                      const selected = slot.creatorAnswer === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => handleUpdateSlotField(idx, 'creatorAnswer', optIdx)}
                          className={`text-left min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 min-w-0 ${
                            selected
                              ? 'bg-[#E3ECE4] border-[#3A543D] text-[#2D2622]'
                              : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#5C5047] hover:bg-[#F2ECE1]'
                          }`}
                        >
                          <span className="break-words min-w-0">
                            {label || `Option ${optIdx === 0 ? 'A' : 'B'}`}
                          </span>
                          {selected && (
                            <span className="px-1.5 py-0.5 rounded bg-[#3A543D] text-[#FFFDF9] text-[10px] font-semibold shrink-0">
                              My Pick
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleGenerateKeyLink}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Generate #key Link</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyKeyLink()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer"
            >
              {copiedKeyLink ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Copied Link!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Copy Share Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleTestMyKeyLink}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
            >
              <span>Preview Quiz</span>
            </button>
          </div>

          {generatedUrl && (
            <div className="rounded-2xl border border-[#C6D8C8] bg-[#E3ECE4]/60 p-3.5 space-y-1.5 min-w-0">
              <p className="text-[11px] font-semibold text-[#3A543D]">
                Your Table Key Share Link (0 database writes until someone finishes):
              </p>
              <input
                type="text"
                readOnly
                value={generatedUrl}
                onFocus={(e) => e.currentTarget.select()}
                aria-label="Generated Table Key URL"
                className="w-full min-h-[40px] rounded-lg border border-[#C6D8C8] bg-[#FFFDF9] px-3 py-1.5 text-[11px] font-mono text-[#2D2622]"
              />
            </div>
          )}
        </div>
      )}

      {/* MODE 3: CHALLENGER QUIZ (1 QUESTION AT A TIME + PROGRESS BAR) */}
      {mode === 'quiz' && activePayload && (
        <div className="space-y-5 min-w-0">
          {/* Key holder banner */}
          <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-xl bg-[#FFFDF9] border border-[#E4DACE] p-1 shrink-0">
                <ProceduralAnimalSvg
                  species={activePayload.pet.species}
                  primaryColor={activePayload.pet.primaryColor}
                  secondaryColor={activePayload.pet.secondaryColor}
                  pattern={activePayload.pet.pattern}
                  accessory={activePayload.pet.accessory}
                  mood="happy"
                  stage="adult"
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#3A543D] flex flex-wrap items-center gap-1.5 break-words">
                  <CountryLabel
                    code={creatorCountryInfo.code}
                    name={activePayload.displayLabel || 'Host'}
                  />
                  <span>’s Table Key</span>
                </p>
                <p className="text-[11px] text-[#6B5E55] break-words">
                  {creatorCountryInfo.code !== 'WLD' ? `${creatorCountryInfo.name} · ` : ''}
                  Pet: {activePayload.pet.petName} · Need {activePayload.threshold}/5 to unlock
                  directly
                </p>
              </div>
            </div>

            <div className="w-full sm:w-48 shrink-0">
              <input
                type="text"
                maxLength={20}
                value={challengerLabel}
                onChange={(e) => setChallengerLabel(e.target.value)}
                placeholder="Your name/label (optional)"
                aria-label="Optional challenger label"
                className="w-full min-h-[40px] rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-1.5 text-xs text-[#2D2622]"
              />
            </div>
          </div>

          {activePayload.questions.length > 0 && activePayload.questions[quizIndex] ? (
            <>
              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#6B5E55]">
                  <span>
                    Question {quizIndex + 1} of {activePayload.questions.length}
                  </span>
                  <span className="tabular-nums">
                    {Math.round(((quizIndex + 1) / activePayload.questions.length) * 100)}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#EFE7DB] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#3A543D] transition-all duration-300"
                    style={{
                      width: `${((quizIndex + 1) / activePayload.questions.length) * 100}%`,
                    }}
                  />
                </div>
              </div>

              {/* Single Question Card */}
              <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-4 sm:p-6 space-y-4 min-w-0">
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] break-words">
                  {activePayload.questions[quizIndex].prompt}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activePayload.questions[quizIndex].options.map((optText, optIdx) => (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleAnswerQuestion(optIdx === 1 ? 1 : 0)}
                      className="text-left min-h-[60px] p-4 rounded-2xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#E3ECE4] hover:border-[#3A543D] transition-colors cursor-pointer space-y-1 min-w-0"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wide text-[#AC5338]">
                        Option {optIdx === 0 ? 'A' : 'B'}
                      </span>
                      <p className="text-sm sm:text-base font-medium text-[#2D2622] break-words">
                        {optText}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-5 text-center space-y-3">
              <p className="text-sm text-[#6B5E55]">
                This Table Key link is missing prompts. Open a fresh link or create your own below.
              </p>
              <button
                type="button"
                onClick={resetToHome}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                Back to Table Key
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODE 4: RESULTS + VIBE ARCHETYPES + CLASH BREAKDOWN + SUDDEN DEATH / APPEAL / REVERSE KEY */}
      {mode === 'results' && activePayload && (
        <div className="space-y-5 min-w-0">
          {(() => {
            const passedOrClutched =
              lastScore >= activePayload.threshold || suddenDeathStatus === 'won';
            const onePointShort = lastScore === activePayload.threshold - 1;
            return (
              <>
                {/* Score Hero */}
                <div
                  className={`rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    passedOrClutched
                      ? 'border-[#C6D8C8] bg-[#E3ECE4]'
                      : 'border-[#E2B7A9] bg-[#F7E8E2]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#2D2622]/80 break-words">
                      Table Key Score · Needed {activePayload.threshold}/5
                      {activeVibes ? ` · ${activeVibes.compatibility.title}` : ''}
                    </p>
                    <h3 className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2622] mt-0.5">
                      {lastScore} / 5 Match
                      {suddenDeathStatus === 'won' && (
                        <span className="block sm:inline sm:ml-2 text-base font-sans font-bold text-[#3A543D]">
                          ⚡ Sudden-Death Clutch
                        </span>
                      )}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C5047] mt-1 break-words">
                      {isSamplePreview
                        ? passedOrClutched
                          ? 'You cleared the sample gate! Build your own Table Key link or flip this key back.'
                          : onePointShort
                            ? 'One point short—take the Sudden-Death Tie-Breaker below to clutch the unlock!'
                            : 'Sample Clash Breakdown ready—build your own Table Key link or flip this quiz back!'
                        : passedOrClutched
                          ? creatingRoom
                            ? 'Gate unlocked! Saving your 24-hour Table Key Room...'
                            : room
                              ? 'Gate unlocked! Your 3-Turn Table Key Room is open right below.'
                              : 'Gate unlocked! Retry saving above or open a self-contained #keyroom link below.'
                          : onePointShort && suddenDeathStatus === 'idle'
                            ? 'So close—only 1 point short! Try the single-attempt Sudden-Death Bonus Question below or send a 1-line appeal.'
                            : 'Just shy of the threshold—screenshot your Vibe Archetypes, challenge them back, or send a 1-line appeal.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPngModalOpen(true)}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#FAF7F2] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Result Card PNG</span>
                    </button>

                    <a
                      href={tableKeyTweetHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                      <span>Post to X</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleCopyShareText()}
                      className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                    >
                      {copiedShareText ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                          <span>Copied Text!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#6B5E55]" aria-hidden="true" />
                          <span>Share Text</span>
                        </>
                      )}
                    </button>

                    {isSamplePreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsSamplePreview(false);
                          setActivePayload(null);
                          setMode('builder');
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Build Your Own Key</span>
                      </button>
                    )}
                  </div>
                </div>

                {creatingRoom && (
                  <p className="text-xs font-medium text-[#3A543D]">
                    Saving your 24-hour Table Key Room...
                  </p>
                )}

                {passedOrClutched && !isSamplePreview && roomSaveFailed && !room && (
                  <div className="rounded-2xl border border-[#E2B7A9] bg-[#F7E8E2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#AC5338]">
                        Cloud Room Save Needs Retry or Self-Contained Link
                      </p>
                      <p className="text-xs text-[#5C5047] mt-0.5">
                        Open a self-contained <code className="font-mono">#keyroom=</code> room
                        right now so your Turn 1–3 responses stay inside your return link.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={creatingRoom}
                        onClick={() => void handleRetryCreateRoom()}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{creatingRoom ? 'Retrying...' : 'Retry'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenSelfContainedFallbackRoom}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#3A543D] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open Self-Contained #keyroom Link</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Unlocked 3-Turn Table Key Room rendered immediately above Vibe Archetypes & Clash Breakdown */}
                {room && !isSamplePreview && renderUnlockedRoomPanel(room, true)}

                {/* Vibe Archetypes & Compatibility Pairing */}
                {activeVibes && (
                  <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-4 sm:p-5 space-y-3 min-w-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#AC5338]">
                          Vibe Archetype Pairing
                        </p>
                        <h4 className="font-display text-xl font-semibold text-[#2D2622]">
                          {activeVibes.compatibility.title}
                        </h4>
                      </div>
                      <p className="text-xs text-[#6B5E55] break-words">
                        {activeVibes.compatibility.subtitle}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] p-3.5 min-w-0">
                        <p className="text-[11px] font-semibold text-[#3A543D] truncate">
                          <CountryLabel
                            code={creatorCountryInfo.code}
                            name={activePayload.displayLabel || 'Host'}
                          />{' '}
                          · {activePayload.pet.petName}
                        </p>
                        <p className="font-display text-lg font-semibold text-[#2D2622] mt-0.5 break-words">
                          {activeVibes.creator.title}
                        </p>
                        <p className="text-xs text-[#5C5047] mt-0.5 break-words">
                          {activeVibes.creator.tagline}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#D9A797] bg-[#FFFDF9] p-3.5 min-w-0">
                        <p className="text-[11px] font-semibold text-[#AC5338] truncate">
                          <CountryLabel
                            code={myCountry.code}
                            name={challengerLabel.trim() || 'You'}
                          />{' '}
                          · {myPet.petName}
                        </p>
                        <p className="font-display text-lg font-semibold text-[#2D2622] mt-0.5 break-words">
                          {activeVibes.challenger.title}
                        </p>
                        <p className="text-xs text-[#5C5047] mt-0.5 break-words">
                          {activeVibes.challenger.tagline}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sudden-Death Bonus Question (Offered when 1 point shy of pass threshold) */}
                {onePointShort && suddenDeathPrompt && !room && (
                  <div
                    className={`rounded-2xl border p-4 sm:p-5 space-y-3 min-w-0 ${
                      suddenDeathStatus === 'won'
                        ? 'border-[#C6D8C8] bg-[#E3ECE4]'
                        : 'border-[#E5D39E] bg-[#FBF2DC]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#7A5410]">
                        <Zap className="w-4 h-4 text-[#AC5338] shrink-0" aria-hidden="true" />
                        <span>Sudden-Death Bonus Question ⚡</span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#5C5047]">
                        {suddenDeathStatus === 'idle'
                          ? '1 shot to clutch the unlock'
                          : suddenDeathStatus === 'won'
                            ? 'Clutched!'
                            : 'Attempt used'}
                      </span>
                    </div>

                    <p className="text-xs text-[#5C5047] break-words">
                      You finished 1 point short ({lastScore}/{activePayload.threshold} needed). Match{' '}
                      {activePayload.displayLabel || 'the host'}’s prompt vibe on this final tie-breaker
                      to unlock immediately:
                    </p>

                    <h4 className="font-display text-lg font-semibold text-[#2D2622] break-words">
                      {suddenDeathPrompt.prompt}
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {suddenDeathPrompt.options.map((optText, idx) => {
                        const optIdx = idx === 1 ? 1 : 0;
                        const pickedThis = suddenDeathChoice === optIdx;
                        const isHostStance = suddenDeathPrompt.hostPick === optIdx;
                        let btnStyle =
                          'border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#E3ECE4] hover:border-[#3A543D] text-[#2D2622]';
                        if (suddenDeathStatus !== 'idle') {
                          if (pickedThis && suddenDeathStatus === 'won') {
                            btnStyle = 'border-[#3A543D] bg-[#E3ECE4] text-[#2D2622]';
                          } else if (pickedThis && suddenDeathStatus === 'lost') {
                            btnStyle = 'border-[#AC5338] bg-[#F7E8E2] text-[#AC5338]';
                          } else if (isHostStance) {
                            btnStyle = 'border-[#3A543D]/60 bg-[#FFFDF9] text-[#3A543D]';
                          } else {
                            btnStyle = 'border-[#DFD5C6] bg-[#FAF7F2] text-[#6B5E55] opacity-70';
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={suddenDeathStatus !== 'idle' || creatingRoom}
                            onClick={() => void handleAnswerSuddenDeath(optIdx)}
                            className={`text-left min-h-[52px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:cursor-default break-words ${btnStyle}`}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wide block text-[#AC5338] mb-0.5">
                              {suddenDeathStatus !== 'idle' && isHostStance
                                ? 'Host Vibe Pick'
                                : `Option ${optIdx === 0 ? 'A' : 'B'}`}
                            </span>
                            {optText}
                          </button>
                        );
                      })}
                    </div>

                    {suddenDeathStatus === 'lost' && (
                      <p className="text-xs font-medium text-[#96442B] break-words">
                        Close split—the host’s prompt pattern leaned toward “
                        {suddenDeathPrompt.options[suddenDeathPrompt.hostPick]}”. You can still send a
                        1-line appeal or challenge them back!
                      </p>
                    )}
                  </div>
                )}

                {/* Flip the Table: Challenge Them Back (1-Click Reverse Key) */}
                <div className="rounded-2xl border border-[#C6D8C8] bg-[#FFFDF9] p-4 sm:p-5 space-y-3 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-display text-base sm:text-lg font-semibold text-[#2D2622]">
                        Flip the Table · Challenge Them Back
                      </h4>
                      <p className="text-xs text-[#5C5047] break-words">
                        Turns your 5 answers into a brand-new #key link so{' '}
                        {activePayload.displayLabel || 'the host'} has to beat your quiz (0 database
                        writes).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCreateReverseKey()}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] max-w-full px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer text-center sm:whitespace-nowrap shrink-0"
                    >
                      <Repeat className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {copiedReverseKey
                          ? 'Reverse #key Copied!'
                          : 'Challenge Them Back (1-Click Reverse Key)'}
                      </span>
                    </button>
                  </div>

                  {reverseKeyUrl && (
                    <div className="rounded-xl border border-[#C6D8C8] bg-[#E3ECE4]/55 p-3 space-y-2 min-w-0">
                      <p className="text-[11px] font-semibold text-[#3A543D]">
                        Your Reverse #key Link is ready &amp; saved to My Created Keys:
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2 min-w-0">
                        <input
                          type="text"
                          readOnly
                          value={reverseKeyUrl}
                          onFocus={(e) => e.currentTarget.select()}
                          aria-label="Generated Reverse Table Key URL"
                          className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-[#C6D8C8] bg-[#FFFDF9] px-3 py-1.5 text-[11px] font-mono text-[#2D2622]"
                        />
                        <button
                          type="button"
                          onClick={() => void handleCreateReverseKey()}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copiedReverseKey ? 'Copied!' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Screenshot-Friendly Clash Breakdown */}
                <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-4 sm:p-5 space-y-3 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-lg font-semibold text-[#2D2622]">
                      Clash Breakdown
                    </h4>
                    <span className="text-[11px] font-semibold text-[#6B5E55]">
                      {lastClashes.filter((c) => !c.matched).length} split
                      {lastClashes.filter((c) => !c.matched).length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {lastClashes.map((item) => (
                      <div
                        key={item.index}
                        className={`rounded-xl border p-3.5 space-y-2 min-w-0 ${
                          item.matched
                            ? 'border-[#C6D8C8] bg-[#FFFDF9]'
                            : 'border-[#D9A797] bg-[#FFF9F6]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-[#2D2622] break-words min-w-0">
                            {item.index + 1}. {item.prompt}
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                              item.matched
                                ? 'bg-[#E3ECE4] text-[#3A543D]'
                                : 'bg-[#F7E8E2] text-[#AC5338]'
                            }`}
                          >
                            {item.matched ? 'MATCH' : 'CLASH'}
                          </span>
                        </div>

                        {item.matched ? (
                          <p className="text-xs text-[#3A543D] font-medium break-words">
                            Both picked: “{item.creatorChoice}”
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div className="rounded-lg bg-[#E3ECE4]/70 px-2.5 py-1.5 min-w-0">
                              <span className="text-[10px] font-bold text-[#3A543D] block truncate">
                                <CountryLabel
                                  code={creatorCountryInfo.code}
                                  name={activePayload.displayLabel || 'Host'}
                                />
                              </span>
                              <span className="text-[#2D2622] font-medium break-words">
                                {item.creatorChoice}
                              </span>
                            </div>
                            <div className="rounded-lg bg-[#F7E8E2]/80 px-2.5 py-1.5 min-w-0">
                              <span className="text-[10px] font-bold text-[#AC5338] block truncate">
                                <CountryLabel
                                  code={myCountry.code}
                                  name={challengerLabel || 'You'}
                                />
                              </span>
                              <span className="text-[#2D2622] font-medium break-words">
                                {item.challengerChoice}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* 1-Line Appeal form if score < threshold and not clutched (disabled in sample mode) */}
                {!passedOrClutched && !room && !isSamplePreview && (
                  <form
                    onSubmit={handleSendAppeal}
                    className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-4 sm:p-5 space-y-3 min-w-0"
                  >
                    <div className="flex items-center gap-2 text-[#AC5338]">
                      <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <h4 className="font-display text-base font-semibold text-[#2D2622]">
                        Send a 1-Line Appeal to Unlock Anyway
                      </h4>
                    </div>
                    <p className="text-xs text-[#6B5E55]">
                      Make your case in 100 characters—you’ll get a room link to share with{' '}
                      {activePayload.displayLabel || 'Host'} so they can open it.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={100}
                        value={appealInput}
                        onChange={(e) => setAppealInput(e.target.value)}
                        placeholder="e.g., I promise iced coffee counts as tea in spirit!"
                        aria-label="1-line Table Key appeal"
                        className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3.5 py-2.5 text-xs sm:text-sm text-[#2D2622]"
                      />
                      <button
                        type="submit"
                        disabled={creatingRoom || appealInput.trim().length < 2}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Send Appeal</span>
                      </button>
                    </div>
                  </form>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* MODE 5: TABLE KEY ROOM (#keyroom=...) */}
      {mode === 'room' && (
        <div className="space-y-5 min-w-0">
          {loadingRoom ? (
            <p className="text-sm text-[#6B5E55] py-8 text-center">Loading Table Key Room...</p>
          ) : !room ? (
            <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-6 text-center space-y-3">
              <p className="text-sm font-medium text-[#2D2622]">
                This Table Key room could not be loaded right now.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {activeRoomId && !isSelfContainedKeyRoomToken(activeRoomId) && (
                  <button
                    type="button"
                    onClick={() => loadCloudKeyRoom(activeRoomId)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetToHome}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  Create a Table Key
                </button>
              </div>
            </div>
          ) : room.status === 'hidden' || getHiddenKeyRoomIds().includes(room.id) ? (
            <div className="rounded-2xl border border-[#E2B7A9] bg-[#F7E8E2] p-6 text-center space-y-2">
              <ShieldAlert className="w-6 h-6 text-[#AC5338] mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#2D2622]">
                This room was hidden by community moderation.
              </p>
            </div>
          ) : isKeyRoomExpired(room) ? (
            <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-6 text-center space-y-3">
              <Clock className="w-6 h-6 text-[#6B5E55] mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#2D2622]">
                This Table Key room expired on {formatExpiryTimestamp(room.expiresAtMs)}.
              </p>
              <p className="text-xs text-[#6B5E55]">
                Start a fresh Table Key anytime—links keep zero old chats after 24 hours.
              </p>
              <button
                type="button"
                onClick={resetToHome}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                Build a Fresh Table Key
              </button>
            </div>
          ) : (
            renderUnlockedRoomPanel(room, false)
          )}
        </div>
      )}

      {/* Shareable Table Key Result PNG Modal */}
      {pngModalOpen && pngSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/55 backdrop-blur-[2px]"
          onClick={() => setPngModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tk-png-title"
        >
          <div
            className="animate-gentle-appear relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] shadow-xl p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#3A543D] mb-1">
                  Shareable Table Key Result PNG
                </p>
                <h2 id="tk-png-title" className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] break-words">
                  {pngSummary.score} / 5 Match Card
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPngModalOpen(false)}
                aria-label="Close Result Card modal"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] text-[#2D2622] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#E4DACE] bg-[#FFFDF9] mb-4 mx-auto max-w-[340px]">
              <canvas
                ref={pngCanvasRef}
                className="w-full h-auto block"
                aria-label="Generated Table Key Result PNG"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadPng()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyPng()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer"
                >
                  {pngCopyStatus === 'copied' ? (
                    <>
                      <Check className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                      <span>Image Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#AC5338] shrink-0" aria-hidden="true" />
                      <span>Copy Image</span>
                    </>
                  )}
                </button>

                <a
                  href={tableKeyTweetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleCopyPng()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold w-full sm:w-auto"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Copy Image + Open X</span>
                </a>
              </div>

              {pngCopyStatus === 'copied' && (
                <p className="text-[11px] font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-3 py-2">
                  2x Retina PNG copied! Paste (Ctrl/Cmd + V) directly into your X post.
                </p>
              )}
              {pngCopyStatus === 'unsupported' && (
                <p className="text-[11px] font-medium text-[#7A5410] bg-[#FBF2DC] border border-[#E5D39E] rounded-xl px-3 py-2">
                  Image clipboard copy was blocked by this browser—tap Download PNG above to attach your card in X.
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleCopyShareText()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C5047] hover:text-[#2D2622] cursor-pointer py-1"
                >
                  {copiedShareText ? (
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
    </div>
  );
}
