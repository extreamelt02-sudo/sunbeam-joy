import { useEffect, useRef, useState } from 'react';
import {
  CloudRain,
  Copy,
  DoorOpen,
  Download,
  Flame,
  RotateCcw,
  Save,
  Share2,
  Snowflake,
  Sun,
  Trash2,
} from 'lucide-react';
import { COZY_ROOM_THEMES, CozyRoomThemeId, getSunbeamOriginUrl } from '../../data/content';
import { RoomPlacedItem, RoomWeather } from '../../services/sunbeamStore';
import {
  COZY_ROOM_H,
  COZY_ROOM_W,
  DEFAULT_ROOM_STARTER_ITEMS,
  createWeatherDrops,
  drawCozyRoomScene,
} from '../../utils/cozyRoomCanvas';
import {
  downloadCanvasAsPng,
  drawCozyFramedBorder,
  drawCozyPaperTexture,
  releaseCanvasMemory,
  setupHiDpiCanvas,
} from '../../utils/studyAndLyricCards';

interface CatalogItem {
  kind: string;
  label: string;
  defaultX: number;
  defaultY: number;
}

const ROOM_CATALOG: CatalogItem[] = [
  { kind: 'cat', label: 'Sleeping Cat', defaultX: 250, defaultY: 328 },
  { kind: 'mug', label: 'Steaming Mug', defaultX: 390, defaultY: 315 },
  { kind: 'lamp', label: 'Floor Lamp', defaultX: 115, defaultY: 250 },
  { kind: 'bookshelf', label: 'Bookshelf', defaultX: 545, defaultY: 225 },
  { kind: 'plant', label: 'Potted Plant', defaultX: 185, defaultY: 300 },
  { kind: 'vinyl', label: 'Vinyl Player', defaultX: 465, defaultY: 295 },
  { kind: 'chair', label: 'Armchair', defaultX: 310, defaultY: 280 },
  { kind: 'hearth', label: 'Fireplace', defaultX: 590, defaultY: 305 },
];

const STARTER_ITEMS: RoomPlacedItem[] = DEFAULT_ROOM_STARTER_ITEMS;

const CANVAS_W = COZY_ROOM_W;
const CANVAS_H = COZY_ROOM_H;

interface CozyCornerBuilderProps {
  initialWeather?: RoomWeather;
  initialTheme?: CozyRoomThemeId;
  initialItems?: RoomPlacedItem[];
  isSignedIn: boolean;
  shareRoomUrl?: string;
  onPreviewMyRoom?: () => void;
  onSaveRoom: (
    weather: RoomWeather,
    items: RoomPlacedItem[],
    theme?: CozyRoomThemeId,
  ) => Promise<void>;
  onRoomSaved?: () => void;
  onOpenShareCard?: (highlight: string) => void;
  onSignIn: () => void;
}

