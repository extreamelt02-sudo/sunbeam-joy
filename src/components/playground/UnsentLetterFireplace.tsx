import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Flame, Lock, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { SEEDED_EMBER_ARCHIVE } from '../../data/content';
import { db } from '../../firebase';
import {
  EmberArchiveLetter,
  lightEmberCandle,
  releaseAnonymousEmberLetter,
} from '../../services/sunbeamStore';
import { emitJoyPulse } from '../../utils/joyPulseBus';
import { assertCleanContent } from '../../utils/moderation';

interface UnsentLetterFireplaceProps {
  onReleased?: () => void;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  hue: 'gold' | 'terracotta' | 'peach';
  wobble: number;
}

const LETTER_PROMPTS = [
  { id: 'miss', label: 'Someone I miss', placeholder: 'I still think about how...' },
  { id: 'forgive', label: 'Forgiveness', placeholder: 'What happened hurt, and today I am ready to...' },
  { id: 'unsaid', label: 'Words left unsaid', placeholder: 'I never got the chance to tell you...' },
  { id: 'heavy', label: 'Letting go', placeholder: 'I have been carrying this weight all week...' },
];

export function UnsentLetterFireplace({ onReleased }: UnsentLetterFireplaceProps) {
  const [addressee, setAddressee] = useState('');
  const [letterBody, setLetterBody] = useState('');
  const [selectedPrompt, setSelectedPrompt] = useState(LETTER_PROMPTS[0]);
  const [releaseMode, setReleaseMode] = useState<'private' | 'archive'>('private');
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [lastModeUsed, setLastModeUsed] = useState<'private' | 'archive'>('private');
  const [phase, setPhase] = useState<'writing' | 'burning' | 'released'>('writing');
  const [fireAudioOn, setFireAudioOn] = useState(false);

  // Anonymous Ash & Ember Archive state
  const [liveArchive, setLiveArchive] = useState<EmberArchiveLetter[]>([]);
  const [localCandles, setLocalCandles] = useState<Record<string, number>>({});
  const [litIds, setLitIds] = useState<Set<string>>(new Set());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  const letterSnapshotRef = useRef<{ addressee: string; body: string }>({ addressee: '', body: '' });
  const burnStartRef = useRef<number>(0);
  const burnTimerRef = useRef<number | null>(null);

  const audioRef = useRef<{
    ctx: AudioContext | null;
    rumbleGain: GainNode | null;
    crackleTimer: number | null;
  }>({
    ctx: null,
    rumbleGain: null,
    crackleTimer: null,
  });

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Subscribe to anonymous Ash & Ember Archive (zero PII stored)
  useEffect(() => {
    const q = query(
      collection(db, 'emberLetters'),
      where('status', '==', 'active'),
      limit(30),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setLiveArchive(snap.docs.map((d) => d.data() as EmberArchiveLetter));
      },
      (err) => console.warn('Ember archive read notice:', err.message),
    );
    return () => unsub();
  }, []);

  const archiveLetters = useMemo(() => {
    const map = new Map<string, EmberArchiveLetter>();
    SEEDED_EMBER_ARCHIVE.forEach((s, idx) => {
      map.set(s.id, {
        id: s.id,
        message: s.message,
        candlesCount: s.candlesCount,
        status: 'active',
        createdAtMs: 1730000000000 - idx * 5000,
      });
    });
    liveArchive.forEach((item) => map.set(item.id, item));
    return Array.from(map.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [liveArchive]);

  // Web Audio cozy fireplace rumble & gentle crackle pops
  const ensureFireAudio = () => {
    if (typeof window === 'undefined') return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;

    if (!audioRef.current.ctx) {
      const ctx = new Ctx();
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.045 * white) / 1.045;
        lastOut = data[i];
        data[i] *= 2.4;
      }

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 240;

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0;

      src.connect(lowpass);
      lowpass.connect(rumbleGain);
      rumbleGain.connect(ctx.destination);
      src.start();

      audioRef.current = { ctx, rumbleGain, crackleTimer: null };
    }

    const activeCtx = audioRef.current.ctx;
    if (activeCtx && activeCtx.state === 'suspended') {
      void activeCtx.resume();
    }
    return audioRef.current;
  };

  const triggerCracklePop = (ctx: AudioContext, loud = false) => {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140 + Math.random() * 480, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.06);
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      gain.gain.setValueAtTime(loud ? 0.075 : 0.032, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.07);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch {
      // Ignore Web Audio transient errors
    }
  };

  const playWarmReleaseChord = () => {
    const bundle = ensureFireAudio();
    if (!bundle?.ctx) return;
    const ctx = bundle.ctx;
    const now = ctx.currentTime;
    [293.66, 369.99, 440.0, 587.33].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.linearRampToValueAtTime(0.055, now + idx * 0.14 + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.14 + 1.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 2.0);
    });
  };

  useEffect(() => {
    if (fireAudioOn) {
      const bundle = ensureFireAudio();
      if (bundle?.ctx && bundle.rumbleGain) {
        bundle.rumbleGain.gain.setTargetAtTime(0.09, bundle.ctx.currentTime, 0.25);
        if (bundle.crackleTimer) window.clearInterval(bundle.crackleTimer);
        bundle.crackleTimer = window.setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return;
          if (bundle.ctx && Math.random() < 0.7) {
            triggerCracklePop(bundle.ctx, phaseRef.current === 'burning');
          }
        }, 320);
      }
    } else if (audioRef.current.ctx && audioRef.current.rumbleGain) {
      audioRef.current.rumbleGain.gain.setTargetAtTime(0, audioRef.current.ctx.currentTime, 0.2);
      if (audioRef.current.crackleTimer) {
        window.clearInterval(audioRef.current.crackleTimer);
        audioRef.current.crackleTimer = null;
      }
    }
  }, [fireAudioOn]);

  useEffect(() => {
    return () => {
      if (burnTimerRef.current) {
        window.clearTimeout(burnTimerRef.current);
      }
      if (audioRef.current.crackleTimer) {
        window.clearInterval(audioRef.current.crackleTimer);
      }
      if (audioRef.current.ctx) {
        void audioRef.current.ctx.close().catch(() => undefined);
      }
    };
  }, []);

  // Main Hearth & Burning Parchment HTML5 Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const embers: EmberParticle[] = Array.from({ length: 18 }, () => ({
      x: 200 + Math.random() * 240,
      y: 340 + Math.random() * 50,
      vx: (Math.random() - 0.5) * 0.6,
      vy: -(0.5 + Math.random() * 1.1),
      size: 1.5 + Math.random() * 2.5,
      alpha: 0.4 + Math.random() * 0.5,
      hue: Math.random() > 0.4 ? 'gold' : 'terracotta',
      wobble: Math.random() * Math.PI * 2,
    }));

    const spawnBurstEmbers = (count: number, centerY: number) => {
      for (let i = 0; i < count; i++) {
        embers.push({
          x: 215 + Math.random() * 210,
          y: centerY + (Math.random() - 0.5) * 55,
          vx: (Math.random() - 0.5) * 1.6,
          vy: -(1.4 + Math.random() * 2.6),
          size: 2 + Math.random() * 3.8,
          alpha: 0.95,
          hue: i % 3 === 0 ? 'peach' : i % 2 === 0 ? 'gold' : 'terracotta',
          wobble: Math.random() * Math.PI * 2,
        });
      }
    };

    const draw = (ts: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      const w = canvas.width;
      const h = canvas.height;
      const timeSec = ts * 0.001;

      ctx.fillStyle = '#1E1714';
      ctx.fillRect(0, 0, w, h);

      const isBurning = phaseRef.current === 'burning';
      const burnProgress = isBurning ? Math.min(1, (ts - burnStartRef.current) / 3600) : 0;
      const fireIntensity = isBurning ? 1 + Math.sin(burnProgress * Math.PI) * 0.55 : 1;

      const roomGlow = ctx.createRadialGradient(w / 2, 355, 25, w / 2, 310, 320 * fireIntensity);
      roomGlow.addColorStop(0, `rgba(244, 168, 72, ${isBurning ? 0.42 : 0.28})`);
      roomGlow.addColorStop(0.5, 'rgba(172, 83, 56, 0.14)');
      roomGlow.addColorStop(1, 'rgba(30, 23, 20, 0)');
      ctx.fillStyle = roomGlow;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#2B221D';
      ctx.fillRect(110, 0, 420, 430);

      ctx.strokeStyle = '#3B2F29';
      ctx.lineWidth = 2;
      for (let row = 0; row < 10; row++) {
        const y = row * 44;
        ctx.beginPath();
        ctx.moveTo(110, y);
        ctx.lineTo(530, y);
        ctx.stroke();
      }

      ctx.fillStyle = '#120D0B';
      ctx.beginPath();
      ctx.roundRect(150, 120, 340, 290, [140, 140, 10, 10]);
      ctx.fill();

      const flueGrad = ctx.createLinearGradient(0, 120, 0, 220);
      flueGrad.addColorStop(0, '#090605');
      flueGrad.addColorStop(1, 'rgba(18,13,11,0)');
      ctx.fillStyle = flueGrad;
      ctx.fillRect(180, 120, 280, 100);

      ctx.fillStyle = '#4A3628';
      ctx.beginPath();
      ctx.roundRect(92, 92, 456, 26, 8);
      ctx.fill();
      ctx.strokeStyle = '#241B16';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#3A2E28';
      ctx.beginPath();
      ctx.roundRect(112, 404, 416, 30, 8);
      ctx.fill();

      ctx.save();
      ctx.fillStyle = '#4D3426';
      ctx.strokeStyle = '#241710';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(212, 366, 216, 28, 12);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.translate(320, 368);
      ctx.rotate(-0.18);
      ctx.roundRect(-95, -16, 190, 24, 10);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < 8; i++) {
        const cx = 228 + i * 26;
        const cy = 392 + Math.sin(i * 1.9) * 3;
        const pulse = 0.55 + Math.sin(timeSec * 3.5 + i) * 0.25;
        ctx.fillStyle = `rgba(244, 130, 56, ${pulse})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      const drawFlameTongue = (
        baseX: number,
        baseY: number,
        width: number,
        height: number,
        phaseOffset: number,
        color: string,
      ) => {
        const sway = Math.sin(timeSec * 4.4 + phaseOffset) * 10;
        const stretch = 1 + Math.sin(timeSec * 5.8 + phaseOffset) * 0.12;
        const actualH = height * stretch * fireIntensity;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(baseX - width / 2, baseY);
        ctx.quadraticCurveTo(baseX - width * 0.55, baseY - actualH * 0.45, baseX + sway, baseY - actualH);
        ctx.quadraticCurveTo(baseX + width * 0.55, baseY - actualH * 0.45, baseX + width / 2, baseY);
        ctx.closePath();
        ctx.fill();
      };

      drawFlameTongue(276, 372, 68, 96, 0.4, 'rgba(205, 86, 48, 0.88)');
      drawFlameTongue(358, 372, 66, 92, 1.8, 'rgba(216, 96, 52, 0.85)');
      drawFlameTongue(318, 374, 88, 128, 0.9, 'rgba(240, 152, 64, 0.92)');
      drawFlameTongue(318, 376, 52, 82, 2.5, 'rgba(255, 224, 130, 0.92)');

      if (isBurning) {
        if (Math.random() < 0.65) {
          spawnBurstEmbers(2, 290 - burnProgress * 85);
        }

        const sheetOpacity = Math.max(0, 1 - Math.max(0, burnProgress - 0.55) / 0.45);
        const riseY = burnProgress * 72;
        const shrinkScale = 1 - burnProgress * 0.34;
        const curlAngle = Math.sin(burnProgress * Math.PI) * 0.08;

        if (sheetOpacity > 0.02) {
          ctx.save();
          ctx.globalAlpha = sheetOpacity;
          ctx.translate(320, 272 - riseY);
          ctx.rotate(curlAngle);
          ctx.scale(shrinkScale, shrinkScale * (1 - burnProgress * 0.25));

          const scorch = ctx.createRadialGradient(0, 0, 30, 0, 0, 150);
          scorch.addColorStop(0, '#FFF6E6');
          scorch.addColorStop(Math.max(0.15, 0.85 - burnProgress * 0.7), '#EED9B7');
          scorch.addColorStop(1, '#AC5338');

          ctx.fillStyle = scorch;
          ctx.strokeStyle = '#E59A46';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(-118, -82, 236, 164, 12);
          ctx.fill();
          ctx.stroke();

          const snapshot = letterSnapshotRef.current;
          ctx.fillStyle = burnProgress > 0.45 ? '#C46428' : '#3D2E25';
          ctx.font = '600 13px "Fraunces", Georgia, serif';
          ctx.textAlign = 'left';
          if (snapshot.addressee.trim()) {
            ctx.fillText(`Dear ${snapshot.addressee.trim().slice(0, 22)},`, -98, -50);
          }

          ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
          const words = snapshot.body.trim().split(/\s+/).slice(0, 28);
          let line = '';
          let ly = snapshot.addressee.trim() ? -24 : -44;
          for (const word of words) {
            const candidate = line ? `${line} ${word}` : word;
            if (ctx.measureText(candidate).width > 192) {
              ctx.fillText(line, -98, ly);
              line = word;
              ly += 18;
              if (ly > 54) break;
            } else {
              line = candidate;
            }
          }
          if (line && ly <= 58) ctx.fillText(line, -98, ly);
          ctx.restore();
        }
      }

      for (let i = embers.length - 1; i >= 0; i--) {
        const p = embers[i];
        p.wobble += 0.08;
        p.x += p.vx + Math.sin(p.wobble) * 0.45;
        p.y += p.vy;
        p.alpha -= isBurning ? 0.009 : 0.005;

        if (p.alpha <= 0 || p.y < 110) {
          if (embers.length <= 22) {
            p.x = 220 + Math.random() * 200;
            p.y = 350 + Math.random() * 28;
            p.alpha = 0.55 + Math.random() * 0.4;
            p.vy = -(0.6 + Math.random() * 1.1);
          } else {
            embers.splice(i, 1);
          }
          continue;
        }

        ctx.fillStyle =
          p.hue === 'gold'
            ? `rgba(255, 214, 110, ${p.alpha})`
            : p.hue === 'peach'
              ? `rgba(255, 178, 120, ${p.alpha})`
              : `rgba(220, 98, 56, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleReleaseToEmbers = async () => {
    const trimmed = letterBody.trim();
    if (!trimmed || phase !== 'writing') return;
    setReleaseError(null);

    if (releaseMode === 'archive') {
      if (trimmed.length < 4) {
        setReleaseError('Write at least 4 characters before sharing anonymously to the archive.');
        return;
      }
      try {
        assertCleanContent(trimmed, 'reflection');
        await releaseAnonymousEmberLetter(trimmed);
      } catch (err) {
        setReleaseError(
          err instanceof Error ? err.message : 'Unable to release note to Ash & Ember Archive.',
        );
        return;
      }
    }

    setLastModeUsed(releaseMode);
    letterSnapshotRef.current = { addressee, body: trimmed };
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    burnStartRef.current = performance.now();
    setPhase('burning');
    playWarmReleaseChord();
    if (audioRef.current.ctx) {
      triggerCracklePop(audioRef.current.ctx, true);
    }

    emitJoyPulse(
      'fireplace',
      releaseMode === 'archive'
        ? 'Someone shared an anonymous reflection into the Ash & Ember Archive'
        : 'Someone released an unsent letter to the fireplace embers',
    );

    const finishDelay = prefersReduced ? 900 : 3700;
    if (burnTimerRef.current) window.clearTimeout(burnTimerRef.current);
    burnTimerRef.current = window.setTimeout(() => {
      burnTimerRef.current = null;
      setAddressee('');
      setLetterBody('');
      setPhase('released');
      onReleased?.();
    }, finishDelay);
  };

  const handleLightCandle = async (letter: EmberArchiveLetter) => {
    if (litIds.has(letter.id)) return;
    setLitIds((prev) => new Set(prev).add(letter.id));
    setLocalCandles((prev) => ({
      ...prev,
      [letter.id]: (prev[letter.id] ?? letter.candlesCount) + 1,
    }));
    if (!letter.id.startsWith('seed_')) {
      try {
        await lightEmberCandle(letter.id);
      } catch {
        // Optimistic state stays calm
      }
    }
  };

  const handleReset = () => {
    setAddressee('');
    setLetterBody('');
    setReleaseError(null);
    setPhase('writing');
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 items-stretch">
        {/* Left: Private or Zero-PII Anonymous Archive Release */}
        <div className="flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-xs font-medium text-[#AC5338]">
                {releaseMode === 'private'
                  ? '100% private in your browser · Never saved or uploaded'
                  : 'Zero PII saved · Anonymously shared to Ash & Ember Archive'}
              </p>
              <button
                type="button"
                onClick={() => setFireAudioOn((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  fireAudioOn
                    ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
                }`}
              >
                {fireAudioOn ? (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{fireAudioOn ? 'Hearth Crackle On' : 'Play Hearth Crackle'}</span>
              </button>
            </div>

            <h3 className="font-display text-2xl font-semibold text-[#2D2622] mb-2">
              The Unsent Letter Fireplace
            </h3>
            <p className="text-sm text-[#6B5E55] leading-relaxed mb-4">
              Write what you couldn’t say to someone you miss, forgive, or need closure from—burn it
              privately forever, or leave an anonymous reflection in the Ash &amp; Ember Archive.
            </p>

            {phase === 'writing' && (
              <>
                {/* Dual Mode Toggle */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setReleaseMode('private')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      releaseMode === 'private'
                        ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Burn Privately Forever 🔥</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReleaseMode('archive')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                      releaseMode === 'archive'
                        ? 'bg-[#AC5338] border-[#AC5338] text-[#FFFDF9]'
                        : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                    }`}
                  >
                    <span>Release to Ash Archive 🕯️</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {LETTER_PROMPTS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPrompt(p)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        selectedPrompt.id === p.id
                          ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                          : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55] hover:text-[#2D2622]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-4 space-y-3">
                  <div>
                    <label htmlFor="unsent-to" className="sr-only">
                      Addressed to (optional)
                    </label>
                    <input
                      id="unsent-to"
                      type="text"
                      maxLength={40}
                      value={addressee}
                      onChange={(e) => setAddressee(e.target.value)}
                      placeholder="Dear ___ (optional — never uploaded to archive)"
                      className="w-full border-b border-[#E4DACE] bg-transparent pb-2 font-display text-base text-[#2D2622] placeholder:text-[#9A8E84] focus:outline-none focus:border-[#AC5338]"
                    />
                  </div>
                  <div>
                    <label htmlFor="unsent-body" className="sr-only">
                      Your unsent letter
                    </label>
                    <textarea
                      id="unsent-body"
                      rows={5}
                      maxLength={releaseMode === 'archive' ? 400 : 1200}
                      value={letterBody}
                      onChange={(e) => {
                        setLetterBody(e.target.value);
                        if (releaseError) setReleaseError(null);
                      }}
                      placeholder={selectedPrompt.placeholder}
                      className="w-full resize-none bg-transparent text-sm text-[#2D2622] placeholder:text-[#9A8E84] leading-relaxed focus:outline-none"
                    />
                  </div>
                </div>
                {releaseError && (
                  <p className="mt-2 text-xs font-medium text-[#AC5338]" role="alert">
                    {releaseError}
                  </p>
                )}
              </>
            )}

            {phase === 'burning' && (
              <div className="rounded-2xl bg-[#FBF2DC]/70 border border-[#E5B869] p-6 text-center space-y-2 animate-gentle-appear">
                <Flame className="w-7 h-7 text-[#AC5338] mx-auto" aria-hidden="true" />
                <p className="font-display text-lg font-semibold text-[#2D2622]">
                  Releasing your words to the warmth...
                </p>
                <p className="text-xs text-[#6B5E55]">
                  Take a slow breath as the paper softens into glowing embers.
                </p>
              </div>
            )}

            {phase === 'released' && (
              <div className="rounded-2xl bg-[#E3ECE4]/80 border border-[#C6D8C8] p-6 space-y-3 animate-gentle-appear">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D]">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Gone to the night sky</span>
                </div>
                <p className="font-display text-xl text-[#2D2622] leading-snug">
                  {lastModeUsed === 'archive'
                    ? 'Your anonymous reflection now rests gently below among the Ash & Ember Archive—with zero name or account linked to it.'
                    : 'Your letter has turned into quiet light and floated away. Nothing was stored, and your heart doesn’t have to carry those words alone anymore.'}
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Write Another Letter</span>
                </button>
              </div>
            )}
          </div>

          {phase === 'writing' && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-[#6B5E55] tabular-nums">
                {letterBody.length}/{releaseMode === 'archive' ? 400 : 1200} characters ·{' '}
                {releaseMode === 'archive' ? 'Zero PII Archive' : 'Zero storage'}
              </span>
              <button
                type="button"
                disabled={!letterBody.trim()}
                onClick={() => void handleReleaseToEmbers()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-45 text-[#FFFDF9] text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Flame className="w-4 h-4" aria-hidden="true" />
                <span>
                  {releaseMode === 'archive'
                    ? 'Release Anonymously 🕯️'
                    : 'Release to the Embers 🔥'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Right: Interactive Hearth Canvas */}
        <div className="rounded-2xl overflow-hidden border border-[#2D2622] bg-[#1E1714] flex flex-col justify-between">
          <canvas
            ref={canvasRef}
            width={640}
            height={440}
            aria-label="Cozy glowing stone fireplace hearth"
            className="w-full h-full object-cover block min-h-[280px]"
          />
        </div>
      </div>

      {/* Anonymous Ash & Ember Archive Gallery */}
      <div className="border-t border-[#E5DDD0] pt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#AC5338]">
              Collective Healing · Strictly Zero Names or Accounts
            </p>
            <h4 className="font-display text-xl font-semibold text-[#2D2622]">
              The Ash &amp; Ember Archive 🕯️
            </h4>
          </div>
          <span className="text-xs text-[#6B5E55] tabular-nums">
            {archiveLetters.length} quiet reflections released
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {archiveLetters.slice(0, 9).map((item) => {
            const candles = localCandles[item.id] ?? item.candlesCount;
            const lit = litIds.has(item.id);
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#27201C] border border-[#3E322C] text-[#FAF7F2] p-4 flex flex-col justify-between gap-4 shadow-xs"
              >
                <p className="text-xs sm:text-sm leading-relaxed text-[#EFE6DA] break-words">
                  “{item.message}”
                </p>

                <div className="pt-2 border-t border-[#3E322C] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#B8A99A]">Anonymous ember</span>
                  <button
                    type="button"
                    onClick={() => void handleLightCandle(item)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                      lit
                        ? 'bg-[#F4C458]/20 border border-[#F4C458]/60 text-[#F7D782]'
                        : 'bg-[#342B26] hover:bg-[#413630] border border-[#4D3F38] text-[#FAF7F2]'
                    }`}
                  >
                    <span>🕯️</span>
                    <span>{lit ? 'Candle Lit' : 'Light a Silent Candle'}</span>
                    <span className="opacity-80">({candles})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
