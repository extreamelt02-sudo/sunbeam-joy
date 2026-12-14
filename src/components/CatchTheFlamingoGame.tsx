import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coffee,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Rocket,
  Share2,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  COSMIC_RARE_PALETTES,
  FLAMINGO_EXPEDITION_SENTENCES,
  SUPPORT_CONFIG,
} from '../data/content';
import { SanctuaryStudioState } from '../services/sunbeamStore';
import {
  DAILY_HIGH_SCORE_BONUS_SUN_DROPS,
  RecordArcadeScoreResult,
  readArcadePersonalBests,
  recordArcadeScore,
  seedArcadePersonalBest,
  subscribeArcadePersonalBests,
} from '../utils/arcadePersonalBests';
import { triggerPastelConfetti } from '../utils/confetti';
import { emitSunbeamPetEvent, playSfx } from '../utils/sfx';
import { ProceduralAnimalSvg } from './ProceduralAnimals';

export type FlamingoDifficulty = 'breezy' | 'starlight' | 'comet';

export interface FlamingoVictoryDetails {
  difficulty: FlamingoDifficulty;
  maxCombo: number;
  comboBroken: boolean;
  starShardsEarned: number;
}

type GamePhase = 'menu' | 'stage1' | 'stage2' | 'stage3' | 'victory' | 'timeout';
type CosmicShapeKind = 'triangle' | 'circle' | 'square' | 'hexagon' | 'star' | 'hazard';

interface MathPuzzle {
  prompt: string;
  answer: number;
  choices: number[];
}