export function CozyCornerBuilder({
  initialWeather = 'rainy',
  initialTheme = 'attic_loft',
  initialItems,
  isSignedIn,
  shareRoomUrl,
  onPreviewMyRoom,
  onSaveRoom,
  onRoomSaved,
  onOpenShareCard,
  onSignIn,
}: CozyCornerBuilderProps) {
  const [weather, setWeather] = useState<RoomWeather>(initialWeather);
  const [theme, setTheme] = useState<CozyRoomThemeId>(initialTheme);
  const [items, setItems] = useState<RoomPlacedItem[]>(
    initialItems && initialItems.length > 0 ? initialItems : STARTER_ITEMS,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rainAudioOn, setRainAudioOn] = useState(false);
  const [fireAudioOn, setFireAudioOn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [copiedRoomLink, setCopiedRoomLink] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const weatherRef = useRef<RoomWeather>(weather);
  const themeRef = useRef<CozyRoomThemeId>(theme);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const itemsRef = useRef<RoomPlacedItem[]>(items);
  const selectedIdRef = useRef<string | null>(selectedId);

  // Sync external initial data when user signs in and saved room loads
  useEffect(() => {
    if (initialWeather) setWeather(initialWeather);
  }, [initialWeather]);

  useEffect(() => {
    if (initialTheme) setTheme(initialTheme);
  }, [initialTheme]);

  useEffect(() => {
    if (initialItems && initialItems.length > 0) {
      setItems(initialItems);
    }
  }, [initialItems]);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  // Web Audio synthesized lo-fi rain & fireplace crackle
  const audioRef = useRef<{
    ctx: AudioContext | null;
    rainGain: GainNode | null;
    fireGain: GainNode | null;
    crackleTimer: number | null;
  }>({
    ctx: null,
    rainGain: null,
    fireGain: null,
    crackleTimer: null,
  });

  const ensureAudioContext = () => {
    if (typeof window === 'undefined') return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;

    if (!audioRef.current.ctx) {
      const ctx = new Ctx();
      // Create shared pink-ish noise buffer
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = output[i];
        output[i] *= 2.5;
      }

      // Rain channel (bandpass soft rain)
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 950;
      rainFilter.Q.value = 0.6;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(ctx.destination);
      rainSrc.start();

      // Fireplace rumble channel
      const fireSrc = ctx.createBufferSource();
      fireSrc.buffer = noiseBuffer;
      fireSrc.loop = true;
      const fireFilter = ctx.createBiquadFilter();
      fireFilter.type = 'lowpass';
      fireFilter.frequency.value = 260;
      const fireGain = ctx.createGain();
      fireGain.gain.value = 0;
      fireSrc.connect(fireFilter);
      fireFilter.connect(fireGain);
      fireGain.connect(ctx.destination);
      fireSrc.start();

      audioRef.current = {
        ctx,
        rainGain,
        fireGain,
        crackleTimer: null,
      };
    }

    if (audioRef.current.ctx && audioRef.current.ctx.state === 'suspended') {
      void audioRef.current.ctx.resume();
    }
    return audioRef.current;
  };

  useEffect(() => {
    const a = audioRef.current;
    if (rainAudioOn || fireAudioOn) {
      const ready = ensureAudioContext();
      if (ready && ready.ctx) {
        if (ready.rainGain) {
          ready.rainGain.gain.setTargetAtTime(rainAudioOn ? 0.14 : 0, ready.ctx.currentTime, 0.15);
        }
        if (ready.fireGain) {
          ready.fireGain.gain.setTargetAtTime(fireAudioOn ? 0.22 : 0, ready.ctx.currentTime, 0.15);
        }
      }
    } else if (a.ctx) {
      if (a.rainGain) a.rainGain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.12);
      if (a.fireGain) a.fireGain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.12);
    }

    if (fireAudioOn) {
      if (!audioRef.current.crackleTimer) {
        audioRef.current.crackleTimer = window.setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return;
          const ctx = audioRef.current.ctx;
          if (!ctx) return;
          if (Math.random() > 0.55) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(1400 + Math.random() * 1800, ctx.currentTime);
            gain.gain.setValueAtTime(0.025, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0005, ctx.currentTime + 0.03);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.035);
          }
        }, 180);
      }
    } else if (audioRef.current.crackleTimer) {
      window.clearInterval(audioRef.current.crackleTimer);
      audioRef.current.crackleTimer = null;
    }
  }, [rainAudioOn, fireAudioOn]);

  useEffect(() => {
    return () => {
      if (audioRef.current.crackleTimer) {
        window.clearInterval(audioRef.current.crackleTimer);
      }
      if (audioRef.current.ctx) {
        void audioRef.current.ctx.close();
      }
    };
  }, []);

  // Canvas animation loop (shared renderer with CozyRoomVisitModal)
  useEffect(() => {
    let rafId = 0;
    const drops = createWeatherDrops(36);

    const render = (now: number) => {
      if (typeof document === 'undefined' || !document.hidden) {
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            drawCozyRoomScene(
              ctx,
              weatherRef.current,
              itemsRef.current,
              drops,
              now,
              selectedIdRef.current,
              themeRef.current,
              pointerRef.current,
            );
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const reversed = [...items].reverse();
    const hit = reversed.find((it) => Math.abs(it.x - pt.x) < 42 && Math.abs(it.y - pt.y) < 46);
    if (hit) {
      draggingIdRef.current = hit.id;
      setSelectedId(hit.id);
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      setSelectedId(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    pointerRef.current = {
      x: (pt.x / CANVAS_W - 0.5) * 2,
      y: (pt.y / CANVAS_H - 0.5) * 2,
    };
    const dragId = draggingIdRef.current;
    if (!dragId) return;
    const clampedX = Math.max(45, Math.min(CANVAS_W - 45, Math.round(pt.x)));
    const clampedY = Math.max(110, Math.min(CANVAS_H - 34, Math.round(pt.y)));
    setItems((prev) =>
      prev.map((it) => (it.id === dragId ? { ...it, x: clampedX, y: clampedY } : it)),
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIdRef.current) {
      draggingIdRef.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleAddItem = (cat: CatalogItem) => {
    if (items.length >= 24) return;
    const newItem: RoomPlacedItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      kind: cat.kind,
      x: cat.defaultX + Math.round((Math.random() - 0.5) * 30),
      y: cat.defaultY + Math.round((Math.random() - 0.5) * 20),
    };
    setItems((prev) => [...prev, newItem]);
    setSelectedId(newItem.id);
    setSaveMessage(null);
  };

  const handleRemoveSelected = () => {
    if (!selectedId) return;
    setItems((prev) => prev.filter((it) => it.id !== selectedId));
    setSelectedId(null);
    setSaveMessage(null);
  };

  const handleSave = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSaving(true);
    setSaveMessage(null);
    try {
      await onSaveRoom(weather, items, theme);
      onRoomSaved?.();
      setSaveMessage('Room theme & decor saved to your Personal Space!');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPostcard = async () => {
    const source = canvasRef.current;
    if (!source) return;
    const card = document.createElement('canvas');
    try {
      const w = 780;
      const h = 528;
      const ctx = setupHiDpiCanvas(card, w, h, 2);
      if (!ctx) return;

      drawCozyPaperTexture(ctx, w, h);
      drawCozyFramedBorder(ctx, 10, 10, w - 20, h - 20, {
        radius: 20,
      });

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(36, 30, 708, 412, 16);
      ctx.clip();
      ctx.drawImage(source, 36, 30, 708, 412);
      ctx.restore();

      ctx.strokeStyle = '#C7B6A0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(36, 30, 708, 412, 16);
      ctx.stroke();

      ctx.fillStyle = '#241E1A';
      ctx.font = '700 18px "Fraunces", Georgia, serif';
      ctx.fillText('My Cozy Corner · Sunbeam', 38, 474);

      const weatherLabel =
        weather === 'sunny' ? 'Sunny Morning' : weather === 'rainy' ? 'Rainy Night' : 'Snowy Evening';
      ctx.fillStyle = '#2F4933';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${weatherLabel} · ${items.length} cozy items · ${getSunbeamOriginUrl()}`, 38, 495);

      await downloadCanvasAsPng(card, 'sunbeam-cozy-corner.png');
    } finally {
      releaseCanvasMemory(card);
    }
  };

  return (
    <div className="animate-gentle-appear">
      {/* Top Toolbar: Weather & Lo-Fi Soundscape */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F2ECE1]">
          <button
            type="button"
            onClick={() => setWeather('sunny')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              weather === 'sunny' ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs' : 'text-[#6B5E55]'
            }`}
          >
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sunny Morning</span>
          </button>
          <button
            type="button"
            onClick={() => setWeather('rainy')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              weather === 'rainy' ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs' : 'text-[#6B5E55]'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Rainy Night</span>
          </button>
          <button
            type="button"
            onClick={() => setWeather('snowy')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              weather === 'snowy' ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs' : 'text-[#6B5E55]'
            }`}
          >
            <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Snowy Evening</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRainAudioOn((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              rainAudioOn
                ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{rainAudioOn ? 'Rain audio: On' : 'Lo-fi rain'}</span>
          </button>

          <button
            type="button"
            onClick={() => setFireAudioOn((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              fireAudioOn
                ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
            }`}
          >
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{fireAudioOn ? 'Fireplace: On' : 'Fireplace crackle'}</span>
          </button>
        </div>
      </div>

      {/* Room Architecture Theme Selector */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        <span className="text-[11px] font-semibold text-[#6B5E55] mr-1">Architecture:</span>
        {COZY_ROOM_THEMES.map((t) => {
          const active = theme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id)}
              title={t.subtitle}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                  : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Interactive Room Canvas */}
      <div className="rounded-2xl overflow-hidden border border-[#E4DACE] bg-[#FAF7F2] mb-4">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            pointerRef.current = { x: 0, y: 0 };
          }}
          className="w-full h-auto block cursor-grab active:cursor-grabbing touch-none"
        />
      </div>

      {/* Furniture & Pets Palette */}
      <div className="mb-5">
        <p className="text-xs text-[#6B5E55] mb-2">
          Click to add items, then drag them anywhere inside your room ({items.length}/24 placed):
        </p>
        <div className="flex flex-wrap gap-2">
          {ROOM_CATALOG.map((cat) => (
            <button
              key={cat.kind}
              type="button"
              disabled={items.length >= 24}
              onClick={() => handleAddItem(cat)}
              className="px-3.5 py-2 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#E3ECE4]/70 hover:border-[#7D9B82] disabled:opacity-40 text-xs font-medium text-[#2D2622] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              + {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EAE2D7]">
        <div className="flex flex-wrap items-center gap-2">
          {selectedId && (
            <button
              type="button"
              onClick={handleRemoveSelected}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9A797] bg-[#F7E8E2] text-[#AC5338] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove selected</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setItems(STARTER_ITEMS);
              setSelectedId(null);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] text-[#6B5E55] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset starter</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shareRoomUrl && (
            <button
              type="button"
              onClick={async () => {
                if (!isSignedIn) {
                  onSignIn();
                  return;
                }
                try {
                  if (navigator.clipboard) {
                    await navigator.clipboard.writeText(shareRoomUrl);
                  }
                  setCopiedRoomLink(true);
                  window.setTimeout(() => setCopiedRoomLink(false), 3000);
                } catch {
                  // Clipboard optional
                }
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-[#D9A797] bg-[#F7E8E2] hover:bg-[#F0D9D0] text-[#AC5338] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{copiedRoomLink ? 'Room Link Copied!' : 'Visit My Cozy Room Link'}</span>
            </button>
          )}
          {onPreviewMyRoom && (
            <button
              type="button"
              onClick={onPreviewMyRoom}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#FAF7F2] hover:bg-[#E3ECE4] text-[#3A543D] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <DoorOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview Guestbook</span>
            </button>
          )}
          {onOpenShareCard && (
            <button
              type="button"
              onClick={() =>
                onOpenShareCard(
                  `Designed a ${weather} Cozy Corner with ${items.length} warm items`,
                )
              }
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Share My Card</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleDownloadPostcard()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download postcard</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSignedIn ? (saving ? 'Saving...' : 'Save my room') : 'Sign in to save'}</span>
          </button>
        </div>
      </div>

      {saveMessage && (
        <p className="mt-3 text-xs font-medium text-[#3A543D]" aria-live="polite">
          {saveMessage}
        </p>
      )}
    </div>
  );
}
