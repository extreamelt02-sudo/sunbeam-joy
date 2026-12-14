import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Cloud,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CLOUD_HOP_SEED_LEADERBOARD,
  SANCTUARY_SPECIES_LIST,
} from '../../data/content';
import {
  CloudHopScoreEntry,
  SanctuaryStudioState,
  fetchWeeklyCloudHopScores,
  getWeekKey,
  submitCloudHopScore,
} from '../../services/sunbeamStore';
import {
  DAILY_HIGH_SCORE_BONUS_SUN_DROPS,
  RecordArcadeScoreResult,
  readArcadePersonalBests,
  recordArcadeScore,
  subscribeArcadePersonalBests,
} from '../../utils/arcadePersonalBests';
import { triggerPastelConfetti } from '../../utils/confetti';
import {
  emitSunbeamPetEvent,
  isGlobalSfxMuted,
  playSfx,
  setGlobalSfxMuted,
  subscribeGlobalSfxMute,
} from '../../utils/sfx';
import { normalizeArray, safeReadStorageJson, safeWriteStorageJson } from '../../utils/storage';

interface CloudHopGameProps {
  studio: SanctuaryStudioState;
  playerName: string;
  userId: string | null;
  isSignedIn: boolean;
  onSignIn: () => void;
  onRunFinished: (score: number, sunDropsCollected: number, starShardsEarned?: number) => void;
  onDailyHighScoreBonus?: (summary: string) => void;
}

interface CloudPlatform {
  id: number;
  x: number;
  y: number;
  w: number;
  kind: 'normal' | 'golden' | 'moving' | 'crumbling';
  vx: number;
  crumbled?: boolean;
  fallVy?: number;
}

interface FloatingSunDrop {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  bobOffset: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const CANVAS_W = 420;
const CANVAS_H = 520;
const GRAVITY = 0.28;
const JUMP_VELOCITY = -9.4;
const BOOST_VELOCITY = -13.6;
const MOVE_SPEED = 2.75;
const STEER_ACCEL = 0.42;
const LOCAL_SCORES_KEY = 'sunbeam_cloud_hop_local_v1';
const ALTITUDE_MILESTONES = [600, 1400, 2400];

function lerpHex(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * clamped);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * clamped);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * clamped);
  return `rgb(${r}, ${g}, ${bl})`;
}

function drawJumperAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  vy: number,
  studio: SanctuaryStudioState,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);

  const stretch = vy < -4 ? 1.08 : vy > 4 ? 0.94 : 1;
  ctx.scale(1 / Math.sqrt(stretch), stretch);

  // Drop shadow
  ctx.fillStyle = 'rgba(45, 38, 34, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = studio.primaryColor;
  ctx.strokeStyle = '#2D2622';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 3, 18, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly / Secondary accent
  ctx.fillStyle = studio.secondaryColor;
  ctx.beginPath();
  ctx.ellipse(2, 6, 10, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Species ears / crest / beak / trunk / leaf silhouette
  if (studio.species === 'flamingo') {
    ctx.fillStyle = studio.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(-13, 3, 7, 10, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2C14E';
    ctx.beginPath();
    ctx.moveTo(14, -2);
    ctx.lineTo(24, 2);
    ctx.lineTo(14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (studio.species === 'sprout') {
    ctx.fillStyle = '#5FA686';
    ctx.beginPath();
    ctx.ellipse(-6, -18, 7, 11, -0.45, 0, Math.PI * 2);
    ctx.ellipse(6, -18, 7, 11, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (studio.species === 'elephant') {
    ctx.fillStyle = studio.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(-16, -2, 8, 12, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = studio.primaryColor;
    ctx.beginPath();
    ctx.roundRect(14, 0, 12, 6, 3);
    ctx.fill();
    ctx.stroke();
  } else if (studio.species === 'snake') {
    ctx.fillStyle = studio.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(0, -14, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Cat / Fox / Tiger / Lion ears
    ctx.fillStyle = studio.primaryColor;
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.lineTo(-10, -21);
    ctx.lineTo(-2, -13);
    ctx.moveTo(3, -13);
    ctx.lineTo(11, -21);
    ctx.lineTo(14, -8);
    ctx.fill();
    ctx.stroke();
  }

  // Eyes & smile
  ctx.fillStyle = '#2D2622';
  ctx.beginPath();
  ctx.arc(5, -3, 2.3, 0, Math.PI * 2);
  ctx.arc(-4, -3, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Cheek blush
  ctx.fillStyle = 'rgba(235, 128, 128, 0.55)';
  ctx.beginPath();
  ctx.arc(10, 2, 3, 0, Math.PI * 2);
  ctx.arc(-9, 2, 3, 0, Math.PI * 2);
  ctx.fill();

  // Accessory flourish
  if (studio.accessory === 'wizard_hat') {
    ctx.fillStyle = '#53457A';
    ctx.strokeStyle = '#2D2622';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, -13);
    ctx.lineTo(0, -31);
    ctx.lineTo(14, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (studio.accessory === 'flower_crown' || studio.accessory === 'crown') {
    ctx.fillStyle = '#F4C458';
    ctx.strokeStyle = '#2D2622';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, -14);
    ctx.lineTo(-5, -23);
    ctx.lineTo(0, -16);
    ctx.lineTo(5, -23);
    ctx.lineTo(9, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (studio.accessory === 'scarf') {
    ctx.fillStyle = '#AC5338';
    ctx.beginPath();
    ctx.roundRect(-13, 8, 26, 6, 3);
    ctx.fill();
  } else if (studio.accessory === 'glasses') {
    ctx.strokeStyle = '#2D2622';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-4, -3, 5, 0, Math.PI * 2);
    ctx.arc(5, -3, 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function CloudHopGame({
  studio,
  playerName,
  userId,
  isSignedIn,
  onSignIn,
  onRunFinished,
  onDailyHighScoreBonus,
}: CloudHopGameProps) {
  const weekKey = useMemo(() => getWeekKey(), []);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [score, setScore] = useState(0);
  const [altitudeMeters, setAltitudeMeters] = useState(0);
  const [dropsCollected, setDropsCollected] = useState(0);
  const [shardsEarned, setShardsEarned] = useState(0);
  const [windHud, setWindHud] = useState<number>(0);
  const [milestoneBanner, setMilestoneBanner] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isGlobalSfxMuted());
  const [leaderboard, setLeaderboard] = useState<CloudHopScoreEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [personalBest, setPersonalBest] = useState<number>(
    () => readArcadePersonalBests().bests.cloudhop ?? 0,
  );
  const [lastRunPbResult, setLastRunPbResult] = useState<RecordArcadeScoreResult | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const phaseRef = useRef(phase);
  const studioRef = useRef(studio);
  const onRunFinishedRef = useRef(onRunFinished);
  const onDailyHighScoreBonusRef = useRef(onDailyHighScoreBonus);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    return subscribeGlobalSfxMute((nextMuted) => setMuted(nextMuted));
  }, []);

  useEffect(() => {
    return subscribeArcadePersonalBests((s) => {
      setPersonalBest(s.bests.cloudhop ?? 0);
    });
  }, []);

  useEffect(() => {
    studioRef.current = studio;
  }, [studio]);

  useEffect(() => {
    onRunFinishedRef.current = onRunFinished;
  }, [onRunFinished]);

  useEffect(() => {
    onDailyHighScoreBonusRef.current = onDailyHighScoreBonus;
  }, [onDailyHighScoreBonus]);

  const gameRef = useRef<{
    px: number;
    py: number;
    vx: number;
    vy: number;
    facing: number;
    climbHeight: number;
    bonusScore: number;
    drops: number;
    shardsEarned: number;
    nextMilestoneIndex: number;
    elapsedMs: number;
    windForce: number;
    bannerUntilMs: number;
    bannerText: string;
    clouds: CloudPlatform[];
    sunDrops: FloatingSunDrop[];
    sparks: SparkParticle[];
    nextId: number;
  }>({
    px: CANVAS_W / 2,
    py: CANVAS_H - 95,
    vx: 0,
    vy: JUMP_VELOCITY,
    facing: 1,
    climbHeight: 0,
    bonusScore: 0,
    drops: 0,
    shardsEarned: 0,
    nextMilestoneIndex: 0,
    elapsedMs: 0,
    windForce: 0,
    bannerUntilMs: 0,
    bannerText: '',
    clouds: [],
    sunDrops: [],
    sparks: [],
    nextId: 1,
  });

  const loadLeaderboard = useCallback(async () => {
    setLoadingBoard(true);
    let remote: CloudHopScoreEntry[] = [];
    try {
      remote = await fetchWeeklyCloudHopScores(weekKey);
    } catch {
      remote = [];
    }

    const parsedLocal = safeReadStorageJson<CloudHopScoreEntry[]>(
      LOCAL_SCORES_KEY,
      [],
      (raw) => normalizeArray<CloudHopScoreEntry>(raw, 20),
    );
    const localRuns = parsedLocal.filter((r) => r && r.weekKey === weekKey);

    const seedRows: CloudHopScoreEntry[] = CLOUD_HOP_SEED_LEADERBOARD.map((s) => ({
      id: s.id,
      weekKey,
      userId: s.id,
      playerName: s.playerName,
      species: s.species,
      score: s.score,
      sunDropsCollected: s.sunDropsCollected,
      createdAtMs: 0,
    }));

    const combined = [...remote, ...localRuns, ...seedRows]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    setLeaderboard(combined);
    setLoadingBoard(false);
  }, [weekKey]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const resetAndStartGame = useCallback(() => {
    const clouds: CloudPlatform[] = [];
    const sunDrops: FloatingSunDrop[] = [];
    let id = 1;

    // Guaranteed safe ground cloud
    clouds.push({
      id: id++,
      x: CANVAS_W / 2 - 48,
      y: CANVAS_H - 48,
      w: 96,
      kind: 'normal',
      vx: 0,
    });

    for (let i = 1; i <= 9; i++) {
      const y = CANVAS_H - 48 - i * 54;
      const w = 78;
      const x = 24 + Math.random() * (CANVAS_W - w - 48);
      const kind: CloudPlatform['kind'] =
        i % 5 === 0 ? 'golden' : i % 3 === 0 ? 'moving' : 'normal';
      clouds.push({
        id: id++,
        x,
        y,
        w,
        kind,
        vx: kind === 'moving' ? (Math.random() > 0.5 ? 1.35 : -1.35) : 0,
      });
      if (i % 2 === 0) {
        sunDrops.push({
          id: id++,
          x: x + w / 2,
          y: y - 24,
          collected: false,
          bobOffset: Math.random() * Math.PI * 2,
        });
      }
    }

    gameRef.current = {
      px: CANVAS_W / 2,
      py: CANVAS_H - 90,
      vx: 0,
      vy: JUMP_VELOCITY,
      facing: 1,
      climbHeight: 0,
      bonusScore: 0,
      drops: 0,
      shardsEarned: 0,
      nextMilestoneIndex: 0,
      elapsedMs: 0,
      windForce: 0,
      bannerUntilMs: 0,
      bannerText: '',
      clouds,
      sunDrops,
      sparks: [],
      nextId: id,
    };
    setScore(0);
    setAltitudeMeters(0);
    setDropsCollected(0);
    setShardsEarned(0);
    setWindHud(0);
    setMilestoneBanner(null);
    setSubmittedNotice(null);
    setLastRunPbResult(null);
    setPhase('playing');
    playSfx('hop');
  }, []);

  const handleFinishRun = useCallback(
    async (finalScore: number, finalDrops: number, finalShards: number) => {
      setPhase('ended');
      playSfx('combo_break');
      const pbRes = recordArcadeScore('cloudhop', finalScore);
      setLastRunPbResult(pbRes);
      if (pbRes.earnedDailyBonus) {
        onDailyHighScoreBonusRef.current?.(`Cloud Hop Jumper (${finalScore} pts)`);
      }
      onRunFinishedRef.current(finalScore, finalDrops, finalShards);

      if (finalShards > 0) {
        emitSunbeamPetEvent({
          type: 'cloud_hop_milestone',
          text: `Soared high in Cloud Hop! Earned +${finalShards} Star Shard${finalShards === 1 ? '' : 's'}!`,
          pose: 'hop',
        });
      }

      if (finalScore >= 500 || finalShards > 0) {
        triggerPastelConfetti();
      }

      const localEntry: CloudHopScoreEntry = {
        id: `local_${Date.now()}`,
        weekKey,
        userId: userId ?? 'guest',
        playerName: playerName || 'Cozy Jumper',
        species: studioRef.current.species,
        score: finalScore,
        sunDropsCollected: finalDrops,
        createdAtMs: Date.now(),
      };

      const existing = safeReadStorageJson<CloudHopScoreEntry[]>(
        LOCAL_SCORES_KEY,
        [],
        (raw) => normalizeArray<CloudHopScoreEntry>(raw, 20),
      );
      safeWriteStorageJson(LOCAL_SCORES_KEY, [localEntry, ...existing].slice(0, 15));

      if (userId && isSignedIn) {
        try {
          await submitCloudHopScore({
            userId,
            playerName: playerName || 'Cozy Jumper',
            species: studioRef.current.species,
            score: finalScore,
            sunDropsCollected: finalDrops,
          });
          setSubmittedNotice('Run posted to this week’s Global Top 10!');
        } catch {
          setSubmittedNotice('Saved locally on this device.');
        }
      } else {
        setSubmittedNotice('Saved locally — sign in to post on the Global Leaderboard!');
      }

      void loadLeaderboard();
    },
    [weekKey, userId, isSignedIn, playerName, loadLeaderboard],
  );

  const handleFinishRunRef = useRef(handleFinishRun);
  useEffect(() => {
    handleFinishRunRef.current = handleFinishRun;
  }, [handleFinishRun]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        keysRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        keysRef.current.right = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        keysRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        keysRef.current.right = false;
      }
    };
    const onBlur = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Main 60fps Canvas Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(40, Math.max(8, now - lastTs));
      lastTs = now;
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const canvas = canvasRef.current;
      const g = gameRef.current;

      if (phaseRef.current === 'playing') {
        g.elapsedMs += dt;

        // Periodic Wind Gust cycle (starts gently after 180m altitude)
        const currentMeters = Math.floor(g.climbHeight / 3.2);
        let windForce = 0;
        if (currentMeters >= 180) {
          const cyclePos = g.elapsedMs % 11500;
          if (cyclePos > 5500) {
            const gustDir = Math.floor(g.elapsedMs / 11500) % 2 === 0 ? 1 : -1;
            const ramp = cyclePos < 6500 ? (cyclePos - 5500) / 1000 : 1;
            windForce = gustDir * 1.15 * ramp;
          }
        }
        g.windForce = windForce;
        const quantizedWind = Math.abs(windForce) > 0.3 ? Math.sign(windForce) : 0;
        setWindHud((prev) => (prev === quantizedWind ? prev : quantizedWind));

        // Horizontal steering with smooth acceleration & damping
        if (keysRef.current.left && !keysRef.current.right) {
          g.vx = Math.max(-MOVE_SPEED, g.vx - STEER_ACCEL);
          g.facing = -1;
        } else if (keysRef.current.right && !keysRef.current.left) {
          g.vx = Math.min(MOVE_SPEED, g.vx + STEER_ACCEL);
          g.facing = 1;
        } else {
          g.vx *= 0.88;
        }

        g.px += g.vx + windForce;
        if (g.px < -16) g.px = CANVAS_W + 16;
        if (g.px > CANVAS_W + 16) g.px = -16;

        g.vy += GRAVITY;
        g.py += g.vy;

        // Moving clouds horizontal motion + crumbling cloud drop
        for (const c of g.clouds) {
          if (c.kind === 'moving') {
            c.x += c.vx;
            if (c.x < 12) {
              c.x = 12;
              c.vx = Math.abs(c.vx);
            } else if (c.x + c.w > CANVAS_W - 12) {
              c.x = CANVAS_W - 12 - c.w;
              c.vx = -Math.abs(c.vx);
            }
          }
          if (c.kind === 'crumbling' && c.crumbled) {
            c.fallVy = (c.fallVy ?? 0.5) + 0.35;
            c.y += c.fallVy;
          }
        }

        // Landing on clouds while descending
        if (g.vy > 0) {
          const feetY = g.py + 19;
          const prevFeetY = feetY - g.vy;
          for (const c of g.clouds) {
            if (c.crumbled) continue;
            if (
              g.px + 13 >= c.x &&
              g.px - 13 <= c.x + c.w &&
              prevFeetY <= c.y + 8 &&
              feetY >= c.y - 2
            ) {
              g.py = c.y - 19;
              if (c.kind === 'golden') {
                g.vy = BOOST_VELOCITY;
                playSfx('boost');
                for (let s = 0; s < 8; s++) {
                  g.sparks.push({
                    x: g.px,
                    y: c.y,
                    vx: (Math.random() - 0.5) * 4,
                    vy: -Math.random() * 3,
                    life: 1,
                    color: '#F4C458',
                  });
                }
              } else if (c.kind === 'crumbling') {
                g.vy = JUMP_VELOCITY;
                c.crumbled = true;
                c.fallVy = 1.1;
                playSfx('hop');
                for (let s = 0; s < 8; s++) {
                  g.sparks.push({
                    x: c.x + Math.random() * c.w,
                    y: c.y + 6,
                    vx: (Math.random() - 0.5) * 3.5,
                    vy: 0.6 + Math.random() * 2.2,
                    life: 1,
                    color: '#C7AE8F',
                  });
                }
              } else {
                g.vy = JUMP_VELOCITY;
                playSfx('hop');
              }
              break;
            }
          }
        }

        // Collect floating Sun Drops
        for (const d of g.sunDrops) {
          if (d.collected) continue;
          const dx = d.x - g.px;
          const dy = d.y - g.py;
          if (dx * dx + dy * dy < 28 * 28) {
            d.collected = true;
            g.drops += 1;
            g.bonusScore += 50;
            setDropsCollected(g.drops);
            playSfx('chime');
            for (let s = 0; s < 10; s++) {
              g.sparks.push({
                x: d.x,
                y: d.y,
                vx: (Math.random() - 0.5) * 4.5,
                vy: (Math.random() - 0.5) * 4.5,
                life: 1,
                color: '#E59A38',
              });
            }
          }
        }

        // Scroll camera upward when jumper rises above mid-screen
        if (g.py < CANVAS_H * 0.44) {
          const shift = CANVAS_H * 0.44 - g.py;
          g.py = CANVAS_H * 0.44;
          g.climbHeight += shift;
          for (const c of g.clouds) c.y += shift;
          for (const d of g.sunDrops) d.y += shift;
          for (const sp of g.sparks) sp.y += shift;
        }

        // Height milestones -> Star Shards
        const metersNow = Math.floor(g.climbHeight / 3.2);
        setAltitudeMeters(metersNow);
        const nextThreshold = ALTITUDE_MILESTONES[g.nextMilestoneIndex];
        if (nextThreshold !== undefined && metersNow >= nextThreshold) {
          g.nextMilestoneIndex += 1;
          g.shardsEarned += 1;
          setShardsEarned(g.shardsEarned);
          const msg = `${nextThreshold}m Milestone! +1 Star Shard ⭐`;
          g.bannerText = msg;
          g.bannerUntilMs = now + 2600;
          setMilestoneBanner(msg);
          playSfx('stage_clear');
          for (let s = 0; s < 14; s++) {
            g.sparks.push({
              x: g.px,
              y: g.py - 12,
              vx: (Math.random() - 0.5) * 6,
              vy: (Math.random() - 0.5) * 6,
              life: 1,
              color: '#F4C458',
            });
          }
        }
        if (g.bannerUntilMs > 0 && now > g.bannerUntilMs) {
          g.bannerUntilMs = 0;
          setMilestoneBanner(null);
        }

        // Recycle bottom clouds and spawn higher ones
        g.clouds = g.clouds.filter((c) => c.y < CANVAS_H + 48);
        g.sunDrops = g.sunDrops.filter((d) => d.y < CANVAS_H + 40 && !d.collected);

        while (g.clouds.length < 10) {
          const topY = g.clouds.reduce((min, c) => Math.min(min, c.y), CANVAS_H);
          const gap = Math.min(78, 46 + Math.random() * 24 + metersNow * 0.004);
          const ny = topY - gap;
          const w = Math.max(54, 80 - Math.floor(g.climbHeight / 420) * 4);
          const nx = 18 + Math.random() * (CANVAS_W - w - 36);
          const roll = Math.random();
          const allowCrumble = metersNow >= 220;
          const kind: CloudPlatform['kind'] =
            roll < 0.14
              ? 'golden'
              : allowCrumble && roll < 0.36
                ? 'crumbling'
                : roll < 0.64
                  ? 'moving'
                  : 'normal';
          const moveSpeed = Math.min(3.1, 1.35 + g.climbHeight / 1900);
          g.clouds.push({
            id: g.nextId++,
            x: nx,
            y: ny,
            w,
            kind,
            vx: kind === 'moving' ? (Math.random() > 0.5 ? moveSpeed : -moveSpeed) : 0,
          });
          if (Math.random() < 0.42) {
            g.sunDrops.push({
              id: g.nextId++,
              x: nx + w / 2,
              y: ny - 24,
              collected: false,
              bobOffset: Math.random() * Math.PI * 2,
            });
          }
        }

        const totalScore = Math.floor(g.climbHeight * 0.28) + g.bonusScore;
        setScore(totalScore);

        // Fall below screen -> soft cozy finish
        if (g.py > CANVAS_H + 42) {
          void handleFinishRunRef.current(totalScore, g.drops, g.shardsEarned);
        }
      }

      // Draw frame
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const altitudeMetersNow = Math.floor(g.climbHeight / 3.2);
          const altitudeFactor = Math.min(1, g.climbHeight / 4500);
          const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
          if (altitudeMetersNow < 600) {
            const t = altitudeMetersNow / 600;
            sky.addColorStop(0, lerpHex('#DCEEFB', '#B9DCF4', t));
            sky.addColorStop(1, lerpHex('#FAF3E6', '#F8E7CE', t));
          } else if (altitudeMetersNow < 1400) {
            const t = (altitudeMetersNow - 600) / 800;
            sky.addColorStop(0, lerpHex('#B9DCF4', '#3C476B', t));
            sky.addColorStop(1, lerpHex('#F8E7CE', '#D7A39E', t));
          } else {
            const t = Math.min(1, (altitudeMetersNow - 1400) / 1000);
            sky.addColorStop(0, lerpHex('#3C476B', '#181E36', t));
            sky.addColorStop(1, lerpHex('#D7A39E', '#3A3E68', t));
          }
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          // Subtle horizontal wind streaks when gusting
          if (Math.abs(g.windForce) > 0.25 && phaseRef.current === 'playing') {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 253, 249, 0.48)';
            ctx.lineWidth = 1.6;
            const dir = Math.sign(g.windForce);
            for (let i = 0; i < 8; i++) {
              const offset = ((now * 0.35 * dir + i * 97) % (CANVAS_W + 60) + (CANVAS_W + 60)) % (CANVAS_W + 60) - 30;
              const wy = 48 + i * 58;
              ctx.beginPath();
              ctx.moveTo(offset, wy);
              ctx.lineTo(offset + dir * 32, wy);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Twinkling upper-atmosphere stars as you climb
          if (altitudeFactor > 0.25) {
            ctx.fillStyle = `rgba(255, 253, 249, ${Math.min(0.85, altitudeFactor)})`;
            for (let s = 0; s < 18; s++) {
              const sx = ((s * 83 + 41) % (CANVAS_W - 20)) + 10;
              const sy = ((s * 67 + 29) % 240) + 12;
              ctx.beginPath();
              ctx.arc(sx, sy, s % 3 === 0 ? 2 : 1.3, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Distant sunlit halo
          ctx.fillStyle = 'rgba(244, 196, 88, 0.28)';
          ctx.beginPath();
          ctx.arc(CANVAS_W - 68, 72, 34, 0, Math.PI * 2);
          ctx.fill();

          // Render Clouds
          for (const c of g.clouds) {
            ctx.save();
            if (c.crumbled) {
              ctx.globalAlpha = 0.45;
            }
            ctx.fillStyle =
              c.kind === 'golden'
                ? '#F8D47C'
                : c.kind === 'moving'
                  ? '#E3ECE4'
                  : c.kind === 'crumbling'
                    ? '#EAD9C3'
                    : '#FFFDF9';
            ctx.strokeStyle =
              c.kind === 'golden'
                ? '#B97F22'
                : c.kind === 'moving'
                  ? '#7D9B82'
                  : c.kind === 'crumbling'
                    ? '#A37B4E'
                    : '#D9CBB8';
            ctx.lineWidth = 2;
            if (c.kind === 'crumbling') {
              ctx.setLineDash([5, 3]);
            }

            ctx.beginPath();
            ctx.roundRect(c.x, c.y, c.w, 16, 8);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);

            // Fluffy top puffs
            ctx.beginPath();
            ctx.arc(c.x + c.w * 0.28, c.y, 10, Math.PI, 0);
            ctx.arc(c.x + c.w * 0.56, c.y - 2, 12, Math.PI, 0);
            ctx.arc(c.x + c.w * 0.8, c.y, 9, Math.PI, 0);
            ctx.fill();
            ctx.restore();
          }

          // Render Sun Drops
          for (const d of g.sunDrops) {
            if (d.collected) continue;
            const bob = Math.sin(now * 0.005 + d.bobOffset) * 3.5;
            ctx.save();
            ctx.translate(d.x, d.y + bob);
            ctx.fillStyle = 'rgba(244, 196, 88, 0.35)';
            ctx.beginPath();
            ctx.arc(0, 0, 14, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#F4C458';
            ctx.strokeStyle = '#AC5338';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, -10);
            ctx.quadraticCurveTo(9, 2, 0, 9);
            ctx.quadraticCurveTo(-9, 2, 0, -10);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Update & draw sparks
          g.sparks = g.sparks.filter((sp) => sp.life > 0.05);
          for (const sp of g.sparks) {
            sp.x += sp.vx;
            sp.y += sp.vy;
            sp.life *= 0.9;
            ctx.fillStyle = sp.color;
            ctx.globalAlpha = sp.life;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          // Render Avatar
          drawJumperAvatar(
            ctx,
            phaseRef.current === 'ready' ? CANVAS_W / 2 : g.px,
            phaseRef.current === 'ready' ? CANVAS_H - 96 + Math.sin(now * 0.004) * 5 : g.py,
            g.facing,
            g.vy,
            studioRef.current,
          );
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const activeSpeciesLabel =
    SANCTUARY_SPECIES_LIST.find((s) => s.id === studio.species)?.label ?? 'Companion';

  const nextMilestoneMeters =
    ALTITUDE_MILESTONES.find((m) => altitudeMeters < m) ?? null;

  return (
    <div className="animate-gentle-appear space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#3A543D] mb-0.5">
            Endless Cozy Jumper · Star Shards at 600m / 1400m / 2400m
          </p>
          <h3 className="font-display text-2xl font-semibold text-[#2D2622]">
            Cloud Hop with {studio.petName} ({activeSpeciesLabel})
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGlobalSfxMuted(!muted)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] text-xs font-medium text-[#2D2622] cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
            )}
            <span>{muted ? 'SFX Muted' : 'SFX On'}</span>
          </button>
          <button
            type="button"
            onClick={resetAndStartGame}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-1.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
          >
            {phase === 'playing' ? (
              <>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restart</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{phase === 'ended' ? 'Hop Again' : 'Start Hopping'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6 items-start">
        {/* Left: Canvas + Touch/Keyboard Controls */}
        <div className="space-y-3 flex flex-col items-center">
          <div className="w-full max-w-[420px] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E4DACE] text-xs font-semibold tabular-nums">
            <span className="text-[#2D2622] inline-flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />
              {score} pts · {altitudeMeters}m
            </span>
            <span className="text-[#6B5E55]">
              Best: <strong className="text-[#2D2622]">{Math.max(personalBest, score)}</strong> ·{' '}
              {windHud === 0
                ? nextMilestoneMeters
                  ? `Next ⭐: ${nextMilestoneMeters}m`
                  : 'All ⭐ reached!'
                : windHud > 0
                  ? 'Wind 🌬️ →'
                  : '← Wind 🌬️'}
            </span>
            <span className="text-[#AC5338] inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              +{dropsCollected} Drops · +{shardsEarned}⭐
            </span>
          </div>

          <div className="relative w-full max-w-[420px] rounded-2xl overflow-hidden border border-[#DFD5C6] shadow-xs bg-[#FAF3E6]">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerMove={(e) => {
                if (phase !== 'playing' || e.buttons === 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
                if (relX < gameRef.current.px - 14) {
                  keysRef.current = { left: true, right: false };
                } else if (relX > gameRef.current.px + 14) {
                  keysRef.current = { left: false, right: true };
                } else {
                  keysRef.current = { left: false, right: false };
                }
              }}
              onPointerUp={() => {
                keysRef.current = { left: false, right: false };
              }}
              className="w-full h-auto block touch-none select-none"
            />

            {milestoneBanner && phase === 'playing' && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-[#2D2622]/90 text-[#F7C97E] text-xs font-semibold shadow-md whitespace-nowrap pointer-events-none">
                {milestoneBanner}
              </div>
            )}

            {phase === 'ready' && (
              <div className="absolute inset-0 bg-[#2D2622]/35 backdrop-blur-[1px] flex items-center justify-center p-5 text-center">
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 max-w-xs space-y-3 shadow-lg">
                  <p className="font-display text-xl font-semibold text-[#2D2622]">
                    Ready to Cloud Hop?
                  </p>
                  <p className="text-xs text-[#6B5E55] leading-relaxed">
                    Steer {studio.petName} with Left/Right arrows, A/D, or touch pads. Reach{' '}
                    <strong className="text-[#2D2622]">600m / 1400m / 2400m</strong> for Star Shards—watch out for crumbling clouds and high-altitude wind gusts!
                  </p>
                  <button
                    type="button"
                    onClick={resetAndStartGame}
                    className="w-full min-h-[44px] rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
                  >
                    Start Cloud Hop
                  </button>
                </div>
              </div>
            )}

            {phase === 'ended' && (
              <div className="absolute inset-0 bg-[#2D2622]/40 backdrop-blur-[1.5px] flex items-center justify-center p-5 text-center">
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 max-w-xs space-y-3 shadow-lg">
                  <p className="text-xs font-semibold text-[#3A543D]">
                    Gentle Landing · {altitudeMeters}m Reached
                  </p>
                  <p className="font-display text-2xl font-semibold text-[#2D2622] tabular-nums">
                    {score} points
                  </p>
                  {lastRunPbResult?.isNewBest && (
                    <div className="space-y-1">
                      <p className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FBF2DC] border border-[#E5C67E] text-[11px] font-semibold text-[#7A5901]">
                        <Trophy className="w-3 h-3" aria-hidden="true" />
                        <span>New Personal Best!</span>
                      </p>
                      {lastRunPbResult.earnedDailyBonus && (
                        <p className="text-[11px] font-semibold text-[#3A543D]">
                          +{DAILY_HIGH_SCORE_BONUS_SUN_DROPS} Sun Drops Daily High-Score Bonus!
                        </p>
                      )}
                    </div>
                  )}
                  <p className="text-xs text-[#6B5E55]">
                    Collected <strong className="text-[#AC5338]">+{dropsCollected}</strong> Sun Drops
                    {shardsEarned > 0 ? (
                      <>
                        {' '}and <strong className="text-[#7A5901]">+{shardsEarned} Star Shard{shardsEarned === 1 ? '' : 's'} ⭐</strong>
                      </>
                    ) : (
                      ' (reach 600m for your first Star Shard ⭐)'
                    )}
                    !
                  </p>
                  {submittedNotice && (
                    <p className="text-[11px] font-medium text-[#3A543D]">{submittedNotice}</p>
                  )}
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={resetAndStartGame}
                      className="w-full min-h-[44px] rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-sm font-semibold cursor-pointer"
                    >
                      Play Another Round
                    </button>
                    {!isSignedIn && (
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="text-xs font-semibold text-[#AC5338] hover:underline cursor-pointer"
                      >
                        Sign in to save on Top 10 Leaderboard
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Mobile & Touch Steering Controls */}
          <div className="w-full max-w-[420px] grid grid-cols-2 gap-3">
            <button
              type="button"
              onPointerDown={() => {
                keysRef.current.left = true;
              }}
              onPointerUp={() => {
                keysRef.current.left = false;
              }}
              onPointerLeave={() => {
                keysRef.current.left = false;
              }}
              className="min-h-[52px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] active:bg-[#E3ECE4] flex items-center justify-center gap-2 text-sm font-semibold text-[#2D2622] select-none touch-none cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Steer Left</span>
            </button>
            <button
              type="button"
              onPointerDown={() => {
                keysRef.current.right = true;
              }}
              onPointerUp={() => {
                keysRef.current.right = false;
              }}
              onPointerLeave={() => {
                keysRef.current.right = false;
              }}
              className="min-h-[52px] rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] active:bg-[#E3ECE4] flex items-center justify-center gap-2 text-sm font-semibold text-[#2D2622] select-none touch-none cursor-pointer"
            >
              <span>Steer Right</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right: Top 10 Weekly Cozy Leaderboard */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#AC5338]">Week {weekKey}</p>
              <h4 className="font-display text-xl font-semibold text-[#2D2622] inline-flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#E5B869]" aria-hidden="true" />
                <span>Top 10 Weekly Cozy Leaderboard</span>
              </h4>
            </div>
            <Award className="w-5 h-5 text-[#3A543D]" aria-hidden="true" />
          </div>

          <p className="text-xs text-[#6B5E55]">
            Tip: Open Global Radio in the bottom-left bar while hopping—your radio stream keeps
            playing uninterrupted!
          </p>

          {loadingBoard ? (
            <p className="text-xs text-[#6B5E55] py-6 text-center">Loading weekly jumpers...</p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {leaderboard.map((row, idx) => {
                const isSelf = Boolean(userId && row.userId === userId);
                return (
                  <div
                    key={row.id}
                    className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                      isSelf
                        ? 'bg-[#E3ECE4] border-[#7D9B82]'
                        : 'bg-[#FFFDF9] border-[#E4DACE]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold shrink-0 tabular-nums ${
                          idx === 0
                            ? 'bg-[#F4C458] text-[#2D2622]'
                            : idx === 1
                              ? 'bg-[#E2E0DC] text-[#2D2622]'
                              : idx === 2
                                ? 'bg-[#E7C2A8] text-[#2D2622]'
                                : 'bg-[#F2ECE1] text-[#6B5E55]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#2D2622] truncate">
                          {row.playerName}
                          {isSelf ? ' (You)' : ''}
                        </p>
                        <p className="text-[11px] text-[#6B5E55] capitalize">
                          {row.species} · +{row.sunDropsCollected} drops
                        </p>
                      </div>
                    </div>

                    <span className="font-semibold text-[#3A543D] tabular-nums shrink-0">
                      {row.score} pts
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
