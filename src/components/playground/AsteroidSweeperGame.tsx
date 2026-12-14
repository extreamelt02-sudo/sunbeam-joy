import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DAILY_HIGH_SCORE_BONUS_SUN_DROPS,
  RecordArcadeScoreResult,
  readArcadePersonalBests,
  recordArcadeScore,
  seedArcadePersonalBest,
  subscribeArcadePersonalBests,
} from '../../utils/arcadePersonalBests';
import { playSfx } from '../../utils/sfx';

interface AsteroidSweeperGameProps {
  bestScore: number;
  totalCleared: number;
  onRunFinished: (score: number, cleared: number) => void;
  onDailyHighScoreBonus?: (summary: string) => void;
  onReturnToArcade?: () => void;
}

type GameState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  vertices: number[];
  rotation: number;
  rotSpeed: number;
  label: string;
  variant: 'rock' | 'homing' | 'meteor';
}

interface GravityHole {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface ShieldPickup {
  x: number;
  y: number;
  vy: number;
  pulse: number;
}

interface MeteorWarning {
  x: number;
  triggerAt: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const WORRY_WORDS = ['Rush', 'Doubt', 'Noise', 'Stress', 'Static', 'Gloom', 'Fear', 'Hurry'];
const CANVAS_W = 680;
const CANVAS_H = 380;

const WAVE_NEBULAS = [
  { bg: '#232B24', glowA: 'rgba(125, 155, 130, 0.22)', glowB: 'rgba(229, 184, 105, 0.16)' },
  { bg: '#2A2438', glowA: 'rgba(154, 122, 212, 0.24)', glowB: 'rgba(229, 152, 105, 0.18)' },
  { bg: '#1D2939', glowA: 'rgba(92, 168, 212, 0.24)', glowB: 'rgba(244, 196, 88, 0.16)' },
  { bg: '#302029', glowA: 'rgba(218, 118, 138, 0.24)', glowB: 'rgba(125, 155, 130, 0.18)' },
];

export function AsteroidSweeperGame({
  bestScore,
  totalCleared,
  onRunFinished,
  onDailyHighScoreBonus,
  onReturnToArcade,
}: AsteroidSweeperGameProps) {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [cleared, setCleared] = useState(0);
  const [wave, setWave] = useState(1);
  const [shields, setShields] = useState(3);
  const [shieldAuraSecs, setShieldAuraSecs] = useState(0);
  const [muted, setMuted] = useState(false);
  const [localPb, setLocalPb] = useState<number>(
    () => readArcadePersonalBests().bests.asteroids ?? 0,
  );
  const [lastRunPbResult, setLastRunPbResult] = useState<RecordArcadeScoreResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const stateRef = useRef<GameState>('TITLE_MENU');
  const mutedRef = useRef(false);
  const onRunFinishedRef = useRef(onRunFinished);
  const onDailyHighScoreBonusRef = useRef(onDailyHighScoreBonus);

  useEffect(() => {
    onRunFinishedRef.current = onRunFinished;
  }, [onRunFinished]);

  useEffect(() => {
    onDailyHighScoreBonusRef.current = onDailyHighScoreBonus;
  }, [onDailyHighScoreBonus]);

  useEffect(() => {
    if (bestScore > 0) {
      const seeded = seedArcadePersonalBest('asteroids', bestScore);
      setLocalPb(seeded.bests.asteroids ?? bestScore);
    }
    return subscribeArcadePersonalBests((s) => {
      setLocalPb(s.bests.asteroids ?? 0);
    });
  }, [bestScore]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const playTone = useCallback((freq: number, duration: number, type: OscillatorType = 'sine') => {
    if (mutedRef.current || typeof window === 'undefined') return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, ctx.currentTime + duration);

      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore audio failures gracefully
    }
  }, []);

