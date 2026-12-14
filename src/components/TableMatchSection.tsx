import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Globe2,
  Loader2,
  RotateCcw,
  SkipForward,
  Sparkles,
  Stamp,
  Users,
  X,
} from 'lucide-react';
import { buildSunbeamShareUrl } from '../data/content';
import {
  MIND_MELD_PROMPTS,
  TABLE_MATCH_COUNTRIES,
  TableMatchCountry,
  WORLDWIDE_COUNTRY,
  WOULD_YOU_RATHER_PROMPTS,
  findTableMatchCountry,
  pickRandomMeldPrompt,
  pickRandomWyrPrompt,
} from '../data/tableMatchData';
import { PetGrowthStage, SanctuaryStudioState } from '../services/sunbeamStore';
import {
  TableMatchPrompt,
  TableMatchRole,
  TableMatchRoom,
  evaluateTicTacToeWinner,
  fetchAsyncTablePrompt,
  findOrCreateTableMatch,
  getOrCreateVisitorSessionId,
  pickAsyncBoardReply,
  playLiveTicTacToeMove,
  publishAsyncTablePrompt,
  reportAsyncTablePrompt,
  skipOrLeaveTableRoom,
  subscribeTableMatchRoom,
  submitRound1Answer,
  submitRound2Answer,
  submitRound3Line,
} from '../services/tableMatchService';
import { triggerPastelConfetti } from '../utils/confetti';
import {
  COUNTRY_CHANGED_EVENT,
  CountryPassportData,
  PASSPORT_UPDATED_EVENT,
  readCountryPassport,
  recordCountryPassportCompletion,
  renderCountryPassportCanvas,
  savePassportHomeCountry,
} from '../utils/countryPassport';
import { assertCleanTableText } from '../utils/moderation';
import { playSfx } from '../utils/sfx';
import {
  buildTwitterIntentUrl,
  copyCanvasPngToClipboard,
  downloadCanvasAsPng,
  releaseCanvasMemory,
  revokeAllTrackedBlobUrls,
} from '../utils/studyAndLyricCards';
import { CountryFlagIcon, CountryLabel } from './CountryFlagIcon';
import { ProceduralAnimalSvg } from './ProceduralAnimals';

interface TableMatchSectionProps {
  studio: SanctuaryStudioState;
  growthStage: PetGrowthStage;
  embedded?: boolean;
  hidePassportStrip?: boolean;
  onActivePhaseChange?: (isActive: boolean) => void;
  onRoundFinished?: (partnerCountryName: string | null) => void;
}

type MatchPhase =
  | 'idle'
  | 'searching'
  | 'playing_live'
  | 'playing_async'
  | 'playing_solo_seed';

type RoundStep = 1 | 2 | 3 | 4; // 4 = Completed summary

const SEARCH_TIMEOUT_SEC = 10;

