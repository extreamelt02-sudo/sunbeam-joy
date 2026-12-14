import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  ExternalLink,
  Globe,
  MapPin,
  Music,
  Radio,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import { WORLD_COUNTRY_POSTCARDS, WorldCountryPostcard } from '../data/content';
import {
  JOY_PULSE_EVENT_NAME,
  JoyPulseEventDetail,
  detectApproximateRegion,
} from '../utils/joyPulseBus';

interface PulseRipple {
  x: number;
  y: number;
  progress: number;
  color: 'gold' | 'terracotta' | 'sage';
  maxRadius: number;
}

function playLightWaveChime() {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25, 987.77].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.065, now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.08 + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 1.15);
    });
    window.setTimeout(() => void ctx.close().catch(() => undefined), 1500);
  } catch {
    // Ignore audio context restriction
  }
}

interface GlobalJoyPulseProps {
  onWaveSent?: (regionLabel: string) => void;
  onPracticeCountrySong?: (country: WorldCountryPostcard) => void;
}

export function GlobalJoyPulse({ onWaveSent, onPracticeCountrySong }: GlobalJoyPulseProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ripplesRef = useRef<PulseRipple[]>([]);

  const [userRegion] = useState(() => detectApproximateRegion());
  const [wavesCount, setWavesCount] = useState(0);
  const [latestNotice, setLatestNotice] = useState(
    'Click any country pin on the world map to open a cultural postcard & local song.',
  );
  const [activeCountry, setActiveCountry] = useState<WorldCountryPostcard | null>(null);
  const [radioTunedNotice, setRadioTunedNotice] = useState<string | null>(null);

  const pushRipple = useCallback(
    (xNorm: number, yNorm: number, color: PulseRipple['color'], maxRadius = 64) => {
      ripplesRef.current.push({
        x: xNorm,
        y: yNorm,
        progress: 0,
        color,
        maxRadius,
      });
      if (ripplesRef.current.length > 26) {
        ripplesRef.current.shift();
      }
    },
    [],
  );

  // Close drawer on Escape
  useEffect(() => {
    if (!activeCountry) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveCountry(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCountry]);

  // Listen to real user rituals, forest plantings, bottles, and fireplace releases
  useEffect(() => {
    const handleEvent = (e: Event) => {
      const detail = (e as CustomEvent<JoyPulseEventDetail>).detail;
      if (!detail) return;
      const color: PulseRipple['color'] =
        detail.kind === 'wave' || detail.kind === 'fireplace'
          ? 'gold'
          : detail.kind === 'meadow'
            ? 'sage'
            : 'terracotta';
      pushRipple(userRegion.x, userRegion.y, color, detail.kind === 'wave' ? 92 : 66);
      setWavesCount((c) => c + 1);
      setLatestNotice(`${userRegion.label} · ${detail.summary}`);
    };
    window.addEventListener(JOY_PULSE_EVENT_NAME, handleEvent);
    return () => window.removeEventListener(JOY_PULSE_EVENT_NAME, handleEvent);
  }, [pushRipple, userRegion]);

  // Highlight user's approximate region gently on mount (zero fake visitor pings)
  useEffect(() => {
    pushRipple(userRegion.x, userRegion.y, 'gold', 54);
  }, [pushRipple, userRegion.x, userRegion.y]);

  // Canvas animation loop for expanding light waves
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        rafId = window.requestAnimationFrame(render);
        return;
      }
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Expanding glowing ripples
      const list = ripplesRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i];
        r.progress += 0.015;
        if (r.progress >= 1) {
          list.splice(i, 1);
          continue;
        }
        const alpha = (1 - r.progress) * 0.85;
        const radius = 6 + r.progress * r.maxRadius;
        const strokeRgb =
          r.color === 'gold'
            ? '229, 184, 105'
            : r.color === 'sage'
              ? '90, 134, 96'
              : '172, 83, 56';

        ctx.strokeStyle = `rgba(${strokeRgb}, ${alpha})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(r.x * w, r.y * h, radius, 0, Math.PI * 2);
        ctx.stroke();

        if (r.progress > 0.16) {
          ctx.strokeStyle = `rgba(${strokeRgb}, ${alpha * 0.5})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(r.x * w, r.y * h, Math.max(2, radius * 0.6), 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const openCountryPostcard = (country: WorldCountryPostcard) => {
    playLightWaveChime();
    pushRipple(country.mapX / 1000, country.mapY / 420, 'gold', 88);
    setActiveCountry(country);
    setRadioTunedNotice(null);
    setLatestNotice(`Exploring ${country.name} (${country.regionLabel}) · Postcard opened`);
  };

  const handleRandomCountry = () => {
    const pool = activeCountry
      ? WORLD_COUNTRY_POSTCARDS.filter((c) => c.id !== activeCountry.id)
      : WORLD_COUNTRY_POSTCARDS;
    const picked = pool[Math.floor(Math.random() * pool.length)] ?? WORLD_COUNTRY_POSTCARDS[0];
    openCountryPostcard(picked);
  };

  const handleSendLightWave = () => {
    playLightWaveChime();
    pushRipple(userRegion.x, userRegion.y, 'gold', 110);
    setWavesCount((c) => c + 1);
    setLatestNotice(`${userRegion.label} · You launched a golden light wave across the globe!`);
    onWaveSent?.(userRegion.label);
  };

  const handleTuneCountryRadio = (country: WorldCountryPostcard) => {
    window.dispatchEvent(
      new CustomEvent('sunbeam-open-radio', { detail: { presetId: country.radioPresetId } }),
    );
    setRadioTunedNotice(`Now tuning ${country.radioMoodLabel} in the bottom audio bar`);
  };

  return (
    <div className="rounded-3xl bg-[#FFFDF9] border border-[#C6D8C8] overflow-hidden mb-8">
      <div className="p-5 sm:p-6 border-b border-[#E5DDD0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#3A543D] inline-flex items-center gap-1.5 mb-1">
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>World Cultural Atlas · 16 Interactive Country Postcards</span>
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] text-balance">
            Explore countries, local songs &amp; shared light waves
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRandomCountry}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Random Country</span>
          </button>

          <button
            type="button"
            onClick={handleSendLightWave}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Send a Light Wave</span>
          </button>
        </div>
      </div>

      {/* Smooth Editorial World Map + Ripple Canvas + Clickable 16-Country Pins */}
      <div className="relative bg-gradient-to-b from-[#EAF2EC] to-[#E1ECE3] overflow-hidden">
        <svg
          viewBox="0 0 1000 420"
          className="w-full h-[220px] sm:h-[290px] md:h-[330px] block select-none"
          role="img"
          aria-label="Interactive world explorer map with 16 clickable country pins"
        >
          {/* Delicate ocean graticules */}
          <g stroke="#CFE0D2" strokeWidth="1" fill="none" strokeDasharray="3 4">
            <path d="M20 84 Q500 72 980 84" />
            <path d="M0 154 Q500 148 1000 154" />
            <path d="M0 218 Q500 218 1000 218" />
            <path d="M0 296 Q500 304 1000 296" />
            <path d="M220 12 Q204 210 220 408" />
            <path d="M490 10 Q482 210 490 410" />
            <path d="M740 12 Q756 210 740 408" />
          </g>

          {/* Smooth Sculpted Continents & Islands (No blocky polygons) */}
          <g fill="#C6DBC8" stroke="#7E9F84" strokeWidth="1.5" strokeLinejoin="round">
            {/* North & Central America */}
            <path d="M62 76 C92 50, 178 40, 268 44 C312 46, 338 66, 326 94 C314 114, 286 120, 272 142 C254 166, 240 184, 250 202 C238 206, 214 196, 198 178 C184 162, 166 138, 134 126 C96 112, 42 98, 62 76 Z" />
            {/* Greenland */}
            <path d="M340 22 C372 16, 408 24, 412 46 C410 64, 380 72, 354 66 C334 58, 326 32, 340 22 Z" />
            {/* Iceland */}
            <path d="M430 48 C438 42, 452 44, 452 54 C448 60, 434 60, 430 48 Z" />
            {/* South America */}
            <path d="M276 214 C308 204, 368 228, 396 266 C412 292, 386 334, 348 368 C326 388, 304 398, 294 378 C286 352, 290 314, 276 286 C264 258, 258 224, 276 214 Z" />
            {/* Mainland Europe & Scandinavia */}
            <path d="M466 118 C468 96, 492 84, 514 78 C516 54, 542 32, 578 36 C596 42, 594 72, 582 88 C596 102, 598 124, 576 136 C558 140, 548 126, 538 134 C526 124, 518 112, 500 120 C486 134, 466 134, 466 118 Z" />
            {/* Britain & Ireland */}
            <path d="M476 74 C484 68, 494 78, 492 92 C484 96, 474 88, 476 74 Z" />
            {/* Africa */}
            <path d="M462 146 C504 134, 568 138, 602 162 C626 184, 646 212, 626 246 C610 278, 584 328, 550 338 C524 342, 506 306, 496 264 C484 226, 450 212, 448 182 C446 164, 450 152, 462 146 Z" />
            {/* Madagascar */}
            <path d="M626 284 C636 276, 642 294, 636 314 C626 318, 620 300, 626 284 Z" />
            {/* Asia */}
            <path d="M598 62 C668 34, 818 32, 926 56 C962 66, 956 96, 916 108 C884 118, 868 148, 838 172 C812 192, 792 224, 766 218 C746 202, 742 184, 728 192 C718 214, 704 218, 694 196 C682 174, 650 176, 622 158 C596 142, 578 88, 598 62 Z" />
            {/* Japan Archipelago */}
            <path d="M876 144 C884 132, 896 122, 902 114 C908 122, 896 140, 882 150 Z" />
            {/* Australia & New Zealand */}
            <path d="M816 292 C838 268, 894 264, 922 292 C936 314, 916 346, 884 348 C852 348, 810 322, 816 292 Z" />
            <path d="M954 344 C964 336, 974 352, 964 370 C954 372, 948 358, 954 344 Z" />
          </g>
        </svg>

        {/* Light-Wave Ripple Overlay */}
        <canvas
          ref={canvasRef}
          width={1000}
          height={420}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* 16 Interactive Country Pins */}
        <div className="absolute inset-0 pointer-events-none">
          {WORLD_COUNTRY_POSTCARDS.map((country) => {
            const isSelected = activeCountry?.id === country.id;
            return (
              <button
                key={country.id}
                type="button"
                onClick={() => openCountryPostcard(country)}
                style={{
                  left: `${(country.mapX / 1000) * 100}%`,
                  top: `${(country.mapY / 420) * 100}%`,
                }}
                aria-label={`Open ${country.name} cultural postcard`}
                title={`${country.name} · ${country.regionLabel}`}
                className="group pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 p-1.5 focus:outline-none cursor-pointer"
              >
                <span
                  className={`flex items-center justify-center rounded-full border-2 transition-transform ${
                    isSelected
                      ? 'w-4 h-4 bg-[#AC5338] border-[#FFFDF9] scale-125 shadow-md'
                      : 'w-3 h-3 bg-[#3A543D] border-[#FFFDF9] group-hover:scale-125 group-hover:bg-[#AC5338] shadow-xs'
                  }`}
                />
                <span className="hidden md:group-hover:block absolute left-1/2 -translate-x-1/2 bottom-full mb-1 px-2 py-0.5 rounded-md bg-[#2D2622] text-[#FFFDF9] text-[10px] font-semibold whitespace-nowrap shadow-sm z-20">
                  {country.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tactile 16-Country Selector Strip (390px mobile friendly >=36px targets) */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#FAF7F2] border-t border-[#E5DDD0]">
        <div className="flex flex-wrap items-center gap-1.5">
          {WORLD_COUNTRY_POSTCARDS.map((country) => {
            const active = activeCountry?.id === country.id;
            return (
              <button
                key={country.id}
                type="button"
                onClick={() => openCountryPostcard(country)}
                className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                    : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#E3ECE4]/70'
                }`}
              >
                <MapPin
                  className={`w-3 h-3 shrink-0 ${active ? 'text-[#F4C458]' : 'text-[#AC5338]'}`}
                  aria-hidden="true"
                />
                <span>{country.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Pulse Status Strip */}
      <div className="px-5 py-3 bg-[#FFFDF9] border-t border-[#E5DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="text-[#2D2622] font-medium truncate">{latestNotice}</span>
        <span className="text-[#6B5E55] whitespace-nowrap shrink-0 tabular-nums">
          Your region: {userRegion.label} · <strong className="text-[#3A543D]">{wavesCount}</strong> light {wavesCount === 1 ? 'wave' : 'waves'} launched this session
        </span>
      </div>

      {/* Country Postcard Drawer Modal */}
      {activeCountry && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end bg-[#2D2622]/45 backdrop-blur-xs p-0 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="country-postcard-title"
          onClick={() => setActiveCountry(null)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="animate-gentle-appear w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FFFDF9] border border-[#DFD5C6] shadow-2xl p-5 sm:p-7 space-y-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#EAE2D7]">
              <div>
                <p className="text-xs font-medium text-[#3A543D] inline-flex items-center gap-1.5 mb-1">
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{activeCountry.regionLabel}</span>
                </p>
                <h4
                  id="country-postcard-title"
                  className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622]"
                >
                  {activeCountry.name}
                </h4>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleRandomCountry}
                  aria-label="Jump to random country"
                  title="Random Country"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Random</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCountry(null)}
                  aria-label="Close country postcard"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* 1. Verified Cultural / Nature Fact */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#3A543D]">Verified Cultural &amp; Nature Fact</p>
              <p className="text-sm text-[#2D2622] leading-relaxed">{activeCountry.verifiedFact}</p>
            </div>

            <div className="border-t border-[#EAE2D7]" />

            {/* 2. Curated Wholesome Local Story */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#AC5338] inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{activeCountry.curatedStoryTitle}</span>
                </span>
                <span className="text-[#6B5E55]">Curated Cultural Story</span>
              </div>
              <p className="text-sm text-[#4A4038] leading-relaxed">{activeCountry.curatedStory}</p>
            </div>

            <div className="border-t border-[#EAE2D7]" />

            {/* 3. Famous Local Song + Radio Mood & Sing & Learn */}
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-4 space-y-3">
              <div>
                <p className="text-xs font-semibold text-[#6B5E55] inline-flex items-center gap-1.5 mb-1">
                  <Music className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                  <span>Iconic Local Song · {activeCountry.songLanguage}</span>
                </p>
                <p className="font-display text-lg font-semibold text-[#2D2622]">
                  {activeCountry.famousSongTitle}
                </p>
                <p className="text-xs text-[#6B5E55]">by {activeCountry.famousSongArtist}</p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => handleTuneCountryRadio(activeCountry)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{activeCountry.radioMoodLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onPracticeCountrySong?.(activeCountry);
                    setActiveCountry(null);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D9A797] bg-[#F7E8E2] hover:bg-[#EED8CF] text-[#AC5338] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {activeCountry.singLearnSongId
                      ? 'Practice in Sing & Learn'
                      : 'Open in Sing & Learn'}
                  </span>
                </button>
              </div>

              {radioTunedNotice && (
                <p className="text-xs font-medium text-[#3A543D]" aria-live="polite">
                  {radioTunedNotice}
                </p>
              )}
            </div>

            {/* 4. Open in Google Maps Outbound Link */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activeCountry.googleMapsQuery)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                <span>Open in Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#6B5E55]" aria-hidden="true" />
              </a>

              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${activeCountry.famousSongTitle} ${activeCountry.famousSongArtist}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold whitespace-nowrap"
              >
                <span>Search Song</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#6B5E55]" aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
