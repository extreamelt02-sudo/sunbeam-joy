import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Unsubscribe } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Gamepad2,
  Globe,
  Image as ImageIcon,
  Link2,
  LogOut,
  Pause,
  PawPrint,
  Play,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Timer,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getSunbeamOriginUrl } from '../data/content';
import {
  doesCandidateMatchSketchPrompt,
  getSketchGuessPromptById,
} from '../data/sketchGuessPrompts';
import { TableMatchCountry, WORLDWIDE_COUNTRY, findTableMatchCountry } from '../data/tableMatchData';
import { PetGrowthStage, SanctuaryStudioState } from '../services/sunbeamStore';
import {
  DIRECT_MESSAGE_REACTION_OPTIONS,
  DIRECT_ROOM_TTL_MS,
  DirectMessageReactionKey,
  DirectRoom,
  DirectRoomMessage,
  DirectRoomMode,
  DirectRoomParticipant,
  DirectRoomStationId,
  GroupTimerMode,
  LIVE_ROOM_STATIONS,
  MAX_DIRECT_ROOM_TEXT_CHARS,
  buildDirectRoomShareUrl,
  claimSketchGuessCorrect,
  commitDirectRoomMessage,
  fetchDirectRoom,
  forgetRecentDirectRoom,
  formatFriendlyDirectRoomError,
  getParticipantColorIndex,
  getRoomSeatTheme,
  heartbeatDirectRoomPresence,
  inferRoomModeFromId,
  isDirectRoomExpired,
  leaveAndClearDirectRoom,
  leaveDirectRoomParticipant,
  prepareDirectRoomMessage,
  readStoredDirectReactions,
  rememberRecentDirectRoom,
  sendDirectRoomPetWave,
  subscribeDirectRoom,
  subscribeDirectRoomMessages,
  subscribeDirectRoomParticipants,
  syncDirectRoomGroupTimer,
  syncDirectRoomRadio,
  toggleDirectMessageReaction,
  updateDirectRoomTyping,
  upsertDirectRoomParticipant,
  writeStoredDirectReactions,
} from '../services/directRoomService';
import { TableMatchPet, getOrCreateVisitorSessionId } from '../services/tableMatchService';
import { compressSnapshotUnder100Kb } from '../utils/canvasPhoto';
import { triggerPastelConfetti } from '../utils/confetti';
import { COUNTRY_CHANGED_EVENT, readCountryPassport } from '../utils/countryPassport';
import {
  TranslateSourceCode,
  TranslateTargetCode,
  getTranslationLangName,
  readRoomTranslationPrefs,
  translateBetweenLanguages,
  useAutoTranslateBatch,
  writeRoomTranslationPrefs,
} from '../utils/cozyTranslate';
import { playSfx } from '../utils/sfx';
import { clearKeyHashFromLocation } from '../utils/tableKeyCodec';
import { CountryLabel } from './CountryFlagIcon';
import { DirectRoomPlayPanel } from './DirectRoomPlayPanel';
import { HangoutPostcardModal } from './HangoutPostcardModal';
import { ProceduralAnimalSvg } from './ProceduralAnimals';
import { RoomLanguageBar } from './RoomLanguageBar';
import { TranslatableNote } from './TranslatableNote';

interface DirectCozyRoomPanelProps {
  roomId: string;
  studio: SanctuaryStudioState;
  growthStage: PetGrowthStage;
  onExitRoom: () => void;
  onStartFreshRoom?: (roomMode?: DirectRoomMode) => void;
  creatingFreshRoom?: boolean;
  onAwardSunDrops?: (drops: number, reason: string) => void;
}

interface MixerAudioStateSnapshot {
  radioActive?: boolean;
  radioStatus?: 'idle' | 'loading' | 'live' | 'synth';
  radioVolume?: number;
  radioMuted?: boolean;
  activeRadioId?: string;
}

interface ActivePetWaveBanner {
  waveId: string;
  senderLabel: string;
  pet: TableMatchPet;
  isMine: boolean;
}

function formatHoursLeft(expiresAtMs: number): string {
  const diffMs = Math.max(0, expiresAtMs - Date.now());
  const hrs = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hrs <= 1) return '<1h left';
  return `${hrs}h left`;
}