export function TableMatchSection({
  studio,
  growthStage,
  embedded = false,
  hidePassportStrip = false,
  onActivePhaseChange,
  onRoundFinished,
}: TableMatchSectionProps) {
  const visitorId = useMemo(() => getOrCreateVisitorSessionId(), []);
  const initialCountry = useMemo(() => {
    const saved = readCountryPassport();
    if (saved.homeCountryCode) {
      return findTableMatchCountry(saved.homeCountryCode);
    }
    return WORLDWIDE_COUNTRY;
  }, []);

  const [myCountry, setMyCountry] = useState<TableMatchCountry>(initialCountry);
  const [passport, setPassport] = useState<CountryPassportData>(() =>
    readCountryPassport(initialCountry.code),
  );

  useEffect(() => {
    const onCountryChanged = (ev: Event) => {
      const code = (ev as CustomEvent<string>).detail;
      if (typeof code === 'string') {
        const next = findTableMatchCountry(code);
        setMyCountry(next);
        setPassport(readCountryPassport(next.code));
      }
    };
    window.addEventListener(COUNTRY_CHANGED_EVENT, onCountryChanged);
    return () => window.removeEventListener(COUNTRY_CHANGED_EVENT, onCountryChanged);
  }, []);

  // Active match state (ephemeral — zero chat archive)
  const [phase, setPhase] = useState<MatchPhase>('idle');
  const [roundStep, setRoundStep] = useState<RoundStep>(1);
  const [searchSecondsLeft, setSearchSecondsLeft] = useState<number>(SEARCH_TIMEOUT_SEC);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Live Firestore room state
  const [liveRoom, setLiveRoom] = useState<TableMatchRoom | null>(null);
  const [liveRole, setLiveRole] = useState<TableMatchRole>('host');

  // Async fallback state
  const [asyncPrompt, setAsyncPrompt] = useState<TableMatchPrompt | null>(null);
  const [localWyrId, setLocalWyrId] = useState<string>(WOULD_YOU_RATHER_PROMPTS[0].id);
  const [localMeldId, setLocalMeldId] = useState<string>(MIND_MELD_PROMPTS[0].id);

  // Round inputs & local async round answers
  const [r1Choice, setR1Choice] = useState<'' | 'a' | 'b'>('');
  const [r1LineInput, setR1LineInput] = useState('');
  const [r1LocalLineSaved, setR1LocalLineSaved] = useState('');
  const [r2WordInput, setR2WordInput] = useState('');
  const [r2WordSaved, setR2WordSaved] = useState('');
  const [r2LineInput, setR2LineInput] = useState('');
  const [r2LocalLineSaved, setR2LocalLineSaved] = useState('');
  const [r3Board, setR3Board] = useState<string[]>(['', '', '', '', '', '', '', '', '']);
  const [r3Winner, setR3Winner] = useState<'' | 'X' | 'O' | 'draw'>('');
  const [r3OpeningCell, setR3OpeningCell] = useState<number>(4);
  const [r3LineInput, setR3LineInput] = useState('');
  const [r3LocalLineSaved, setR3LocalLineSaved] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Country Passport PNG Modal
  const [passportModalOpen, setPassportModalOpen] = useState(false);
  const [passportImgState, setPassportImgState] = useState<'idle' | 'copied' | 'unsupported'>('idle');
  const [passportTextCopied, setPassportTextCopied] = useState(false);
  const passportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const passportCopyTimerRef = useRef<number | null>(null);
  const passportTextTimerRef = useRef<number | null>(null);

  // Timers & guards for clean teardown
  const unsubRoomRef = useRef<(() => void) | null>(null);
  const searchIntervalRef = useRef<number | null>(null);
  const asyncAiTimeoutRef = useRef<number | null>(null);
  const activeWaitingRoomIdRef = useRef<string | null>(null);
  const completionRecordedRef = useRef<boolean>(false);
  const promptPublishedRef = useRef<boolean>(false);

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

  const clearMatchTimersAndListeners = useCallback(() => {
    if (unsubRoomRef.current) {
      unsubRoomRef.current();
      unsubRoomRef.current = null;
    }
    if (searchIntervalRef.current !== null) {
      window.clearInterval(searchIntervalRef.current);
      searchIntervalRef.current = null;
    }
    if (asyncAiTimeoutRef.current !== null) {
      window.clearTimeout(asyncAiTimeoutRef.current);
      asyncAiTimeoutRef.current = null;
    }
  }, []);

  const resetRoundInputs = useCallback(() => {
    setRoundStep(1);
    setFormError(null);
    setR1Choice('');
    setR1LineInput('');
    setR1LocalLineSaved('');
    setR2WordInput('');
    setR2WordSaved('');
    setR2LineInput('');
    setR2LocalLineSaved('');
    setR3Board(['', '', '', '', '', '', '', '', '']);
    setR3Winner('');
    setR3OpeningCell(4);
    setR3LineInput('');
    setR3LocalLineSaved('');
    completionRecordedRef.current = false;
    promptPublishedRef.current = false;
  }, []);

  useEffect(() => {
    onActivePhaseChange?.(phase !== 'idle');
  }, [phase, onActivePhaseChange]);

  // Unmount cleanup (tears down Firestore listener, countdowns, waiting room, timers)
  useEffect(() => {
    return () => {
      clearMatchTimersAndListeners();
      if (passportCopyTimerRef.current !== null) {
        window.clearTimeout(passportCopyTimerRef.current);
        passportCopyTimerRef.current = null;
      }
      if (passportTextTimerRef.current !== null) {
        window.clearTimeout(passportTextTimerRef.current);
        passportTextTimerRef.current = null;
      }
      revokeAllTrackedBlobUrls();
      if (activeWaitingRoomIdRef.current) {
        const roomToClean = activeWaitingRoomIdRef.current;
        activeWaitingRoomIdRef.current = null;
        void skipOrLeaveTableRoom(roomToClean);
      }
    };
  }, [clearMatchTimersAndListeners]);

  // Render PNG passport card whenever modal opens & release backing memory on close/unmount
  useEffect(() => {
    if (!passportModalOpen || !passportCanvasRef.current) {
      revokeAllTrackedBlobUrls();
      return undefined;
    }
    const canvas = passportCanvasRef.current;
    setPassportImgState('idle');
    renderCountryPassportCanvas(canvas, {
      passport,
      petName: myPet.petName,
      species: myPet.species,
      primaryColor: myPet.primaryColor,
      secondaryColor: myPet.secondaryColor,
      pattern: myPet.pattern,
      accessory: myPet.accessory,
      growthStage,
    });
    return () => {
      releaseCanvasMemory(canvas);
      revokeAllTrackedBlobUrls();
    };
  }, [passportModalOpen, passport, myPet, growthStage]);

  const handleSelectCountry = (code: string) => {
    const nextCountry = findTableMatchCountry(code);
    setMyCountry(nextCountry);
    const updatedPassport = savePassportHomeCountry(nextCountry.code);
    setPassport(updatedPassport);
  };

  const enterAsyncFallback = useCallback(async () => {
    clearMatchTimersAndListeners();
    if (activeWaitingRoomIdRef.current) {
      const waitId = activeWaitingRoomIdRef.current;
      activeWaitingRoomIdRef.current = null;
      await skipOrLeaveTableRoom(waitId);
    }

    const stored = await fetchAsyncTablePrompt(visitorId, myCountry.code);
    resetRoundInputs();
    setLiveRoom(null);

    if (stored) {
      setAsyncPrompt(stored);
      setLocalWyrId(stored.wyrPromptId);
      setLocalMeldId(stored.meldPromptId);
      const startBoard = ['', '', '', '', '', '', '', '', ''];
      const openingIdx = Math.max(0, Math.min(8, stored.tttOpeningCell ?? 4));
      startBoard[openingIdx] = 'X';
      setR3Board(startBoard);
      setPhase('playing_async');
      setStatusMessage(null);
    } else {
      const wyr = pickRandomWyrPrompt();
      const meld = pickRandomMeldPrompt();
      setAsyncPrompt(null);
      setLocalWyrId(wyr.id);
      setLocalMeldId(meld.id);
      setPhase('playing_solo_seed');
      setStatusMessage(null);
    }
  }, [clearMatchTimersAndListeners, visitorId, myCountry.code, resetRoundInputs]);

  const handleFindTable = async () => {
    clearMatchTimersAndListeners();
    if (activeWaitingRoomIdRef.current) {
      const stale = activeWaitingRoomIdRef.current;
      activeWaitingRoomIdRef.current = null;
      await skipOrLeaveTableRoom(stale);
    }

    resetRoundInputs();
    setStatusMessage(null);
    setAsyncPrompt(null);
    setLiveRoom(null);
    setSearchSecondsLeft(SEARCH_TIMEOUT_SEC);
    setPhase('searching');

    const wyr = pickRandomWyrPrompt();
    const meld = pickRandomMeldPrompt();
    setLocalWyrId(wyr.id);
    setLocalMeldId(meld.id);

    try {
      const { room, role } = await findOrCreateTableMatch({
        visitorId,
        country: myCountry,
        pet: myPet,
        wyrPromptId: wyr.id,
        meldPromptId: meld.id,
      });

      setLiveRole(role);
      setLiveRoom(room);

      if (role === 'guest' && room.status === 'active') {
        activeWaitingRoomIdRef.current = null;
        setPhase('playing_live');
        playSfx('chime');
      } else {
        activeWaitingRoomIdRef.current = room.id;
      }

      unsubRoomRef.current = subscribeTableMatchRoom(
        room.id,
        (updated) => {
          if (!updated) return;
          setLiveRoom(updated);
          if (updated.status === 'active') {
            activeWaitingRoomIdRef.current = null;
            if (searchIntervalRef.current !== null) {
              window.clearInterval(searchIntervalRef.current);
              searchIntervalRef.current = null;
            }
            setPhase((prev) => {
              if (prev !== 'playing_live') playSfx('chime');
              return 'playing_live';
            });
          } else if (updated.status === 'skipped') {
            activeWaitingRoomIdRef.current = null;
            clearMatchTimersAndListeners();
            setPhase('idle');
            setLiveRoom(null);
            setStatusMessage('Your table partner skipped to another table — ready for a fresh match!');
          }
        },
        () => {
          // If Firestore listener hits a transient error while searching, gracefully drop into async lookup
          void enterAsyncFallback();
        },
      );

      if (room.status === 'waiting') {
        let secs = SEARCH_TIMEOUT_SEC;
        searchIntervalRef.current = window.setInterval(() => {
          secs -= 1;
          setSearchSecondsLeft(Math.max(0, secs));
          if (secs <= 0) {
            if (searchIntervalRef.current !== null) {
              window.clearInterval(searchIntervalRef.current);
              searchIntervalRef.current = null;
            }
            void enterAsyncFallback();
          }
        }, 1000);
      }
    } catch {
      await enterAsyncFallback();
    }
  };

  const handleSkipTable = async () => {
    clearMatchTimersAndListeners();
    const roomToLeave = activeWaitingRoomIdRef.current || liveRoom?.id || null;
    activeWaitingRoomIdRef.current = null;
    if (roomToLeave) {
      await skipOrLeaveTableRoom(roomToLeave);
    }
    setLiveRoom(null);
    setAsyncPrompt(null);
    resetRoundInputs();
    setPhase('idle');
    setStatusMessage('Table skipped cleanly. Ready when you want another match.');
  };

  const handleReportCurrent = async () => {
    if (phase === 'playing_async' && asyncPrompt) {
      await reportAsyncTablePrompt(asyncPrompt.id);
      clearMatchTimersAndListeners();
      setAsyncPrompt(null);
      resetRoundInputs();
      setPhase('idle');
      setStatusMessage('Reported prompt auto-hidden. Thank you for keeping Lounge kind.');
      return;
    }

    if (phase === 'playing_live' && liveRoom) {
      clearMatchTimersAndListeners();
      activeWaitingRoomIdRef.current = null;
      await skipOrLeaveTableRoom(liveRoom.id);
      setLiveRoom(null);
      resetRoundInputs();
      setPhase('idle');
      setStatusMessage('Left table and cleared session.');
    }
  };

  // Detect live Round 3 completion -> record stamp ONLY after both sides finish + publish prompt
  useEffect(() => {
    if (phase !== 'playing_live' || !liveRoom) return;
    if (liveRoom.status !== 'finished' || !liveRoom.r3Winner) return;
    if (completionRecordedRef.current) return;

    completionRecordedRef.current = true;
    setRoundStep(4);
    triggerPastelConfetti(window.innerWidth * 0.5, window.innerHeight * 0.38);
    playSfx('chime');

    const partnerCode =
      liveRole === 'host' ? liveRoom.guestCountryCode : liveRoom.hostCountryCode;
    const partnerName =
      liveRole === 'host' ? liveRoom.guestCountryName : liveRoom.hostCountryName;
    const partnerPet =
      liveRole === 'host'
        ? (liveRoom.guestPet as typeof myPet | undefined)
        : liveRoom.hostPet;

    if (partnerCode && partnerName) {
      const updated = recordCountryPassportCompletion({
        homeCountryCode: myCountry.code,
        partnerCountryCode: partnerCode,
        partnerCountryName: partnerName,
        partnerPetName: partnerPet?.petName || 'Companion',
        partnerPetSpecies: partnerPet?.species || 'flamingo',
        dateKey: new Date().toISOString().slice(0, 10),
      });
      setPassport(updated);
      onRoundFinished?.(partnerName);
    }

    if (!promptPublishedRef.current) {
      promptPublishedRef.current = true;
      const myChoice = liveRole === 'host' ? liveRoom.r1HostChoice : liveRoom.r1GuestChoice;
      const myR1Line = liveRole === 'host' ? liveRoom.r1HostLine : liveRoom.r1GuestLine;
      const myMeldWord = liveRole === 'host' ? liveRoom.r2HostWord : liveRoom.r2GuestWord;
      const myMeldLine = liveRole === 'host' ? liveRoom.r2HostLine : liveRoom.r2GuestLine;
      const myR3Line = liveRole === 'host' ? liveRoom.r3HostLine : liveRoom.r3GuestLine;
      const mySym = liveRole === 'host' ? 'X' : 'O';
      const firstCell = Math.max(0, liveRoom.r3Board.indexOf(mySym));

      if (myChoice === 'a' || myChoice === 'b') {
        void publishAsyncTablePrompt({
          visitorId,
          country: myCountry,
          pet: myPet,
          wyrPromptId: liveRoom.wyrPromptId,
          wyrChoice: myChoice,
          wyrLine: myR1Line,
          meldPromptId: liveRoom.meldPromptId,
          meldWord: myMeldWord || 'cozy',
          meldLine: myMeldLine,
          tttOpeningCell: firstCell,
          tttLine: myR3Line,
        });
      }
    }
  }, [phase, liveRoom, liveRole, myCountry, myPet, visitorId, onRoundFinished]);

  const activeWyr = useMemo(() => {
    const id = phase === 'playing_live' && liveRoom ? liveRoom.wyrPromptId : localWyrId;
    return WOULD_YOU_RATHER_PROMPTS.find((p) => p.id === id) ?? WOULD_YOU_RATHER_PROMPTS[0];
  }, [phase, liveRoom, localWyrId]);

  const activeMeld = useMemo(() => {
    const id = phase === 'playing_live' && liveRoom ? liveRoom.meldPromptId : localMeldId;
    return MIND_MELD_PROMPTS.find((p) => p.id === id) ?? MIND_MELD_PROMPTS[0];
  }, [phase, liveRoom, localMeldId]);

  const partnerInfo = useMemo(() => {
    if (phase === 'playing_live' && liveRoom) {
      const code = liveRole === 'host' ? liveRoom.guestCountryCode : liveRoom.hostCountryCode;
      const name = liveRole === 'host' ? liveRoom.guestCountryName : liveRoom.hostCountryName;
      const pet =
        liveRole === 'host'
          ? (liveRoom.guestPet as typeof myPet)
          : liveRoom.hostPet;
      const country = findTableMatchCountry(code);
      return {
        countryCode: country.code,
        countryName: name || country.name,
        flag: country.flag,
        petName: pet?.petName || 'Companion',
        species: pet?.species || 'flamingo',
        primaryColor: pet?.primaryColor || '#F08B98',
        secondaryColor: pet?.secondaryColor || '#FADCE0',
        pattern: pet?.pattern || ('solid' as const),
        accessory: pet?.accessory || ('none' as const),
        isAsync: false,
        recordedDate: '',
      };
    }
    if (phase === 'playing_async' && asyncPrompt) {
      const country = findTableMatchCountry(asyncPrompt.countryCode);
      return {
        countryCode: country.code,
        countryName: asyncPrompt.countryName || country.name,
        flag: country.flag,
        petName: asyncPrompt.petName,
        species: asyncPrompt.petSpecies,
        primaryColor: asyncPrompt.petPrimaryColor,
        secondaryColor: asyncPrompt.petSecondaryColor,
        pattern: 'solid' as const,
        accessory: asyncPrompt.petAccessory,
        isAsync: true,
        recordedDate: asyncPrompt.dateKey,
      };
    }
    return null;
  }, [phase, liveRoom, liveRole, asyncPrompt]);

  // Round 1 submit handler
  const handlePickWyr = async (choice: 'a' | 'b') => {
    if (submitting) return;
    setFormError(null);
    let cleanLine = '';
    try {
      cleanLine = r1LineInput.trim()
        ? assertCleanTableText(r1LineInput, 'your Round 1 line', 100)
        : '';
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Please check your short line.');
      return;
    }

    setSubmitting(true);
    try {
      if (phase === 'playing_live' && liveRoom) {
        await submitRound1Answer(liveRoom.id, liveRole, choice, cleanLine);
      } else {
        setR1Choice(choice);
        setR1LocalLineSaved(cleanLine);
      }
      playSfx('bell');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not submit choice.');
    } finally {
      setSubmitting(false);
    }
  };

  // Round 2 submit handler
  const handleSubmitMeld = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    const singleWord = r2WordInput.trim().split(/\s+/)[0] ?? '';
    if (!singleWord) {
      setFormError('Type 1 word for Mind Meld first.');
      return;
    }

    let cleanWord = '';
    let cleanLine = '';
    try {
      cleanWord = assertCleanTableText(singleWord, 'your Mind Meld word', 24);
      cleanLine = r2LineInput.trim()
        ? assertCleanTableText(r2LineInput, 'your Round 2 line', 100)
        : '';
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Please keep words clean and link-free.');
      return;
    }

    setSubmitting(true);
    try {
      if (phase === 'playing_live' && liveRoom) {
        await submitRound2Answer(liveRoom.id, liveRole, cleanWord, cleanLine);
      } else {
        setR2WordSaved(cleanWord);
        setR2LocalLineSaved(cleanLine);
      }
      playSfx('bell');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not submit word.');
    } finally {
      setSubmitting(false);
    }
  };

  // Finish async/solo Round 3 helper
  const finalizeAsyncRound3 = useCallback(
    (_winner: 'X' | 'O' | 'draw', openingCellUsed: number, savedLine: string) => {
      if (completionRecordedRef.current) return;
      completionRecordedRef.current = true;
      setRoundStep(4);
      triggerPastelConfetti(window.innerWidth * 0.5, window.innerHeight * 0.38);
      playSfx('chime');

      if (phase === 'playing_async' && asyncPrompt) {
        const updated = recordCountryPassportCompletion({
          homeCountryCode: myCountry.code,
          partnerCountryCode: asyncPrompt.countryCode,
          partnerCountryName: asyncPrompt.countryName,
          partnerPetName: asyncPrompt.petName,
          partnerPetSpecies: asyncPrompt.petSpecies,
          dateKey: new Date().toISOString().slice(0, 10),
        });
        setPassport(updated);
        onRoundFinished?.(asyncPrompt.countryName);
      } else {
        onRoundFinished?.(null);
      }

      if (!promptPublishedRef.current && (r1Choice === 'a' || r1Choice === 'b')) {
        promptPublishedRef.current = true;
        void publishAsyncTablePrompt({
          visitorId,
          country: myCountry,
          pet: myPet,
          wyrPromptId: activeWyr.id,
          wyrChoice: r1Choice,
          wyrLine: r1LocalLineSaved,
          meldPromptId: activeMeld.id,
          meldWord: r2WordSaved || 'cozy',
          meldLine: r2LocalLineSaved,
          tttOpeningCell: openingCellUsed,
          tttLine: savedLine,
        });
      }
    },
    [
      phase,
      asyncPrompt,
      myCountry,
      myPet,
      visitorId,
      activeWyr.id,
      r1Choice,
      r1LocalLineSaved,
      activeMeld.id,
      r2WordSaved,
      r2LocalLineSaved,
      onRoundFinished,
    ],
  );

  // Round 3 Tic-tac-toe cell click
  const handleCellClick = async (idx: number) => {
    if (submitting) return;
    setFormError(null);

    if (phase === 'playing_live' && liveRoom) {
      const mySymbol = liveRole === 'host' ? 'X' : 'O';
      if (liveRoom.r3Winner !== '' || liveRoom.r3Turn !== mySymbol || liveRoom.r3Board[idx] !== '') {
        return;
      }
      playSfx('bell');
      await playLiveTicTacToeMove(liveRoom.id, liveRole, idx);
      return;
    }

    // Async / Solo Seed board
    if (r3Winner !== '' || r3Board[idx] !== '') return;

    const mySymbol = phase === 'playing_async' ? 'O' : 'X';
    const aiSymbol = mySymbol === 'O' ? 'X' : 'O';

    const nextBoard = [...r3Board];
    nextBoard[idx] = mySymbol;
    const isFirstMyMove = !r3Board.includes(mySymbol);
    const openingUsed = isFirstMyMove ? idx : r3OpeningCell;
    if (isFirstMyMove) setR3OpeningCell(idx);

    setR3Board(nextBoard);
    playSfx('bell');

    const immediateWinner = evaluateTicTacToeWinner(nextBoard);
    if (immediateWinner !== '') {
      setR3Winner(immediateWinner);
      finalizeAsyncRound3(immediateWinner, openingUsed, r3LocalLineSaved);
      return;
    }

    // Gentle async board reply after 320ms
    setSubmitting(true);
    asyncAiTimeoutRef.current = window.setTimeout(() => {
      const replyIdx = pickAsyncBoardReply(nextBoard, aiSymbol);
      if (replyIdx !== null) {
        const afterReply = [...nextBoard];
        afterReply[replyIdx] = aiSymbol;
        setR3Board(afterReply);
        const replyWinner = evaluateTicTacToeWinner(afterReply);
        if (replyWinner !== '') {
          setR3Winner(replyWinner);
          finalizeAsyncRound3(replyWinner, openingUsed, r3LocalLineSaved);
        }
      }
      setSubmitting(false);
    }, 320);
  };

  const handleSaveRound3Line = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    let clean = '';
    try {
      clean = r3LineInput.trim()
        ? assertCleanTableText(r3LineInput, 'your Round 3 line', 100)
        : '';
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid line.');
      return;
    }
    if (!clean) return;

    if (phase === 'playing_live' && liveRoom) {
      await submitRound3Line(liveRoom.id, liveRole, clean);
    } else {
      setR3LocalLineSaved(clean);
    }
    setR3LineInput('');
    playSfx('bell');
  };

  // Derived Round 1 & 2 reveal states
  const myR1Choice =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r1HostChoice
        : liveRoom.r1GuestChoice
      : r1Choice;
  const partnerR1Choice =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r1GuestChoice
        : liveRoom.r1HostChoice
      : phase === 'playing_async' && asyncPrompt
        ? asyncPrompt.wyrChoice
        : '';
  const myR1Line =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r1HostLine
        : liveRoom.r1GuestLine
      : r1LocalLineSaved;
  const partnerR1Line =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r1GuestLine
        : liveRoom.r1HostLine
      : phase === 'playing_async' && asyncPrompt
        ? asyncPrompt.wyrLine
        : '';
  const r1ReadyToAdvance =
    phase === 'playing_live'
      ? Boolean(myR1Choice && partnerR1Choice)
      : Boolean(myR1Choice);

  const myR2Word =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r2HostWord
        : liveRoom.r2GuestWord
      : r2WordSaved;
  const partnerR2Word =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r2GuestWord
        : liveRoom.r2HostWord
      : phase === 'playing_async' && asyncPrompt
        ? asyncPrompt.meldWord
        : '';
  const myR2Line =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r2HostLine
        : liveRoom.r2GuestLine
      : r2LocalLineSaved;
  const partnerR2Line =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r2GuestLine
        : liveRoom.r2HostLine
      : phase === 'playing_async' && asyncPrompt
        ? asyncPrompt.meldLine
        : '';
  const r2ReadyToAdvance =
    phase === 'playing_live'
      ? Boolean(myR2Word && partnerR2Word)
      : Boolean(myR2Word);
  const isMindMeldMatch =
    Boolean(myR2Word && partnerR2Word) &&
    myR2Word.trim().toLowerCase() === partnerR2Word.trim().toLowerCase();

  const activeBoard = phase === 'playing_live' && liveRoom ? liveRoom.r3Board : r3Board;
  const activeWinner = phase === 'playing_live' && liveRoom ? liveRoom.r3Winner : r3Winner;
  const myTttSymbol: 'X' | 'O' =
    phase === 'playing_live' ? (liveRole === 'host' ? 'X' : 'O') : phase === 'playing_async' ? 'O' : 'X';
  const isMyTttTurn =
    phase === 'playing_live' && liveRoom
      ? liveRoom.r3Turn === myTttSymbol && !liveRoom.r3Winner
      : !r3Winner && !submitting;
  const myR3Line =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r3HostLine
        : liveRoom.r3GuestLine
      : r3LocalLineSaved;
  const partnerR3Line =
    phase === 'playing_live' && liveRoom
      ? liveRole === 'host'
        ? liveRoom.r3GuestLine
        : liveRoom.r3HostLine
      : phase === 'playing_async' && asyncPrompt
        ? asyncPrompt.tttLine
        : '';

  const passportShareUrl = buildSunbeamShareUrl('/?tab=lounge');
  const passportShareText = `My Sunbeam Country Passport: ${passport.stamps.length} countries collected beside ${myPet.petName} 🌍☀️ #vibecheck #longdistance ${passportShareUrl}`;
  const passportTweetHref = buildTwitterIntentUrl(passportShareText);

  const handleDownloadPassportPng = async () => {
    const canvas = passportCanvasRef.current;
    if (!canvas) return;
    const ok = await downloadCanvasAsPng(
      canvas,
      `sunbeam-country-passport-${myCountry.code.toLowerCase()}.png`,
    );
    if (ok) playSfx('chime');
  };

  const handleCopyPassportPng = async () => {
    const canvas = passportCanvasRef.current;
    if (!canvas) return;
    const res = await copyCanvasPngToClipboard(canvas);
    setPassportImgState(res);
    if (res === 'copied') playSfx('chime');
    if (passportCopyTimerRef.current !== null) {
      window.clearTimeout(passportCopyTimerRef.current);
    }
    passportCopyTimerRef.current = window.setTimeout(() => {
      setPassportImgState('idle');
      passportCopyTimerRef.current = null;
    }, 3200);
  };

  const handleCopyPassportText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(passportShareText);
      }
      setPassportTextCopied(true);
      playSfx('chime');
      if (passportTextTimerRef.current !== null) {
        window.clearTimeout(passportTextTimerRef.current);
      }
      passportTextTimerRef.current = window.setTimeout(() => {
        setPassportTextCopied(false);
        passportTextTimerRef.current = null;
      }, 2400);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section
      id="table-match"
      className={embedded ? 'w-full h-full' : 'py-12 lg:py-16 bg-[#FAF7F2]'}
    >
      <div className={embedded ? 'h-full flex flex-col gap-6' : 'max-w-5xl mx-auto px-6 space-y-8'}>
        {/* Lounge Hero Card: Country + Pet Only, Play First */}
        <div
          className={`rounded-3xl border border-[#DFD5C6] bg-[#FFFDF9] p-5 sm:p-7 shadow-xs ${
            embedded ? 'h-full flex flex-col justify-between' : ''
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
            <div>
              <p className="text-xs font-semibold text-[#3A543D] mb-1">
                No Account Needed · Country + Pet Only · Zero Chat Archive
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
                Table Match — 3 Fast Rounds
              </h1>
              <p className="text-xs sm:text-sm text-[#6B5E55] mt-1 max-w-2xl">
                Pair with a live visitor within 10s—or play a real stored round from an earlier
                traveler—across Would You Rather, Mind Meld, and Tic-Tac-Toe.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPassportModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Stamp className="w-4 h-4" aria-hidden="true" />
                <span>Passport ({passport.stamps.length})</span>
              </button>
            </div>
          </div>

          {statusMessage && (
            <div className="mb-4 rounded-xl border border-[#D9CBB8] bg-[#FBF2DC]/75 px-4 py-2.5 text-xs font-medium text-[#7A5410]">
              {statusMessage}
            </div>
          )}

          {/* IDLE STATE: Country + Pet Card + One Primary Button */}
          {phase === 'idle' && (
            <div
              className={
                embedded
                  ? 'flex-1 flex flex-col justify-between gap-4'
                  : 'grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-6 items-center'
              }
            >
              <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-20 h-20 rounded-2xl border border-[#DFD5C6] bg-[#FFFDF9] flex items-center justify-center shrink-0">
                  <ProceduralAnimalSvg
                    species={myPet.species}
                    primaryColor={myPet.primaryColor}
                    secondaryColor={myPet.secondaryColor}
                    pattern={myPet.pattern}
                    accessory={myPet.accessory}
                    mood="happy"
                    className="w-16 h-16"
                  />
                </div>

                <div className="flex-1 w-full min-w-0 space-y-2.5">
                  <div>
                    <p className="text-[11px] font-semibold text-[#3A543D] uppercase tracking-wide">
                      Your Table Seat
                    </p>
                    <p className="font-display text-base sm:text-lg font-semibold text-[#2D2622] flex flex-wrap items-center gap-1.5">
                      <CountryLabel code={myCountry.code} name={myCountry.name} />
                      <span aria-hidden="true">·</span>
                      <span>{myPet.petName}</span>
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="table-match-country-select"
                      className="block text-xs font-medium text-[#6B5E55] mb-1"
                    >
                      Your country shown at the table:
                    </label>
                    <select
                      id="table-match-country-select"
                      value={myCountry.code}
                      onChange={(e) => handleSelectCountry(e.target.value)}
                      className="w-full min-w-[200px] rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs sm:text-sm font-medium text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                    >
                      <option value={WORLDWIDE_COUNTRY.code}>
                        Worldwide (Select your country)
                      </option>
                      {TABLE_MATCH_COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-stretch justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleFindTable()}
                  className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 rounded-2xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm sm:text-base font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <Users className="w-5 h-5" aria-hidden="true" />
                  <span>Find a table</span>
                </button>
                <p className="text-[11px] text-center text-[#6B5E55]">
                  Matches live for 10s, then drops cleanly into a real dated visitor round.
                </p>
              </div>
            </div>
          )}

          {/* SEARCHING STATE (10-second live window) */}
          {phase === 'searching' && (
            <div className="rounded-2xl border border-[#C6D8C8] bg-[#E3ECE4]/55 p-6 sm:p-8 text-center space-y-4">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#FFFDF9] border border-[#C6D8C8]">
                <Loader2 className="w-7 h-7 text-[#3A543D] animate-spin" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-[#2D2622]">
                  Looking for another live visitor... ({searchSecondsLeft}s)
                </h2>
                <p className="text-xs sm:text-sm text-[#6B5E55] mt-1">
                  Sitting from <strong>{myCountry.name}</strong> with {myPet.petName}. If nobody joins
                  within {searchSecondsLeft}s, you’ll match with a real stored round from an earlier
                  visitor.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleSkipTable()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel &amp; return</span>
              </button>
            </div>
          )}

          {/* ACTIVE GAME LOOP: LIVE / ASYNC / FIRST-SEED */}
          {(phase === 'playing_live' || phase === 'playing_async' || phase === 'playing_solo_seed') && (
            <div className="space-y-6">
              {/* Top Table Header: Seats + Honest Live/Async Label + Skip/Report */}
              <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  {/* My seat */}
                  <div className="flex items-center gap-2.5 bg-[#FFFDF9] border border-[#DFD5C6] rounded-xl px-3 py-2">
                    <div className="w-10 h-10 shrink-0">
                      <ProceduralAnimalSvg
                        species={myPet.species}
                        primaryColor={myPet.primaryColor}
                        secondaryColor={myPet.secondaryColor}
                        pattern={myPet.pattern}
                        accessory={myPet.accessory}
                        mood="happy"
                        className="w-full h-full"
                      />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-[#3A543D]">You</p>
                      <p className="text-xs font-semibold text-[#2D2622] flex items-center gap-1.5">
                        <CountryLabel code={myCountry.code} name={myCountry.name} />
                        <span>· {myPet.petName}</span>
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-semibold text-[#8C7F75]">across from</span>

                  {/* Partner seat */}
                  {partnerInfo ? (
                    <div className="flex items-center gap-2.5 bg-[#FFFDF9] border border-[#C6D8C8] rounded-xl px-3 py-2">
                      <div className="w-10 h-10 shrink-0">
                        <ProceduralAnimalSvg
                          species={partnerInfo.species}
                          primaryColor={partnerInfo.primaryColor}
                          secondaryColor={partnerInfo.secondaryColor}
                          pattern={partnerInfo.pattern}
                          accessory={partnerInfo.accessory}
                          mood="happy"
                          className="w-full h-full"
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-[#AC5338]">
                          {partnerInfo.isAsync
                            ? `Async · Stored ${partnerInfo.recordedDate}`
                            : 'Live Visitor'}
                        </p>
                        <p className="text-xs font-semibold text-[#2D2622] flex items-center gap-1.5">
                          <CountryLabel code={partnerInfo.countryCode} name={partnerInfo.countryName} />
                          <span>· {partnerInfo.petName}</span>
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#FFFDF9] border border-[#DFD5C6] rounded-xl px-3 py-2 text-xs text-[#6B5E55]">
                      Solo table · First stored prompt seed
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleSkipTable()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Skip table</span>
                  </button>

                  {partnerInfo && (
                    <button
                      type="button"
                      onClick={() => void handleReportCurrent()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E4C2B7] bg-[#F7E8E2] hover:bg-[#F0D6CD] text-xs font-semibold text-[#AC5338] cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Report</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Honest Async Banner */}
              {phase === 'playing_async' && asyncPrompt && (
                <div className="rounded-xl border border-[#C6D8C8] bg-[#E3ECE4]/70 px-4 py-2.5 text-xs font-medium text-[#3A543D]">
                  No live partner joined within 10s, so you are playing an <strong>async round</strong>{' '}
                  from a visitor in <strong>{asyncPrompt.countryName}</strong> recorded on{' '}
                  <strong>{asyncPrompt.dateKey}</strong>.
                </div>
              )}
              {phase === 'playing_solo_seed' && (
                <div className="rounded-xl border border-[#E5D39E] bg-[#FBF2DC]/75 px-4 py-2.5 text-xs font-medium text-[#7A5410]">
                  No live partner or stored visitor prompt was in the pool yet—play through these 3 quick
                  rounds to leave the very first async prompt for the next visitor!
                </div>
              )}

              {/* 3-Round Step Indicator */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {[
                  { step: 1, label: '1. Would you rather' },
                  { step: 2, label: '2. Mind meld' },
                  { step: 3, label: '3. Tic-tac-toe' },
                ].map((item) => {
                  const active = roundStep === item.step;
                  const done = roundStep > item.step;
                  return (
                    <span
                      key={item.step}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold ${
                        active
                          ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                          : done
                            ? 'bg-[#E3ECE4] border-[#C6D8C8] text-[#3A543D]'
                            : 'bg-[#FAF7F2] border-[#E4DACE] text-[#8C7F75]'
                      }`}
                    >
                      {done && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>{item.label}</span>
                    </span>
                  );
                })}
              </div>

              {formError && (
                <p className="rounded-xl border border-[#E4C2B7] bg-[#F7E8E2] px-4 py-2.5 text-xs font-medium text-[#AC5338]">
                  {formError}
                </p>
              )}

              {/* ROUND 1: WOULD YOU RATHER */}
              {roundStep === 1 && (
                <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-5 sm:p-6 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-[#AC5338] mb-1">Round 1 of 3 · Would You Rather</p>
                    <h2 className="font-display text-xl font-semibold text-[#2D2622]">
                      {activeWyr.prompt}
                    </h2>
                  </div>

                  {!myR1Choice && (
                    <div className="space-y-3">
                      <label className="block text-xs text-[#6B5E55]">
                        Optional 1 short line with your pick ({r1LineInput.length}/100, no links):
                        <input
                          type="text"
                          maxLength={100}
                          value={r1LineInput}
                          onChange={(e) => setR1LineInput(e.target.value)}
                          placeholder="e.g., Tea + rain always wins for me"
                          className="mt-1 w-full rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3.5 py-2 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handlePickWyr('a')}
                          className="text-left rounded-2xl border border-[#DFD5C6] bg-[#FFFDF9] hover:border-[#3A543D] hover:bg-[#E3ECE4]/40 p-4 transition-colors cursor-pointer"
                        >
                          <span className="text-[11px] font-bold text-[#3A543D] block mb-1">OPTION A</span>
                          <span className="text-sm font-medium text-[#2D2622]">{activeWyr.optionA}</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handlePickWyr('b')}
                          className="text-left rounded-2xl border border-[#DFD5C6] bg-[#FFFDF9] hover:border-[#AC5338] hover:bg-[#F7E8E2]/40 p-4 transition-colors cursor-pointer"
                        >
                          <span className="text-[11px] font-bold text-[#AC5338] block mb-1">OPTION B</span>
                          <span className="text-sm font-medium text-[#2D2622]">{activeWyr.optionB}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {myR1Choice && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] p-4">
                          <p className="text-[11px] font-semibold text-[#3A543D] mb-1">
                            You picked Option {myR1Choice.toUpperCase()}
                          </p>
                          <p className="text-sm font-medium text-[#2D2622]">
                            {myR1Choice === 'a' ? activeWyr.optionA : activeWyr.optionB}
                          </p>
                          {myR1Line && (
                            <p className="mt-2 text-xs text-[#6B5E55] italic">“{myR1Line}”</p>
                          )}
                        </div>

                        {partnerInfo ? (
                          <div className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-4">
                            {partnerR1Choice ? (
                              <>
                                <p className="text-[11px] font-semibold text-[#AC5338] mb-1 flex items-center gap-1.5">
                                  <CountryLabel code={partnerInfo.countryCode} name={partnerInfo.countryName} />
                                  <span>
                                    picked Option {partnerR1Choice.toUpperCase()}
                                    {partnerR1Choice === myR1Choice ? ' · Same pick!' : ''}
                                  </span>
                                </p>
                                <p className="text-sm font-medium text-[#2D2622]">
                                  {partnerR1Choice === 'a' ? activeWyr.optionA : activeWyr.optionB}
                                </p>
                                {partnerR1Line && (
                                  <p className="mt-2 text-xs text-[#6B5E55] italic">“{partnerR1Line}”</p>
                                )}
                              </>
                            ) : (
                              <p className="text-xs text-[#6B5E55] py-3">
                                Waiting for {partnerInfo.countryName} to pick...
                              </p>
                            )}
                          </div>
                        ) : null}
                      </div>

                      {r1ReadyToAdvance && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormError(null);
                            setRoundStep(2);
                          }}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          <span>Next: Round 2 · Mind Meld</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ROUND 2: MIND MELD */}
              {roundStep === 2 && (
                <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-5 sm:p-6 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-[#3A543D] mb-1">Round 2 of 3 · Mind Meld</p>
                    <h2 className="font-display text-xl font-semibold text-[#2D2622]">
                      {activeMeld.prompt}
                    </h2>
                    <p className="text-xs text-[#6B5E55] mt-0.5">
                      Write 1 word ({activeMeld.exampleHint}) and see if you converge.
                    </p>
                  </div>

                  {!myR2Word && (
                    <form onSubmit={handleSubmitMeld} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          maxLength={24}
                          value={r2WordInput}
                          onChange={(e) => setR2WordInput(e.target.value)}
                          placeholder="Your 1 word (no spaces or links)"
                          aria-label="Your Mind Meld word"
                          className="rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3.5 py-2.5 text-sm font-semibold text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                        />
                        <input
                          type="text"
                          maxLength={100}
                          value={r2LineInput}
                          onChange={(e) => setR2LineInput(e.target.value)}
                          placeholder="Optional short line (<= 100 chars)"
                          aria-label="Optional Round 2 line"
                          className="rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3.5 py-2.5 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting || !r2WordInput.trim()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        <span>Lock in 1 word</span>
                      </button>
                    </form>
                  )}

                  {myR2Word && (
                    <div className="space-y-4">
                      {isMindMeldMatch && (
                        <div className="rounded-xl border border-[#E5D39E] bg-[#FBF2DC] px-4 py-2.5 text-xs font-semibold text-[#7A5410]">
                          ✨ Exact Mind Meld! Both of you said “{myR2Word}”!
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] p-4">
                          <p className="text-[11px] font-semibold text-[#3A543D] mb-1">Your word</p>
                          <p className="font-display text-2xl font-semibold text-[#2D2622]">{myR2Word}</p>
                          {myR2Line && (
                            <p className="mt-2 text-xs text-[#6B5E55] italic">“{myR2Line}”</p>
                          )}
                        </div>

                        {partnerInfo ? (
                          <div className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-4">
                            {partnerR2Word ? (
                              <>
                                <p className="text-[11px] font-semibold text-[#AC5338] mb-1 flex items-center gap-1.5">
                                  <CountryLabel code={partnerInfo.countryCode} name={partnerInfo.countryName} />
                                  <span>’s word</span>
                                </p>
                                <p className="font-display text-2xl font-semibold text-[#2D2622]">
                                  {partnerR2Word}
                                </p>
                                {partnerR2Line && (
                                  <p className="mt-2 text-xs text-[#6B5E55] italic">“{partnerR2Line}”</p>
                                )}
                              </>
                            ) : (
                              <p className="text-xs text-[#6B5E55] py-3">
                                Waiting for {partnerInfo.countryName}’s word...
                              </p>
                            )}
                          </div>
                        ) : null}
                      </div>

                      {r2ReadyToAdvance && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormError(null);
                            setRoundStep(3);
                          }}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          <span>Next: Round 3 · Tic-Tac-Toe</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ROUND 3: TIC-TAC-TOE + FINAL SUMMARY (STEP 4) */}
              {(roundStep === 3 || roundStep === 4) && (
                <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#AC5338] mb-1">
                        {roundStep === 4 ? 'Round Complete!' : 'Round 3 of 3 · Fast Tic-Tac-Toe'}
                      </p>
                      <h2 className="font-display text-xl font-semibold text-[#2D2622]">
                        {activeWinner === ''
                          ? isMyTttTurn
                            ? `Your move (you are ${myTttSymbol})`
                            : `Waiting for ${partnerInfo?.countryName || 'board'} move...`
                          : activeWinner === 'draw'
                            ? 'Friendly draw — nice match!'
                            : activeWinner === myTttSymbol
                              ? 'You won the round!'
                              : `${partnerInfo?.countryName || 'Board'} took this one!`}
                      </h2>
                      {phase === 'playing_async' && partnerInfo && (
                        <p className="text-[11px] text-[#6B5E55] mt-0.5">
                          Async board: {partnerInfo.countryName} placed their opening X on {partnerInfo.recordedDate}; follow-up replies are automated so you can finish the match.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6 items-start">
                    {/* 3x3 Board */}
                    <div
                      className="grid grid-cols-3 gap-2 w-[236px] mx-auto md:mx-0"
                      role="grid"
                      aria-label="Table Match Tic-Tac-Toe board"
                    >
                      {activeBoard.map((cell, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={cell !== '' || activeWinner !== '' || !isMyTttTurn}
                          onClick={() => void handleCellClick(idx)}
                          className={`h-[74px] rounded-2xl border text-2xl font-bold flex items-center justify-center transition-colors ${
                            cell === 'X'
                              ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                              : cell === 'O'
                                ? 'bg-[#E3ECE4] border-[#C6D8C8] text-[#3A543D]'
                                : isMyTttTurn && !activeWinner
                                  ? 'bg-[#FFFDF9] border-[#DFD5C6] hover:bg-[#F2ECE1] cursor-pointer'
                                  : 'bg-[#FAF7F2] border-[#E4DACE] opacity-80'
                          }`}
                          aria-label={`Square ${idx + 1}: ${cell || 'empty'}`}
                        >
                          {cell}
                        </button>
                      ))}
                    </div>

                    {/* Optional short line + Round finish actions */}
                    <div className="space-y-4">
                      {!myR3Line && activeWinner === '' && (
                        <form onSubmit={handleSaveRound3Line} className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            maxLength={100}
                            value={r3LineInput}
                            onChange={(e) => setR3LineInput(e.target.value)}
                            placeholder="Optional short parting line (<= 100 chars, no links)"
                            className="flex-1 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3.5 py-2 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                          />
                          <button
                            type="submit"
                            disabled={!r3LineInput.trim()}
                            className="px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] disabled:opacity-50 text-xs font-semibold text-[#3A543D] cursor-pointer whitespace-nowrap"
                          >
                            Share 1 line
                          </button>
                        </form>
                      )}

                      {(myR3Line || partnerR3Line) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          {myR3Line && (
                            <div className="rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] p-3">
                              <p className="font-semibold text-[#3A543D] mb-0.5">Your note</p>
                              <p className="text-[#2D2622] italic">“{myR3Line}”</p>
                            </div>
                          )}
                          {partnerR3Line && partnerInfo && (
                            <div className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-3">
                              <p className="font-semibold text-[#AC5338] mb-0.5 flex items-center gap-1.5">
                                <CountryLabel code={partnerInfo.countryCode} name={partnerInfo.countryName} />
                              </p>
                              <p className="text-[#2D2622] italic">“{partnerR3Line}”</p>
                            </div>
                          )}
                        </div>
                      )}

                      {roundStep === 4 && (
                        <div className="rounded-2xl border border-[#C6D8C8] bg-[#FFFDF9] p-4 space-y-3">
                          <p className="text-xs sm:text-sm font-medium text-[#2D2622]">
                            {partnerInfo
                              ? `Passport stamped! ${partnerInfo.countryName} is now recorded in your local Country Passport.`
                              : 'Thanks for leaving the first stored round! Future visitors can match with it anytime.'}
                          </p>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => void handleFindTable()}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Find another table</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPassportModalOpen(true)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer"
                            >
                              <Stamp className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Share Passport Card (PNG)</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Country Passport Strip (Saved in localStorage) */}
        {!hidePassportStrip && (
          <CountryPassportCard
            passport={passport}
            onOpenModal={() => setPassportModalOpen(true)}
          />
        )}
      </div>

      {/* Shareable Country Passport Card PNG Modal */}
      {passportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/50 backdrop-blur-[2px]"
          onClick={() => setPassportModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="passport-card-title"
        >
          <div
            className="animate-gentle-appear relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] shadow-xl p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#3A543D] mb-1">
                  Shareable Country Passport PNG
                </p>
                <h2 id="passport-card-title" className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] flex items-center gap-2 break-words">
                  <CountryFlagIcon code={myCountry.code} className="w-6 h-4 shrink-0" />
                  <span>{myCountry.code === 'WLD' ? 'Sunbeam Country Passport' : `${myCountry.name} Passport`}</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPassportModalOpen(false)}
                aria-label="Close passport modal"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] text-[#2D2622] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#E4DACE] bg-[#FFFDF9] mb-4 mx-auto max-w-[340px]">
              <canvas
                ref={passportCanvasRef}
                className="w-full h-auto block"
                aria-label="Generated Country Passport PNG"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadPassportPng()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyPassportPng()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer"
                >
                  {passportImgState === 'copied' ? (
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
                  href={passportTweetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleCopyPassportPng()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold w-full sm:w-auto"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Copy Image + Open X</span>
                </a>
              </div>

              {passportImgState === 'copied' && (
                <p className="text-[11px] font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-3 py-2">
                  2x Retina PNG copied! Paste (Ctrl/Cmd + V) directly into your X post.
                </p>
              )}
              {passportImgState === 'unsupported' && (
                <p className="text-[11px] font-medium text-[#7A5410] bg-[#FBF2DC] border border-[#E5D39E] rounded-xl px-3 py-2">
                  Image clipboard copy was blocked by this browser—tap Download PNG above to attach your passport in X.
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleCopyPassportText()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C5047] hover:text-[#2D2622] cursor-pointer py-1"
                >
                  {passportTextCopied ? (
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
    </section>
  );
}

interface CountryPassportCardProps {
  passport: CountryPassportData;
  onOpenModal: () => void;
}

function CountryPassportCard({ passport, onOpenModal }: CountryPassportCardProps) {
  const emptySlots = Math.max(0, 6 - passport.stamps.length);
  return (
    <div className="rounded-3xl border border-[#DFD5C6] bg-[#FFFDF9] p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D] mb-0.5">
            <Globe2 className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
            <span>Saved Locally · Stamps Earned Only After Full Rounds</span>
          </p>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#2D2622]">
            Your Country Passport ({passport.stamps.length}{' '}
            {passport.stamps.length === 1 ? 'Country' : 'Countries'})
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export Passport Card (PNG)</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {passport.stamps.map((stamp) => (
          <div
            key={stamp.code}
            className="rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] p-3 flex flex-col justify-between gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <CountryFlagIcon code={stamp.code} className="w-5 h-3.5 shrink-0" />
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D] tabular-nums">
                {stamp.matchCount}x
              </span>
            </div>
            <p className="text-xs font-semibold text-[#2D2622] truncate">{stamp.name}</p>
            <p className="text-[10px] text-[#6B5E55] truncate">
              {stamp.lastPetName} · {stamp.lastMetDate}
            </p>
          </div>
        ))}
        {Array.from({ length: emptySlots }).map((_, idx) => (
          <div
            key={`slot-${idx}`}
            className="rounded-2xl border border-dashed border-[#DFD5C6] bg-[#FAF7F2]/60 p-3 flex flex-col justify-center items-center text-center min-h-[76px]"
          >
            <Stamp className="w-3.5 h-3.5 text-[#B4A79A] mb-1" aria-hidden="true" />
            <span className="text-[10px] font-medium text-[#8C7F75]">
              {passport.stamps.length === 0 && idx === 0 ? 'Play 3 rounds' : 'Empty stamp'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StandaloneCountryPassportBar({
  studio,
  growthStage,
}: {
  studio: SanctuaryStudioState;
  growthStage: PetGrowthStage;
}) {
  const [passport, setPassport] = useState<CountryPassportData>(() => readCountryPassport());
  const [modalOpen, setModalOpen] = useState(false);
  const [imgState, setImgState] = useState<'idle' | 'copied' | 'unsupported'>('idle');
  const [textCopied, setTextCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgTimerRef = useRef<number | null>(null);
  const textTimerRef = useRef<number | null>(null);

  const myCountry = useMemo(
    () =>
      passport.homeCountryCode
        ? findTableMatchCountry(passport.homeCountryCode)
        : WORLDWIDE_COUNTRY,
    [passport.homeCountryCode],
  );

  useEffect(() => {
    const sync = () => setPassport(readCountryPassport());
    window.addEventListener(COUNTRY_CHANGED_EVENT, sync);
    window.addEventListener(PASSPORT_UPDATED_EVENT, sync);
    return () => {
      window.removeEventListener(COUNTRY_CHANGED_EVENT, sync);
      window.removeEventListener(PASSPORT_UPDATED_EVENT, sync);
      if (imgTimerRef.current !== null) {
        window.clearTimeout(imgTimerRef.current);
        imgTimerRef.current = null;
      }
      if (textTimerRef.current !== null) {
        window.clearTimeout(textTimerRef.current);
        textTimerRef.current = null;
      }
      revokeAllTrackedBlobUrls();
    };
  }, []);

  useEffect(() => {
    if (!modalOpen || !canvasRef.current) {
      revokeAllTrackedBlobUrls();
      return undefined;
    }
    const canvas = canvasRef.current;
    setImgState('idle');
    renderCountryPassportCanvas(canvas, {
      passport,
      petName: studio.petName || 'Pippa',
      species: studio.species,
      primaryColor: studio.primaryColor,
      secondaryColor: studio.secondaryColor,
      pattern: studio.pattern,
      accessory: studio.accessory,
      growthStage,
    });
    return () => {
      releaseCanvasMemory(canvas);
      revokeAllTrackedBlobUrls();
    };
  }, [modalOpen, passport, studio, growthStage]);

  const shareUrl = buildSunbeamShareUrl('/?tab=lounge');
  const shareText = `My Sunbeam Country Passport: ${passport.stamps.length} countries collected beside ${studio.petName || 'Pippa'} 🌍☀️ #vibecheck #longdistance ${shareUrl}`;
  const tweetHref = buildTwitterIntentUrl(shareText);

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ok = await downloadCanvasAsPng(
      canvas,
      `sunbeam-country-passport-${myCountry.code.toLowerCase()}.png`,
    );
    if (ok) playSfx('chime');
  };

  const handleCopy = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const res = await copyCanvasPngToClipboard(canvas);
    setImgState(res);
    if (res === 'copied') playSfx('chime');
    if (imgTimerRef.current !== null) {
      window.clearTimeout(imgTimerRef.current);
    }
    imgTimerRef.current = window.setTimeout(() => {
      setImgState('idle');
      imgTimerRef.current = null;
    }, 3200);
  };

  const handleCopyText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
      }
      setTextCopied(true);
      playSfx('chime');
      if (textTimerRef.current !== null) {
        window.clearTimeout(textTimerRef.current);
      }
      textTimerRef.current = window.setTimeout(() => {
        setTextCopied(false);
        textTimerRef.current = null;
      }, 2400);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <>
      <CountryPassportCard passport={passport} onOpenModal={() => setModalOpen(true)} />
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/50 backdrop-blur-[2px]"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="standalone-passport-card-title"
        >
          <div
            className="animate-gentle-appear relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] shadow-xl p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#3A543D] mb-1">
                  Shareable Country Passport PNG
                </p>
                <h2
                  id="standalone-passport-card-title"
                  className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] flex items-center gap-2 break-words"
                >
                  <CountryFlagIcon code={myCountry.code} className="w-6 h-4 shrink-0" />
                  <span>
                    {myCountry.code === 'WLD'
                      ? 'Sunbeam Country Passport'
                      : `${myCountry.name} Passport`}
                  </span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close passport modal"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] text-[#2D2622] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#E4DACE] bg-[#FFFDF9] mb-4 mx-auto max-w-[340px]">
              <canvas
                ref={canvasRef}
                className="w-full h-auto block"
                aria-label="Generated Country Passport PNG"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Download PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer"
                >
                  {imgState === 'copied' ? (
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
                  href={tweetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold w-full sm:w-auto"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Copy Image + Open X</span>
                </a>
              </div>

              {imgState === 'copied' && (
                <p className="text-[11px] font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-3 py-2">
                  2x Retina PNG copied! Paste (Ctrl/Cmd + V) directly into your X post.
                </p>
              )}
              {imgState === 'unsupported' && (
                <p className="text-[11px] font-medium text-[#7A5410] bg-[#FBF2DC] border border-[#E5D39E] rounded-xl px-3 py-2">
                  Image clipboard copy was blocked by this browser—tap Download PNG above to attach your passport in X.
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C5047] hover:text-[#2D2622] cursor-pointer py-1"
                >
                  {textCopied ? (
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
    </>
  );
}

