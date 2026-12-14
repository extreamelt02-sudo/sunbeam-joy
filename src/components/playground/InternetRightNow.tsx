import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Check,
  CloudRain,
  Compass,
  Copy,
  Flower2,
  Maximize2,
  Minimize2,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { WORLD_SANDBOX_LANDMARKS, WorldSandboxLandmark } from '../../data/content';

interface WorldMetric {
  id: string;
  label: string;
  subtext: string;
  ratePerSecond: number;
  bgTone: string;
  renderSvg: () => ReactNode;
}

interface LightningStrike {
  id: string;
  x: number;
  y: number;
  healed: boolean;
}

interface LandmarkFlower {
  id: string;
  x: number;
  y: number;
  color: string;
}

const WORLD_METRICS: WorldMetric[] = [
  {
    id: 'puppies',
    label: 'Puppies getting belly rubs right now',
    subtext: 'Estimated at ~14,200 happy tail wags every single second.',
    ratePerSecond: 14200,
    bgTone: 'bg-[#FFFDF9]',
    renderSvg: () => (
      <svg viewBox="0 0 120 90" className="w-24 h-20" aria-hidden="true">
        <ellipse cx="60" cy="64" rx="34" ry="18" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2.2" />
        <circle cx="34" cy="46" r="14" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2.2" />
        <ellipse cx="26" cy="48" rx="5" ry="9" fill="#AC5338" />
        <circle cx="31" cy="44" r="2" fill="#2D2622" />
        <path d="M92 56 Q106 42 102 32" fill="none" stroke="#2D2622" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M46 72 L46 82 M74 72 L74 82" stroke="#2D2622" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M56 36 Q60 28 64 36" fill="none" stroke="#AC5338" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'tea',
    label: 'Cups of warm tea being poured',
    subtext: 'Kettles whistling from Kyoto to London to your own kitchen.',
    ratePerSecond: 23150,
    bgTone: 'bg-[#E3ECE4]/60',
    renderSvg: () => (
      <svg viewBox="0 0 120 90" className="w-24 h-20" aria-hidden="true">
        <path d="M36 44 H76 V68 C76 76 68 80 56 80 C44 80 36 76 36 68 Z" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.2" />
        <path d="M76 49 H83 C88 49 88 64 83 64 H76" fill="none" stroke="#2D2622" strokeWidth="2.2" />
        <path d="M46 34 Q42 26 48 18 M58 34 Q54 24 60 16 M68 34 Q64 26 70 18" fill="none" stroke="#7D9B82" strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="56" cy="44" rx="20" ry="4" fill="#E5B869" stroke="#2D2622" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: 'cats',
    label: 'People laughing at cat videos',
    subtext: 'Small bursts of unscripted joy flickering across screens.',
    ratePerSecond: 6400,
    bgTone: 'bg-[#F7E8E2]/65',
    renderSvg: () => (
      <svg viewBox="0 0 120 90" className="w-24 h-20" aria-hidden="true">
        <circle cx="60" cy="54" r="22" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.2" />
        <path d="M42 40 L38 22 L52 33 Z M78 40 L82 22 L68 33 Z" fill="#AC5338" stroke="#2D2622" strokeWidth="2" />
        <path d="M50 52 Q53 48 56 52 M64 52 Q67 48 70 52" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M56 60 Q60 64 64 60" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'doors',
    label: 'Strangers holding doors open',
    subtext: 'Quiet everyday politeness that passes from person to person.',
    ratePerSecond: 8900,
    bgTone: 'bg-[#FFFDF9]',
    renderSvg: () => (
      <svg viewBox="0 0 120 90" className="w-24 h-20" aria-hidden="true">
        <rect x="34" y="16" width="52" height="64" rx="4" fill="#E3ECE4" stroke="#2D2622" strokeWidth="2.2" />
        <polygon points="34,16 66,24 66,76 34,80" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.2" />
        <circle cx="59" cy="50" r="2.5" fill="#AC5338" />
        <circle cx="78" cy="40" r="5" fill="#E5B869" />
      </svg>
    ),
  },
  {
    id: 'baking',
    label: 'Loaves & cookies pulled warm from ovens',
    subtext: 'Cinnamon, vanilla, and toasted oats filling kitchens right now.',
    ratePerSecond: 1240,
    bgTone: 'bg-[#F2ECE1]',
    renderSvg: () => (
      <svg viewBox="0 0 120 90" className="w-24 h-20" aria-hidden="true">
        <path d="M28 62 C28 40 42 30 60 30 C78 30 92 40 92 62 Z" fill="#E5B869" stroke="#2D2622" strokeWidth="2.2" />
        <path d="M46 36 L52 46 M60 34 L65 45 M73 37 L77 47" stroke="#AC5338" strokeWidth="2" strokeLinecap="round" />
        <line x1="22" y1="66" x2="98" y2="66" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'notes',
    label: 'Kind thank-you messages being sent',
    subtext: 'Little reminders that someone’s thoughtfulness mattered.',
    ratePerSecond: 3100,
    bgTone: 'bg-[#E3ECE4]/60',
    renderSvg: () => (
      <svg viewBox="0 0 120 90" className="w-24 h-20" aria-hidden="true">
        <rect x="26" y="26" width="68" height="44" rx="6" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.2" />
        <path d="M26 28 L60 52 L94 28" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="60" cy="52" r="5" fill="#AC5338" />
      </svg>
    ),
  },
  {
    id: 'breaths',
    label: 'People taking one slow, calm breath',
    subtext: 'Including you, right in this quiet second.',
    ratePerSecond: 11500,
    bgTone: 'bg-[#FFFDF9]',
    renderSvg: () => (
      <svg viewBox="0 0 120 90" className="w-24 h-20" aria-hidden="true">
        <circle cx="60" cy="48" r="22" fill="#E3ECE4" stroke="#7D9B82" strokeWidth="2.2" />
        <circle cx="60" cy="48" r="12" fill="#FFFDF9" stroke="#3A543D" strokeWidth="2" />
        <path d="M26 48 H34 M86 48 H94 M60 14 V22 M60 74 V82" stroke="#E5B869" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

function playThunderSynth(muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;

    // Sharp snap
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = 'sawtooth';
    snapOsc.frequency.setValueAtTime(190, now);
    snapOsc.frequency.exponentialRampToValueAtTime(38, now + 0.22);
    snapGain.gain.setValueAtTime(0.18, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.25);

    // Warm low rumble noise
    const buf = ctx.createBuffer(1, ctx.sampleRate * 1.4, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.06 * (Math.random() * 2 - 1)) / 1.06;
      data[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(220, now);
    lowpass.frequency.linearRampToValueAtTime(85, now + 1.3);
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.24, now + 0.05);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
    src.connect(lowpass);
    lowpass.connect(rumbleGain);
    rumbleGain.connect(ctx.destination);
    src.start(now);

    window.setTimeout(() => {
      void ctx.close();
    }, 1600);
  } catch {
    // Ignore audio context restriction
  }
}

export function InternetRightNow() {
  // Interactive World Sandbox state
  const [sandboxMode, setSandboxMode] = useState<'thunder' | 'explore'>('thunder');
  const [thunderAudioOn, setThunderAudioOn] = useState(true);
  const [strikes, setStrikes] = useState<LightningStrike[]>([]);
  const [activeFlash, setActiveFlash] = useState<{ x: number; y: number; key: number } | null>(null);
  const [isShaking, setIsShaking] = useState(false);

  const [selectedLandmark, setSelectedLandmark] = useState<WorldSandboxLandmark>(
    WORLD_SANDBOX_LANDMARKS[0],
  );
  const [landmarkRain, setLandmarkRain] = useState(false);
  const [landmarkFlowers, setLandmarkFlowers] = useState<LandmarkFlower[]>([]);
  const [ambientAudioOn, setAmbientAudioOn] = useState(false);
  const ambientCtxRef = useRef<AudioContext | null>(null);

  // Global Kindness Counters state
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [visibleCards, setVisibleCards] = useState<Record<string, boolean>>({});

  const startRef = useRef(Date.now());
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds((Date.now() - startRef.current) / 1000);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Local Ambient Audio harmonic chord + soft breeze synth per region
  useEffect(() => {
    if (!ambientAudioOn || typeof window === 'undefined') {
      if (ambientCtxRef.current) {
        void ambientCtxRef.current.close().catch(() => undefined);
        ambientCtxRef.current = null;
      }
      return undefined;
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return undefined;

    try {
      const ctx = new Ctx();
      ambientCtxRef.current = ctx;
      const master = ctx.createGain();
      master.gain.value = 0.045;
      master.connect(ctx.destination);

      const freqMap: Record<string, number[]> = {
        tokyo: [220, 277.18, 329.63],
        paris: [196, 246.94, 293.66],
        rio: [174.61, 220, 261.63],
        vilnius: [146.83, 220, 293.66],
        sahara: [130.81, 196, 261.63],
        reykjavik: [164.81, 246.94, 329.63],
      };
      const freqs = freqMap[selectedLandmark.id] ?? [196, 246.94, 293.66];
      const oscs: OscillatorNode[] = [];
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        osc.connect(master);
        osc.start();
        oscs.push(osc);
      }

      return () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // Already stopped
          }
        });
        void ctx.close().catch(() => undefined);
        ambientCtxRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, [ambientAudioOn, selectedLandmark.id]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isFullscreen]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const nodes = container.querySelectorAll<HTMLElement>('[data-metric-id]');
    if (!('IntersectionObserver' in window)) {
      const all: Record<string, boolean> = {};
      WORLD_METRICS.forEach((m) => {
        all[m.id] = true;
      });
      setVisibleCards(all);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute('data-metric-id');
            if (id) {
              setVisibleCards((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
            }
          }
        });
      },
      { threshold: 0.15 },
    );

    nodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isFullscreen]);

  const formatCount = (rate: number) =>
    Math.max(1, Math.floor(elapsedSeconds * rate)).toLocaleString();

  const handleCopySnapshot = async () => {
    const summary = [
      `In the ${elapsedSeconds.toFixed(1)} seconds I spent smiling on Sunbeam:`,
      `• ${formatCount(14200)} puppies got belly rubs`,
      `• ${formatCount(23150)} cups of warm tea were poured`,
      `• ${formatCount(6400)} people laughed at cat videos`,
      `• ${formatCount(8900)} strangers held doors open`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (sandboxMode !== 'thunder') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 440);

    playThunderSynth(!thunderAudioOn);
    setIsShaking(true);
    window.setTimeout(() => setIsShaking(false), 440);

    setActiveFlash({ x, y, key: Date.now() });
    window.setTimeout(() => setActiveFlash(null), 260);

    setStrikes((prev) => [
      ...prev.slice(-18),
      { id: `str_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, x, y, healed: false },
    ]);
  };

  const handleHealWithSunshine = () => {
    setStrikes((prev) => prev.map((s) => ({ ...s, healed: true })));
  };

  const handleRegrowMap = () => {
    setStrikes([]);
  };

  const handleScatterLandmarkFlowers = () => {
    const palette = ['#F4C458', '#E98CA0', '#92C198', '#F29D6B'];
    const batch: LandmarkFlower[] = Array.from({ length: 7 }, (_, i) => ({
      id: `lf_${Date.now()}_${i}`,
      x: 40 + Math.round(Math.random() * 520),
      y: 230 + Math.round(Math.random() * 72),
      color: palette[i % palette.length],
    }));
    setLandmarkFlowers((prev) => [...prev.slice(-18), ...batch]);
  };

  const unhealedCount = strikes.filter((s) => !s.healed).length;
  const healedCount = strikes.filter((s) => s.healed).length;

  const journeyBody = (
    <div
      ref={scrollContainerRef}
      className={
        isFullscreen
          ? 'max-w-4xl mx-auto px-6 py-10 space-y-8'
          : 'max-h-[680px] overflow-y-auto pr-2 space-y-6 rounded-2xl'
      }
    >
      {/* Interactive Stress-Smash & Landmark World Sandbox */}
      <div className="rounded-2xl bg-[#FAF7F2] border border-[#DFD5C6] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#AC5338]">
              Interactive World Stress-Smash &amp; Landmark Explorer
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622]">
              {sandboxMode === 'thunder'
                ? 'Click Anywhere to Strike Thunder & Heal Into Flowers ⚡'
                : `Exploring ${selectedLandmark.name} (${selectedLandmark.country}) 🌍`}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSandboxMode('thunder')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                sandboxMode === 'thunder'
                  ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                  : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622]'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-[#F4C458]" aria-hidden="true" />
              <span>Thunder &amp; Stress Smash</span>
            </button>

            <button
              type="button"
              onClick={() => setSandboxMode('explore')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                sandboxMode === 'explore'
                  ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                  : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Zoom Landmarks</span>
            </button>

            <button
              type="button"
              onClick={() => setThunderAudioOn((prev) => !prev)}
              className="p-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] text-[#2D2622] cursor-pointer"
              aria-label={thunderAudioOn ? 'Mute thunder sound' : 'Enable thunder sound'}
            >
              {thunderAudioOn ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Interactive World Map Viewport */}
        <div
          className={`relative rounded-2xl overflow-hidden border border-[#C9D5DA] ${
            isShaking ? 'animate-thunder-shake' : ''
          }`}
        >
          <svg
            viewBox="0 0 1000 440"
            onClick={handleMapClick}
            className={`w-full h-auto block select-none ${
              sandboxMode === 'thunder' ? 'cursor-crosshair' : 'cursor-default'
            }`}
            role="img"
            aria-label="Interactive world map sandbox"
          >
            <defs>
              <linearGradient id="sandboxOcean" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={sandboxMode === 'thunder' ? '#233044' : '#DCECF2'}
                />
                <stop
                  offset="100%"
                  stopColor={sandboxMode === 'thunder' ? '#354861' : '#C3DCE6'}
                />
              </linearGradient>
            </defs>

            <rect width="1000" height="440" fill="url(#sandboxOcean)" />

            {/* Stylized Continent Silhouettes */}
            <g
              fill={sandboxMode === 'thunder' ? '#4B6353' : '#8BAE8F'}
              stroke={sandboxMode === 'thunder' ? '#253129' : '#58785D'}
              strokeWidth="2"
              strokeLinejoin="round"
            >
              {/* North America */}
              <path d="M110 75 Q175 50 265 68 L305 110 L275 162 L245 205 L210 218 L175 170 L132 135 Z" />
              {/* South America */}
              <path d="M255 232 Q315 228 358 275 L340 342 L298 395 L268 370 L250 295 Z" />
              {/* Europe */}
              <path d="M452 78 Q515 62 565 82 L572 132 L525 152 L465 142 Z" />
              {/* Africa */}
              <path d="M455 168 Q528 160 572 195 L592 262 L552 345 L504 358 L475 278 L442 224 Z" />
              {/* Asia */}
              <path d="M578 72 Q705 48 845 88 L880 155 L825 225 L745 242 L670 215 L588 185 Z" />
              {/* Oceania */}
              <path d="M770 292 Q845 280 885 318 L868 368 L792 362 Z" />
            </g>

            {/* Lightning Flash Halo */}
            {activeFlash && (
              <g pointerEvents="none">
                <rect width="1000" height="440" fill="rgba(255,250,220,0.28)" />
                <polyline
                  points={`${activeFlash.x - 18},0 ${activeFlash.x + 12},${Math.round(
                    activeFlash.y * 0.35,
                  )} ${activeFlash.x - 14},${Math.round(activeFlash.y * 0.65)} ${
                    activeFlash.x + 6
                  },${Math.round(activeFlash.y * 0.85)} ${activeFlash.x},${activeFlash.y}`}
                  fill="none"
                  stroke="#FFF7B8"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Thunder Cracks OR Healed Wildflowers */}
            {strikes.map((s) =>
              s.healed ? (
                <g key={s.id} transform={`translate(${s.x}, ${s.y})`} pointerEvents="none">
                  <circle cx="0" cy="-6" r="5" fill="#F4C458" />
                  <circle cx="-6" cy="2" r="5" fill="#F29CB0" />
                  <circle cx="6" cy="2" r="5" fill="#FFFDF9" />
                  <circle cx="0" cy="0" r="3" fill="#AC5338" />
                </g>
              ) : (
                <g key={s.id} transform={`translate(${s.x}, ${s.y})`} pointerEvents="none">
                  <circle cx="0" cy="0" r="14" fill="rgba(244, 152, 72, 0.32)" />
                  <path
                    d="M-16 -6 L-4 -1 L2 -14 M-4 -1 L15 7 M2 2 L-8 16"
                    fill="none"
                    stroke="#FFAD5B"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </g>
              ),
            )}

            {/* Explore Landmark Pins */}
            {WORLD_SANDBOX_LANDMARKS.map((lm) => {
              const isSelected = selectedLandmark.id === lm.id && sandboxMode === 'explore';
              return (
                <g
                  key={lm.id}
                  transform={`translate(${lm.mapX}, ${lm.mapY})`}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setSelectedLandmark(lm);
                    setSandboxMode('explore');
                  }}
                  className="cursor-pointer"
                >
                  <circle
                    cx="0"
                    cy="0"
                    r={isSelected ? 11 : 8}
                    fill={isSelected ? '#AC5338' : '#FFFDF9'}
                    stroke="#2D2622"
                    strokeWidth="2.4"
                  />
                  <rect
                    x="-34"
                    y="-29"
                    width="68"
                    height="17"
                    rx="6"
                    fill="#2D2622"
                    opacity="0.88"
                  />
                  <text
                    x="0"
                    y="-17"
                    textAnchor="middle"
                    fill="#FFFDF9"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {lm.id.charAt(0).toUpperCase() + lm.id.slice(1)}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Thunder Controls Overlay */}
          {sandboxMode === 'thunder' && (
            <div className="bg-[#233044] text-[#FAF7F2] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm tabular-nums">
                {unhealedCount > 0
                  ? `${unhealedCount} lightning strike${unhealedCount === 1 ? '' : 's'} pulsing — tap again to let frustration out or heal into flowers!`
                  : healedCount > 0
                    ? `${healedCount} strikes healed into blooming wildflowers!`
                    : 'Click any spot on the storm map above to fire a satisfying thunderbolt.'}
              </p>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={unhealedCount === 0}
                  onClick={handleHealWithSunshine}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4C458] hover:bg-[#E7B546] disabled:opacity-45 text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Flower2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Heal with Sunshine &amp; Flowers 🌻</span>
                </button>
                <button
                  type="button"
                  disabled={strikes.length === 0}
                  onClick={handleRegrowMap}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#7D9B82] bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-45 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Regrow Map</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Zoomed Cozy Landmark Mini-Scene */}
        {sandboxMode === 'explore' && (
          <div className="rounded-2xl border border-[#E4DACE] bg-[#FFFDF9] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-5 items-center">
            <div className="rounded-xl overflow-hidden border border-[#E4DACE]">
              <svg viewBox="0 0 600 320" className="w-full h-auto block" role="img" aria-label={selectedLandmark.name}>
                <defs>
                  <linearGradient id={`lmSky_${selectedLandmark.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={selectedLandmark.skyTop} />
                    <stop offset="100%" stopColor={selectedLandmark.skyBottom} />
                  </linearGradient>
                </defs>
                <rect width="600" height="320" fill={`url(#lmSky_${selectedLandmark.id})`} />
                <circle cx="490" cy="68" r="28" fill="#FFF7CC" opacity="0.88" />
                <rect x="0" y="215" width="600" height="105" fill="#5D7E62" />

                {selectedLandmark.id === 'tokyo' && (
                  <g>
                    <rect x="75" y="130" width="90" height="90" fill="#2F3757" />
                    <rect x="200" y="95" width="110" height="125" fill="#252C48" />
                    <rect x="345" y="120" width="95" height="100" fill="#323B5E" />
                    <circle cx="150" cy="175" r="14" fill="#F3949D" />
                    <circle cx="320" cy="168" r="14" fill="#F4C458" />
                    <line x1="80" y1="220" x2="520" y2="220" stroke="#2D2622" strokeWidth="5" />
                  </g>
                )}
                {selectedLandmark.id === 'paris' && (
                  <g>
                    <polygon points="430,215 462,65 494,215" fill="none" stroke="#2D2622" strokeWidth="5" />
                    <rect x="95" y="130" width="210" height="90" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.5" />
                    <path d="M85 135 H315 L302 162 H98 Z" fill="#AC5338" stroke="#2D2622" strokeWidth="2" />
                    <circle cx="165" cy="200" r="16" fill="#E4DACE" stroke="#2D2622" strokeWidth="2" />
                  </g>
                )}
                {selectedLandmark.id === 'rio' && (
                  <g>
                    <path d="M350 220 Q415 80 485 220 Z" fill="#4E7E6C" />
                    <rect x="0" y="205" width="600" height="35" fill="#4A90A4" />
                    <path d="M120 225 Q110 155 130 120" stroke="#4D3426" strokeWidth="8" fill="none" />
                    <path d="M130 120 Q95 110 80 135 M130 120 Q165 110 180 135" stroke="#5FA686" strokeWidth="6" fill="none" />
                  </g>
                )}
                {selectedLandmark.id === 'vilnius' && (
                  <g>
                    <rect x="395" y="120" width="44" height="100" fill="#D46B4F" stroke="#2D2622" strokeWidth="2" />
                    <polygon points="390,120 417,78 444,120" fill="#AC5338" stroke="#2D2622" strokeWidth="2" />
                    <rect x="115" y="155" width="85" height="65" fill="#FFF5E6" stroke="#2D2622" strokeWidth="2" />
                    <polygon points="108,155 157,118 206,155" fill="#AC5338" />
                    <rect x="215" y="165" width="85" height="55" fill="#F2E2CE" stroke="#2D2622" strokeWidth="2" />
                    <polygon points="210,165 257,128 305,165" fill="#C86D51" />
                  </g>
                )}
                {selectedLandmark.id === 'sahara' && (
                  <g>
                    <rect x="0" y="215" width="600" height="105" fill="#D6955B" />
                    <path d="M0 245 Q170 175 340 238 Q480 190 600 232 L600 320 L0 320 Z" fill="#C27C43" />
                    <circle cx="135" cy="70" r="3" fill="#FFFDF9" />
                    <circle cx="245" cy="52" r="2.5" fill="#FFFDF9" />
                    <circle cx="385" cy="88" r="3" fill="#FFFDF9" />
                  </g>
                )}
                {selectedLandmark.id === 'reykjavik' && (
                  <g>
                    <path d="M40 90 Q180 40 310 86 T560 70" fill="none" stroke="#85E4BD" strokeWidth="18" opacity="0.35" strokeLinecap="round" />
                    <path d="M90 112 Q240 62 390 105" fill="none" stroke="#9EC5F8" strokeWidth="12" opacity="0.3" strokeLinecap="round" />
                    <polygon points="260,215 280,105 300,215" fill="#EDEBE6" stroke="#2D2622" strokeWidth="2" />
                    <rect x="242" y="138" width="16" height="77" fill="#E3DFD8" stroke="#2D2622" strokeWidth="1.5" />
                    <rect x="302" y="138" width="16" height="77" fill="#E3DFD8" stroke="#2D2622" strokeWidth="1.5" />
                    <ellipse cx="470" cy="252" rx="95" ry="28" fill="#77B9D4" opacity="0.78" />
                  </g>
                )}

                {/* Landmark Scattered Flowers */}
                {landmarkFlowers.map((fl) => (
                  <g key={fl.id} transform={`translate(${fl.x}, ${fl.y})`}>
                    <line x1="0" y1="0" x2="0" y2="12" stroke="#3A543D" strokeWidth="2" />
                    <circle cx="0" cy="-4" r="4" fill={fl.color} />
                    <circle cx="-4" cy="0" r="4" fill={fl.color} />
                    <circle cx="4" cy="0" r="4" fill={fl.color} />
                    <circle cx="0" cy="0" r="2.5" fill="#FFFDF9" />
                  </g>
                ))}

                {/* Rain Toggle Streaks */}
                {landmarkRain && (
                  <g stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" strokeLinecap="round">
                    {[60, 120, 185, 240, 310, 380, 440, 515, 560].map((rx, idx) => (
                      <line key={rx} x1={rx} y1={(idx * 29) % 140} x2={rx - 12} y2={((idx * 29) % 140) + 28} />
                    ))}
                  </g>
                )}
              </svg>
            </div>

            <div className="space-y-3.5">
              <div className="flex flex-wrap gap-1.5">
                {WORLD_SANDBOX_LANDMARKS.map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => setSelectedLandmark(lm)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer ${
                      selectedLandmark.id === lm.id
                        ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                    }`}
                  >
                    {lm.country}
                  </button>
                ))}
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#AC5338]">
                  {selectedLandmark.monumentTitle}
                </p>
                <h4 className="font-display text-xl font-semibold text-[#2D2622]">
                  {selectedLandmark.name}
                </h4>
                <p className="text-sm text-[#6B5E55] mt-1 leading-relaxed">
                  {selectedLandmark.ambientNote}
                </p>
                <p className="mt-2 rounded-xl bg-[#FAF7F2] border border-[#E4DACE] px-3 py-2 text-xs text-[#3A543D]">
                  <strong>Field Note:</strong> {selectedLandmark.verifiedFact}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAmbientAudioOn((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    ambientAudioOn
                      ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                      : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#2D2622]'
                  }`}
                >
                  {ambientAudioOn ? (
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{ambientAudioOn ? 'Ambient Audio: On' : 'Local Ambient Audio'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLandmarkRain((r) => !r)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    landmarkRain
                      ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                      : 'bg-[#FAF7F2] border-[#DFD5C6] text-[#2D2622]'
                  }`}
                >
                  <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{landmarkRain ? 'Pause Rainstorm' : 'Gentle Rainstorm 🌧️'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleScatterLandmarkFlowers}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E3ECE4] hover:bg-[#D5E3D7] border border-[#C6D8C8] text-[#3A543D] text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Scatter Wildflowers 🌼</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Smiling Timer Bar */}
      <div className="sticky top-0 z-10 rounded-xl bg-[#FFFDF9]/95 backdrop-blur-xs border border-[#E4DACE] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs sm:text-sm text-[#2D2622] tabular-nums">
          Seconds you’ve spent smiling here:{' '}
          <strong className="font-display text-base sm:text-lg text-[#AC5338]">
            {elapsedSeconds.toFixed(1)}s
          </strong>
        </div>

        <button
          type="button"
          onClick={() => setIsFullscreen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-medium text-[#2D2622] cursor-pointer whitespace-nowrap shrink-0"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exit full screen</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Full-screen scroll</span>
            </>
          )}
        </button>
      </div>

      {/* Intro prompt */}
      <div className="text-center py-4">
        <p className="text-xs font-medium text-[#3A543D] mb-2">Scroll down gently</p>
        <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] mb-2 text-balance">
          While you are sitting here, the world is quietly full of kindness.
        </h3>
        <p className="text-sm text-[#6B5E55] max-w-lg mx-auto">
          Every counter below ticks upward in real time since you arrived.
        </p>
      </div>

      {/* Scroll Journey Metric Cards */}
      {WORLD_METRICS.map((metric, idx) => {
        const isShown = visibleCards[metric.id] ?? idx < 2;
        return (
          <div
            key={metric.id}
            data-metric-id={metric.id}
            className={`rounded-2xl border border-[#E4DACE] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 transition-all duration-500 ${
              metric.bgTone
            } ${isShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
          >
            <div className="text-center sm:text-left">
              <p className="font-display text-3xl sm:text-4xl font-semibold text-[#2D2622] tabular-nums mb-1">
                {formatCount(metric.ratePerSecond)}
              </p>
              <h4 className="text-base sm:text-lg font-semibold text-[#AC5338] mb-1">
                {metric.label}
              </h4>
              <p className="text-xs sm:text-sm text-[#6B5E55]">{metric.subtext}</p>
            </div>
            <div className="shrink-0">{metric.renderSvg()}</div>
          </div>
        );
      })}

      {/* Share My World Snapshot Summary */}
      <div className="rounded-2xl bg-[#E3ECE4] border border-[#C6D8C8] p-6 sm:p-8 text-center">
        <p className="text-xs font-semibold text-[#3A543D] mb-2">Share my world snapshot</p>
        <h4 className="font-display text-2xl font-semibold text-[#2D2622] mb-3 text-balance">
          In just {elapsedSeconds.toFixed(0)} seconds of your visit:
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-5 text-left bg-[#FFFDF9] rounded-xl border border-[#C6D8C8] p-4">
          <div>
            <p className="text-[11px] text-[#6B5E55]">Belly rubs</p>
            <p className="font-display text-lg font-semibold text-[#2D2622] tabular-nums">
              {formatCount(14200)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#6B5E55]">Teas poured</p>
            <p className="font-display text-lg font-semibold text-[#2D2622] tabular-nums">
              {formatCount(23150)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#6B5E55]">Cat laughs</p>
            <p className="font-display text-lg font-semibold text-[#2D2622] tabular-nums">
              {formatCount(6400)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#6B5E55]">Doors held</p>
            <p className="font-display text-lg font-semibold text-[#2D2622] tabular-nums">
              {formatCount(8900)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopySnapshot}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-sm font-medium transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Snapshot copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" aria-hidden="true" />
              <span>Copy my world snapshot</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div
        className="fixed inset-0 z-50 bg-[#FAF7F2] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="World Sandbox and The Internet Right Now"
      >
        {journeyBody}
      </div>
    );
  }

  return <div className="animate-gentle-appear">{journeyBody}</div>;
}
