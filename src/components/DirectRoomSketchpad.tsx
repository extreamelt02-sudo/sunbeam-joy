import { PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Unsubscribe } from 'firebase/firestore';
import {
  Clock,
  Download,
  Eraser,
  MessageCircle,
  Palette,
  Play,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { getSunbeamOriginUrl } from '../data/content';
import {
  SKETCH_GUESS_ROUND_SECONDS,
  buildSketchGuessHintMask,
  getSketchGuessPromptById,
} from '../data/sketchGuessPrompts';
import {
  DirectRoom,
  DirectRoomParticipant,
  DirectRoomStroke,
  SketchGuessMode,
  clearDirectRoomSketchpad,
  finishSketchGuessTimeout,
  formatFriendlyDirectRoomError,
  isDirectRoomExpired,
  sendDirectRoomStrokeBatch,
  setDirectRoomSketchMode,
  startSketchGuessTurn,
  subscribeDirectRoomStrokes,
} from '../services/directRoomService';
import { triggerPastelConfetti } from '../utils/confetti';
import { playSfx } from '../utils/sfx';
import {
  CANVAS_FONT_SANS,
  downloadCanvasAsPng,
  releaseCanvasMemory,
  setupHiDpiCanvas,
} from '../utils/studyAndLyricCards';

interface DirectRoomSketchpadProps {
  room: DirectRoom;
  visitorId: string;
  myDisplayLabel: string;
  activeSeats?: DirectRoomParticipant[];
  onFocusChatInput?: () => void;
  onError: (msg: string | null) => void;
}

const DOODLE_COLORS: { hex: string; label: string }[] = [
  { hex: '#2D2622', label: 'Espresso' },
  { hex: '#3A543D', label: 'Forest Sage' },
  { hex: '#AC5338', label: 'Terracotta' },
  { hex: '#D49B35', label: 'Marigold' },
  { hex: '#3B6A94', label: 'Slate Blue' },
  { hex: '#6F5296', label: 'Lavender' },
  { hex: '#A64660', label: 'Berry Rose' },
  { hex: '#FFFDF9', label: 'Paper Eraser' },
];

const BRUSH_SIZES: { size: number; label: string }[] = [
  { size: 4, label: 'Fine' },
  { size: 8, label: 'Medium' },
  { size: 16, label: 'Bold' },
];

const LOGICAL_WIDTH = 1000;
const LOGICAL_HEIGHT = 600;
const FLUSH_INTERVAL_MS = 220;
const MAX_POINTS_PER_BATCH = 64; // 128 flattened ints (strictly <= 160 Firestore limit)

function makeStrokeId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `stk_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function drawNormalizedStroke(
  ctx: CanvasRenderingContext2D,
  points: number[],
  color: string,
  width: number,
  canvasW: number,
  canvasH: number,
): void {
  if (points.length < 2) return;
  const scaleX = canvasW / 1000;
  const scaleY = canvasH / 1000;
  const strokeW = Math.max(1.5, (width * canvasW) / 680);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (points.length === 2) {
    ctx.beginPath();
    ctx.arc(points[0] * scaleX, points[1] * scaleY, strokeW * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0] * scaleX, points[1] * scaleY);
  for (let i = 2; i < points.length - 2; i += 2) {
    const xCurr = points[i] * scaleX;
    const yCurr = points[i + 1] * scaleY;
    const xNext = points[i + 2] * scaleX;
    const yNext = points[i + 3] * scaleY;
    const midX = (xCurr + xNext) * 0.5;
    const midY = (yCurr + yNext) * 0.5;
    ctx.quadraticCurveTo(xCurr, yCurr, midX, midY);
  }
  const lastX = points[points.length - 2] * scaleX;
  const lastY = points[points.length - 1] * scaleY;
  ctx.lineTo(lastX, lastY);
  ctx.stroke();
  ctx.restore();
}

export function DirectRoomSketchpad({
  room,
  visitorId,
  myDisplayLabel,
  activeSeats = [],
  onFocusChatInput,
  onError,
}: DirectRoomSketchpadProps) {
  const [brushColor, setBrushColor] = useState('#2D2622');
  const [brushWidth, setBrushWidth] = useState(8);
  const [strokes, setStrokes] = useState<DirectRoomStroke[]>([]);
  const [optimisticStrokes, setOptimisticStrokes] = useState<DirectRoomStroke[]>([]);
  const [clearingCanvas, setClearingCanvas] = useState(false);
  const [busyMode, setBusyMode] = useState(false);
  const [busyTurn, setBusyTurn] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const pendingPointsRef = useRef<number[]>([]);
  const flushTimerRef = useRef<number | null>(null);
  const lastPointRef = useRef<[number, number] | null>(null);
  const latestRoomRef = useRef(room);
  latestRoomRef.current = room;
  const unsubRef = useRef<Unsubscribe | null>(null);
  const mountedRef = useRef(true);
  const timeoutSubmittedRoundRef = useRef<number>(-1);
  const winCelebratedRoundRef = useRef<number>(-1);
  const initialMountRef = useRef(true);

  const isGuessMode = room.sketchGuessMode === 'guess';
  const isDrawingPhase = isGuessMode && room.sketchGuessStatus === 'drawing';
  const isDrawer = room.sketchGuessDrawerId === visitorId;
  const canDrawOnCanvas = !isDrawingPhase || isDrawer;

  const activeSeatIds = useMemo(() => activeSeats.map((s) => s.id), [activeSeats]);

  const activePrompt = useMemo(
    () => (room.sketchGuessPromptId ? getSketchGuessPromptById(room.sketchGuessPromptId) : null),
    [room.sketchGuessPromptId],
  );

  const secondsLeft = useMemo(() => {
    if (!isDrawingPhase || !room.sketchGuessEndsAtMs) return 0;
    return Math.max(0, Math.ceil((room.sketchGuessEndsAtMs - nowMs) / 1000));
  }, [isDrawingPhase, room.sketchGuessEndsAtMs, nowMs]);

  useEffect(() => {
    if (!isDrawingPhase) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(id);
  }, [isDrawingPhase, room.sketchGuessRound, room.sketchGuessEndsAtMs]);

  // Trigger timeout transition cleanly when 60s expires
  useEffect(() => {
    if (!isDrawingPhase || !room.sketchGuessEndsAtMs) return;
    if (nowMs < room.sketchGuessEndsAtMs) return;
    if (timeoutSubmittedRoundRef.current === room.sketchGuessRound) return;

    const delayMs = isDrawer ? 100 : 1400;
    const timer = window.setTimeout(() => {
      const curr = latestRoomRef.current;
      if (
        curr.sketchGuessMode !== 'guess' ||
        curr.sketchGuessStatus !== 'drawing' ||
        Date.now() < curr.sketchGuessEndsAtMs
      ) {
        return;
      }
      timeoutSubmittedRoundRef.current = curr.sketchGuessRound;
      void finishSketchGuessTimeout(curr, { activeSeatIds }).catch(() => {
        // Non-blocking timeout completion
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isDrawingPhase, isDrawer, nowMs, room.sketchGuessEndsAtMs, room.sketchGuessRound, activeSeatIds]);

  // Celebrate win / announce timeout cleanly once per round
  useEffect(() => {
    if (initialMountRef.current) {
      initialMountRef.current = false;
      if (room.sketchGuessStatus === 'won' || room.sketchGuessStatus === 'timeout') {
        winCelebratedRoundRef.current = room.sketchGuessRound;
      }
      return;
    }

    if (
      room.sketchGuessStatus === 'won' &&
      room.sketchGuessRound > 0 &&
      winCelebratedRoundRef.current !== room.sketchGuessRound
    ) {
      winCelebratedRoundRef.current = room.sketchGuessRound;
      playSfx('stage_clear');
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        triggerPastelConfetti(rect.left + rect.width * 0.5, rect.top + rect.height * 0.35);
      } else {
        triggerPastelConfetti();
      }
    } else if (
      room.sketchGuessStatus === 'timeout' &&
      room.sketchGuessRound > 0 &&
      winCelebratedRoundRef.current !== room.sketchGuessRound
    ) {
      winCelebratedRoundRef.current = room.sketchGuessRound;
      playSfx('hop');
    }
  }, [room.sketchGuessStatus, room.sketchGuessRound]);

  useEffect(() => {
    activePointerIdRef.current = null;
    lastPointRef.current = null;
    pendingPointsRef.current = [];
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    setOptimisticStrokes([]);
    timeoutSubmittedRoundRef.current = -1;
    winCelebratedRoundRef.current = -1;
    initialMountRef.current = true;
  }, [room.id]);

  useEffect(() => {
    const targetRoomId = room.id;
    if (unsubRef.current) {
      unsubRef.current();
      unsubRef.current = null;
    }
    if (room.status !== 'active' || isDirectRoomExpired(room)) {
      setStrokes([]);
      return;
    }

    unsubRef.current = subscribeDirectRoomStrokes(
      targetRoomId,
      room.sketchClearedAtMs,
      (confirmed) => {
        if (!mountedRef.current || latestRoomRef.current.id !== targetRoomId) return;
        const confirmedIds = new Set(confirmed.map((s) => s.id));
        setStrokes(confirmed);
        setOptimisticStrokes((prev) =>
          prev.filter(
            (s) =>
              !confirmedIds.has(s.id) &&
              !(room.sketchClearedAtMs > 0 && s.createdAtMs <= room.sketchClearedAtMs),
          ),
        );
      },
      (err) => {
        if (!mountedRef.current || latestRoomRef.current.id !== targetRoomId) return;
        onError(formatFriendlyDirectRoomError(err, 'Could not sync doodle strokes cleanly.'));
      },
    );

    return () => {
      if (unsubRef.current) {
        unsubRef.current();
        unsubRef.current = null;
      }
    };
  }, [room.id, room.status, room.sketchClearedAtMs, room.expiresAtMs, onError]);

  useEffect(() => {
    if (room.sketchClearedAtMs > 0) {
      setOptimisticStrokes((prev) => prev.filter((s) => s.createdAtMs > room.sketchClearedAtMs));
    }
  }, [room.sketchClearedAtMs]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activePointerIdRef.current = null;
      lastPointRef.current = null;
      pendingPointsRef.current = [];
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (unsubRef.current) {
        unsubRef.current();
        unsubRef.current = null;
      }
    };
  }, []);

  const allStrokes = useMemo(() => {
    const confirmedIds = new Set(strokes.map((s) => s.id));
    const pending = optimisticStrokes.filter(
      (s) =>
        !confirmedIds.has(s.id) &&
        !(room.sketchClearedAtMs > 0 && s.createdAtMs <= room.sketchClearedAtMs),
    );
    const merged = [...strokes, ...pending];
    merged.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return merged;
  }, [strokes, optimisticStrokes, room.sketchClearedAtMs]);

  const redrawCanvas = useCallback(
    (liveBatchPoints?: number[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Subtle cozy dot-grid paper texture
      ctx.fillStyle = '#EFE7DB';
      for (let gx = 40; gx < LOGICAL_WIDTH; gx += 40) {
        for (let gy = 40; gy < LOGICAL_HEIGHT; gy += 40) {
          ctx.fillRect(gx - 1, gy - 1, 2, 2);
        }
      }

      for (const stroke of allStrokes) {
        drawNormalizedStroke(
          ctx,
          stroke.points,
          stroke.color,
          stroke.width,
          LOGICAL_WIDTH,
          LOGICAL_HEIGHT,
        );
      }

      if (liveBatchPoints && liveBatchPoints.length >= 2) {
        drawNormalizedStroke(
          ctx,
          liveBatchPoints,
          brushColor,
          brushWidth,
          LOGICAL_WIDTH,
          LOGICAL_HEIGHT,
        );
      }
    },
    [allStrokes, brushColor, brushWidth],
  );

  useEffect(() => {
    redrawCanvas(pendingPointsRef.current.length >= 2 ? pendingPointsRef.current : undefined);
  }, [redrawCanvas]);

  const flushBatch = useCallback(
    (keepLastAnchor: boolean) => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }

      const pts = pendingPointsRef.current;
      if (pts.length < 2) {
        pendingPointsRef.current = [];
        return;
      }

      const lastX = pts[pts.length - 2];
      const lastY = pts[pts.length - 1];
      const batchPoints = pts.slice(0, 160);
      pendingPointsRef.current = keepLastAnchor ? [lastX, lastY] : [];

      const currRoom = latestRoomRef.current;
      const createdAtMs = Math.max(Date.now(), currRoom.sketchClearedAtMs + 2);
      const strokeRecord: DirectRoomStroke = {
        id: makeStrokeId(),
        roomId: currRoom.id,
        authorVisitorId: visitorId,
        authorLabel: myDisplayLabel || 'Friend',
        color: brushColor,
        width: brushWidth,
        points: batchPoints,
        expiresAtMs: currRoom.expiresAtMs,
        createdAtMs,
      };

      if (!mountedRef.current) return;
      setOptimisticStrokes((prev) => [...prev.slice(-80), strokeRecord]);

      void sendDirectRoomStrokeBatch(currRoom, {
        strokeId: strokeRecord.id,
        authorVisitorId: strokeRecord.authorVisitorId,
        authorLabel: strokeRecord.authorLabel,
        color: strokeRecord.color,
        width: strokeRecord.width,
        points: strokeRecord.points,
        createdAtMs: strokeRecord.createdAtMs,
      }).catch((err) => {
        if (!mountedRef.current) return;
        onError(formatFriendlyDirectRoomError(err, 'Could not save doodle stroke right now.'));
      });
    },
    [visitorId, myDisplayLabel, brushColor, brushWidth, onError],
  );

  const getNormalizedPoint = (ev: PointerEvent<HTMLCanvasElement>): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = Math.max(0, Math.min(1000, Math.round(((ev.clientX - rect.left) / rect.width) * 1000)));
    const ny = Math.max(0, Math.min(1000, Math.round(((ev.clientY - rect.top) / rect.height) * 1000)));
    return [nx, ny];
  };

  const handlePointerDown = (ev: PointerEvent<HTMLCanvasElement>) => {
    if (!canDrawOnCanvas) return;
    if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return;
    if (activePointerIdRef.current !== null) return;
    const pt = getNormalizedPoint(ev);
    if (!pt) return;

    activePointerIdRef.current = ev.pointerId;
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore capture errors on older browsers
    }

    lastPointRef.current = pt;
    pendingPointsRef.current = [pt[0], pt[1]];
    redrawCanvas(pendingPointsRef.current);

    if (flushTimerRef.current === null) {
      flushTimerRef.current = window.setTimeout(() => {
        flushBatch(true);
      }, FLUSH_INTERVAL_MS);
    }
  };

  const handlePointerMove = (ev: PointerEvent<HTMLCanvasElement>) => {
    if (!canDrawOnCanvas) return;
    if (activePointerIdRef.current !== ev.pointerId) return;
    const pt = getNormalizedPoint(ev);
    if (!pt) return;

    const prev = lastPointRef.current;
    if (prev && Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) < 4) {
      return;
    }

    lastPointRef.current = pt;
    pendingPointsRef.current.push(pt[0], pt[1]);
    redrawCanvas(pendingPointsRef.current);

    if (pendingPointsRef.current.length >= MAX_POINTS_PER_BATCH * 2) {
      flushBatch(true);
    } else if (flushTimerRef.current === null) {
      flushTimerRef.current = window.setTimeout(() => {
        flushBatch(true);
      }, FLUSH_INTERVAL_MS);
    }
  };

  const finishPointerStroke = (ev: PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdRef.current !== ev.pointerId) return;
    activePointerIdRef.current = null;
    lastPointRef.current = null;
    try {
      if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
        ev.currentTarget.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // Ignore capture release errors
    }
    flushBatch(false);
  };

  const handleClearCanvas = async () => {
    if (clearingCanvas || !canDrawOnCanvas) return;
    onError(null);
    setClearingCanvas(true);
    pendingPointsRef.current = [];
    setOptimisticStrokes([]);
    playSfx('hop');
    try {
      await clearDirectRoomSketchpad(room);
    } catch (err) {
      if (mountedRef.current) {
        onError(formatFriendlyDirectRoomError(err, 'Could not clear the shared canvas right now.'));
      }
    } finally {
      if (mountedRef.current) setClearingCanvas(false);
    }
  };

  const handleToggleMode = async (mode: SketchGuessMode) => {
    if (busyMode || room.sketchGuessMode === mode) return;
    onError(null);
    setBusyMode(true);
    playSfx('hop');
    try {
      await setDirectRoomSketchMode(room, mode);
    } catch (err) {
      if (mountedRef.current) {
        onError(formatFriendlyDirectRoomError(err, 'Could not switch doodle mode right now.'));
      }
    } finally {
      if (mountedRef.current) setBusyMode(false);
    }
  };

  const handleStartMyTurn = async () => {
    if (busyTurn) return;
    onError(null);
    setBusyTurn(true);
    pendingPointsRef.current = [];
    setOptimisticStrokes([]);
    playSfx('chime');
    try {
      await startSketchGuessTurn(room, {
        drawerId: visitorId,
        drawerLabel: myDisplayLabel || 'Artist',
      });
    } catch (err) {
      if (mountedRef.current) {
        onError(
          formatFriendlyDirectRoomError(err, 'Could not start your Sketch-Guess turn right now.'),
        );
      }
    } finally {
      if (mountedRef.current) setBusyTurn(false);
    }
  };

  const handleSaveDoodlePng = async () => {
    const exportCanvas = document.createElement('canvas');
    try {
      const ctx = setupHiDpiCanvas(exportCanvas, LOGICAL_WIDTH, LOGICAL_HEIGHT, 2);
      if (!ctx) return;

      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      for (const stroke of allStrokes) {
        drawNormalizedStroke(
          ctx,
          stroke.points,
          stroke.color,
          stroke.width,
          LOGICAL_WIDTH,
          LOGICAL_HEIGHT,
        );
      }

      // High-contrast cozy card border & dynamic window.location.origin footer
      ctx.strokeStyle = '#2D2622';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, LOGICAL_WIDTH - 6, LOGICAL_HEIGHT - 6);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1F3B24';
      ctx.font = `700 18px ${CANVAS_FONT_SANS}`;
      ctx.fillText(
        `${getSunbeamOriginUrl()} · Shared Doodle`,
        LOGICAL_WIDTH - 24,
        LOGICAL_HEIGHT - 20,
      );

      const ok = await downloadCanvasAsPng(exportCanvas, 'sunbeam-room-doodle.png');
      if (ok) playSfx('chime');
    } finally {
      releaseCanvasMemory(exportCanvas);
    }
  };

  const scoreboardEntries = useMemo(() => {
    const labelById = new Map<string, string>();
    if (room.creatorVisitorId) {
      labelById.set(room.creatorVisitorId, room.creatorLabel || room.creatorPet.petName || 'Host');
    }
    if (room.guestVisitorId) {
      labelById.set(room.guestVisitorId, room.guestLabel || 'Guest');
    }
    for (const seat of activeSeats) {
      labelById.set(seat.id, seat.label);
    }
    labelById.set(visitorId, myDisplayLabel || 'You');

    const ids = new Set<string>([
      ...activeSeats.map((s) => s.id),
      ...Object.keys(room.sketchGuessScores || {}),
    ]);
    return Array.from(ids)
      .map((id) => ({
        id,
        label: labelById.get(id) || 'Friend',
        score: room.sketchGuessScores?.[id] ?? 0,
        isSelf: id === visitorId,
      }))
      .sort((a, b) => b.score - a.score || (a.isSelf ? -1 : 1));
  }, [activeSeats, room.sketchGuessScores, room.creatorVisitorId, room.creatorLabel, room.creatorPet.petName, room.guestVisitorId, room.guestLabel, visitorId, myDisplayLabel]);

  const hintInfo = useMemo(
    () =>
      activePrompt
        ? buildSketchGuessHintMask(activePrompt.prompt, secondsLeft > 0 && secondsLeft <= 20)
        : null,
    [activePrompt, secondsLeft],
  );

  const nextSuggestedDrawerLabel = useMemo(() => {
    if (!room.sketchGuessNextDrawerId) return '';
    if (room.sketchGuessNextDrawerId === visitorId) return myDisplayLabel || 'You';
    return activeSeats.find((s) => s.id === room.sketchGuessNextDrawerId)?.label || 'Next friend';
  }, [room.sketchGuessNextDrawerId, visitorId, myDisplayLabel, activeSeats]);

  return (
    <div className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-3.5 sm:p-4 space-y-3 min-w-0">
      {/* Header + Free Draw / Sketch-Guess Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#3A543D] flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isGuessMode ? 'Quick Sketch-Guess · Pictionary Mode' : 'Shared Doodle Canvas · Live Sync'}
            </span>
          </p>
          <p className="text-xs text-[#5C5047]">
            {isGuessMode
              ? 'One player draws a secret prompt for 60s while everyone guesses in chat below!'
              : 'Everyone in this room can pick colors & sketch together in real time.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto max-w-full">
          <div
            role="group"
            aria-label="Canvas game mode"
            className="inline-flex items-center rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] p-0.5"
          >
            <button
              type="button"
              disabled={busyMode}
              aria-pressed={!isGuessMode}
              onClick={() => void handleToggleMode('free')}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                !isGuessMode
                  ? 'bg-[#3A543D] text-[#FFFDF9]'
                  : 'text-[#5C5047] hover:text-[#2D2622]'
              }`}
            >
              Free Draw
            </button>
            <button
              type="button"
              disabled={busyMode}
              aria-pressed={isGuessMode}
              onClick={() => void handleToggleMode('guess')}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                isGuessMode
                  ? 'bg-[#AC5338] text-[#FFFDF9]'
                  : 'text-[#5C5047] hover:text-[#2D2622]'
              }`}
            >
              Sketch-Guess 🎯
            </button>
          </div>

          <button
            type="button"
            disabled={clearingCanvas || !canDrawOnCanvas}
            onClick={() => void handleClearCanvas()}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E2B7A9] bg-[#F7E8E2] hover:bg-[#F0D7CE] disabled:opacity-50 text-xs font-semibold text-[#AC5338] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{clearingCanvas ? 'Clearing...' : 'Clear Canvas'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveDoodlePng()}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Doodle PNG</span>
          </button>
        </div>
      </div>

      {/* Quick Sketch-Guess Round Hud */}
      {isGuessMode && (
        <div className="rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] p-3 space-y-2.5 min-w-0">
          {/* Scoreboard row */}
          {scoreboardEntries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#5C5047] mr-1">
                <Trophy className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                <span>Scores:</span>
              </span>
              {scoreboardEntries.map((entry) => (
                <span
                  key={entry.id}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-semibold tabular-nums ${
                    entry.isSelf
                      ? 'border-[#3A543D] bg-[#E3ECE4] text-[#29422C]'
                      : 'border-[#DFD5C6] bg-[#FFFDF9] text-[#2D2622]'
                  }`}
                >
                  <span className="truncate max-w-[110px]">{entry.label}</span>
                  <span>{entry.score}</span>
                </span>
              ))}
            </div>
          )}

          {/* Round State Card */}
          {room.sketchGuessStatus === 'idle' && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#2D2622]">
                  Ready for Round {room.sketchGuessRound + 1}?
                </p>
                <p className="text-[11px] text-[#5C5047]">
                  Take the pen to reveal a secret prompt and sketch it in {SKETCH_GUESS_ROUND_SECONDS}s!
                </p>
              </div>
              <button
                type="button"
                disabled={busyTurn}
                onClick={() => void handleStartMyTurn()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer shrink-0 w-full sm:w-auto"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busyTurn ? 'Starting...' : 'Start My Turn to Draw'}</span>
              </button>
            </div>
          )}

          {isDrawingPhase && (
            <div
              className={`rounded-xl border-2 px-3.5 py-2.5 space-y-1.5 ${
                isDrawer
                  ? 'border-[#3A543D] bg-[#E3ECE4]/70'
                  : 'border-[#E2B7A9] bg-[#FFF8F6]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#29422C]">
                  Round {room.sketchGuessRound} · {isDrawer ? 'Your Secret Prompt' : `${room.sketchGuessDrawerLabel} is drawing`}
                </span>
                <span
                  aria-live="polite"
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold tabular-nums ${
                    secondsLeft <= 10
                      ? 'bg-[#AC5338] text-[#FFFDF9] animate-pulse'
                      : 'bg-[#FFFDF9] border border-[#DFD5C6] text-[#2D2622]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{secondsLeft}s</span>
                </span>
              </div>

              {isDrawer && activePrompt ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-lg sm:text-xl font-bold text-[#2D2622] break-words">
                    Draw: “{activePrompt.prompt}”
                  </p>
                  <span className="text-[11px] font-medium text-[#3A543D]">
                    {activePrompt.category} · Keep drawing! (+1 pt if guessed)
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    {activePrompt && hintInfo && (
                      <p className="text-xs font-semibold text-[#2D2622]">
                        Clue ({activePrompt.category}):{' '}
                        <span className="font-mono tracking-wider text-[#AC5338]">
                          {hintInfo.blankPattern}
                        </span>{' '}
                        <span className="text-[#6B5E55] font-normal">· {hintInfo.letterHint}</span>
                      </p>
                    )}
                    <p className="text-[11px] text-[#5C5047]">
                      Type your guess in the room chat below (original or translated word matches)!
                    </p>
                  </div>
                  {onFocusChatInput && (
                    <button
                      type="button"
                      onClick={onFocusChatInput}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Guess in Chat</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {(room.sketchGuessStatus === 'won' || room.sketchGuessStatus === 'timeout') && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4]/75 px-3.5 py-2.5">
              <div className="min-w-0 flex-1 space-y-0.5">
                {room.sketchGuessStatus === 'won' ? (
                  <p className="text-xs sm:text-sm font-semibold text-[#29422C] flex flex-wrap items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                    <span>
                      {room.sketchGuessWinnerLabel} guessed “{room.sketchGuessWinnerWord}”! (+2 pts
                      guesser · +1 pt {room.sketchGuessDrawerLabel})
                    </span>
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm font-semibold text-[#2D2622]">
                    Time’s up! The secret doodle was “{room.sketchGuessWinnerWord}”.
                  </p>
                )}
                {nextSuggestedDrawerLabel && (
                  <p className="text-[11px] text-[#3A543D]">
                    Suggested next artist: <strong>{nextSuggestedDrawerLabel}</strong>
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={busyTurn}
                onClick={() => void handleStartMyTurn()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer shrink-0"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {busyTurn
                    ? 'Starting...'
                    : room.sketchGuessNextDrawerId === visitorId
                      ? 'Start Your Turn Next 🎨'
                      : 'Start My Turn to Draw'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Brush Colors + Brush Sizes */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#EDE5D9] bg-[#FAF7F2] px-3 py-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Brush color">
          {DOODLE_COLORS.map((swatch) => {
            const isSelected = brushColor === swatch.hex;
            const isEraser = swatch.hex === '#FFFDF9';
            return (
              <button
                key={swatch.hex}
                type="button"
                disabled={!canDrawOnCanvas}
                aria-label={swatch.label}
                aria-pressed={isSelected}
                title={swatch.label}
                onClick={() => setBrushColor(swatch.hex)}
                style={{ backgroundColor: swatch.hex }}
                className={`w-8 h-8 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform disabled:opacity-50 ${
                  isSelected
                    ? 'scale-110 border-[#2D2622] ring-2 ring-[#3A543D]/40'
                    : 'border-[#D9CBB8] hover:scale-105'
                }`}
              >
                {isEraser && <Eraser className="w-3.5 h-3.5 text-[#5C5047]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Brush size">
          {BRUSH_SIZES.map((b) => {
            const active = brushWidth === b.size;
            return (
              <button
                key={b.size}
                type="button"
                disabled={!canDrawOnCanvas}
                aria-pressed={active}
                onClick={() => setBrushWidth(b.size)}
                className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                    : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block rounded-full bg-current"
                  style={{
                    width: `${Math.max(4, Math.min(12, Math.round(b.size * 0.75)))}px`,
                    height: `${Math.max(4, Math.min(12, Math.round(b.size * 0.75)))}px`,
                  }}
                />
                <span>{b.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Drawing Canvas */}
      <div className="relative rounded-xl border-2 border-[#DFD5C6] bg-[#FFFDF9] overflow-hidden shadow-inner">
        <canvas
          ref={canvasRef}
          width={LOGICAL_WIDTH}
          height={LOGICAL_HEIGHT}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointerStroke}
          onPointerCancel={finishPointerStroke}
          aria-label="Shared Doodle Canvas"
          className={`w-full h-auto aspect-[5/3] block touch-none select-none ${
            canDrawOnCanvas ? 'cursor-crosshair' : 'cursor-not-allowed'
          }`}
        />
      </div>
    </div>
  );
}
