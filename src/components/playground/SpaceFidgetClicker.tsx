import { useEffect, useRef, useState } from 'react';
import { Orbit, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { safeReadStorageJson, safeWriteStorageJson } from '../../utils/storage';

interface Bubble {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: string;
  glow: string;
  isComet: boolean;
  value: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface SavedFidgetProgress {
  stardust: number;
  poppedCount: number;
  moonLanterns: number;
  cometNets: number;
  starlightTelescopes: number;
}

const STORAGE_KEY = 'sunbeam_space_fidget_v1';

const DEFAULT_PROGRESS: SavedFidgetProgress = {
  stardust: 0,
  poppedCount: 0,
  moonLanterns: 0,
  cometNets: 0,
  starlightTelescopes: 0,
};

function loadProgress(): SavedFidgetProgress {
  return safeReadStorageJson<SavedFidgetProgress>(STORAGE_KEY, DEFAULT_PROGRESS, (raw) => {
    const parsed = raw && typeof raw === 'object' ? (raw as Partial<SavedFidgetProgress>) : {};
    return {
      stardust: Math.max(0, Number(parsed.stardust) || 0),
      poppedCount: Math.max(0, Number(parsed.poppedCount) || 0),
      moonLanterns: Math.max(0, Number(parsed.moonLanterns) || 0),
      cometNets: Math.max(0, Number(parsed.cometNets) || 0),
      starlightTelescopes: Math.max(0, Number(parsed.starlightTelescopes) || 0),
    };
  });
}

function playCosmicChime(combo: number, isComet: boolean, muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const scale = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77];
    const base = scale[combo % scale.length];

    [base, isComet ? base * 1.5 : base * 1.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isComet ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(isComet ? 0.09 : 0.065, now + idx * 0.045 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.045 + 0.52);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.56);
    });

    window.setTimeout(() => void ctx.close().catch(() => undefined), 750);
  } catch {
    // Audio optional
  }
}