function formatClockTime(tsMs: number): string {
  try {
    return new Date(tsMs).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function readWindowAudioState(): MixerAudioStateSnapshot {
  if (typeof window === 'undefined') return {};
  return (
    (window as unknown as { __sunbeamAudioState?: MixerAudioStateSnapshot }).__sunbeamAudioState ??
    {}
  );
}

function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function DirectCozyRoomPanel({
  roomId,
  studio,
  growthStage,
  onExitRoom,
  onStartFreshRoom,
  creatingFreshRoom = false,
  onAwardSunDrops,
}: DirectCozyRoomPanelProps) {
  const visitorId = useMemo(() => getOrCreateVisitorSessionId(), []);
  const [myCountry, setMyCountry] = useState<TableMatchCountry>(() => {
    const saved = readCountryPassport();
    return saved.homeCountryCode ? findTableMatchCountry(saved.homeCountryCode) : WORLDWIDE_COUNTRY;
  });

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

  const myPet = useMemo<TableMatchPet>(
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

  type OptimisticDirectMessage = DirectRoomMessage & {
    deliveryState: 'sending' | 'failed';
    errorText?: string;
  };

  const [room, setRoom] = useState<DirectRoom | null>(null);
  const [messages, setMessages] = useState<DirectRoomMessage[]>([]);
  const [optimisticMessages, setOptimisticMessages] = useState<OptimisticDirectMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const initialTranslatePrefs = useMemo(() => readRoomTranslationPrefs(), []);
  const [autoTranslateEnabled, setAutoTranslateEnabled] = useState(
    initialTranslatePrefs.enabled,
  );
  const [sourceLang, setSourceLang] = useState<TranslateSourceCode>(
    initialTranslatePrefs.sourceLang,
  );
  const [targetLang, setTargetLang] = useState<TranslateTargetCode>(
    initialTranslatePrefs.targetLang,
  );
  const [senderLabel, setSenderLabel] = useState(() => (studio.petName || '').slice(0, 24));
  const [draftText, setDraftText] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [draftLinkUrl, setDraftLinkUrl] = useState('');
  const [pendingPhotoDataUrl, setPendingPhotoDataUrl] = useState('');
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [zoomedPhotoUrl, setZoomedPhotoUrl] = useState<string | null>(null);

  // Listen Together radio sync state (local opt-in prevents unprompted audio blasts)
  const initialAudio = useMemo(() => readWindowAudioState(), []);
  const [selectedStationId, setSelectedStationId] = useState<DirectRoomStationId>('rainy_lofi');
  const [listenOptedIn, setListenOptedIn] = useState(false);
  const [syncingRadio, setSyncingRadio] = useState(false);
  const [localRadioActive, setLocalRadioActive] = useState(Boolean(initialAudio.radioActive));
  const [localRadioStatus, setLocalRadioStatus] = useState<'idle' | 'loading' | 'live' | 'synth'>(
    initialAudio.radioStatus ?? 'idle',
  );
  const [localRadioVolume, setLocalRadioVolume] = useState(
    typeof initialAudio.radioVolume === 'number' ? initialAudio.radioVolume : 0.65,
  );
  const [localRadioMuted, setLocalRadioMuted] = useState(Boolean(initialAudio.radioMuted));
  const [localActiveStationId, setLocalActiveStationId] = useState(
    initialAudio.activeRadioId ?? '',
  );

  // Pet wave stroll & quick reaction stamps state
  const [activeWave, setActiveWave] = useState<ActivePetWaveBanner | null>(null);
  const [waveCooldownLeftSec, setWaveCooldownLeftSec] = useState(0);
  const [myReactionsMap, setMyReactionsMap] = useState<Record<string, DirectMessageReactionKey[]>>(
    () => readStoredDirectReactions(),
  );
  const [optimisticReactionDeltas, setOptimisticReactionDeltas] = useState<
    Record<string, Partial<Record<DirectMessageReactionKey, number>>>
  >({});

  // Typing, participants, Group Timer, Postcard & smart scroll state
  const [participants, setParticipants] = useState<DirectRoomParticipant[]>([]);
  const [typingNowMs, setTypingNowMs] = useState(() => Date.now());
  const [presenceNowMs, setPresenceNowMs] = useState(() => Date.now());
  const [timerNowMs, setTimerNowMs] = useState(() => Date.now());
  const [syncingTimer, setSyncingTimer] = useState(false);
  const [timerRewardBanner, setTimerRewardBanner] = useState<string | null>(null);
  const [sketchGuessBanner, setSketchGuessBanner] = useState<string | null>(null);
  const [postcardOpen, setPostcardOpen] = useState(false);
  const [playTogetherOpen, setPlayTogetherOpen] = useState(false);
  const [unreadBelowCount, setUnreadBelowCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messageInputRef = useRef<HTMLInputElement | null>(null);
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const prevDisplayCountRef = useRef(0);
  const lastSubmittedAtRef = useRef(0);
  const promptTranslatedAliasRef = useRef<{ key: string; alias: string }>({ key: '', alias: '' });
  const claimedTimerSessionsRef = useRef<Set<string>>(new Set());

  const unsubRoomRef = useRef<Unsubscribe | null>(null);
  const unsubMsgsRef = useRef<Unsubscribe | null>(null);
  const unsubParticipantsRef = useRef<Unsubscribe | null>(null);
  const exitedRef = useRef(false);
  const latestRoomIdRef = useRef(roomId);
  latestRoomIdRef.current = roomId;
  const initialSnapshotLoadedRef = useRef(false);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());

  const mountedAtMsRef = useRef(Date.now());
  const joinedAtMsRef = useRef(Date.now());
  const seenWaveIdsRef = useRef<Set<string>>(new Set());
  const waveHideTimerRef = useRef<number | null>(null);
  const waveCooldownIntervalRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const waveCooldownUntilRef = useRef(0);

  const startedByListenTogetherRef = useRef(false);
  const lastTypingWriteMsRef = useRef(0);
  const typingClearTimerRef = useRef<number | null>(null);
  const amCurrentlyMarkedTypingRef = useRef(false);
  const roomRef = useRef<DirectRoom | null>(null);
  roomRef.current = room;
  const senderLabelRef = useRef(senderLabel);
  senderLabelRef.current = senderLabel;
  const myCountryCodeRef = useRef(myCountry.code);
  myCountryCodeRef.current = myCountry.code;
  const myPetRef = useRef(myPet);
  myPetRef.current = myPet;

  useEffect(() => {
    const onAudioState = (ev: Event) => {
      const detail = (ev as CustomEvent<MixerAudioStateSnapshot>).detail;
      if (!detail) return;
      setLocalRadioActive(Boolean(detail.radioActive));
      if (detail.radioStatus) setLocalRadioStatus(detail.radioStatus);
      if (typeof detail.radioVolume === 'number') setLocalRadioVolume(detail.radioVolume);
      if (typeof detail.radioMuted === 'boolean') setLocalRadioMuted(detail.radioMuted);
      if (typeof detail.activeRadioId === 'string') setLocalActiveStationId(detail.activeRadioId);
    };
    window.addEventListener('sunbeam-audio-state', onAudioState);
    return () => window.removeEventListener('sunbeam-audio-state', onAudioState);
  }, []);

  const teardownListeners = useCallback(() => {
    if (unsubRoomRef.current) {
      unsubRoomRef.current();
      unsubRoomRef.current = null;
    }
    if (unsubMsgsRef.current) {
      unsubMsgsRef.current();
      unsubMsgsRef.current = null;
    }
    if (unsubParticipantsRef.current) {
      unsubParticipantsRef.current();
      unsubParticipantsRef.current = null;
    }
  }, []);

  const scrollFeedToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const container = feedScrollRef.current;
    if (!container) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const effectiveBehavior: ScrollBehavior = reducedMotion ? 'auto' : behavior;
    try {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: effectiveBehavior,
      });
    } catch {
      container.scrollTop = container.scrollHeight;
    }
    isNearBottomRef.current = true;
    setUnreadBelowCount(0);
  }, []);

  const triggerWaveVisual = useCallback((wave: ActivePetWaveBanner, playAudioChime: boolean) => {
    if (waveHideTimerRef.current) {
      window.clearTimeout(waveHideTimerRef.current);
    }
    setActiveWave(wave);
    if (playAudioChime) {
      playSfx('chime');
    }
    waveHideTimerRef.current = window.setTimeout(() => {
      setActiveWave((curr) => (curr?.waveId === wave.waveId ? null : curr));
      waveHideTimerRef.current = null;
    }, 4300);
  }, []);

  const loadRoomOnce = useCallback(() => {
    const requestedRoomId = roomId;
    exitedRef.current = false;
    setLoading(true);
    setErrorMsg(null);
    void fetchDirectRoom(requestedRoomId)
      .then((fetched) => {
        if (exitedRef.current || latestRoomIdRef.current !== requestedRoomId) return;
        setRoom(fetched);
        setLoading(false);
        if (!fetched) {
          forgetRecentDirectRoom(requestedRoomId);
          setErrorMsg(null);
        } else if (fetched.status === 'active' && !isDirectRoomExpired(fetched)) {
          rememberRecentDirectRoom({
            roomId: fetched.id,
            roomMode: fetched.roomMode,
            creatorLabel: fetched.creatorLabel || fetched.creatorPet.petName,
            creatorCountryName: fetched.creatorCountryName,
            creatorPetName: fetched.creatorPet.petName,
            expiresAtMs: fetched.expiresAtMs,
          });
        }
      })
      .catch((err) => {
        if (exitedRef.current || latestRoomIdRef.current !== requestedRoomId) return;
        setLoading(false);
        setErrorMsg(formatFriendlyDirectRoomError(err));
      });
  }, [roomId]);

  useEffect(() => {
    exitedRef.current = false;
    initialSnapshotLoadedRef.current = false;
    mountedAtMsRef.current = Date.now();
    joinedAtMsRef.current = Date.now();
    seenMessageIdsRef.current = new Set();
    seenWaveIdsRef.current = new Set();
    isNearBottomRef.current = true;
    prevDisplayCountRef.current = 0;
    setUnreadBelowCount(0);
    setOptimisticMessages([]);
    setMessages([]);
    setParticipants([]);
    setActiveWave(null);
    setPlayTogetherOpen(false);
    setPostcardOpen(false);
    setZoomedPhotoUrl(null);
    setTimerRewardBanner(null);
    setSketchGuessBanner(null);
    setSyncingTimer(false);
    setSyncingRadio(false);
    waveCooldownUntilRef.current = 0;
    setWaveCooldownLeftSec(0);
    setListenOptedIn(false);
    startedByListenTogetherRef.current = false;
    loadRoomOnce();
    unsubRoomRef.current = subscribeDirectRoom(
      roomId,
      (updated) => {
        if (exitedRef.current || latestRoomIdRef.current !== roomId) return;
        setRoom(updated);
        setLoading(false);
        if (updated && updated.status === 'active' && !isDirectRoomExpired(updated)) {
          rememberRecentDirectRoom({
            roomId: updated.id,
            roomMode: updated.roomMode,
            creatorLabel: updated.creatorLabel || updated.creatorPet.petName,
            creatorCountryName: updated.creatorCountryName,
            creatorPetName: updated.creatorPet.petName,
            expiresAtMs: updated.expiresAtMs,
          });
        }
      },
      (err) => {
        if (exitedRef.current || latestRoomIdRef.current !== roomId) return;
        setLoading(false);
        setErrorMsg(formatFriendlyDirectRoomError(err));
      },
    );
    return () => {
      exitedRef.current = true;
      teardownListeners();
      if (waveHideTimerRef.current) {
        window.clearTimeout(waveHideTimerRef.current);
        waveHideTimerRef.current = null;
      }
      if (waveCooldownIntervalRef.current) {
        window.clearInterval(waveCooldownIntervalRef.current);
        waveCooldownIntervalRef.current = null;
      }
      if (copiedTimerRef.current) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
      if (typingClearTimerRef.current) {
        window.clearTimeout(typingClearTimerRef.current);
        typingClearTimerRef.current = null;
      }
      if (amCurrentlyMarkedTypingRef.current && roomRef.current) {
        amCurrentlyMarkedTypingRef.current = false;
        void updateDirectRoomTyping(roomRef.current, {
          visitorId,
          label: senderLabel || myPet.petName,
          isTyping: false,
        });
      }
      if (startedByListenTogetherRef.current) {
        startedByListenTogetherRef.current = false;
        window.dispatchEvent(new CustomEvent('sunbeam-radio-control', { detail: { stop: true } }));
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, loadRoomOnce, teardownListeners]);

  // Sync selected station UI & local radio playback (only if user opted in!)
  useEffect(() => {
    if (!room || room.status !== 'active' || isDirectRoomExpired(room)) return;
    if (room.radioStationId) {
      setSelectedStationId(room.radioStationId);
    }

    if (!listenOptedIn) return;

    if (room.radioPlaying && room.radioStationId) {
      if (!localRadioActive || localActiveStationId !== room.radioStationId) {
        startedByListenTogetherRef.current = true;
        window.dispatchEvent(
          new CustomEvent('sunbeam-focus-radio', {
            detail: {
              mode: 'radio',
              presetId: room.radioStationId,
              silentDrawer: true,
              stopOther: false,
            },
          }),
        );
      }
    } else if (!room.radioPlaying && startedByListenTogetherRef.current) {
      startedByListenTogetherRef.current = false;
      setListenOptedIn(false);
      window.dispatchEvent(new CustomEvent('sunbeam-radio-control', { detail: { stop: true } }));
    }
  }, [
    room?.radioStationId,
    room?.radioPlaying,
    room?.radioUpdatedAtMs,
    room?.status,
    room?.expiresAtMs,
    listenOptedIn,
    localRadioActive,
    localActiveStationId,
  ]);

  // Receive Pet Wave updates from Firestore (deduplicated & ignore historical pre-mount waves)
  useEffect(() => {
    if (!room || !room.waveId || !room.wavePet) return;
    if (seenWaveIdsRef.current.has(room.waveId)) return;
    seenWaveIdsRef.current.add(room.waveId);
    if (room.waveSentAtMs < mountedAtMsRef.current - 12000) return;

    const isMine = room.waveSenderVisitorId === visitorId;
    if (isMine) return; // Local click already animated immediately
    triggerWaveVisual(
      {
        waveId: room.waveId,
        senderLabel: room.waveSenderLabel || room.wavePet.petName,
        pet: room.wavePet,
        isMine: false,
      },
      true,
    );
  }, [
    room?.waveId,
    room?.waveSentAtMs,
    room?.waveSenderVisitorId,
    room?.waveSenderLabel,
    room?.wavePet,
    visitorId,
    triggerWaveVisual,
  ]);

  // Lightweight expiry ticker while partner typing timestamp is in the future
  useEffect(() => {
    if (!room?.typingUntilMs || room.typingUntilMs <= Date.now()) return;
    setTypingNowMs(Date.now());
    const id = window.setInterval(() => {
      const now = Date.now();
      setTypingNowMs(now);
      if (now > room.typingUntilMs) {
        window.clearInterval(id);
      }
    }, 650);
    return () => window.clearInterval(id);
  }, [room?.typingUntilMs, room?.typingVisitorId]);

  // Subscribe to multi-person table participants (for Group Hangouts up to 8 & 1-on-1 rooms)
  useEffect(() => {
    if (unsubParticipantsRef.current) {
      unsubParticipantsRef.current();
      unsubParticipantsRef.current = null;
    }
    if (exitedRef.current || !room || room.status !== 'active' || isDirectRoomExpired(room)) {
      setParticipants([]);
      return;
    }
    unsubParticipantsRef.current = subscribeDirectRoomParticipants(
      room.id,
      (list) => {
        if (exitedRef.current) return;
        setParticipants(list);
      },
      () => {
        // Soft fallback to room host/guest fields if participant subcollection fails
      },
    );
    return () => {
      if (unsubParticipantsRef.current) {
        unsubParticipantsRef.current();
        unsubParticipantsRef.current = null;
      }
    };
  }, [room?.id, room?.status, room?.expiresAtMs]);

  // Lightweight table presence heartbeat ('N at table ●' / 'Waiting ○') + participant seat sync
  useEffect(() => {
    if (!room || room.status !== 'active' || isDirectRoomExpired(room)) return;
    setPresenceNowMs(Date.now());

    const sendHeartbeat = () => {
      const curr = roomRef.current;
      if (!curr || exitedRef.current || curr.status !== 'active' || isDirectRoomExpired(curr)) {
        return;
      }
      const labelToUse = senderLabelRef.current || myPetRef.current.petName;
      void heartbeatDirectRoomPresence(curr, {
        visitorId,
        label: labelToUse,
      });
      void upsertDirectRoomParticipant(curr, {
        visitorId,
        label: labelToUse,
        countryCode: myCountryCodeRef.current,
        pet: myPetRef.current,
        joinedAtMs: joinedAtMsRef.current,
      });
    };

    sendHeartbeat();

    const heartbeatInterval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      sendHeartbeat();
    }, 25000);

    const uiClockInterval = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 10000);

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        setPresenceNowMs(Date.now());
        sendHeartbeat();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(heartbeatInterval);
      window.clearInterval(uiClockInterval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      const curr = roomRef.current;
      if (curr && !exitedRef.current && curr.status === 'active' && !isDirectRoomExpired(curr)) {
        const labelToUse = senderLabelRef.current || myPetRef.current.petName;
        void heartbeatDirectRoomPresence(curr, {
          visitorId,
          label: labelToUse,
          leaving: true,
        });
        void leaveDirectRoomParticipant(curr, {
          visitorId,
          label: labelToUse,
          countryCode: myCountryCodeRef.current,
          pet: myPetRef.current,
        });
      }
    };
  }, [room?.id, room?.status, room?.expiresAtMs, visitorId, myPet, myCountry.code]);

  useEffect(() => {
    if (!zoomedPhotoUrl) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setZoomedPhotoUrl(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedPhotoUrl]);

  useEffect(() => {
    if (unsubMsgsRef.current) {
      unsubMsgsRef.current();
      unsubMsgsRef.current = null;
    }
    if (exitedRef.current || !room || room.status !== 'active' || isDirectRoomExpired(room)) {
      setMessages([]);
      return;
    }
    unsubMsgsRef.current = subscribeDirectRoomMessages(
      room.id,
      room.clearedAtMs,
      (nextMessages) => {
        if (exitedRef.current) return;
        const confirmedIds = new Set(nextMessages.map((m) => m.id));
        if (initialSnapshotLoadedRef.current) {
          const hasNewPartnerMessage = nextMessages.some(
            (m) => m.senderVisitorId !== visitorId && !seenMessageIdsRef.current.has(m.id),
          );
          if (hasNewPartnerMessage) {
            playSfx('chime');
          }
        }
        seenMessageIdsRef.current = confirmedIds;
        initialSnapshotLoadedRef.current = true;
        setMessages(nextMessages);
        setOptimisticMessages((prev) => prev.filter((item) => !confirmedIds.has(item.id)));
      },
      (err) => {
        if (exitedRef.current) return;
        setErrorMsg(formatFriendlyDirectRoomError(err, 'Could not load room messages cleanly.'));
      },
    );
    return () => {
      if (unsubMsgsRef.current) {
        unsubMsgsRef.current();
        unsubMsgsRef.current = null;
      }
    };
  }, [room?.id, room?.status, room?.clearedAtMs, room?.expiresAtMs, visitorId]);

  const displayMessages = useMemo<
    (DirectRoomMessage & { deliveryState?: 'sending' | 'failed'; errorText?: string })[]
  >(() => {
    const confirmedIds = new Set(messages.map((m) => m.id));
    const pending = optimisticMessages.filter((m) => !confirmedIds.has(itemId(m)));
    const merged = [...messages, ...pending];
    merged.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return merged;
  }, [messages, optimisticMessages]);

  function itemId(item: { id: string }): string {
    return item.id;
  }

  // Smart auto-scroll: follow new messages/snapshots ONLY if near bottom or sender just posted
  useEffect(() => {
    const nextCount = displayMessages.length;
    const prevCount = prevDisplayCountRef.current;
    prevDisplayCountRef.current = nextCount;
    if (nextCount === 0) return;

    if (prevCount === 0) {
      window.requestAnimationFrame(() => scrollFeedToBottom('auto'));
      return;
    }

    if (nextCount > prevCount) {
      const addedCount = nextCount - prevCount;
      const justSentMine = Date.now() - lastSubmittedAtRef.current < 1500;
      if (justSentMine || isNearBottomRef.current) {
        window.requestAnimationFrame(() => scrollFeedToBottom('smooth'));
      } else {
        setUnreadBelowCount((c) => c + addedCount);
      }
    }
  }, [displayMessages.length, scrollFeedToBottom]);

  const handleFeedScroll = () => {
    const container = feedScrollRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nearBottom = distanceFromBottom <= 88;
    isNearBottomRef.current = nearBottom;
    if (nearBottom && unreadBelowCount > 0) {
      setUnreadBelowCount(0);
    }
  };

  useEffect(() => {
    writeRoomTranslationPrefs({
      enabled: autoTranslateEnabled,
      sourceLang,
      targetLang,
    });
  }, [autoTranslateEnabled, sourceLang, targetLang]);

  const handleSwapLanguages = () => {
    if (sourceLang === 'auto' || sourceLang === targetLang) return;
    const prevSource = sourceLang;
    const prevTarget = targetLang;
    setSourceLang(prevTarget);
    setTargetLang(prevSource);
  };

  const translatableTexts = useMemo(
    () => displayMessages.map((m) => m.text).filter(Boolean),
    [displayMessages],
  );
  const { results: translationMap, translating } = useAutoTranslateBatch(
    translatableTexts,
    autoTranslateEnabled,
    sourceLang,
    targetLang,
  );
  const hasTranslationFallback = useMemo(
    () => autoTranslateEnabled && Object.values(translationMap).some((r) => r.fallbackUsed),
    [autoTranslateEnabled, translationMap],
  );

  const resolvedRoomMode: DirectRoomMode = room?.roomMode ?? inferRoomModeFromId(roomId);
  const isGroupRoom = resolvedRoomMode === 'group';
  const hashTagLabel = isGroupRoom ? '#grouproom=...' : '#chatroom=...';

  const shareUrl = useMemo(
    () => buildDirectRoomShareUrl(roomId, resolvedRoomMode),
    [roomId, resolvedRoomMode],
  );
  const inviteTweetHref = useMemo(() => {
    const label = room?.creatorLabel?.trim() || myPet.petName || 'me';
    const text = isGroupRoom
      ? `Join ${label} in a Sunbeam Group Hangout Room (up to 8 friends, 24h auto-expire, zero sign-up): ${shareUrl || getSunbeamOriginUrl()}`
      : `Join ${label} in a private 1-on-1 Sunbeam Cozy Room (24h auto-expire, zero sign-up): ${shareUrl || getSunbeamOriginUrl()}`;
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
  }, [room?.creatorLabel, myPet.petName, isGroupRoom, shareUrl]);

  const handleCopyInvite = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopiedLink(true);
      playSfx('chime');
      if (copiedTimerRef.current) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedLink(false);
        copiedTimerRef.current = null;
      }, 2000);
    } catch {
      setErrorMsg(
        `Copy blocked by browser—copy the ${isGroupRoom ? '#grouproom' : '#chatroom'} URL from your address bar.`,
      );
    }
  };

  const handlePickPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setCompressingPhoto(true);
    try {
      const compressed = await compressSnapshotUnder100Kb(file);
      setPendingPhotoDataUrl(compressed);
      playSfx('chime');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not prepare this photo snapshot.');
    } finally {
      setCompressingPhoto(false);
    }
  };

  const clearTypingIndicator = useCallback(() => {
    if (typingClearTimerRef.current) {
      window.clearTimeout(typingClearTimerRef.current);
      typingClearTimerRef.current = null;
    }
    if (!amCurrentlyMarkedTypingRef.current || !roomRef.current) return;
    amCurrentlyMarkedTypingRef.current = false;
    lastTypingWriteMsRef.current = 0;
    void updateDirectRoomTyping(roomRef.current, {
      visitorId,
      label: senderLabel || myPet.petName,
      isTyping: false,
    });
  }, [visitorId, senderLabel, myPet.petName]);

  const scheduleTypingHeartbeat = useCallback(
    (nextText: string) => {
      if (!roomRef.current || roomRef.current.status !== 'active') return;
      const hasContent = nextText.trim().length > 0;
      if (!hasContent) {
        clearTypingIndicator();
        return;
      }

      if (typingClearTimerRef.current) {
        window.clearTimeout(typingClearTimerRef.current);
      }
      typingClearTimerRef.current = window.setTimeout(() => {
        clearTypingIndicator();
      }, 4200);

      const now = Date.now();
      if (now - lastTypingWriteMsRef.current >= 2200) {
        lastTypingWriteMsRef.current = now;
        amCurrentlyMarkedTypingRef.current = true;
        void updateDirectRoomTyping(roomRef.current, {
          visitorId,
          label: senderLabel || myPet.petName,
          isTyping: true,
        });
      }
    },
    [clearTypingIndicator, visitorId, senderLabel, myPet.petName],
  );

  const persistPreparedMessage = useCallback(async (prepared: DirectRoomMessage) => {
    try {
      await commitDirectRoomMessage(prepared);
      if (exitedRef.current || latestRoomIdRef.current !== prepared.roomId) return;
      setOptimisticMessages((prev) =>
        prev.map((item) =>
          item.id === prepared.id ? { ...item, deliveryState: 'sending', errorText: undefined } : item,
        ),
      );
    } catch (err) {
      if (exitedRef.current || latestRoomIdRef.current !== prepared.roomId) return;
      const friendly = formatFriendlyDirectRoomError(
        err,
        err instanceof Error ? err.message : 'Could not send your message.',
      );
      setOptimisticMessages((prev) =>
        prev.map((item) =>
          item.id === prepared.id ? { ...item, deliveryState: 'failed', errorText: friendly } : item,
        ),
      );
      setErrorMsg(friendly);
    }
  }, []);

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!room || compressingPhoto) return;
    setErrorMsg(null);
    let prepared: DirectRoomMessage;
    try {
      prepared = prepareDirectRoomMessage({
        room,
        senderVisitorId: visitorId,
        senderLabel,
        senderCountryCode: myCountry.code,
        senderPet: myPet,
        rawText: draftText,
        rawLinkUrl: draftLinkUrl,
        photoDataUrl: pendingPhotoDataUrl,
      });
    } catch (err) {
      setErrorMsg(
        formatFriendlyDirectRoomError(
          err,
          err instanceof Error ? err.message : 'Could not send your message.',
        ),
      );
      return;
    }

    clearTypingIndicator();
    lastSubmittedAtRef.current = Date.now();
    seenMessageIdsRef.current.add(prepared.id);
    setOptimisticMessages((prev) => [...prev, { ...prepared, deliveryState: 'sending' }]);
    setDraftText('');
    setDraftLinkUrl('');
    setPendingPhotoDataUrl('');
    setShowLinkInput(false);
    playSfx('chime');

    void persistPreparedMessage(prepared);

    // Check Sketch-Guess answer match (original word + translated equivalents across languages)
    if (
      prepared.text &&
      room.sketchGuessMode === 'guess' &&
      room.sketchGuessStatus === 'drawing' &&
      room.sketchGuessDrawerId !== visitorId &&
      room.sketchGuessPromptId
    ) {
      const activePrompt = getSketchGuessPromptById(room.sketchGuessPromptId);
      const seatIds = activeSeats.map((s) => s.id);
      const extraAliases =
        promptTranslatedAliasRef.current.key === `${room.sketchGuessPromptId}|${targetLang}` &&
        promptTranslatedAliasRef.current.alias
          ? [promptTranslatedAliasRef.current.alias]
          : [];
      const cachedTrans = translationMap[prepared.text]?.translatedText;
      const immediateCandidates = cachedTrans ? [prepared.text, cachedTrans] : [prepared.text];

      const tryClaimWin = async () => {
        try {
          const result = await claimSketchGuessCorrect(room, {
            guesserId: visitorId,
            guesserLabel: prepared.senderLabel,
            activeSeatIds: seatIds,
          });
          if (result.won) {
            playSfx('stage_clear');
            triggerPastelConfetti();
            setSketchGuessBanner(
              `🎯 You guessed “${result.word}”! (+2 pts for you · +1 pt for ${room.sketchGuessDrawerLabel})`,
            );
          }
        } catch {
          // Non-blocking Sketch-Guess claim
        }
      };

      if (doesCandidateMatchSketchPrompt(activePrompt, immediateCandidates, extraAliases)) {
        void tryClaimWin();
      } else {
        void translateBetweenLanguages(prepared.text, {
          sourceLang: 'auto',
          targetLang: 'en',
        }).then((translatedRes) => {
          if (exitedRef.current) return;
          if (
            doesCandidateMatchSketchPrompt(
              activePrompt,
              [prepared.text, translatedRes.translatedText],
              extraAliases,
            )
          ) {
            void tryClaimWin();
          }
        });
      }
    }
  };

  const handleRetryOptimisticMessage = (failedMsg: OptimisticDirectMessage) => {
    setErrorMsg(null);
    setOptimisticMessages((prev) =>
      prev.map((item) =>
        item.id === failedMsg.id ? { ...item, deliveryState: 'sending', errorText: undefined } : item,
      ),
    );
    const { deliveryState: _ds, errorText: _et, ...record } = failedMsg;
    void persistPreparedMessage(record);
  };

  const handleDismissOptimisticMessage = (msgId: string) => {
    setOptimisticMessages((prev) => prev.filter((item) => item.id !== msgId));
  };

  // Listen Together Handlers
  const handleSelectStation = async (stationId: DirectRoomStationId) => {
    setSelectedStationId(stationId);
    if (!room || room.status !== 'active' || isDirectRoomExpired(room)) return;
    // If both people are already actively listening together, switching stations syncs the room
    if (room.radioPlaying && listenOptedIn) {
      setSyncingRadio(true);
      try {
        await syncDirectRoomRadio(room, {
          stationId,
          playing: true,
          updatedBy: senderLabel || myPet.petName || 'Friend',
        });
      } catch (err) {
        setErrorMsg(formatFriendlyDirectRoomError(err, 'Could not switch the shared station.'));
      } finally {
        setSyncingRadio(false);
      }
    }
  };

  const handlePlayTogether = async () => {
    if (!room || room.status !== 'active' || isDirectRoomExpired(room) || syncingRadio) return;
    const targetStation = selectedStationId || room.radioStationId || 'rainy_lofi';
    setListenOptedIn(true);
    startedByListenTogetherRef.current = true;
    window.dispatchEvent(
      new CustomEvent('sunbeam-focus-radio', {
        detail: {
          mode: 'radio',
          presetId: targetStation,
          silentDrawer: true,
          stopOther: false,
        },
      }),
    );

    setSyncingRadio(true);
    try {
      await syncDirectRoomRadio(room, {
        stationId: targetStation,
        playing: true,
        updatedBy: senderLabel || myPet.petName || 'Friend',
      });
    } catch (err) {
      setErrorMsg(formatFriendlyDirectRoomError(err, 'Could not sync the shared radio mood.'));
    } finally {
      setSyncingRadio(false);
    }
  };

  const handleTuneInPartnerRadio = () => {
    const targetStation = room?.radioStationId || selectedStationId || 'rainy_lofi';
    setSelectedStationId(targetStation);
    setListenOptedIn(true);
    startedByListenTogetherRef.current = true;
    window.dispatchEvent(
      new CustomEvent('sunbeam-focus-radio', {
        detail: {
          mode: 'radio',
          presetId: targetStation,
          silentDrawer: true,
          stopOther: false,
        },
      }),
    );
  };

  const handlePauseLocalRadio = () => {
    setListenOptedIn(false);
    startedByListenTogetherRef.current = false;
    window.dispatchEvent(new CustomEvent('sunbeam-radio-control', { detail: { stop: true } }));
  };

  const handleStopSharedRadio = async () => {
    handlePauseLocalRadio();
    if (!room || room.status !== 'active' || isDirectRoomExpired(room)) return;
    setSyncingRadio(true);
    try {
      await syncDirectRoomRadio(room, {
        stationId: room.radioStationId || selectedStationId,
        playing: false,
        updatedBy: senderLabel || myPet.petName || 'Friend',
      });
    } catch {
      // Soft failure — local audio already stopped cleanly
    } finally {
      setSyncingRadio(false);
    }
  };

  const handleToggleLocalRadioMute = () => {
    const nextMuted = !localRadioMuted;
    setLocalRadioMuted(nextMuted);
    window.dispatchEvent(new CustomEvent('sunbeam-radio-control', { detail: { muted: nextMuted } }));
  };

  const handleLocalRadioVolumeChange = (nextVol: number) => {
    setLocalRadioVolume(nextVol);
    if (localRadioMuted && nextVol > 0) setLocalRadioMuted(false);
    window.dispatchEvent(
      new CustomEvent('sunbeam-radio-control', {
        detail: { volume: nextVol, muted: false },
      }),
    );
  };

  // Send Pet Wave Handler
  const handleSendPetWave = async () => {
    if (!room || room.status !== 'active' || isDirectRoomExpired(room)) return;
    if (Date.now() < waveCooldownUntilRef.current) return;

    waveCooldownUntilRef.current = Date.now() + 3000;
    setWaveCooldownLeftSec(3);
    if (waveCooldownIntervalRef.current) {
      window.clearInterval(waveCooldownIntervalRef.current);
    }
    waveCooldownIntervalRef.current = window.setInterval(() => {
      const left = Math.ceil((waveCooldownUntilRef.current - Date.now()) / 1000);
      if (left <= 0) {
        setWaveCooldownLeftSec(0);
        if (waveCooldownIntervalRef.current) {
          window.clearInterval(waveCooldownIntervalRef.current);
          waveCooldownIntervalRef.current = null;
        }
      } else {
        setWaveCooldownLeftSec(left);
      }
    }, 300);

    const localWaveId = `local_wave_${Date.now()}`;
    triggerWaveVisual(
      {
        waveId: localWaveId,
        senderLabel: senderLabel.trim() || myPet.petName,
        pet: myPet,
        isMine: true,
      },
      true,
    );

    try {
      const sent = await sendDirectRoomPetWave(room, {
        visitorId,
        label: senderLabel,
        pet: myPet,
      });
      if (sent?.waveId) {
        seenWaveIdsRef.current.add(sent.waveId);
      }
    } catch (err) {
      setErrorMsg(formatFriendlyDirectRoomError(err, 'Could not send pet wave right now.'));
    }
  };

  // Quick Message Reactions Handler
  const handleToggleReaction = async (
    msg: DirectRoomMessage,
    reactionKey: DirectMessageReactionKey,
  ) => {
    if (!room || room.status !== 'active' || isDirectRoomExpired(room)) return;
    const storageKey = `${room.id}:${msg.id}`;
    const existingList = myReactionsMap[storageKey] ?? [];
    const alreadyActive = existingList.includes(reactionKey);
    const delta: 1 | -1 = alreadyActive ? -1 : 1;

    const nextList = alreadyActive
      ? existingList.filter((k) => k !== reactionKey)
      : [...existingList, reactionKey];
    const nextMap = { ...myReactionsMap, [storageKey]: nextList };
    setMyReactionsMap(nextMap);
    writeStoredDirectReactions(nextMap);

    setOptimisticReactionDeltas((prev) => ({
      ...prev,
      [msg.id]: {
        ...(prev[msg.id] ?? {}),
        [reactionKey]: (prev[msg.id]?.[reactionKey] ?? 0) + delta,
      },
    }));

    playSfx('hop');

    try {
      await toggleDirectMessageReaction(room.id, msg.id, reactionKey, delta);
    } catch {
      // Revert optimistic reaction delta on error
      setMyReactionsMap(myReactionsMap);
      writeStoredDirectReactions(myReactionsMap);
      setErrorMsg('Could not save reaction right now. Check connection and try again.');
    } finally {
      setOptimisticReactionDeltas((prev) => {
        const copy = { ...prev };
        if (copy[msg.id]) {
          const inner = { ...copy[msg.id] };
          delete inner[reactionKey];
          if (Object.keys(inner).length === 0) {
            delete copy[msg.id];
          } else {
            copy[msg.id] = inner;
          }
        }
        return copy;
      });
    }
  };

  const handleLeaveAndClear = async () => {
    if (clearing) return;
    setClearing(true);
    setErrorMsg(null);
    exitedRef.current = true;
    if (typingClearTimerRef.current) {
      window.clearTimeout(typingClearTimerRef.current);
      typingClearTimerRef.current = null;
    }
    if (waveHideTimerRef.current) {
      window.clearTimeout(waveHideTimerRef.current);
      waveHideTimerRef.current = null;
    }
    if (waveCooldownIntervalRef.current) {
      window.clearInterval(waveCooldownIntervalRef.current);
      waveCooldownIntervalRef.current = null;
    }
    if (copiedTimerRef.current) {
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = null;
    }
    waveCooldownUntilRef.current = 0;
    setWaveCooldownLeftSec(0);
    setActiveWave(null);
    setPlayTogetherOpen(false);
    setPostcardOpen(false);
    setZoomedPhotoUrl(null);
    setTimerRewardBanner(null);
    setSketchGuessBanner(null);
    amCurrentlyMarkedTypingRef.current = false;
    handlePauseLocalRadio();
    teardownListeners();
    try {
      if (room) {
        await leaveAndClearDirectRoom(room);
      } else {
        forgetRecentDirectRoom(roomId);
      }
      clearKeyHashFromLocation();
      setMessages([]);
      setOptimisticMessages([]);
      playSfx('chime');
      onExitRoom();
    } catch {
      clearKeyHashFromLocation();
      forgetRecentDirectRoom(roomId);
      setMessages([]);
      setOptimisticMessages([]);
      onExitRoom();
    } finally {
      setClearing(false);
    }
  };

  const handleCloseToLounge = () => {
    const curr = roomRef.current;
    if (curr && curr.status === 'active' && !isDirectRoomExpired(curr)) {
      const labelToUse = senderLabel || myPet.petName;
      void heartbeatDirectRoomPresence(curr, {
        visitorId,
        label: labelToUse,
        leaving: true,
      });
      void leaveDirectRoomParticipant(curr, {
        visitorId,
        label: labelToUse,
        countryCode: myCountry.code,
        pet: myPet,
      });
    }
    exitedRef.current = true;
    if (waveHideTimerRef.current) {
      window.clearTimeout(waveHideTimerRef.current);
      waveHideTimerRef.current = null;
    }
    if (waveCooldownIntervalRef.current) {
      window.clearInterval(waveCooldownIntervalRef.current);
      waveCooldownIntervalRef.current = null;
    }
    if (copiedTimerRef.current) {
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = null;
    }
    waveCooldownUntilRef.current = 0;
    setWaveCooldownLeftSec(0);
    setActiveWave(null);
    setPlayTogetherOpen(false);
    setPostcardOpen(false);
    setZoomedPhotoUrl(null);
    setTimerRewardBanner(null);
    setSketchGuessBanner(null);
    clearTypingIndicator();
    handlePauseLocalRadio();
    teardownListeners();
    clearKeyHashFromLocation();
    onExitRoom();
  };

  const expired = room ? isDirectRoomExpired(room) : false;
  const isClosed = Boolean(room && (room.status === 'cleared' || expired));
  const pendingPhotoKb = pendingPhotoDataUrl
    ? Math.max(1, Math.round(pendingPhotoDataUrl.length / 1024))
    : 0;

  const activeRoomStationMeta = useMemo(
    () => LIVE_ROOM_STATIONS.find((s) => s.id === (room?.radioStationId || selectedStationId)),
    [room?.radioStationId, selectedStationId],
  );

  const isHost = Boolean(room && visitorId === room.creatorVisitorId);
  const activeSeats = useMemo<DirectRoomParticipant[]>(() => {
    if (!room || isClosed) return [];
    const PRESENCE_WINDOW_MS = 65000;
    const byId = new Map<string, DirectRoomParticipant>();

    for (const p of participants) {
      if (p.active && p.lastSeenMs > 0 && presenceNowMs - p.lastSeenMs < PRESENCE_WINDOW_MS) {
        byId.set(p.id, p);
      }
    }

    // Ensure local visitor appears seated right away in active room
    if (!byId.has(visitorId) && byId.size < room.maxParticipants) {
      byId.set(visitorId, {
        id: visitorId,
        roomId: room.id,
        label: senderLabel.trim() || myPet.petName || 'You',
        countryCode: myCountry.code,
        countryName: myCountry.name,
        pet: myPet,
        colorIndex: getParticipantColorIndex(visitorId, room.creatorVisitorId),
        joinedAtMs: joinedAtMsRef.current,
        lastSeenMs: presenceNowMs,
        active: true,
        expiresAtMs: room.expiresAtMs,
        updatedAtMs: presenceNowMs,
      });
    }

    // Legacy 1-on-1 fallback if host or guest hasn't written participant doc yet
    if (
      room.creatorVisitorId &&
      !byId.has(room.creatorVisitorId) &&
      room.hostLastSeenMs > 0 &&
      presenceNowMs - room.hostLastSeenMs < PRESENCE_WINDOW_MS &&
      byId.size < room.maxParticipants
    ) {
      byId.set(room.creatorVisitorId, {
        id: room.creatorVisitorId,
        roomId: room.id,
        label: room.creatorLabel || room.creatorPet.petName || 'Host',
        countryCode: room.creatorCountryCode,
        countryName: room.creatorCountryName,
        pet: room.creatorPet,
        colorIndex: 0,
        joinedAtMs: room.createdAtMs,
        lastSeenMs: room.hostLastSeenMs,
        active: true,
        expiresAtMs: room.expiresAtMs,
        updatedAtMs: room.hostLastSeenMs,
      });
    }

    const list = Array.from(byId.values());
    list.sort((a, b) => a.joinedAtMs - b.joinedAtMs);
    return list.slice(0, room.maxParticipants);
  }, [room, isClosed, participants, presenceNowMs, visitorId, senderLabel, myPet, myCountry]);

  const participantColorMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of participants) {
      map.set(p.id, p.colorIndex);
    }
    for (const seat of activeSeats) {
      map.set(seat.id, seat.colorIndex);
    }
    return map;
  }, [participants, activeSeats]);

  const groupTableFullForVisitor = Boolean(
    room &&
      !isClosed &&
      isGroupRoom &&
      !participants.some(
        (p) =>
          p.id === visitorId &&
          p.active &&
          p.lastSeenMs > 0 &&
          presenceNowMs - p.lastSeenMs < 65000,
      ) &&
      participants.filter(
        (p) =>
          p.id !== visitorId &&
          p.active &&
          p.lastSeenMs > 0 &&
          presenceNowMs - p.lastSeenMs < 65000,
      ).length >= room.maxParticipants,
  );

  const partnerAtTable = useMemo(() => {
    if (!room || isClosed) return false;
    const PARTNER_PRESENCE_WINDOW_MS = 55000;
    if (activeSeats.filter((s) => s.id !== visitorId).length > 0) return true;
    if (isHost) {
      return Boolean(
        room.guestVisitorId &&
          room.guestVisitorId !== visitorId &&
          room.guestLastSeenMs > 0 &&
          presenceNowMs - room.guestLastSeenMs < PARTNER_PRESENCE_WINDOW_MS,
      );
    }
    return Boolean(
      room.hostLastSeenMs > 0 && presenceNowMs - room.hostLastSeenMs < PARTNER_PRESENCE_WINDOW_MS,
    );
  }, [room, isClosed, activeSeats, isHost, visitorId, presenceNowMs]);

  const seatedCount = Math.max(partnerAtTable ? 2 : 1, activeSeats.length);

  const myTttMark = isHost ? 'X' : 'O';
  const playTogetherAttention = Boolean(
    room &&
      !isClosed &&
      ((room.sketchGuessMode === 'guess' && room.sketchGuessStatus === 'drawing') ||
        (room.tttHostScore < 2 &&
          room.tttGuestScore < 2 &&
          !room.tttWinner &&
          room.tttBoard.some((c) => c !== '') &&
          room.tttTurn === myTttMark) ||
        (isHost
          ? room.hotTakeGuestChoice !== '' && room.hotTakeHostChoice === ''
          : room.hotTakeHostChoice !== '' && room.hotTakeGuestChoice === '')),
  );

  // Pre-warm target-language alias of active Sketch-Guess prompt for cross-language guesses
  useEffect(() => {
    if (
      !room ||
      isClosed ||
      room.sketchGuessMode !== 'guess' ||
      room.sketchGuessStatus !== 'drawing' ||
      !room.sketchGuessPromptId ||
      targetLang === 'en'
    ) {
      return;
    }
    const cacheKey = `${room.sketchGuessPromptId}|${targetLang}`;
    if (promptTranslatedAliasRef.current.key === cacheKey) return;
    const prompt = getSketchGuessPromptById(room.sketchGuessPromptId);
    let cancelled = false;
    void translateBetweenLanguages(prompt.prompt, {
      sourceLang: 'en',
      targetLang,
    }).then((res) => {
      if (!cancelled && res.translatedText) {
        promptTranslatedAliasRef.current = { key: cacheKey, alias: res.translatedText };
      }
    });
    return () => {
      cancelled = true;
    };
  }, [room, isClosed, targetLang]);

  // Synced Group Study / Chill Timer tick + +20 Sun Drops completion reward
  const groupTimerActive = Boolean(
    room && !isClosed && room.groupTimerMode !== 'off' && room.groupTimerEndsAtMs > 0,
  );
  useEffect(() => {
    if (!groupTimerActive) return;
    setTimerNowMs(Date.now());
    const id = window.setInterval(() => {
      setTimerNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [groupTimerActive, room?.groupTimerSessionId, room?.groupTimerEndsAtMs]);

  const groupTimerSecondsLeft = useMemo(() => {
    if (!groupTimerActive || !room) return 0;
    return Math.max(0, Math.ceil((room.groupTimerEndsAtMs - timerNowMs) / 1000));
  }, [groupTimerActive, room, timerNowMs]);

  useEffect(() => {
    if (
      exitedRef.current ||
      !room ||
      !groupTimerActive ||
      !room.groupTimerSessionId ||
      groupTimerSecondsLeft > 0
    ) {
      return;
    }
    const elapsedPastEnd = timerNowMs - room.groupTimerEndsAtMs;
    if (elapsedPastEnd < 0 || elapsedPastEnd > 120_000) return;

    const claimKey = `sunbeam_room_timer_reward_${room.id}_${room.groupTimerSessionId}`;
    if (claimedTimerSessionsRef.current.has(claimKey)) return;
    try {
      if (typeof window !== 'undefined' && window.localStorage.getItem(claimKey)) {
        claimedTimerSessionsRef.current.add(claimKey);
        return;
      }
      claimedTimerSessionsRef.current.add(claimKey);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(claimKey, '1');
      }
    } catch {
      claimedTimerSessionsRef.current.add(claimKey);
    }

    const reasonLabel =
      room.groupTimerMode === 'focus'
        ? '25m Focus Together completed'
        : '5m Break Together completed';
    onAwardSunDrops?.(20, reasonLabel);
    playSfx('stage_clear');
    triggerPastelConfetti();
    setTimerRewardBanner(`🎉 ${reasonLabel}! +20 Sun Drops awarded to everyone at the table.`);
  }, [room, groupTimerActive, groupTimerSecondsLeft, timerNowMs, onAwardSunDrops]);

  const handleSetGroupTimer = async (mode: GroupTimerMode) => {
    if (!room || isClosed || syncingTimer) return;
    const targetRoomId = room.id;
    setErrorMsg(null);
    setTimerRewardBanner(null);
    setSyncingTimer(true);
    playSfx('hop');
    try {
      await syncDirectRoomGroupTimer(room, {
        mode,
        updatedBy: senderLabel || myPet.petName || 'Friend',
      });
    } catch (err) {
      if (!exitedRef.current && latestRoomIdRef.current === targetRoomId) {
        setErrorMsg(formatFriendlyDirectRoomError(err, 'Could not update the synced Group Timer.'));
      }
    } finally {
      if (!exitedRef.current && latestRoomIdRef.current === targetRoomId) {
        setSyncingTimer(false);
      }
    }
  };

  const partnerTypingActive = Boolean(
    room &&
      room.typingVisitorId &&
      room.typingVisitorId !== visitorId &&
      room.typingUntilMs > typingNowMs,
  );
  const partnerTypingName = room?.typingLabel || (isGroupRoom ? 'Someone' : 'Your partner');

  return (
    <section
      id="direct-cozy-room"
      className="rounded-3xl border border-[#DFD5C6] bg-[#FFFDF9] p-4 sm:p-6 pb-20 sm:pb-20 shadow-xs space-y-4 min-w-0 max-w-full overflow-x-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E4DACE] min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#3A543D] font-semibold mb-1">
            {isGroupRoom ? (
              <Users className="w-3.5 h-3.5 shrink-0 text-[#AC5338]" aria-hidden="true" />
            ) : (
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isGroupRoom
                ? 'Group Hangout Room (Up to 8 Friends)'
                : 'Direct 1-on-1 Cozy Room'}
            </span>
            <span aria-hidden="true">·</span>
            <span>24h Auto-Expire</span>
            <span aria-hidden="true">·</span>
            <span>Zero Sign-Up</span>
            {room && !isClosed && (
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                  partnerAtTable
                    ? 'bg-[#E3ECE4] border-[#C6D8C8] text-[#29422C]'
                    : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#6B5E55]'
                }`}
              >
                <span aria-hidden="true">{partnerAtTable ? '●' : '○'}</span>
                <span>
                  {isGroupRoom
                    ? seatedCount > 1
                      ? `${seatedCount} at table`
                      : '1 at table · Waiting for friends'
                    : partnerAtTable
                      ? '2 at table'
                      : 'Waiting for partner'}
                </span>
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] break-words">
            {room?.creatorLabel
              ? isGroupRoom
                ? `${room.creatorLabel}’s Group Table`
                : `${room.creatorLabel}’s Cozy Table`
              : isGroupRoom
                ? 'Group Hangout Table'
                : 'Private 1-on-1 Table'}
          </h2>
          {room && !isClosed && (
            <p className="text-xs text-[#6B5E55] mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums">
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Messages auto-expire after 24h · {formatHoursLeft(room.expiresAtMs)}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-start sm:justify-end gap-2 w-full lg:w-auto min-w-0">
          <RoomLanguageBar
            enabled={autoTranslateEnabled}
            sourceLang={sourceLang}
            targetLang={targetLang}
            onToggleEnabled={() => setAutoTranslateEnabled((prev) => !prev)}
            onChangeSource={setSourceLang}
            onChangeTarget={setTargetLang}
            onSwap={handleSwapLanguages}
          />

          <button
            type="button"
            onClick={handleCloseToLounge}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>
        </div>
      </div>

      {/* Active Seated Participants Strip (Pets + Country Flags + Color-Coded Badges) */}
      {room && !isClosed && activeSeats.length > 0 && (
        <div
          aria-label="Friends currently seated at this table"
          className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] px-3 py-2.5 flex flex-wrap items-center gap-2 min-w-0"
        >
          <span className="text-[11px] font-semibold text-[#6B5E55] mr-1">
            At table ({seatedCount}/{room.maxParticipants}):
          </span>
          {activeSeats.map((seat) => {
            const seatTheme = getRoomSeatTheme(seat.colorIndex);
            const isSelf = seat.id === visitorId;
            return (
              <div
                key={seat.id}
                className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-xl border text-xs font-semibold min-w-0 max-w-full ${seatTheme.badgeClass}`}
              >
                <div
                  className={`w-7 h-7 rounded-lg border border-black/10 p-0.5 shrink-0 ${seatTheme.avatarBgClass}`}
                >
                  <ProceduralAnimalSvg
                    species={seat.pet.species}
                    primaryColor={seat.pet.primaryColor}
                    secondaryColor={seat.pet.secondaryColor}
                    pattern={seat.pet.pattern}
                    accessory={seat.pet.accessory}
                    mood="happy"
                    stage={growthStage}
                    className="w-full h-full"
                  />
                </div>
                <span className="truncate max-w-[140px]">
                  <CountryLabel code={seat.countryCode} name={seat.label} />
                </span>
                {isSelf && <span className="text-[10px] opacity-80 shrink-0">(You)</span>}
              </div>
            );
          })}
        </div>
      )}

      {groupTableFullForVisitor && room && !isClosed && (
        <div
          role="status"
          className="rounded-xl border border-[#E2B7A9] bg-[#F7E8E2] px-4 py-3 text-xs font-medium text-[#AC5338] flex flex-wrap items-center justify-between gap-2 min-w-0"
        >
          <span>
            This Group Hangout table already has all 8 seats filled. You can still read &amp; chat or start a fresh table!
          </span>
          {onStartFreshRoom && (
            <button
              type="button"
              disabled={creatingFreshRoom}
              onClick={() => onStartFreshRoom('group')}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#3A543D] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
            >
              {creatingFreshRoom ? 'Opening...' : 'Start Fresh Group Room'}
            </button>
          )}
        </div>
      )}

      {/* Action Bar: Copy #chatroom / #grouproom link + Leave & Clear Room */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            disabled={isClosed || !room}
            className="inline-flex flex-wrap items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer max-w-full"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Copy Room Link ({hashTagLabel})</span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#FFFDF9] text-[#29422C] text-[11px] font-bold">
                  Copied!
                </span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Copy Room Link ({hashTagLabel})</span>
              </>
            )}
          </button>

          {room && !isClosed && (
            <button
              type="button"
              onClick={() => setPostcardOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-xs font-semibold text-[#29422C] cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
              <span>Save Hangout Postcard</span>
            </button>
          )}

          {room && !isClosed && (
            <a
              href={inviteTweetHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
              <span>Share on X</span>
            </a>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleLeaveAndClear()}
          disabled={clearing}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#E2B7A9] bg-[#F7E8E2] hover:bg-[#F0D7CE] disabled:opacity-60 text-xs font-semibold text-[#AC5338] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{clearing ? 'Deleting Room...' : 'Leave & Clear Room'}</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="status"
          className="rounded-xl border border-[#E2B7A9] bg-[#F7E8E2] px-4 py-3 text-xs font-medium text-[#AC5338] flex flex-wrap items-center justify-between gap-2 min-w-0"
        >
          <span className="break-words min-w-0 flex-1">{errorMsg}</span>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!room && !loading && (
              <button
                type="button"
                onClick={loadRoomOnce}
                className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#AC5338] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Retry</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss notice"
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#E2B7A9] bg-[#FFFDF9] text-[11px] font-semibold text-[#AC5338] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-6 text-center text-sm text-[#6B5E55]">
          Opening your {isGroupRoom ? 'Group Hangout' : '1-on-1 Cozy'} Room...
        </div>
      )}

      {!loading && !room && (
        <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-5 sm:p-6 text-center space-y-3">
          <p className="font-display text-xl font-semibold text-[#2D2622]">
            This {isGroupRoom ? 'Group Hangout' : '1-on-1'} room link isn’t active
          </p>
          <p className="text-xs sm:text-sm text-[#5C5047] max-w-md mx-auto">
            It may have expired after 24 hours, been deleted &amp; cleared by its host, or have an incomplete{' '}
            <code className="font-mono text-[11px]">{isGroupRoom ? '#grouproom=' : '#chatroom='}</code> code.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {onStartFreshRoom && (
              <button
                type="button"
                disabled={creatingFreshRoom}
                onClick={() => onStartFreshRoom(resolvedRoomMode)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {creatingFreshRoom
                    ? 'Opening...'
                    : isGroupRoom
                      ? 'Start Fresh Group Hangout'
                      : 'Start Fresh 1-on-1 Room'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCloseToLounge}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-xs font-semibold text-[#2D2622] cursor-pointer"
            >
              <span>Return to Lounge</span>
            </button>
          </div>
        </div>
      )}

      {!loading && isClosed && (
        <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-5 sm:p-6 text-center space-y-3">
          <p className="font-display text-xl font-semibold text-[#2D2622]">
            {expired
              ? 'This 24-hour Cozy Room has expired'
              : `This ${isGroupRoom ? 'Group Hangout' : '1-on-1'} Room was cleared & closed`}
          </p>
          <p className="text-xs sm:text-sm text-[#5C5047] max-w-md mx-auto">
            All notes, snapshots, doodles, and link previews inside this session are hidden and cleared cleanly.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {onStartFreshRoom && (
              <button
                type="button"
                disabled={creatingFreshRoom}
                onClick={() => onStartFreshRoom(resolvedRoomMode)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {creatingFreshRoom
                    ? 'Opening...'
                    : isGroupRoom
                      ? 'Start Fresh Group Hangout'
                      : 'Start Fresh 1-on-1 Room'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCloseToLounge}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-xs font-semibold text-[#2D2622] cursor-pointer"
            >
              <span>Return to Lounge</span>
            </button>
          </div>
        </div>
      )}

      {!loading && room && !isClosed && (
        <div className="space-y-4 min-w-0 max-w-full">
          {/* Listen Together Radio Sync Bar */}
          <div className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-3.5 sm:p-4 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#2D2622] flex flex-wrap items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-[#AC5338] shrink-0" aria-hidden="true" />
                  <span>Listen Together 📻</span>
                  {room.radioPlaying && activeRoomStationMeta ? (
                    <span className="text-[#3A543D] font-semibold">
                      · {room.radioUpdatedBy ? `${room.radioUpdatedBy} picked ` : ''}
                      {activeRoomStationMeta.emoji} {activeRoomStationMeta.label}
                    </span>
                  ) : (
                    <span className="text-[#6B5E55] font-normal">· Pick a shared room station</span>
                  )}
                </p>
                {room.radioPlaying && !listenOptedIn && (
                  <p className="text-[11px] text-[#5C5047] mt-0.5">
                    Audio stays muted for you until you click Tune In — your local mute/volume stays in control.
                  </p>
                )}
                {listenOptedIn && localRadioActive && (
                  <p className="text-[11px] text-[#3A543D] mt-0.5">
                    {localRadioMuted
                      ? 'Synced (local audio is muted — unmute below to hear)'
                      : localRadioStatus === 'loading'
                        ? 'Tuning shared station...'
                        : localRadioStatus === 'synth'
                          ? 'Playing warm built-in genre synth'
                          : 'Listening live together'}
                  </p>
                )}
              </div>

              {/* Local Mute + Volume Control + Play Together Toggle */}
              <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleToggleLocalRadioMute}
                  aria-pressed={localRadioMuted}
                  aria-label={localRadioMuted ? 'Unmute local radio' : 'Mute local radio'}
                  title={localRadioMuted ? 'Unmute local radio' : 'Mute local radio'}
                  className={`inline-flex items-center justify-center min-h-[38px] min-w-[38px] px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    localRadioMuted
                      ? 'bg-[#F7E8E2] border-[#E2B7A9] text-[#AC5338]'
                      : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#3A543D]'
                  }`}
                >
                  {localRadioMuted ? (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={localRadioVolume}
                  onChange={(e) => handleLocalRadioVolumeChange(Number(e.target.value))}
                  aria-label="Local radio volume"
                  className="w-20 sm:w-24 accent-[#3A543D] cursor-pointer"
                />

                <button
                  type="button"
                  aria-expanded={playTogetherOpen}
                  onClick={() => setPlayTogetherOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    playTogetherOpen
                      ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                      : 'bg-[#FFFDF9] border-[#C6D8C8] text-[#29422C] hover:bg-[#E3ECE4]'
                  }`}
                >
                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Play Together 🎮</span>
                  {playTogetherAttention && !playTogetherOpen && (
                    <span
                      className="w-2 h-2 rounded-full bg-[#AC5338] animate-pulse"
                      aria-label="Turn waiting"
                    />
                  )}
                </button>
              </div>
            </div>

            {/* 5 Shared Station Buttons + Play Together / Tune In Action */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {LIVE_ROOM_STATIONS.map((station) => {
                  const isSelected = selectedStationId === station.id;
                  const isSyncedPlaying = room.radioPlaying && room.radioStationId === station.id;
                  return (
                    <button
                      key={station.id}
                      type="button"
                      disabled={syncingRadio}
                      onClick={() => void handleSelectStation(station.id)}
                      className={`inline-flex items-center gap-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isSyncedPlaying
                          ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                          : isSelected
                            ? 'bg-[#E3ECE4] border-[#3A543D] text-[#29422C]'
                            : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      <span aria-hidden="true">{station.emoji}</span>
                      <span>{station.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                {room.radioPlaying && !listenOptedIn ? (
                  <button
                    type="button"
                    onClick={handleTuneInPartnerRadio}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap w-full sm:w-auto"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tune In</span>
                  </button>
                ) : listenOptedIn && localRadioActive ? (
                  <>
                    <button
                      type="button"
                      onClick={handlePauseLocalRadio}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                    >
                      <Pause className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                      <span>Mute/Pause Mine</span>
                    </button>
                    {room.radioPlaying && (
                      <button
                        type="button"
                        disabled={syncingRadio}
                        onClick={() => void handleStopSharedRadio()}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E2B7A9] bg-[#F7E8E2] hover:bg-[#F0D7CE] text-xs font-semibold text-[#AC5338] cursor-pointer whitespace-nowrap"
                      >
                        <Square className="w-3 h-3" aria-hidden="true" />
                        <span>Stop Room Radio</span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={syncingRadio}
                    onClick={() => void handlePlayTogether()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap w-full sm:w-auto"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{syncingRadio ? 'Syncing...' : 'Play Together'}</span>
                  </button>
                )}
              </div>
            </div>
            {/* Synced Group Study / Chill Together Pomodoro Clock + Play Together */}
            <div className="pt-2.5 border-t border-[#E4DACE] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D2622] mr-1">
                  <Timer className="w-3.5 h-3.5 text-[#3A543D] shrink-0" aria-hidden="true" />
                  <span>Group Timer:</span>
                </span>

                {(
                  [
                    { mode: 'focus' as const, label: '25m Focus' },
                    { mode: 'break' as const, label: '5m Break' },
                    { mode: 'off' as const, label: 'Off' },
                  ] as const
                ).map((item) => {
                  const active = room.groupTimerMode === item.mode;
                  return (
                    <button
                      key={item.mode}
                      type="button"
                      disabled={syncingTimer}
                      aria-pressed={active}
                      onClick={() => void handleSetGroupTimer(item.mode)}
                      className={`inline-flex items-center min-h-[38px] px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? item.mode === 'off'
                            ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                            : item.mode === 'break'
                              ? 'bg-[#AC5338] border-[#AC5338] text-[#FFFDF9]'
                              : 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                          : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs min-w-0 max-w-full">
                {groupTimerActive ? (
                  <span
                    aria-live="polite"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold tabular-nums min-w-0 max-w-full ${
                      groupTimerSecondsLeft === 0
                        ? 'bg-[#E3ECE4] border-[#3A543D] text-[#29422C]'
                        : room.groupTimerMode === 'break'
                          ? 'bg-[#F7E8E2] border-[#E2B7A9] text-[#8F3F28]'
                          : 'bg-[#FFFDF9] border-[#C6D8C8] text-[#29422C]'
                    }`}
                  >
                    <span className="shrink-0">
                      {room.groupTimerMode === 'focus' ? 'Study' : 'Chill'}:{' '}
                      {formatMmSs(groupTimerSecondsLeft)}
                    </span>
                    {room.groupTimerUpdatedBy && (
                      <span className="font-normal text-[11px] opacity-85 truncate max-w-[140px]">
                        · {room.groupTimerUpdatedBy}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#6B5E55]">
                    Finish 25m or 5m together for +20 Sun Drops
                  </span>
                )}
              </div>
            </div>
          </div>

          {(timerRewardBanner || sketchGuessBanner) && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] px-3.5 py-2.5 text-xs font-semibold text-[#29422C] flex flex-wrap items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                <span>{sketchGuessBanner || timerRewardBanner}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setTimerRewardBanner(null);
                  setSketchGuessBanner(null);
                }}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#C6D8C8] text-[11px] text-[#29422C] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {playTogetherOpen && (
            <DirectRoomPlayPanel
              room={room}
              visitorId={visitorId}
              myDisplayLabel={senderLabel || myPet.petName}
              activeSeats={activeSeats}
              onFocusChatInput={() => {
                messageInputRef.current?.focus();
                messageInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              onError={setErrorMsg}
            />
          )}

          {/* Message Stream + Strolling Pet Wave Stage */}
          <div className="relative rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] min-w-0 max-w-full overflow-hidden">
            <div
              ref={feedScrollRef}
              onScroll={handleFeedScroll}
              aria-live="polite"
              className="p-3 sm:p-4 space-y-3 max-h-[440px] overflow-y-auto min-w-0 max-w-full"
            >
              {displayMessages.length === 0 ? (
                <div className="py-8 px-3 text-center space-y-2">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-1.5">
                    <ProceduralAnimalSvg
                      species={room.creatorPet.species}
                      primaryColor={room.creatorPet.primaryColor}
                      secondaryColor={room.creatorPet.secondaryColor}
                      pattern={room.creatorPet.pattern}
                      accessory={room.creatorPet.accessory}
                      mood="happy"
                      stage={growthStage}
                      className="w-full h-full"
                    />
                  </div>
                  <p className="font-display text-lg font-semibold text-[#2D2622]">
                    {isGroupRoom ? 'Your group table is ready' : 'Your private table is ready'}
                  </p>
                  <p className="text-xs text-[#6B5E55] max-w-md mx-auto">
                    Copy the{' '}
                    <code className="font-mono text-[11px]">
                      {isGroupRoom ? '#grouproom=' : '#chatroom='}
                    </code>{' '}
                    link above for {isGroupRoom ? 'up to 8 friends' : 'a friend or partner'}. Write in
                    any language, play a shared station together, sketch in Play Together, send a Pet Wave,
                    share a compressed snapshot (&le;100 KB), or drop an https:// link.
                  </p>
                </div>
              ) : (
                displayMessages.map((msg) => {
                  const isMine = msg.senderVisitorId === visitorId;
                  const expiryHours = Math.max(
                    1,
                    Math.ceil(Math.max(0, msg.expiresAtMs - Date.now()) / (60 * 60 * 1000)),
                  );
                  const isSending = msg.deliveryState === 'sending';
                  const isFailed = msg.deliveryState === 'failed';
                  const activeKeys = myReactionsMap[`${room.id}:${msg.id}`] ?? [];
                  const optimisticDeltaForMsg = optimisticReactionDeltas[msg.id] ?? {};
                  const seatColorIdx =
                    participantColorMap.get(msg.senderVisitorId) ??
                    getParticipantColorIndex(msg.senderVisitorId, room.creatorVisitorId);
                  const seatTheme = getRoomSeatTheme(seatColorIdx);

                  return (
                    <article
                      key={msg.id}
                      className={`rounded-2xl border p-3.5 space-y-2.5 min-w-0 max-w-full overflow-hidden ${
                        isFailed
                          ? 'border-[#E2B7A9] bg-[#FFF8F6]'
                          : `${seatTheme.borderClass} ${seatTheme.bgClass}`
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl border border-black/10 p-0.5 shrink-0 ${seatTheme.avatarBgClass}`}
                          >
                            <ProceduralAnimalSvg
                              species={msg.senderPet.species}
                              primaryColor={msg.senderPet.primaryColor}
                              secondaryColor={msg.senderPet.secondaryColor}
                              pattern={msg.senderPet.pattern}
                              accessory={msg.senderPet.accessory}
                              mood="happy"
                              stage={growthStage}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#2D2622] truncate flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-semibold truncate max-w-[200px] ${seatTheme.badgeClass}`}
                              >
                                <CountryLabel code={msg.senderCountryCode} name={msg.senderLabel} />
                              </span>
                              {isMine && (
                                <span className="text-[11px] font-medium text-[#3A543D] shrink-0">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[#6B5E55] truncate tabular-nums mt-0.5">
                              {formatClockTime(msg.createdAtMs)} ·{' '}
                              {isSending
                                ? 'Sending...'
                                : isFailed
                                  ? 'Not delivered yet'
                                  : `expires in ~${Math.min(Math.round(DIRECT_ROOM_TTL_MS / 3600000), expiryHours)}h`}
                            </p>
                          </div>
                        </div>
                        {isFailed && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleRetryOptimisticMessage(msg as OptimisticDirectMessage)
                              }
                              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#AC5338] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
                            >
                              Retry
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDismissOptimisticMessage(msg.id)}
                              aria-label="Remove unsent message"
                              className="min-h-[34px] px-2 py-1 rounded-lg border border-[#E2B7A9] bg-[#FFFDF9] text-[#AC5338] text-[11px] font-semibold cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>

                      {msg.text && (
                        <div className="text-sm text-[#2D2622] leading-relaxed break-words min-w-0 max-w-full">
                          <TranslatableNote
                            text={msg.text}
                            enabled={autoTranslateEnabled}
                            translations={translationMap}
                          />
                        </div>
                      )}

                      {msg.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setZoomedPhotoUrl(msg.photoDataUrl)}
                          className="group block rounded-xl overflow-hidden border border-[#DFD5C6] bg-[#FAF7F2] max-w-full sm:max-w-xs cursor-pointer text-left"
                          aria-label="Enlarge shared photo snapshot"
                        >
                          <img
                            src={msg.photoDataUrl}
                            alt={`Snapshot shared by ${msg.senderLabel}`}
                            referrerPolicy="no-referrer"
                            onLoad={() => {
                              if (isNearBottomRef.current) {
                                scrollFeedToBottom('smooth');
                              }
                            }}
                            className="max-h-60 w-full max-w-full sm:w-auto object-cover block"
                          />
                          <span className="block px-2.5 py-1 text-[11px] font-medium text-[#5C5047] bg-[#FAF7F2] border-t border-[#E4DACE] group-hover:text-[#3A543D]">
                            Tap thumbnail to preview full size
                          </span>
                        </button>
                      )}

                      {msg.linkUrl && (
                        <a
                          href={msg.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-start justify-between gap-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:border-[#3A543D] px-3 py-2.5 transition-colors min-w-0 max-w-full overflow-hidden"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-[#3A543D] truncate">
                              {msg.linkDomain || 'HTTPS Link'}
                            </p>
                            <p className="text-xs sm:text-sm font-semibold text-[#2D2622] break-words">
                              {msg.linkTitle || msg.linkUrl}
                            </p>
                            <p className="text-[11px] text-[#6B5E55] break-all line-clamp-2 sm:truncate">
                              {msg.linkUrl}
                            </p>
                          </div>
                          <ExternalLink
                            className="w-4 h-4 text-[#3A543D] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        </a>
                      )}

                      {/* Quick Reaction Chips */}
                      {!isSending && !isFailed && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#F2ECE1]">
                          {DIRECT_MESSAGE_REACTION_OPTIONS.map((opt) => {
                            const isActive = activeKeys.includes(opt.key);
                            const baseCount = msg.reactions?.[opt.key] ?? 0;
                            const count = Math.max(
                              0,
                              baseCount + (optimisticDeltaForMsg[opt.key] ?? 0),
                            );
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() => void handleToggleReaction(msg, opt.key)}
                                className={`inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                  isActive
                                    ? 'bg-[#E3ECE4] border-[#3A543D] text-[#29422C]'
                                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#5C5047] hover:bg-[#F2ECE1]'
                                }`}
                              >
                                <span aria-hidden="true">{opt.emoji}</span>
                                <span>{opt.label}</span>
                                {count > 0 && (
                                  <span className="font-semibold tabular-nums ml-0.5">{count}</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>

            {/* Jump to Latest Pill when user scrolled up reading history */}
            {unreadBelowCount > 0 && (
              <div className="absolute bottom-3 right-3 z-20">
                <button
                  type="button"
                  onClick={() => scrollFeedToBottom('smooth')}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold shadow-md cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {unreadBelowCount === 1 ? 'New message' : `${unreadBelowCount} new messages`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Dedicated Non-Blocking Strolling Pet Wave Runway right above the chat composer */}
          {activeWave && (
            <div
              key={activeWave.waveId}
              aria-live="polite"
              className="pointer-events-none relative w-full overflow-hidden rounded-2xl border border-[#C6D8C8] bg-[#E3ECE4]/70 px-2.5 py-1.5 min-h-[64px] flex items-center"
            >
              <div className="animate-room-pet-stroll inline-flex items-center gap-2 rounded-2xl border border-[#C6D8C8] bg-[#FFFDF9]/95 shadow-xs px-3 py-1.5">
                <div className="animate-pet-wave w-10 h-10 shrink-0">
                  <ProceduralAnimalSvg
                    species={activeWave.pet.species}
                    primaryColor={activeWave.pet.primaryColor}
                    secondaryColor={activeWave.pet.secondaryColor}
                    pattern={activeWave.pet.pattern}
                    accessory={activeWave.pet.accessory}
                    mood="happy"
                    stage={growthStage}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#2D2622] whitespace-nowrap">
                    {activeWave.pet.petName} waves hi! 🐾
                  </p>
                  <p className="text-[11px] text-[#3A543D] whitespace-nowrap">
                    from {activeWave.isMine ? 'you' : activeWave.senderLabel}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Typing Indicator & Translation Notice */}
          <div className="min-h-[20px] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5E55]">
            <div aria-live="polite">
              {partnerTypingActive && (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#3A543D]">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#3A543D] animate-pulse" aria-hidden="true" />
                  <span>{partnerTypingName} is writing...</span>
                </span>
              )}
            </div>
            <div>
              {autoTranslateEnabled && translating && (
                <span className="text-[11px]">
                  Translating notes to {getTranslationLangName(targetLang)}...
                </span>
              )}
              {hasTranslationFallback && !translating && (
                <span className="text-[11px]">
                  Translation unavailable — showing original.
                </span>
              )}
            </div>
          </div>

          {/* Composer */}
          <form onSubmit={handleSendMessage} className="space-y-3 min-w-0 max-w-full">
            <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-2 min-w-0">
              <input
                type="text"
                maxLength={24}
                value={senderLabel}
                onChange={(e) => {
                  setSenderLabel(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Your name"
                aria-label="Your display name in 1-on-1 room"
                className="min-h-[44px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3 py-2 text-xs sm:text-sm text-[#2D2622] min-w-0"
              />
              <input
                ref={messageInputRef}
                type="text"
                maxLength={MAX_DIRECT_ROOM_TEXT_CHARS}
                value={draftText}
                onChange={(e) => {
                  const next = e.target.value;
                  setDraftText(next);
                  scheduleTypingHeartbeat(next);
                  if (errorMsg) setErrorMsg(null);
                }}
                onBlur={() => clearTypingIndicator()}
                placeholder={
                  room.sketchGuessMode === 'guess' &&
                  room.sketchGuessStatus === 'drawing' &&
                  room.sketchGuessDrawerId !== visitorId
                    ? 'Type your Sketch-Guess answer or a warm note...'
                    : 'Write a note in any language or paste an https:// link...'
                }
                aria-label="Message note for cozy room"
                className="min-h-[44px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2 text-xs sm:text-sm text-[#2D2622] min-w-0"
              />
            </div>

            {showLinkInput && (
              <div className="flex flex-col sm:flex-row gap-2 min-w-0">
                <input
                  type="url"
                  maxLength={260}
                  value={draftLinkUrl}
                  onChange={(e) => {
                    setDraftLinkUrl(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="https://example.com (safe HTTPS link preview card)"
                  aria-label="Optional HTTPS web link"
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2 text-xs sm:text-sm text-[#2D2622]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setDraftLinkUrl('');
                    setShowLinkInput(false);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] text-xs font-semibold text-[#5C5047] cursor-pointer"
                >
                  Remove Link
                </button>
              </div>
            )}

            {compressingPhoto && (
              <div
                role="status"
                className="rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-3.5 py-2.5 text-xs font-medium text-[#3A543D]"
              >
                Compressing photo snapshot under 100 KB and stripping EXIF metadata...
              </div>
            )}

            {pendingPhotoDataUrl && (
              <div className="rounded-xl border border-[#C6D8C8] bg-[#FAF7F2] p-3 flex items-center justify-between gap-3 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={pendingPhotoDataUrl}
                    alt="Compressed snapshot ready to send"
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-lg object-cover border border-[#DFD5C6] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#2D2622] truncate">
                      Snapshot ready ({pendingPhotoKb} KB JPEG)
                    </p>
                    <p className="text-[11px] text-[#6B5E55]">
                      Compressed under 100 KB · EXIF metadata stripped
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingPhotoDataUrl('')}
                  aria-label="Remove attached photo snapshot"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] text-[#5C5047] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handlePickPhoto(e)}
              className="hidden"
            />

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <button
                  type="button"
                  disabled={waveCooldownLeftSec > 0}
                  onClick={() => void handleSendPetWave()}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] disabled:opacity-60 text-xs font-semibold text-[#29422C] cursor-pointer whitespace-nowrap"
                >
                  <PawPrint className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                  <span>
                    {waveCooldownLeftSec > 0
                      ? `Waved (${waveCooldownLeftSec}s)`
                      : 'Send Pet Wave 🐾'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={compressingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-60 text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                >
                  <Camera className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                  <span>{compressingPhoto ? 'Compressing...' : 'Photo Snapshot (<=100KB)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLinkInput((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                >
                  <Link2 className="w-4 h-4 text-[#AC5338] shrink-0" aria-hidden="true" />
                  <span>{showLinkInput ? 'Hide Link Box' : 'Attach Link'}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={
                  compressingPhoto ||
                  (!draftText.trim() && !draftLinkUrl.trim() && !pendingPhotoDataUrl)
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Send to Room</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Group Hangout Postcard PNG & X Share Modal */}
      {room && !isClosed && (
        <HangoutPostcardModal
          open={postcardOpen}
          onClose={() => setPostcardOpen(false)}
          room={room}
          seats={activeSeats}
          messages={displayMessages}
          growthStage={growthStage}
          shareUrl={shareUrl}
          translatedHighlight={(() => {
            if (!autoTranslateEnabled) return undefined;
            const latest = [...displayMessages].reverse().find((m) => m.text.trim().length > 0);
            if (!latest) return undefined;
            return translationMap[latest.text]?.translatedText;
          })()}
        />
      )}

      {/* Zoomed Photo Lightbox */}
      {zoomedPhotoUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedPhotoUrl(null)}
        >
          <div
            className="relative max-w-xl w-full rounded-2xl bg-[#FFFDF9] p-3 border border-[#DFD5C6]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedPhotoUrl(null)}
              aria-label="Close photo preview"
              className="absolute top-3 right-3 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[#FAF7F2] border border-[#DFD5C6] text-[#2D2622] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            <img
              src={zoomedPhotoUrl}
              alt="Enlarged room snapshot"
              referrerPolicy="no-referrer"
              className="w-full max-h-[75vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </section>
  );
}