  const gameRef = useRef({
    shipX: CANVAS_W / 2,
    shipY: CANVAS_H - 46,
    bullets: [] as Bullet[],
    asteroids: [] as Asteroid[],
    holes: [] as GravityHole[],
    shieldPickups: [] as ShieldPickup[],
    meteorWarnings: [] as MeteorWarning[],
    sparks: [] as Spark[],
    stars: Array.from({ length: 48 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      r: 0.8 + Math.random() * 1.5,
      alpha: 0.25 + Math.random() * 0.55,
    })),
    lastShotAt: 0,
    lastSpawnAt: 0,
    lastShieldAt: 0,
    lastMeteorAt: 0,
    score: 0,
    cleared: 0,
    shields: 3,
    wave: 1,
    invulnUntil: 0,
  });

  const startAtWave = useCallback((startingWave = 1) => {
    const g = gameRef.current;
    g.shipX = CANVAS_W / 2;
    g.shipY = CANVAS_H - 48;
    g.bullets = [];
    g.asteroids = [];
    g.holes =
      startingWave >= 2
        ? [
            {
              x: 190 + Math.random() * 300,
              y: 120 + Math.random() * 90,
              vx: 0.55,
              vy: 0.25,
              radius: 22,
            },
          ]
        : [];
    g.shieldPickups = [];
    g.meteorWarnings = [];
    g.sparks = [];
    g.lastShotAt = 0;
    g.lastSpawnAt = 0;
    g.lastShieldAt = performance.now();
    g.lastMeteorAt = performance.now();
    g.score = 0;
    g.cleared = 0;
    g.shields = 3;
    g.wave = startingWave;
    g.invulnUntil = 0;

    setScore(0);
    setCleared(0);
    setShields(3);
    setWave(startingWave);
    setShieldAuraSecs(0);
    setLastRunPbResult(null);
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, []);

  // Keyboard bindings (Arrow keys + WASD + Space)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current !== 'PLAYING') return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
        }
      }
      keysRef.current[e.key] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key] = false;
    };

    const handleBlur = () => {
      keysRef.current = {};
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Main Canvas Game Loop
  useEffect(() => {
    let rafId = 0;

    const spawnAsteroid = (currentWave: number) => {
      const radius = 17 + Math.random() * 12;
      const x = radius + Math.random() * (CANVAS_W - radius * 2);
      const isHoming = currentWave >= 2 && Math.random() < Math.min(0.4, 0.14 + currentWave * 0.05);
      const speedY = 1.05 + Math.random() * 0.85 + currentWave * 0.18;
      const speedX = (Math.random() - 0.5) * 1.1;
      const numVerts = 8;
      const vertices = Array.from({ length: numVerts }, () => 0.78 + Math.random() * 0.32);

      gameRef.current.asteroids.push({
        x,
        y: -radius - 10,
        vx: speedX,
        vy: speedY,
        radius,
        vertices,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.035,
        label: isHoming ? 'Focus' : WORRY_WORDS[Math.floor(Math.random() * WORRY_WORDS.length)],
        variant: isHoming ? 'homing' : 'rock',
      });
    };

    const spawnSparks = (x: number, y: number, color: string) => {
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
        const spd = 1.5 + Math.random() * 2.8;
        gameRef.current.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 1,
          color,
        });
      }
    };

    const tick = (now: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const g = gameRef.current;
          const neb = WAVE_NEBULAS[(g.wave - 1) % WAVE_NEBULAS.length];

          // Per-wave nebula sky backdrop
          ctx.fillStyle = neb.bg;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          const nebGradA = ctx.createRadialGradient(150, 95, 10, 150, 95, 190);
          nebGradA.addColorStop(0, neb.glowA);
          nebGradA.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = nebGradA;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          const nebGradB = ctx.createRadialGradient(540, 250, 10, 540, 250, 180);
          nebGradB.addColorStop(0, neb.glowB);
          nebGradB.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = nebGradB;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          // Twinkling stars
          for (const st of g.stars) {
            ctx.fillStyle = `rgba(250, 247, 242, ${st.alpha})`;
            ctx.beginPath();
            ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
            ctx.fill();
          }

          if (stateRef.current === 'PLAYING') {
            const keys = keysRef.current;
            const speed = 4.6;
            if (keys['ArrowLeft'] || keys['a'] || keys['A']) g.shipX -= speed;
            if (keys['ArrowRight'] || keys['d'] || keys['D']) g.shipX += speed;
            if (keys['ArrowUp'] || keys['w'] || keys['W']) g.shipY -= speed;
            if (keys['ArrowDown'] || keys['s'] || keys['S']) g.shipY += speed;

            g.shipX = Math.max(22, Math.min(CANVAS_W - 22, g.shipX));
            g.shipY = Math.max(40, Math.min(CANVAS_H - 24, g.shipY));

            const auraLeft = Math.max(0, Math.ceil((g.invulnUntil - now) / 1000));
            setShieldAuraSecs((prev) => (prev === auraLeft ? prev : auraLeft));

            // Fire sunbeam bolt
            if ((keys[' '] || keys['Enter']) && now - g.lastShotAt > 180) {
              g.bullets.push({ x: g.shipX, y: g.shipY - 18, vx: 0, vy: -7.6 });
              g.lastShotAt = now;
              playTone(540, 0.08, 'triangle');
            }

            // Spawn asteroids
            const spawnInterval = Math.max(460, 1220 - g.wave * 105);
            if (now - g.lastSpawnAt > spawnInterval) {
              spawnAsteroid(g.wave);
              g.lastSpawnAt = now;
            }

            // Spawn collectible shield star every ~14s
            if (now - g.lastShieldAt > 14000) {
              g.lastShieldAt = now;
              g.shieldPickups.push({
                x: 42 + Math.random() * (CANVAS_W - 84),
                y: -18,
                vy: 1.45,
                pulse: 0,
              });
            }

            // Telegraphed meteor rain warning every ~9s starting Wave 2
            if (g.wave >= 2 && now - g.lastMeteorAt > 9200) {
              g.lastMeteorAt = now;
              const laneX = 48 + Math.random() * (CANVAS_W - 96);
              g.meteorWarnings.push({ x: laneX, triggerAt: now + 1150 });
            }

            for (let m = g.meteorWarnings.length - 1; m >= 0; m--) {
              const mw = g.meteorWarnings[m];
              if (now >= mw.triggerAt) {
                g.asteroids.push({
                  x: mw.x,
                  y: -18,
                  vx: 0,
                  vy: 4.5 + g.wave * 0.25,
                  radius: 14,
                  vertices: [0.9, 1.05, 0.85, 1.0, 0.9, 1.05, 0.88, 1.0],
                  rotation: 0,
                  rotSpeed: 0.08,
                  label: 'Meteor',
                  variant: 'meteor',
                });
                g.meteorWarnings.splice(m, 1);
              }
            }

            // Drift gravity black holes (pull bullets slightly)
            for (const hole of g.holes) {
              hole.x += hole.vx;
              hole.y += hole.vy;
              if (hole.x < 70 || hole.x > CANVAS_W - 70) hole.vx *= -1;
              if (hole.y < 70 || hole.y > CANVAS_H - 130) hole.vy *= -1;
            }

            // Update bullets with subtle gravity pull
            for (let i = g.bullets.length - 1; i >= 0; i--) {
              const b = g.bullets[i];
              for (const hole of g.holes) {
                const dx = hole.x - b.x;
                const dy = hole.y - b.y;
                const distSq = dx * dx + dy * dy;
                if (distSq > 160 && distSq < 120 * 120) {
                  b.vx += (dx / distSq) * 14;
                  b.vy += (dy / distSq) * 14;
                }
              }
              b.x += b.vx;
              b.y += b.vy;
              if (b.y < -14 || b.x < -14 || b.x > CANVAS_W + 14) {
                g.bullets.splice(i, 1);
              }
            }

            // Update Shield Star pickups
            for (let s = g.shieldPickups.length - 1; s >= 0; s--) {
              const sp = g.shieldPickups[s];
              sp.y += sp.vy;
              sp.pulse += 0.08;
              const dx = sp.x - g.shipX;
              const dy = sp.y - g.shipY;
              if (dx * dx + dy * dy <= 28 * 28) {
                g.shieldPickups.splice(s, 1);
                g.invulnUntil = now + 4500;
                g.shields = Math.min(3, g.shields + 1);
                setShields(g.shields);
                spawnSparks(g.shipX, g.shipY, '#75D6C1');
                if (!mutedRef.current) playSfx('shield');
                continue;
              }
              if (sp.y > CANVAS_H + 24) {
                g.shieldPickups.splice(s, 1);
              }
            }

            // Update asteroids & collisions
            for (let i = g.asteroids.length - 1; i >= 0; i--) {
              const a = g.asteroids[i];
              if (a.variant === 'homing') {
                const steer = Math.sign(g.shipX - a.x) * 0.045;
                a.vx = Math.max(-2.1, Math.min(2.1, a.vx + steer));
              }
              a.x += a.vx;
              a.y += a.vy;
              a.rotation += a.rotSpeed;

              if (a.x < a.radius || a.x > CANVAS_W - a.radius) {
                a.vx *= -1;
              }

              // Check bullet hit
              let hit = false;
              for (let j = g.bullets.length - 1; j >= 0; j--) {
                const b = g.bullets[j];
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                if (dx * dx + dy * dy <= a.radius * a.radius) {
                  g.bullets.splice(j, 1);
                  g.asteroids.splice(i, 1);
                  hit = true;
                  g.cleared += 1;
                  g.score += a.variant === 'homing' ? 40 : a.variant === 'meteor' ? 35 : 25;
                  const nextWave = 1 + Math.floor(g.cleared / 8);
                  if (nextWave !== g.wave) {
                    g.wave = nextWave;
                    setWave(nextWave);
                    if (nextWave >= 2 && g.holes.length < 2) {
                      g.holes.push({
                        x: 160 + Math.random() * 360,
                        y: 110 + Math.random() * 90,
                        vx: g.holes.length % 2 === 0 ? 0.5 : -0.55,
                        vy: 0.25,
                        radius: 22,
                      });
                    }
                  }
                  setScore(g.score);
                  setCleared(g.cleared);
                  spawnSparks(a.x, a.y, a.variant === 'homing' ? '#70D6E5' : '#E5B869');
                  playTone(720, 0.12, 'sine');
                  break;
                }
              }
              if (hit) continue;

              // Check ship collision
              const sdx = a.x - g.shipX;
              const sdy = a.y - g.shipY;
              if (sdx * sdx + sdy * sdy <= (a.radius + 13) * (a.radius + 13)) {
                g.asteroids.splice(i, 1);
                if (now > g.invulnUntil) {
                  g.shields -= 1;
                  g.invulnUntil = now + 1100;
                  setShields(g.shields);
                  spawnSparks(g.shipX, g.shipY, '#D99B8C');
                  playTone(210, 0.22, 'sawtooth');

                  if (g.shields <= 0) {
                    stateRef.current = 'GAME_OVER';
                    setGameState('GAME_OVER');
                    const pbRes = recordArcadeScore('asteroids', g.score);
                    setLastRunPbResult(pbRes);
                    if (pbRes.earnedDailyBonus) {
                      onDailyHighScoreBonusRef.current?.(`Starlight Asteroid Sweeper (${g.score} pts)`);
                    }
                    onRunFinishedRef.current(g.score, g.cleared);
                    break;
                  }
                } else {
                  spawnSparks(a.x, a.y, '#75D6C1');
                }
                continue;
              }

              if (a.y > CANVAS_H + a.radius + 10) {
                g.asteroids.splice(i, 1);
              }
            }
          }

          // Update sparks
          for (let i = g.sparks.length - 1; i >= 0; i--) {
            const sp = g.sparks[i];
            sp.x += sp.vx;
            sp.y += sp.vy;
            sp.life -= 0.035;
            if (sp.life <= 0) {
              g.sparks.splice(i, 1);
            }
          }

          // Draw drifting gravity black holes
          for (const hole of g.holes) {
            const hg = ctx.createRadialGradient(hole.x, hole.y, 4, hole.x, hole.y, hole.radius * 1.9);
            hg.addColorStop(0, '#0D0E18');
            hg.addColorStop(0.55, 'rgba(130, 98, 200, 0.45)');
            hg.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = hg;
            ctx.beginPath();
            ctx.arc(hole.x, hole.y, hole.radius * 1.9, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#0A0B14';
            ctx.strokeStyle = '#B89CF5';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(hole.x, hole.y, hole.radius * 0.55, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Draw telegraphed meteor rain warnings
          for (const mw of g.meteorWarnings) {
            ctx.save();
            ctx.strokeStyle = 'rgba(244, 196, 88, 0.55)';
            ctx.setLineDash([6, 6]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(mw.x, 12);
            ctx.lineTo(mw.x, CANVAS_H - 30);
            ctx.stroke();
            ctx.fillStyle = '#F4C458';
            ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('⚠ METEOR', mw.x, 22);
            ctx.restore();
          }

          // Draw Shield Star pickups
          for (const sp of g.shieldPickups) {
            ctx.save();
            ctx.translate(sp.x, sp.y);
            ctx.fillStyle = 'rgba(117, 214, 193, 0.35)';
            ctx.beginPath();
            ctx.arc(0, 0, 16 + Math.sin(sp.pulse) * 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#75D6C1';
            ctx.strokeStyle = '#FFFDF9';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Render bullets
          for (const b of g.bullets) {
            ctx.fillStyle = '#E5B869';
            ctx.beginPath();
            ctx.roundRect(b.x - 2.5, b.y - 8, 5, 14, 3);
            ctx.fill();
          }

          // Render asteroids
          for (const a of g.asteroids) {
            ctx.save();
            ctx.translate(a.x, a.y);
            ctx.rotate(a.rotation);
            ctx.fillStyle =
              a.variant === 'homing'
                ? '#3996AD'
                : a.variant === 'meteor'
                  ? '#B9473E'
                  : '#C86D51';
            ctx.strokeStyle =
              a.variant === 'homing'
                ? '#9CEBF5'
                : a.variant === 'meteor'
                  ? '#F7C97E'
                  : '#E6A995';
            ctx.lineWidth = 1.7;
            ctx.beginPath();
            a.vertices.forEach((mult, idx) => {
              const ang = (Math.PI * 2 * idx) / a.vertices.length;
              const r = a.radius * mult;
              const px = Math.cos(ang) * r;
              const py = Math.sin(ang) * r;
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = '#FAF7F2';
            ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(a.label, a.x, a.y);
          }

          // Render sparks
          for (const sp of g.sparks) {
            ctx.globalAlpha = Math.max(0, sp.life);
            ctx.fillStyle = sp.color;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          // Render Starlight Ship & active shield aura
          const hasShieldAura = now < g.invulnUntil;
          if (hasShieldAura) {
            ctx.save();
            ctx.strokeStyle = 'rgba(117, 214, 193, 0.85)';
            ctx.fillStyle = 'rgba(117, 214, 193, 0.16)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(g.shipX, g.shipY, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.translate(g.shipX, g.shipY);
          ctx.fillStyle = '#FAF7F2';
          ctx.strokeStyle = '#7D9B82';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -16);
          ctx.lineTo(13, 12);
          ctx.lineTo(0, 6);
          ctx.lineTo(-13, 12);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playTone]);

  const setTouchKey = (key: string, pressed: boolean) => {
    keysRef.current[key] = pressed;
  };

  return (
    <div className="animate-gentle-appear">
      {/* Compact Game HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#6B5E55] tabular-nums">
          <span>
            Score: <strong className="text-[#2D2622]">{score}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Cleared: <strong className="text-[#2D2622]">{cleared}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Wave: <strong className="text-[#2D2622]">{wave}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Shields: <strong className="text-[#3A543D]">{shields}/3</strong>
          </span>
          {shieldAuraSecs > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D] text-xs font-semibold">
              <Shield className="w-3 h-3" aria-hidden="true" />
              {shieldAuraSecs}s Aura
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B5E55] tabular-nums">
          <span>Best: {Math.max(bestScore, localPb, score)}</span>
          <span aria-hidden="true">·</span>
          <span>Lifetime cleared: {totalCleared + (gameState === 'PLAYING' ? cleared : 0)}</span>
          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            aria-label={muted ? 'Unmute game sound' : 'Mute game sound'}
            className="p-2 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="relative rounded-2xl overflow-hidden border border-[#D8CEC0] bg-[#232B24]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="w-full h-auto block select-none touch-none"
        />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#232B24]/82 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-[#FAF7F2]">
            <p className="text-xs text-[#B6CBB9] mb-2">Arrow Keys / WASD + Spacebar</p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold mb-2">
              Starlight Asteroid Sweeper
            </h3>
            <p className="text-sm text-[#E4DACE] max-w-md mb-6 leading-relaxed">
              Steer your glider through shifting nebulae, collect teal Shield Stars, dodge meteor alerts, and clear cyan homing &amp; worry asteroids.
            </p>
            <button
              type="button"
              onClick={() => startAtWave(1)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-medium transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Start game</span>
            </button>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#232B24]/88 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-[#FAF7F2]">
            <p className="text-xs text-[#E5B869] mb-2 tabular-nums">
              {lastRunPbResult?.isNewBest || (score > Math.max(bestScore, localPb) && score > 0)
                ? '🏆 New Personal Best!'
                : 'Run complete'}
            </p>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold mb-2 tabular-nums">
              Score: {score}
            </h3>
            {lastRunPbResult?.earnedDailyBonus && (
              <p className="mb-2 px-3 py-1 rounded-lg bg-[#E3ECE4] text-[#3A543D] text-xs font-semibold">
                +{DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Sun Drops Daily High-Score Bonus!
              </p>
            )}
            <p className="text-sm text-[#E4DACE] mb-5 tabular-nums">
              You cleared {cleared} asteroids and reached Wave {wave}.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => startAtWave(1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retry Wave 1</span>
              </button>
              <button
                type="button"
                onClick={() => startAtWave(wave)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Practice Wave {wave}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onReturnToArcade) {
                    onReturnToArcade();
                  } else {
                    stateRef.current = 'TITLE_MENU';
                    setGameState('TITLE_MENU');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#DFD5C6]/40 bg-[#FFFDF9]/10 hover:bg-[#FFFDF9]/20 text-[#FFFDF9] text-xs font-medium cursor-pointer"
              >
                <span>Return to Arcade</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* On-screen Touch & Mouse Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5" aria-label="Directional controls">
          <button
            type="button"
            aria-label="Move left"
            onPointerDown={() => setTouchKey('ArrowLeft', true)}
            onPointerUp={() => setTouchKey('ArrowLeft', false)}
            onPointerLeave={() => setTouchKey('ArrowLeft', false)}
            className="w-11 h-11 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] active:bg-[#E3ECE4] flex items-center justify-center text-[#2D2622] cursor-pointer touch-none"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Move up"
            onPointerDown={() => setTouchKey('ArrowUp', true)}
            onPointerUp={() => setTouchKey('ArrowUp', false)}
            onPointerLeave={() => setTouchKey('ArrowUp', false)}
            className="w-11 h-11 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] active:bg-[#E3ECE4] flex items-center justify-center text-[#2D2622] cursor-pointer touch-none"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Move down"
            onPointerDown={() => setTouchKey('ArrowDown', true)}
            onPointerUp={() => setTouchKey('ArrowDown', false)}
            onPointerLeave={() => setTouchKey('ArrowDown', false)}
            className="w-11 h-11 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] active:bg-[#E3ECE4] flex items-center justify-center text-[#2D2622] cursor-pointer touch-none"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Move right"
            onPointerDown={() => setTouchKey('ArrowRight', true)}
            onPointerUp={() => setTouchKey('ArrowRight', false)}
            onPointerLeave={() => setTouchKey('ArrowRight', false)}
            className="w-11 h-11 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] active:bg-[#E3ECE4] flex items-center justify-center text-[#2D2622] cursor-pointer touch-none"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onPointerDown={() => setTouchKey(' ', true)}
          onPointerUp={() => setTouchKey(' ', false)}
          onPointerLeave={() => setTouchKey(' ', false)}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#3A543D] active:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-medium cursor-pointer touch-none whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>Fire sunbeam (Space)</span>
        </button>
      </div>
    </div>
  );
}