export function SpaceFidgetClicker() {
  const [progress, setProgress] = useState<SavedFidgetProgress>(loadProgress);
  const [muted, setMuted] = useState(false);
  const [sessionCombo, setSessionCombo] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 340,
    y: 170,
    active: false,
  });
  const shipRef = useRef<{ x: number; y: number; angle: number }>({
    x: 340,
    y: 170,
    angle: 0,
  });
  const bubblesRef = useRef<Bubble[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const nextIdRef = useRef(1);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const comboRef = useRef(sessionCombo);
  comboRef.current = sessionCombo;
  const coopBatchRef = useRef(0);

  useEffect(() => {
    safeWriteStorageJson(STORAGE_KEY, progress);
  }, [progress]);

  // Passive stardust income from Orbiting Moon Lanterns & Starlight Telescopes
  const passivePerSec =
    progress.moonLanterns * 1 + progress.starlightTelescopes * 4;

  useEffect(() => {
    if (passivePerSec <= 0) return undefined;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setProgress((prev) => ({
        ...prev,
        stardust: prev.stardust + passivePerSec,
      }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [passivePerSec]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const W = 720;
    const H = 340;
    const palette = [
      { hue: '#F6D365', glow: 'rgba(246, 211, 101, 0.45)' },
      { hue: '#A7D7C5', glow: 'rgba(167, 215, 197, 0.45)' },
      { hue: '#E89077', glow: 'rgba(232, 144, 119, 0.45)' },
      { hue: '#C3B1E1', glow: 'rgba(195, 177, 225, 0.45)' },
      { hue: '#8CCAF2', glow: 'rgba(140, 202, 242, 0.45)' },
    ];

    const spawnBubble = (forceComet = false) => {
      const isComet = forceComet || Math.random() < 0.14;
      const tone = palette[Math.floor(Math.random() * palette.length)];
      const r = isComet ? 14 : 15 + Math.random() * 14;
      bubblesRef.current.push({
        id: nextIdRef.current++,
        x: isComet ? -20 : 40 + Math.random() * (W - 80),
        y: isComet ? 40 + Math.random() * (H - 80) : 40 + Math.random() * (H - 80),
        vx: isComet ? 2.4 + Math.random() * 1.4 : (Math.random() - 0.5) * 0.65,
        vy: isComet ? (Math.random() - 0.5) * 0.6 : (Math.random() - 0.5) * 0.65,
        r,
        hue: isComet ? '#FFE08A' : tone.hue,
        glow: isComet ? 'rgba(255, 224, 138, 0.65)' : tone.glow,
        isComet,
        value: isComet ? 8 : 2,
      });
    };

    if (bubblesRef.current.length === 0) {
      for (let i = 0; i < 11; i++) spawnBubble(false);
    }

    const stars = Array.from({ length: 58 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.8 + Math.random() * 1.8,
      twinkle: Math.random() * Math.PI * 2,
    }));

    const popBubble = (b: Bubble, bonusMultiplier = 1) => {
      const gain = b.value * bonusMultiplier + progressRef.current.cometNets * (b.isComet ? 4 : 1);
      for (let k = 0; k < (b.isComet ? 16 : 10); k++) {
        const ang = (Math.PI * 2 * k) / (b.isComet ? 16 : 10) + Math.random() * 0.2;
        const spd = 1.1 + Math.random() * 2.4;
        particlesRef.current.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 24 + Math.random() * 14,
          color: b.hue,
          size: 2.2 + Math.random() * 2,
        });
      }
      playCosmicChime(comboRef.current, b.isComet, mutedRef.current);
      setSessionCombo((c) => c + 1);
      setProgress((prev) => ({
        ...prev,
        stardust: prev.stardust + gain,
        poppedCount: prev.poppedCount + 1,
      }));
      coopBatchRef.current += 1;
      if (coopBatchRef.current >= 5) {
        const batch = coopBatchRef.current;
        coopBatchRef.current = 0;
        window.dispatchEvent(new CustomEvent('sunbeam-coop-contribute', { detail: batch }));
      }
    };

    const handlePointer = (clientX: number, clientY: number, isClick: boolean) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const sx = ((clientX - rect.left) / rect.width) * W;
      const sy = ((clientY - rect.top) / rect.height) * H;
      pointerRef.current = { x: sx, y: sy, active: true };

      if (isClick) {
        const hitIdx = bubblesRef.current.findIndex(
          (b) => Math.hypot(b.x - sx, b.y - sy) <= b.r + 14,
        );
        if (hitIdx >= 0) {
          const [hit] = bubblesRef.current.splice(hitIdx, 1);
          popBubble(hit, 2);
          spawnBubble(false);
        } else {
          // Gentle stardust ripple
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI * 2 * k) / 6;
            particlesRef.current.push({
              x: sx,
              y: sy,
              vx: Math.cos(ang) * 1.4,
              vy: Math.sin(ang) * 1.4,
              life: 0,
              maxLife: 18,
              color: '#F6D365',
              size: 1.8,
            });
          }
          setProgress((prev) => ({ ...prev, stardust: prev.stardust + 1 }));
        }
      }
    };

    const onMove = (e: PointerEvent) => handlePointer(e.clientX, e.clientY, false);
    const onDown = (e: PointerEvent) => handlePointer(e.clientX, e.clientY, true);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let rafId = 0;
    let tick = 0;

    const frame = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      tick++;
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#13172B');
      grad.addColorStop(0.55, '#1D2242');
      grad.addColorStop(1, '#26244C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Soft nebula washes
      ctx.fillStyle = 'rgba(130, 102, 194, 0.14)';
      ctx.beginPath();
      ctx.ellipse(220, 120, 170, 75, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(244, 196, 88, 0.08)';
      ctx.beginPath();
      ctx.ellipse(540, 220, 185, 80, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling background stars
      for (const s of stars) {
        const alpha = 0.35 + 0.55 * Math.sin(tick * 0.03 + s.twinkle);
        ctx.fillStyle = `rgba(255, 252, 240, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gently glide star-skiff toward cursor (or drift in gentle figure-8 when idle)
      const targetX = pointerRef.current.active
        ? pointerRef.current.x
        : W / 2 + Math.cos(tick * 0.015) * 140;
      const targetY = pointerRef.current.active
        ? pointerRef.current.y
        : H / 2 + Math.sin(tick * 0.03) * 58;
      const dx = targetX - shipRef.current.x;
      const dy = targetY - shipRef.current.y;
      shipRef.current.x += dx * 0.12;
      shipRef.current.y += dy * 0.12;
      if (Math.hypot(dx, dy) > 1.5) {
        shipRef.current.angle = Math.atan2(dy, dx);
      }

      // Orbiting Moon Lanterns around the skiff
      const lanternCount = Math.min(8, progressRef.current.moonLanterns);
      for (let i = 0; i < lanternCount; i++) {
        const orbitAngle = tick * 0.035 + (i * Math.PI * 2) / lanternCount;
        const lx = shipRef.current.x + Math.cos(orbitAngle) * 34;
        const ly = shipRef.current.y + Math.sin(orbitAngle) * 26;
        ctx.fillStyle = 'rgba(255, 224, 138, 0.35)';
        ctx.beginPath();
        ctx.arc(lx, ly, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFE89E';
        ctx.beginPath();
        ctx.arc(lx, ly, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw stardust bubbles
      const netRadiusBoost = Math.min(28, progressRef.current.cometNets * 5);
      const remaining: Bubble[] = [];
      for (const b of bubblesRef.current) {
        b.x += b.vx;
        b.y += b.vy;
        if (!b.isComet) {
          if (b.x < 28 || b.x > W - 28) b.vx *= -1;
          if (b.y < 28 || b.y > H - 28) b.vy *= -1;
        } else if (b.x > W + 40) {
          continue;
        }

        const distToShip = Math.hypot(b.x - shipRef.current.x, b.y - shipRef.current.y);
        if (distToShip <= b.r + 18 + netRadiusBoost) {
          popBubble(b, 1);
          continue;
        }

        // Glow + bubble core
        ctx.fillStyle = b.glow;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 5, 0, Math.PI * 2);
        ctx.fill();

        if (b.isComet) {
          ctx.strokeStyle = 'rgba(255, 224, 138, 0.55)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(b.x - 24, b.y - b.vy * 4);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }

        ctx.fillStyle = b.hue;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(2, b.r * 0.25), 0, Math.PI * 2);
        ctx.fill();

        remaining.push(b);
      }
      bubblesRef.current = remaining;
      while (bubblesRef.current.length < 11) {
        spawnBubble(false);
      }
      if (tick % 240 === 0) {
        spawnBubble(true);
      }

      // Particles
      const aliveParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.life++;
        if (p.life < p.maxLife) {
          const alpha = 1 - p.life / p.maxLife;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          aliveParticles.push(p);
        }
      }
      particlesRef.current = aliveParticles;

      // Draw cozy star-skiff
      ctx.save();
      ctx.translate(shipRef.current.x, shipRef.current.y);
      ctx.rotate(shipRef.current.angle);
      ctx.fillStyle = 'rgba(246, 211, 101, 0.22)';
      ctx.beginPath();
      ctx.arc(-8, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-9, -9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F6D365';
      ctx.beginPath();
      ctx.arc(1, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, []);

  const lanternCost = 25 + progress.moonLanterns * 18;
  const netCost = 40 + progress.cometNets * 30;
  const telescopeCost = 90 + progress.starlightTelescopes * 65;

  const buyUpgrade = (kind: 'moonLanterns' | 'cometNets' | 'starlightTelescopes', cost: number) => {
    setProgress((prev) => {
      if (prev.stardust < cost) return prev;
      return {
        ...prev,
        stardust: prev.stardust - cost,
        [kind]: prev[kind] + 1,
      };
    });
  };

  return (
    <div className="animate-gentle-appear space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#3A543D] mb-1">
            Anti-Doomscroll Cosmic Fidget · Zero Timers, Zero Stress
          </p>
          <h3 className="font-display text-2xl font-semibold text-[#2D2622]">
            Stardust Nebula Fidget &amp; Sky-Skiff
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-[#FBF2DC] border border-[#E6CA82] text-xs font-semibold text-[#7A5612] tabular-nums">
            ✨ {progress.stardust.toLocaleString()} Stardust
            {passivePerSec > 0 ? ` (+${passivePerSec}/s)` : ''}
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-medium text-[#2D2622] cursor-pointer"
          >
            {muted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                <span>Chimes Off</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                <span>Chimes On</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setSessionCombo(0);
              setProgress(DEFAULT_PROGRESS);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-medium text-[#6B5E55] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Interactive Cosmic Canvas */}
      <div className="rounded-2xl overflow-hidden border border-[#2C3159] bg-[#13172B] shadow-md">
        <canvas
          ref={canvasRef}
          width={720}
          height={340}
          className="w-full h-[260px] sm:h-[320px] block cursor-crosshair touch-none select-none"
        />
        <div className="px-4 py-2.5 bg-[#161B33] border-t border-[#283058] flex flex-wrap items-center justify-between gap-2 text-xs text-[#D5DBF5]">
          <span>
            Glide your mouse or tap floating stardust bubbles &amp; golden comets to chime and clear your mind.
          </span>
          <span className="font-mono tabular-nums text-[#F6D365]">
            {progress.poppedCount.toLocaleString()} popped · {sessionCombo} combo
          </span>
        </div>
      </div>

      {/* Tactile Idle Upgrades */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          disabled={progress.stardust < lanternCost}
          onClick={() => buyUpgrade('moonLanterns', lanternCost)}
          className="text-left rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-55 p-4 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-semibold text-[#2D2622] inline-flex items-center gap-1.5">
              <Orbit className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              Orbiting Moon Lantern
            </span>
            <span className="text-[11px] font-semibold text-[#3A543D] tabular-nums">
              Lv.{progress.moonLanterns}
            </span>
          </div>
          <p className="text-[11px] text-[#6B5E55] mb-2">
            Adds a glowing lantern orbiting your skiff (+1 Stardust/sec).
          </p>
          <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#DFD5C6] text-xs font-semibold text-[#AC5338] tabular-nums">
            Unlock · {lanternCost} ✨
          </span>
        </button>

        <button
          type="button"
          disabled={progress.stardust < netCost}
          onClick={() => buyUpgrade('cometNets', netCost)}
          className="text-left rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-55 p-4 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-semibold text-[#2D2622] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
              Comet Catcher Net
            </span>
            <span className="text-[11px] font-semibold text-[#3A543D] tabular-nums">
              Lv.{progress.cometNets}
            </span>
          </div>
          <p className="text-[11px] text-[#6B5E55] mb-2">
            Widens pickup aura &amp; boosts every bubble &amp; comet burst.
          </p>
          <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#DFD5C6] text-xs font-semibold text-[#AC5338] tabular-nums">
            Unlock · {netCost} ✨
          </span>
        </button>

        <button
          type="button"
          disabled={progress.stardust < telescopeCost}
          onClick={() => buyUpgrade('starlightTelescopes', telescopeCost)}
          className="text-left rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-55 p-4 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-semibold text-[#2D2622] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#8F6518]" aria-hidden="true" />
              Starlight Telescope
            </span>
            <span className="text-[11px] font-semibold text-[#3A543D] tabular-nums">
              Lv.{progress.starlightTelescopes}
            </span>
          </div>
          <p className="text-[11px] text-[#6B5E55] mb-2">
            Passively harvests +4 Stardust/sec while you breathe or listen to radio.
          </p>
          <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#DFD5C6] text-xs font-semibold text-[#AC5338] tabular-nums">
            Unlock · {telescopeCost} ✨
          </span>
        </button>
      </div>
    </div>
  );
}