interface FloatingShape {
  id: number;
  kind: CosmicShapeKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  hue: string;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface CatchTheFlamingoGameProps {
  isOpen: boolean;
  studio: SanctuaryStudioState;
  onClose: () => void;
  onVictory: (
    score: number,
    unlockedColorId: string | null,
    details?: FlamingoVictoryDetails,
  ) => void;
  onDailyHighScoreBonus?: (summary: string) => void;
  onTipClicked?: () => void;
  onOpenShareCard?: (highlight: string, statBadge?: string) => void;
}

const DIFFICULTY_META: Record<
  FlamingoDifficulty,
  {
    label: string;
    subtitle: string;
    mathSeconds: number;
    typingSeconds: number;
    shapeSeconds: number;
    targetTriangles: number;
    speedScale: number;
    scoreMultiplier: number;
    starShardsBase: number;
    hazardCount: number;
  }
> = {
  breezy: {
    label: 'Breezy',
    subtitle: 'Gentle star drift (+1⭐ on zero breaks)',
    mathSeconds: 30,
    typingSeconds: 40,
    shapeSeconds: 32,
    targetTriangles: 8,
    speedScale: 0.85,
    scoreMultiplier: 1,
    starShardsBase: 0,
    hazardCount: 1,
  },
  starlight: {
    label: 'Starlight',
    subtitle: 'Balanced pace (+1⭐ clear, +1⭐ zero-break)',
    mathSeconds: 22,
    typingSeconds: 28,
    shapeSeconds: 24,
    targetTriangles: 10,
    speedScale: 1.15,
    scoreMultiplier: 1.4,
    starShardsBase: 1,
    hazardCount: 2,
  },
  comet: {
    label: 'Comet Rush',
    subtitle: 'Blazing comets & hazards (+2⭐ clear, +1⭐ zero-break)',
    mathSeconds: 15,
    typingSeconds: 19,
    shapeSeconds: 19,
    targetTriangles: 14,
    speedScale: 1.65,
    scoreMultiplier: 2.0,
    starShardsBase: 2,
    hazardCount: 3,
  },
};

function generateMathPuzzles(difficulty: FlamingoDifficulty): MathPuzzle[] {
  const puzzles: MathPuzzle[] = [];
  for (let i = 0; i < 3; i++) {
    let a = 0;
    let b = 0;
    let op: '+' | '-' | '×' = '+';
    let answer = 0;
    let prompt = '';

    if (i === 0) {
      a =
        difficulty === 'breezy'
          ? 8 + Math.floor(Math.random() * 14)
          : difficulty === 'starlight'
            ? 14 + Math.floor(Math.random() * 25)
            : 26 + Math.floor(Math.random() * 44);
      b =
        difficulty === 'breezy'
          ? 5 + Math.floor(Math.random() * 12)
          : difficulty === 'starlight'
            ? 9 + Math.floor(Math.random() * 21)
            : 15 + Math.floor(Math.random() * 32);
      op = '+';
      answer = a + b;
      prompt = `${a} + ${b}`;
    } else if (i === 1) {
      a =
        difficulty === 'breezy'
          ? 22 + Math.floor(Math.random() * 18)
          : difficulty === 'starlight'
            ? 34 + Math.floor(Math.random() * 35)
            : 54 + Math.floor(Math.random() * 45);
      b =
        difficulty === 'breezy'
          ? 6 + Math.floor(Math.random() * 11)
          : difficulty === 'starlight'
            ? 11 + Math.floor(Math.random() * 19)
            : 17 + Math.floor(Math.random() * 26);
      op = '-';
      answer = a - b;
      prompt = `${a} ${op} ${b}`;
    } else {
      a =
        difficulty === 'breezy'
          ? 3 + Math.floor(Math.random() * 6)
          : difficulty === 'starlight'
            ? 5 + Math.floor(Math.random() * 8)
            : 7 + Math.floor(Math.random() * 9);
      b =
        difficulty === 'breezy'
          ? 3 + Math.floor(Math.random() * 5)
          : difficulty === 'starlight'
            ? 4 + Math.floor(Math.random() * 8)
            : 6 + Math.floor(Math.random() * 8);
      op = '×';
      answer = a * b;
      prompt = `${a} ${op} ${b}`;
    }

    const choiceSet = new Set<number>([answer]);
    while (choiceSet.size < 4) {
      const offset = (Math.floor(Math.random() * 9) + 1) * (Math.random() > 0.5 ? 1 : -1);
      const candidate = Math.max(1, answer + offset);
      choiceSet.add(candidate);
    }
    const choices = Array.from(choiceSet).sort(() => Math.random() - 0.5);
    puzzles.push({ prompt, answer, choices });
  }
  return puzzles;
}

function drawRegularPolygon(
  ctx: CanvasRenderingContext2D,
  sides: number,
  radius: number,
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const theta = (i * 2 * Math.PI) / sides - Math.PI / 2;
    const px = Math.cos(theta) * radius;
    const py = Math.sin(theta) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawStar(ctx: CanvasRenderingContext2D, spikes: number, outerR: number, innerR: number) {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const theta = (i * Math.PI) / spikes - Math.PI / 2;
    const px = Math.cos(theta) * r;
    const py = Math.sin(theta) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function CatchTheFlamingoGame({
  isOpen,
  studio,
  onClose,
  onVictory,
  onDailyHighScoreBonus,
  onTipClicked,
  onOpenShareCard,
}: CatchTheFlamingoGameProps) {
  const [difficulty, setDifficulty] = useState<FlamingoDifficulty>('starlight');
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [lastActiveStage, setLastActiveStage] = useState<'stage1' | 'stage2' | 'stage3'>('stage1');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(22);
  const [totalStageTime, setTotalStageTime] = useState(22);
  const [unlockedColorId, setUnlockedColorId] = useState<string | null>(null);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [comboBroken, setComboBroken] = useState(false);
  const [lastWinShards, setLastWinShards] = useState(0);
  const [localFlamingoPb, setLocalFlamingoPb] = useState<number>(
    () => readArcadePersonalBests().bests.flamingo ?? 0,
  );
  const [lastWinPbResult, setLastWinPbResult] = useState<RecordArcadeScoreResult | null>(null);

  useEffect(() => {
    if (studio.flamingoBestScore > 0) {
      const seeded = seedArcadePersonalBest('flamingo', studio.flamingoBestScore);
      setLocalFlamingoPb(seeded.bests.flamingo ?? studio.flamingoBestScore);
    }
    return subscribeArcadePersonalBests((s) => {
      setLocalFlamingoPb(s.bests.flamingo ?? 0);
    });
  }, [studio.flamingoBestScore]);

  useEffect(() => {
    if (!isOpen) setLastWinPbResult(null);
  }, [isOpen]);

  // Stage 1: Math Lock
  const [mathPuzzles, setMathPuzzles] = useState<MathPuzzle[]>(() =>
    generateMathPuzzles('starlight'),
  );
  const [mathIndex, setMathIndex] = useState(0);
  const [mathInput, setMathInput] = useState('');
  const [mathFeedback, setMathFeedback] = useState<string | null>(null);

  // Stage 2: Comet Sentence Sprint
  const [targetSentence, setTargetSentence] = useState(FLAMINGO_EXPEDITION_SENTENCES[0]);
  const [typedText, setTypedText] = useState('');
  const typingInputRef = useRef<HTMLInputElement | null>(null);

  // Stage 3: Cosmic Triangle Filter
  const [trianglesCaught, setTrianglesCaught] = useState(0);
  const [stage3Hint, setStage3Hint] = useState<string | null>(null);

  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const shapeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const shapesRef = useRef<FloatingShape[]>([]);
  const burstsRef = useRef<BurstParticle[]>([]);
  const nextShapeIdRef = useRef(1);
  const timersRef = useRef<number[]>([]);
  const hitstopUntilRef = useRef(0);
  const shakeRef = useRef(0);
  const comboRef = useRef(0);
  const maxComboRef = useRef(0);
  const comboBrokenRef = useRef(false);
  const trianglesCaughtRef = useRef(0);

  const cfg = DIFFICULTY_META[difficulty];

  const unlockedColorMeta = useMemo(
    () => COSMIC_RARE_PALETTES.find((c) => c.id === unlockedColorId) ?? null,
    [unlockedColorId],
  );

  const recordComboHit = useCallback(() => {
    const next = comboRef.current + 1;
    comboRef.current = next;
    maxComboRef.current = Math.max(maxComboRef.current, next);
    setCombo(next);
    setMaxCombo(maxComboRef.current);
    return next;
  }, []);

  const triggerComboBreak = useCallback(() => {
    if (comboRef.current > 0) {
      playSfx('combo_break');
    } else {
      playSfx('hazard');
    }
    comboRef.current = 0;
    comboBrokenRef.current = true;
    setCombo(0);
    setComboBroken(true);
  }, []);

  // Proximity meter (0 to 100%)
  const proximityPercent = useMemo(() => {
    if (phase === 'menu') return 8;
    if (phase === 'stage1') return 12 + Math.round((mathIndex / 3) * 23);
    if (phase === 'stage2') {
      const ratio = targetSentence.length > 0 ? typedText.length / targetSentence.length : 0;
      return 35 + Math.round(ratio * 35);
    }
    if (phase === 'stage3') {
      return 70 + Math.round((trianglesCaught / cfg.targetTriangles) * 28);
    }
    if (phase === 'victory') return 100;
    return 40;
  }, [phase, mathIndex, typedText.length, targetSentence.length, trianglesCaught, cfg.targetTriangles]);

  // Reset to menu whenever opened fresh and clear pending transition timers on close/unmount
  useEffect(() => {
    if (!isOpen) {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      return;
    }
    setPhase('menu');
    setScore(0);
    setUnlockedColorId(null);
    setMathFeedback(null);
    setStage3Hint(null);
    setCombo(0);
    setMaxCombo(0);
    setComboBroken(false);
    setLastWinShards(0);
    comboRef.current = 0;
    maxComboRef.current = 0;
    comboBrokenRef.current = false;
    trianglesCaughtRef.current = 0;
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [isOpen]);

  // Parallax Milky Way backdrop loop
  useEffect(() => {
    if (!isOpen) return;
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 115 }, (_, idx) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.7 + (idx % 3) * 0.75,
      speed: (0.16 + (idx % 4) * 0.14) * (prefersReduced ? 0.15 : 1),
      alpha: 0.35 + Math.random() * 0.65,
    }));

    let rafId = 0;
    let tick = 0;

    const renderBg = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = window.requestAnimationFrame(renderBg);
        return;
      }
      const w = window.innerWidth;
      const h = window.innerHeight;
      tick += 0.015;

      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#13162D');
      grad.addColorStop(0.5, '#201F44');
      grad.addColorStop(1, '#31254D');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Soft Milky Way diagonal glow band
      ctx.save();
      ctx.translate(w * 0.5, h * 0.45);
      ctx.rotate(-0.34);
      const ribbon = ctx.createLinearGradient(-w, -90, w, 90);
      ribbon.addColorStop(0, 'rgba(243, 198, 128, 0.02)');
      ribbon.addColorStop(0.45, 'rgba(245, 169, 184, 0.14)');
      ribbon.addColorStop(0.65, 'rgba(130, 178, 240, 0.13)');
      ribbon.addColorStop(1, 'rgba(243, 198, 128, 0.02)');
      ctx.fillStyle = ribbon;
      ctx.fillRect(-w, -135, w * 2, 270);
      ctx.restore();

      // Multi-depth drifting stars
      for (const s of stars) {
        s.x -= s.speed * (phase === 'stage1' || phase === 'stage2' || phase === 'stage3' ? 2.2 : 1);
        if (s.x < -8) {
          s.x = w + 8;
          s.y = Math.random() * h;
        }
        const twinkle = 0.75 + Math.sin(tick + s.x * 0.02) * 0.25;
        ctx.fillStyle = `rgba(255, 248, 226, ${(s.alpha * twinkle).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(renderBg);
    };

    rafId = window.requestAnimationFrame(renderBg);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen, phase]);

  const startStage1 = useCallback(
    (diff: FlamingoDifficulty = difficulty) => {
      const m = DIFFICULTY_META[diff];
      setMathPuzzles(generateMathPuzzles(diff));
      setMathIndex(0);
      setMathInput('');
      setMathFeedback(null);
      setTimeLeft(m.mathSeconds);
      setTotalStageTime(m.mathSeconds);
      setLastActiveStage('stage1');
      setPhase('stage1');
    },
    [difficulty],
  );

  const startStage2 = useCallback(
    (diff: FlamingoDifficulty = difficulty) => {
      const m = DIFFICULTY_META[diff];
      const pick =
        FLAMINGO_EXPEDITION_SENTENCES[
          Math.floor(Math.random() * FLAMINGO_EXPEDITION_SENTENCES.length)
        ];
      setTargetSentence(pick);
      setTypedText('');
      setTimeLeft(m.typingSeconds);
      setTotalStageTime(m.typingSeconds);
      setLastActiveStage('stage2');
      setPhase('stage2');
      const focusTid = window.setTimeout(() => typingInputRef.current?.focus(), 60);
      timersRef.current.push(focusTid);
    },
    [difficulty],
  );

  const spawnShape = useCallback(
    (
      width: number,
      height: number,
      forceKind?: CosmicShapeKind,
    ): FloatingShape => {
      const nonTriangles: CosmicShapeKind[] = ['circle', 'square', 'hexagon', 'star'];
      const kind: CosmicShapeKind =
        forceKind ??
        (Math.random() < 0.34
          ? 'triangle'
          : nonTriangles[Math.floor(Math.random() * nonTriangles.length)]);

      const huesByKind: Record<CosmicShapeKind, string> = {
        triangle: '#F7C97E',
        circle: '#8AB4E8',
        square: '#B99CE3',
        hexagon: '#7BC8A4',
        star: '#F29EB1',
        hazard: '#E05347',
      };

      const progressBoost = 1 + trianglesCaughtRef.current * 0.045;
      const speedBase =
        (0.85 + Math.random() * 1.15) *
        cfg.speedScale *
        progressBoost *
        (kind === 'hazard' ? 1.28 : 1);
      const angleDir = Math.random() * Math.PI * 2;
      const triangleShrink = Math.min(6.5, trianglesCaughtRef.current * 0.42);
      const size =
        kind === 'triangle'
          ? Math.max(15.5, 23 - triangleShrink)
          : kind === 'hazard'
            ? 20
            : 21;

      return {
        id: nextShapeIdRef.current++,
        kind,
        x: 42 + Math.random() * Math.max(120, width - 84),
        y: 42 + Math.random() * Math.max(100, height - 84),
        vx: Math.cos(angleDir) * speedBase,
        vy: Math.sin(angleDir) * speedBase,
        size,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * (kind === 'hazard' ? 0.08 : 0.035),
        hue: huesByKind[kind],
      };
    },
    [cfg.speedScale],
  );

  const startStage3 = useCallback(
    (diff: FlamingoDifficulty = difficulty) => {
      const m = DIFFICULTY_META[diff];
      setTrianglesCaught(0);
      trianglesCaughtRef.current = 0;
      setStage3Hint(null);
      setTimeLeft(m.shapeSeconds);
      setTotalStageTime(m.shapeSeconds);
      setLastActiveStage('stage3');
      setPhase('stage3');
      burstsRef.current = [];
      hitstopUntilRef.current = 0;
      shakeRef.current = 0;

      const w = 680;
      const h = 330;
      const list: FloatingShape[] = [];
      for (let i = 0; i < 5; i++) {
        list.push(spawnShape(w, h, 'triangle'));
      }
      for (let i = 0; i < m.hazardCount; i++) {
        list.push(spawnShape(w, h, 'hazard'));
      }
      while (list.length < 16) {
        list.push(spawnShape(w, h));
      }
      shapesRef.current = list;
    },
    [difficulty, spawnShape],
  );

  const launchFullGame = () => {
    setScore(0);
    setUnlockedColorId(null);
    setCombo(0);
    setMaxCombo(0);
    setComboBroken(false);
    setLastWinShards(0);
    comboRef.current = 0;
    maxComboRef.current = 0;
    comboBrokenRef.current = false;
    trianglesCaughtRef.current = 0;
    playSfx('chime');
    startStage1(difficulty);
  };

  // Stage countdown timer
  useEffect(() => {
    if (!isOpen) return;
    if (phase !== 'stage1' && phase !== 'stage2' && phase !== 'stage3') return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase('timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isOpen, phase]);

  // Stage 3 Interactive Shapes Canvas Loop (hitstop + shake + hazard comets)
  useEffect(() => {
    if (!isOpen || phase !== 'stage3') return;
    const canvas = shapeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const W = 680;
    const H = 330;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;

    const drawArena = (now: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = window.requestAnimationFrame(drawArena);
        return;
      }

      const inHitstop = !prefersReduced && now < hitstopUntilRef.current;
      const shakeMag = prefersReduced ? 0 : shakeRef.current;
      const sx = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      const sy = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      shakeRef.current *= 0.82;

      ctx.save();
      ctx.clearRect(0, 0, W, H);
      ctx.translate(sx, sy);

      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, 'rgba(18, 22, 48, 0.94)');
      bgGrad.addColorStop(1, 'rgba(37, 29, 64, 0.94)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-10, -10, W + 20, H + 20);

      // Ensure at least 4 triangles exist
      const triangleCount = shapesRef.current.filter((s) => s.kind === 'triangle').length;
      if (triangleCount < 4) {
        shapesRef.current.push(spawnShape(W, H, 'triangle'));
      }

      for (const s of shapesRef.current) {
        if (!inHitstop) {
          s.x += s.vx;
          s.y += s.vy;
          s.angle += s.spin;

          if (s.x < s.size + 8) {
            s.x = s.size + 8;
            s.vx = Math.abs(s.vx);
          } else if (s.x > W - s.size - 8) {
            s.x = W - s.size - 8;
            s.vx = -Math.abs(s.vx);
          }
          if (s.y < s.size + 8) {
            s.y = s.size + 8;
            s.vy = Math.abs(s.vy);
          } else if (s.y > H - s.size - 8) {
            s.y = H - s.size - 8;
            s.vy = -Math.abs(s.vy);
          }
        }

        // Subtle comet trail for crimson hazard comets
        if (s.kind === 'hazard') {
          ctx.save();
          ctx.strokeStyle = 'rgba(224, 83, 71, 0.45)';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 8, s.y - s.vy * 8);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.fillStyle = s.hue;
        ctx.strokeStyle = s.kind === 'hazard' ? '#FFE0B5' : '#FFFDF9';
        ctx.lineWidth = s.kind === 'triangle' ? 2.4 : s.kind === 'hazard' ? 2.2 : 1.5;

        if (s.kind === 'triangle') {
          ctx.shadowColor = 'rgba(247, 201, 126, 0.65)';
          ctx.shadowBlur = 12;
          drawRegularPolygon(ctx, 3, s.size);
        } else if (s.kind === 'hazard') {
          ctx.shadowColor = 'rgba(224, 83, 71, 0.72)';
          ctx.shadowBlur = 14;
          drawStar(ctx, 4, s.size * 1.05, s.size * 0.44);
        } else if (s.kind === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, s.size * 0.88, 0, Math.PI * 2);
        } else if (s.kind === 'square') {
          ctx.beginPath();
          ctx.rect(-s.size * 0.78, -s.size * 0.78, s.size * 1.56, s.size * 1.56);
        } else if (s.kind === 'hexagon') {
          drawRegularPolygon(ctx, 6, s.size * 0.92);
        } else {
          drawStar(ctx, 5, s.size, s.size * 0.45);
        }

        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Draw tap burst particles
      burstsRef.current = burstsRef.current.filter((b) => b.life > 0.05);
      for (const b of burstsRef.current) {
        if (!inHitstop) {
          b.x += b.vx;
          b.y += b.vy;
          b.life *= 0.88;
        }
        ctx.fillStyle = b.color;
        ctx.globalAlpha = b.life;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = window.requestAnimationFrame(drawArena);
    };

    rafId = window.requestAnimationFrame(drawArena);
    return () => window.cancelAnimationFrame(rafId);
  }, [isOpen, phase, spawnShape]);

  const handleVictoryTrigger = useCallback(
    (bonusTime: number) => {
      const comboBonus = maxComboRef.current * 14;
      const finalScore = Math.round((score + 320 + bonusTime * 12 + comboBonus) * cfg.scoreMultiplier);
      const nextLocked = COSMIC_RARE_PALETTES.find(
        (c) => !studio.unlockedCosmicColors.includes(c.id),
      );
      const rewardColorId = nextLocked ? nextLocked.id : null;
      const earnedShards = cfg.starShardsBase + (!comboBrokenRef.current ? 1 : 0);

      setScore(finalScore);
      setUnlockedColorId(rewardColorId);
      setLastWinShards(earnedShards);
      const pbRes = recordArcadeScore('flamingo', finalScore);
      setLastWinPbResult(pbRes);
      if (pbRes.earnedDailyBonus) {
        onDailyHighScoreBonus?.(`Catch the Flamingo (${finalScore} pts)`);
      }
      setPhase('victory');
      playSfx('stage_clear');
      triggerPastelConfetti(window.innerWidth * 0.5, window.innerHeight * 0.42);
      onVictory(finalScore, rewardColorId, {
        difficulty,
        maxCombo: maxComboRef.current,
        comboBroken: comboBrokenRef.current,
        starShardsEarned: earnedShards,
      });
      emitSunbeamPetEvent({
        type: 'flamingo_win',
        text:
          earnedShards > 0
            ? `Flamingo rescued on ${cfg.label}! +${earnedShards} Star Shard${earnedShards === 1 ? '' : 's'}!`
            : `Flamingo rescued on ${cfg.label}!`,
        pose: 'hop',
      });
    },
    [cfg.label, cfg.scoreMultiplier, cfg.starShardsBase, difficulty, onDailyHighScoreBonus, onVictory, score, studio.unlockedCosmicColors],
  );

  const handleMathChoice = (candidate: number) => {
    const activePuzzle = mathPuzzles[mathIndex];
    if (!activePuzzle) return;

    if (candidate === activePuzzle.answer) {
      const nextCombo = recordComboHit();
      playSfx('combo_up', nextCombo);
      const multiplier = 1 + Math.min(0.8, nextCombo * 0.08);
      setScore((prev) => prev + Math.round((85 + timeLeft * 3) * cfg.scoreMultiplier * multiplier));
      setMathFeedback(`Constellation lock aligned! (${nextCombo}x combo)`);
      setMathInput('');

      if (mathIndex + 1 >= mathPuzzles.length) {
        const tid = window.setTimeout(() => startStage2(difficulty), 350);
        timersRef.current.push(tid);
      } else {
        setMathIndex((prev) => prev + 1);
      }
    } else {
      triggerComboBreak();
      setMathFeedback('Almost — combo reset! Try another sum.');
    }
  };

  const handleMathFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(mathInput.trim());
    if (!Number.isFinite(parsed)) return;
    handleMathChoice(parsed);
  };

  const handleTypingChange = (val: string) => {
    if (phase !== 'stage2') return;
    if (val.length < typedText.length) {
      setTypedText(val);
      return;
    }

    // Check prefix match softly
    if (targetSentence.startsWith(val)) {
      playSfx('chime');
      setTypedText(val);
      if (val === targetSentence) {
        const nextCombo = recordComboHit();
        playSfx('stage_clear');
        setScore((prev) =>
          prev + Math.round((180 + timeLeft * 6 + nextCombo * 15) * cfg.scoreMultiplier),
        );
        const tid = window.setTimeout(() => startStage3(difficulty), 380);
        timersRef.current.push(tid);
      }
    } else {
      triggerComboBreak();
    }
  };

  const handleShapeCanvasClick = (clientX: number, clientY: number) => {
    const canvas = shapeCanvasRef.current;
    if (!canvas || phase !== 'stage3') return;
    const rect = canvas.getBoundingClientRect();
    const W = 680;
    const H = 330;
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;

    // Reverse iterate so topmost shape catches click
    let hitIndex = -1;
    for (let i = shapesRef.current.length - 1; i >= 0; i--) {
      const s = shapesRef.current[i];
      const dist = Math.hypot(x - s.x, y - s.y);
      if (dist <= s.size + 13) {
        hitIndex = i;
        break;
      }
    }

    if (hitIndex === -1) {
      if (comboRef.current > 0) {
        triggerComboBreak();
        setStage3Hint('Open-space miss — combo reset! Aim for golden Triangles.');
      }
      return;
    }
    const hit = shapesRef.current[hitIndex];

    if (hit.kind === 'triangle') {
      const nextCombo = recordComboHit();
      playSfx('combo_up', nextCombo);
      hitstopUntilRef.current = performance.now() + 65;
      shakeRef.current = 3.2;
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12;
        const spd = 1.6 + Math.random() * 2.8;
        burstsRef.current.push({
          x: hit.x,
          y: hit.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          color: '#F7C97E',
        });
      }

      shapesRef.current.splice(
        hitIndex,
        1,
        spawnShape(W, H, Math.random() < 0.45 ? 'triangle' : undefined),
      );
      const comboMult = 1 + Math.min(1.2, nextCombo * 0.1);
      setScore((prev) => prev + Math.round(45 * cfg.scoreMultiplier * comboMult));
      setStage3Hint(`Starlight triangle woven! (${nextCombo}x combo)`);

      setTrianglesCaught((prev) => {
        const next = prev + 1;
        trianglesCaughtRef.current = next;
        if (next >= cfg.targetTriangles) {
          handleVictoryTrigger(timeLeft);
        }
        return next;
      });
    } else if (hit.kind === 'hazard') {
      triggerComboBreak();
      playSfx('hazard');
      hitstopUntilRef.current = performance.now() + 75;
      shakeRef.current = 8.5;
      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14;
        const spd = 2 + Math.random() * 3.2;
        burstsRef.current.push({
          x: hit.x,
          y: hit.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          color: '#E05347',
        });
      }
      shapesRef.current.splice(hitIndex, 1, spawnShape(W, H, 'hazard'));
      setStage3Hint('Crimson comet hazard (-2s & combo broken)! Dodge red comets.');
      setTimeLeft((prev) => {
        const next = Math.max(0, prev - 2);
        if (next <= 0) setPhase('timeout');
        return next;
      });
    } else {
      triggerComboBreak();
      shakeRef.current = 5.5;
      setStage3Hint('Oops, that was a star-decoy (-2s & combo reset)! Tap only Triangles.');
      setTimeLeft((prev) => {
        const next = Math.max(0, prev - 2);
        if (next <= 0) setPhase('timeout');
        return next;
      });
    }
  };

  if (!isOpen) return null;

  const timerPct =
    totalStageTime > 0 ? Math.max(0, Math.min(100, Math.round((timeLeft / totalStageTime) * 100))) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto bg-[#13162D]"
      role="dialog"
      aria-modal="true"
      aria-label="Catch the Flamingo Milky Way Expedition"
    >
      <canvas
        ref={bgCanvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Expedition HUD */}
      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3 text-[#FFFDF9]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F7C97E]">
            <Rocket className="w-4 h-4" aria-hidden="true" />
            <span>Catch the Flamingo</span>
          </span>
          <span className="text-xs text-[#C9C7E4] tabular-nums">
            Score {score} · {cfg.label}
            {combo > 1 ? ` · ${combo}x Combo` : ''}
          </span>
        </div>

        {/* Proximity chase bar showing custom companion chasing space flamingo */}
        <div className="flex-1 min-w-[210px] max-w-md mx-2">
          <div className="flex items-center justify-between text-[11px] text-[#D8D6F0] mb-1">
            <span>{studio.petName}’s Rescue Flight</span>
            <span className="tabular-nums font-medium">{proximityPercent}%</span>
          </div>
          <div className="relative h-2.5 rounded-full bg-[#2B2F58] border border-[#454A7D] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F7C97E] to-[#F29EB1] transition-all duration-300"
              style={{ width: `${proximityPercent}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Exit expedition"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25284E] hover:bg-[#323668] border border-[#484D7E] text-xs font-medium text-[#FFFDF9] cursor-pointer whitespace-nowrap shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Exit</span>
        </button>
      </div>

      {/* Main Expedition Stage */}
      <div className="relative z-10 flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-center">
        {phase === 'menu' && (
          <div className="w-full rounded-3xl bg-[#FFFDF9]/96 border border-[#DFD5C6] p-6 sm:p-9 text-[#2D2622] shadow-2xl">
            <div className="grid grid-cols-1 md:grid-cols-[0.85fr_1.15fr] gap-6 items-center">
              {/* Custom Companion Preview */}
              <div className="rounded-2xl bg-gradient-to-b from-[#1D2045] to-[#2F2551] border border-[#454B80] p-5 text-center text-[#FFFDF9]">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <div className="w-28 h-28">
                    <ProceduralAnimalSvg
                      species={studio.species}
                      primaryColor={studio.primaryColor}
                      secondaryColor={studio.secondaryColor}
                      pattern={studio.pattern}
                      accessory={studio.accessory}
                      beakGradient={studio.beakGradient}
                      supporterAura={studio.supporterAuraEnabled}
                      mood="determined"
                      className="w-full h-full drop-shadow-md"
                    />
                  </div>
                  <div className="w-20 h-20 opacity-90">
                    <ProceduralAnimalSvg
                      species="flamingo"
                      primaryColor="#F493A5"
                      secondaryColor="#FFE0E7"
                      pattern="speckles"
                      accessory="crown"
                      mood="happy"
                      className="w-full h-full"
                    />
                  </div>
                </div>
                <p className="text-xs font-semibold text-[#F7C97E]">
                  {studio.petName} · Space Rescue Crew
                </p>
                <p className="text-[11px] text-[#C9C7E4] mt-1 tabular-nums">
                  Rescues: {studio.flamingoWins} · Best: {Math.max(studio.flamingoBestScore, localFlamingoPb)} · ⭐ {studio.starShards}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#AC5338] mb-1">
                  3-Stage Milky Way Expedition
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] mb-2">
                  Rescue the wandering Flamingo
                </h2>
                <p className="text-sm text-[#6B5E55] leading-relaxed mb-4">
                  Soar across three brisk challenges with {studio.petName} to earn{' '}
                  <strong className="text-[#2D2622]">+50 Sun Drops</strong>, rare{' '}
                  <strong className="text-[#3A543D]">Cosmic Studio Colors</strong>, and{' '}
                  <strong className="text-[#7A5901]">Star Shards ⭐</strong> on higher tiers &amp; zero-break combos.
                </p>

                <ol className="space-y-1.5 text-xs text-[#2D2622] mb-5">
                  <li>
                    <strong className="text-[#AC5338]">Stage 1 · Constellation Math Lock:</strong>{' '}
                    Solve 3 fast mental math locks cleanly to build combo.
                  </li>
                  <li>
                    <strong className="text-[#3A543D]">Stage 2 · Comet Typing Sprint:</strong> Type
                    an uplifting starlight sentence without breaking stride.
                  </li>
                  <li>
                    <strong className="text-[#7A5901]">Stage 3 · Cosmic Triangle Filter:</strong>{' '}
                    Tap glowing triangles &amp; dodge crimson hazard comets!
                  </li>
                </ol>

                {/* Difficulty Picker */}
                <div className="grid grid-cols-3 gap-2 mb-5">
                  {(Object.keys(DIFFICULTY_META) as FlamingoDifficulty[]).map((key) => {
                    const item = DIFFICULTY_META[key];
                    const active = difficulty === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDifficulty(key)}
                        className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#E3ECE4] border-[#3A543D]'
                            : 'bg-[#FAF7F2] border-[#E4DACE] hover:bg-[#F2ECE1]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#2D2622]">{item.label}</p>
                        <p className="text-[10px] font-medium text-[#7A5901] leading-tight mt-0.5">
                          {item.targetTriangles} △ · up to +{item.starShardsBase + 1}⭐
                        </p>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={launchFullGame}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Launch {cfg.label} Rescue</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === 'stage1' && (
          <div className="w-full max-w-xl rounded-3xl bg-[#FFFDF9]/96 border border-[#DFD5C6] p-6 sm:p-8 text-[#2D2622] shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-3 text-xs">
              <span className="font-semibold text-[#AC5338]">
                Stage 1 of 3 · Constellation Math Lock ({mathIndex + 1}/3)
              </span>
              <span className="font-semibold text-[#2D2622] tabular-nums">
                {combo > 0 ? `${combo}x · ` : ''}
                {timeLeft}s left
              </span>
            </div>

            <div className="h-2 rounded-full bg-[#EFE7DA] overflow-hidden mb-6">
              <div
                className="h-full bg-[#3A543D] transition-all duration-500"
                style={{ width: `${timerPct}%` }}
              />
            </div>

            <div className="text-center mb-6">
              <p className="text-xs text-[#6B5E55] mb-2">
                Unlock the star-gate so {studio.petName} stays close behind!
              </p>
              <p className="font-display text-4xl sm:text-5xl font-semibold text-[#2D2622] tabular-nums">
                {mathPuzzles[mathIndex]?.prompt} = ?
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
              {mathPuzzles[mathIndex]?.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => handleMathChoice(choice)}
                  className="py-3.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#E3ECE4] hover:border-[#3A543D] text-lg font-semibold text-[#2D2622] tabular-nums transition-colors cursor-pointer"
                >
                  {choice}
                </button>
              ))}
            </div>

            <form onSubmit={handleMathFormSubmit} className="flex items-center gap-2">
              <input
                type="number"
                value={mathInput}
                onChange={(e) => setMathInput(e.target.value)}
                placeholder="Or type answer & press Enter..."
                className="flex-1 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-3.5 py-2 text-sm text-[#2D2622]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2F4632] text-[#FFFDF9] text-xs font-medium cursor-pointer"
              >
                Unlock
              </button>
            </form>

            {mathFeedback && (
              <p className="mt-3 text-center text-xs font-medium text-[#3A543D]">
                {mathFeedback}
              </p>
            )}
          </div>
        )}

        {phase === 'stage2' && (
          <div className="w-full max-w-2xl rounded-3xl bg-[#FFFDF9]/96 border border-[#DFD5C6] p-6 sm:p-8 text-[#2D2622] shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-3 text-xs">
              <span className="font-semibold text-[#3A543D]">
                Stage 2 of 3 · Comet Sentence Typing Sprint
              </span>
              <span className="font-semibold text-[#2D2622] tabular-nums">
                {combo > 0 ? `${combo}x · ` : ''}
                {timeLeft}s left
              </span>
            </div>

            <div className="h-2 rounded-full bg-[#EFE7DA] overflow-hidden mb-5">
              <div
                className="h-full bg-[#AC5338] transition-all duration-500"
                style={{ width: `${timerPct}%` }}
              />
            </div>

            <p className="text-xs text-[#6B5E55] mb-3">
              Type the uplifting comet message below cleanly (mistypes break your combo!):
            </p>

            <div className="rounded-2xl bg-[#1E2247] border border-[#3B4075] p-5 mb-5 font-display text-lg sm:text-2xl leading-relaxed tracking-wide">
              {targetSentence.split('').map((ch, idx) => {
                const isDone = idx < typedText.length;
                const isCurrent = idx === typedText.length;
                return (
                  <span
                    key={`${idx}-${ch}`}
                    className={
                      isDone
                        ? 'text-[#A7E5BF]'
                        : isCurrent
                          ? 'text-[#F7C97E] underline underline-offset-4'
                          : 'text-[#8F93BF]'
                    }
                  >
                    {ch}
                  </span>
                );
              })}
            </div>

            <input
              ref={typingInputRef}
              type="text"
              value={typedText}
              onChange={(e) => handleTypingChange(e.target.value)}
              placeholder="Start typing the highlighted sentence..."
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] px-4 py-3 text-sm text-[#2D2622] focus:outline-none focus:border-[#3A543D]"
            />

            <p className="mt-2 text-xs text-[#6B5E55] tabular-nums">
              {typedText.length} of {targetSentence.length} characters
            </p>
          </div>
        )}

        {phase === 'stage3' && (
          <div className="w-full max-w-3xl rounded-3xl bg-[#FFFDF9]/96 border border-[#DFD5C6] p-5 sm:p-7 text-[#2D2622] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
              <span className="font-semibold text-[#7A5901]">
                Stage 3 of 3 · Cosmic Triangle Filter ({trianglesCaught}/{cfg.targetTriangles} woven)
              </span>
              <span className="font-semibold text-[#2D2622] tabular-nums">
                {combo > 1 ? `${combo}x Combo · ` : ''}
                {timeLeft}s left
              </span>
            </div>

            <div className="h-2 rounded-full bg-[#EFE7DA] overflow-hidden mb-3">
              <div
                className="h-full bg-[#D8962E] transition-all duration-500"
                style={{ width: `${timerPct}%` }}
              />
            </div>

            <p className="text-xs text-[#6B5E55] mb-3">
              Tap ONLY golden <strong className="text-[#2D2622]">Triangles</strong>! Missing in open
              space breaks combo, and <strong className="text-[#AC5338]">crimson hazard comets</strong>{' '}
              cost -2s.
            </p>

            <div className="rounded-2xl overflow-hidden border border-[#3B4075] shadow-inner">
              <canvas
                ref={shapeCanvasRef}
                onClick={(e) => handleShapeCanvasClick(e.clientX, e.clientY)}
                className="w-full h-[270px] sm:h-[330px] block cursor-crosshair touch-none"
              />
            </div>

            {stage3Hint && (
              <p className="mt-2.5 text-center text-xs font-medium text-[#AC5338]">
                {stage3Hint}
              </p>
            )}
          </div>
        )}

        {phase === 'victory' && (
          <div className="w-full max-w-xl rounded-3xl bg-[#FFFDF9]/97 border border-[#DFD5C6] p-6 sm:p-8 text-center text-[#2D2622] shadow-2xl animate-gentle-appear">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF2D6] text-[#8E660B] flex items-center justify-center mx-auto mb-3">
              <Trophy className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold text-[#3A543D] mb-1">
              Milky Way Rescue Complete · {cfg.label}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] mb-2">
              {studio.petName} caught the Flamingo safely!
            </h3>
            <p className="text-sm text-[#6B5E55] mb-4 tabular-nums">
              Final score: <strong className="text-[#2D2622]">{score}</strong> · Max combo:{' '}
              <strong className="text-[#3A543D]">{maxCombo}x</strong> · Earned{' '}
              <strong className="text-[#AC5338]">+50 Sun Drops</strong>
              {lastWinShards > 0 && (
                <>
                  {' '}
                  &amp;{' '}
                  <strong className="text-[#7A5901]">
                    +{lastWinShards} Star Shard{lastWinShards === 1 ? '' : 's'} ⭐
                  </strong>
                </>
              )}
              !
            </p>
            {lastWinPbResult?.isNewBest && (
              <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#FBF2DC] border border-[#E5C67E] text-xs font-semibold text-[#7A5901]">
                  <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New Personal Best!</span>
                </span>
                {lastWinPbResult.earnedDailyBonus && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] text-xs font-semibold text-[#3A543D]">
                    +{DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Sun Drops Daily High-Score Bonus!
                  </span>
                )}
              </div>
            )}
            {!comboBroken && (
              <p className="inline-block mb-4 px-3 py-1 rounded-xl bg-[#FDF2D6] border border-[#E5C67E] text-xs font-semibold text-[#7A5901]">
                Flawless Run! Zero Combo Breaks Bonus (+1 Star Shard ⭐)
              </p>
            )}

            <div className="flex items-center justify-center gap-4 mb-5">
              <div className="w-24 h-24">
                <ProceduralAnimalSvg
                  species={studio.species}
                  primaryColor={studio.primaryColor}
                  secondaryColor={studio.secondaryColor}
                  pattern={studio.pattern}
                  accessory={studio.accessory}
                  beakGradient={studio.beakGradient}
                  supporterAura={studio.supporterAuraEnabled}
                  mood="happy"
                  className="w-full h-full"
                />
              </div>
              <div className="w-24 h-24">
                <ProceduralAnimalSvg
                  species="flamingo"
                  primaryColor="#F08B98"
                  secondaryColor="#FFE0E7"
                  pattern="heart"
                  accessory="flower_crown"
                  mood="happy"
                  className="w-full h-full"
                />
              </div>
            </div>

            {unlockedColorMeta && (
              <div className="rounded-2xl bg-[#E3ECE4] border border-[#C6D8C8] p-3.5 mb-5 inline-flex items-center gap-3 text-left">
                <span
                  className="w-8 h-8 rounded-full border-2 border-[#FFFDF9] shrink-0"
                  style={{ backgroundColor: unlockedColorMeta.primaryHex }}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-semibold text-[#3A543D]">
                    Rare Cosmic Color Unlocked!
                  </p>
                  <p className="text-xs text-[#2D2622]">
                    {unlockedColorMeta.name} is now ready in your Sanctuary Studio palette.
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 mb-6">
              {onOpenShareCard && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenShareCard(
                      `${studio.petName} rescued the Milky Way Flamingo on ${cfg.label}!`,
                      `Flamingo Rescue · ${score} pts`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Share 9:16 Story Card 📱</span>
                </button>
              )}
              <button
                type="button"
                onClick={launchFullGame}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer"
              >
                <span>Back to Sanctuary</span>
              </button>
            </div>

            {/* Gentle post-win celebration tip card */}
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-4 text-left">
              <p className="text-xs font-semibold text-[#2D2622] mb-1">
                Celebrate with a Tea tip
              </p>
              <p className="text-xs text-[#6B5E55] mb-3">
                Enjoyed the Milky Way chase? Keep Sunbeam calm, ad-free, and cozy for everyone.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={SUPPORT_CONFIG.buyMeACoffeeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onTipClicked}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buy Me a Tea</span>
                </a>
                <a
                  href={`${SUPPORT_CONFIG.paypalUrl}/5`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onTipClicked}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C6D8C8] bg-[#FFFDF9] hover:bg-[#E3ECE4] text-[#3A543D] text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                  <span>PayPal $5</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {phase === 'timeout' && (
          <div className="w-full max-w-md rounded-3xl bg-[#FFFDF9]/96 border border-[#DFD5C6] p-7 text-center text-[#2D2622] shadow-2xl">
            <Flame className="w-8 h-8 text-[#AC5338] mx-auto mb-3" aria-hidden="true" />
            <h3 className="font-display text-2xl font-semibold text-[#2D2622] mb-2">
              Starlight wind drifted ahead
            </h3>
            <p className="text-sm text-[#6B5E55] mb-5">
              Zero stress — {studio.petName} is rested and ready to try this stage again.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (lastActiveStage === 'stage1') startStage1(difficulty);
                  else if (lastActiveStage === 'stage2') startStage2(difficulty);
                  else startStage3(difficulty);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry Stage</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
              >
                Difficulty Menu
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="relative z-10 text-center pb-4 text-[11px] text-[#B9B6D8]">
        Zero ads · Calm space chimes synthesized locally · +50 Sun Drops per rescue
      </div>
    </div>
  );
}
