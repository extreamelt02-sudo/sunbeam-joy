import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Globe,
  Heart,
  Loader2,
  Pause,
  Play,
  Radio,
  Rocket,
  Search,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CLASSIC_VINYL_RECORDS,
  ClassicVinylRecord,
  WORLD_RADIO_PRESETS,
  WorldRadioPreset,
} from '../../data/content';
import {
  AmbientRadioSynth,
  LiveRadioStation,
  fetchLiveRadioByPreset,
  searchLiveWorldRadio,
} from '../../utils/radioBrowser';
import { broadcastActiveRadioMood } from '../../utils/discoveryCombos';

interface RetroRadioJukeboxProps {
  savedJukeboxIds: string[];
  requestedVinylId?: string | null;
  onSaveClassic: (vinyl: ClassicVinylRecord) => void | Promise<void>;
  onOpenFlamingoGame?: () => void;
  onAwardTriviaXp?: (xp: number) => void;
}

function playRadioTuneSfx(muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;

    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(220, now);
    clickOsc.frequency.exponentialRampToValueAtTime(65, now + 0.045);
    clickGain.gain.setValueAtTime(0.14, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.055);

    const bufferSize = Math.floor(ctx.sampleRate * 0.13);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.4;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1650, now + 0.02);
    bandpass.Q.setValueAtTime(1.1, now + 0.02);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now + 0.02);
    noiseGain.gain.linearRampToValueAtTime(0.08, now + 0.045);
    noiseGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.145);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now + 0.02);
    noise.stop(now + 0.15);

    window.setTimeout(() => void ctx.close().catch(() => undefined), 350);
  } catch {
    // AudioContext optional
  }
}

export function RetroRadioJukebox({
  savedJukeboxIds,
  requestedVinylId,
  onSaveClassic,
  onOpenFlamingoGame,
  onAwardTriviaXp,
}: RetroRadioJukeboxProps) {
  const [stationIndex, setStationIndex] = useState(0);
  const [activeSourceMode, setActiveSourceMode] = useState<'station' | 'vinyl' | 'search'>('station');
  const [sfxMuted, setSfxMuted] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [streamStatus, setStreamStatus] = useState<'idle' | 'loading' | 'live' | 'synth'>('idle');
  const [stations, setStations] = useState<LiveRadioStation[]>([]);
  const [stationCursor, setStationCursor] = useState(0);
  const [volume, setVolume] = useState(0.7);
  const [worldQuery, setWorldQuery] = useState('');
  const [searchMessage, setSearchMessage] = useState<string | null>(null);

  const [vinylIndex, setVinylIndex] = useState(0);
  const [vinylSpinning, setVinylSpinning] = useState(false);
  const [justSavedTrackId, setJustSavedTrackId] = useState<string | null>(null);

  const [listenAndPlay, setListenAndPlay] = useState(true);
  const [triviaIdx, setTriviaIdx] = useState(0);
  const [selectedTriviaOption, setSelectedTriviaOption] = useState<number | null>(null);
  const [triviaStreak, setTriviaStreak] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthRef = useRef<AmbientRadioSynth | null>(null);
  const stallTimeoutRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const isMountedRef = useRef(true);

  const activePreset: WorldRadioPreset = WORLD_RADIO_PRESETS[stationIndex];
  const activeVinyl = CLASSIC_VINYL_RECORDS[vinylIndex];
  const triviaRecord = CLASSIC_VINYL_RECORDS[triviaIdx];
  const currentStation = stations[stationCursor] ?? null;

  useEffect(() => {
    if (!isPlaying) return;
    broadcastActiveRadioMood({
      presetId: activePreset.id,
      label: activePreset.label,
      shortLabel: activePreset.shortLabel,
      isPlaying: true,
    });
  }, [activePreset.id, activePreset.label, activePreset.shortLabel, isPlaying]);

  const getSynth = () => {
    if (!synthRef.current) synthRef.current = new AmbientRadioSynth();
    return synthRef.current;
  };

  const engageSynthFallback = (preset: WorldRadioPreset) => {
    if (!isMountedRef.current) return;
    window.dispatchEvent(new CustomEvent('sunbeam-radio-exclusive', { detail: { source: 'jukebox' } }));
    if (stallTimeoutRef.current) {
      window.clearTimeout(stallTimeoutRef.current);
      stallTimeoutRef.current = null;
    }
    audioRef.current?.pause();
    setIsPlaying(true);
    setStreamStatus('synth');
    getSynth().start(preset.synthFlavor, volume);
  };

  const stopPlayback = () => {
    if (stallTimeoutRef.current) {
      window.clearTimeout(stallTimeoutRef.current);
      stallTimeoutRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    synthRef.current?.stop();
    setIsPlaying(false);
    setStreamStatus('idle');
  };

  const startLiveStream = (
    list: LiveRadioStation[],
    idx: number,
    preset: WorldRadioPreset,
  ) => {
    if (!isMountedRef.current) return;
    window.dispatchEvent(new CustomEvent('sunbeam-radio-exclusive', { detail: { source: 'jukebox' } }));
    if (!list[idx]) {
      engageSynthFallback(preset);
      return;
    }
    synthRef.current?.stop();
    setIsPlaying(true);
    setStreamStatus('loading');
    setStationCursor(idx);

    const el = audioRef.current;
    if (!el) {
      engageSynthFallback(preset);
      return;
    }
    if (stallTimeoutRef.current) window.clearTimeout(stallTimeoutRef.current);
    el.volume = volume;
    el.src = list[idx].url;

    stallTimeoutRef.current = window.setTimeout(() => {
      if (!isMountedRef.current) return;
      if (idx + 1 < list.length && idx < 4) {
        startLiveStream(list, idx + 1, preset);
      } else {
        engageSynthFallback(preset);
      }
    }, 2500);

    el.play()
      .then(() => {
        if (!isMountedRef.current) {
          el.pause();
          return;
        }
        if (stallTimeoutRef.current) window.clearTimeout(stallTimeoutRef.current);
        setStreamStatus('live');
      })
      .catch(() => {
        if (!isMountedRef.current) return;
        if (idx + 1 < list.length && idx < 4) {
          startLiveStream(list, idx + 1, preset);
        } else {
          engageSynthFallback(preset);
        }
      });
  };

  const selectStation = async (nextIdx: number) => {
    const wrapped =
      ((nextIdx % WORLD_RADIO_PRESETS.length) + WORLD_RADIO_PRESETS.length) %
      WORLD_RADIO_PRESETS.length;
    const targetPreset = WORLD_RADIO_PRESETS[wrapped];
    setStationIndex(wrapped);
    setActiveSourceMode('station');
    setSearchMessage(null);
    playRadioTuneSfx(sfxMuted);

    setIsPlaying(true);
    setStreamStatus('loading');
    const fetched = await fetchLiveRadioByPreset(targetPreset);
    if (!isMountedRef.current) return;
    setStations(fetched);
    startLiveStream(fetched, 0, targetPreset);
  };

  const handleSearchWorld = async (e: FormEvent) => {
    e.preventDefault();
    const q = worldQuery.trim();
    if (!q) return;
    playRadioTuneSfx(sfxMuted);
    setActiveSourceMode('search');
    setSearchMessage(null);
    setIsPlaying(true);
    setStreamStatus('loading');

    const found = await searchLiveWorldRadio(q);
    if (!isMountedRef.current) return;
    if (found.length === 0) {
      setSearchMessage(`No open HTTPS stream matched "${q}" — playing smooth synth fallback.`);
      engageSynthFallback(activePreset);
      return;
    }
    setStations(found);
    startLiveStream(found, 0, activePreset);
  };

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    synthRef.current?.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    if (!requestedVinylId) return;
    const foundIdx = CLASSIC_VINYL_RECORDS.findIndex((v) => v.id === requestedVinylId);
    if (foundIdx >= 0) {
      setVinylIndex(foundIdx);
      setActiveSourceMode('vinyl');
      engageSynthFallback(WORLD_RADIO_PRESETS[4]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedVinylId]);

  useEffect(() => {
    isMountedRef.current = true;
    const audioEl = audioRef.current;
    const handleExclusiveRadio = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: string }>).detail;
      if (detail?.source && detail.source !== 'jukebox') {
        stopPlayback();
      }
    };
    window.addEventListener('sunbeam-radio-exclusive', handleExclusiveRadio);
    return () => {
      isMountedRef.current = false;
      window.removeEventListener('sunbeam-radio-exclusive', handleExclusiveRadio);
      if (stallTimeoutRef.current) window.clearTimeout(stallTimeoutRef.current);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load();
      }
      synthRef.current?.dispose();
    };
  }, []);

  const handleSpinRandomClassic = () => {
    playRadioTuneSfx(sfxMuted);
    setVinylSpinning(true);
    window.setTimeout(() => setVinylSpinning(false), 750);
    const candidates = CLASSIC_VINYL_RECORDS.map((_, idx) => idx).filter((i) => i !== vinylIndex);
    const nextIdx =
      candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : 0;
    setVinylIndex(nextIdx);
    setActiveSourceMode('vinyl');
  };

  const handleSaveCurrentVinyl = async () => {
    await onSaveClassic(activeVinyl);
    setJustSavedTrackId(activeVinyl.id);
    window.setTimeout(() => setJustSavedTrackId(null), 2200);
  };

  const handleTriviaChoice = (optIdx: number) => {
    if (selectedTriviaOption !== null) return;
    setSelectedTriviaOption(optIdx);
    if (optIdx === triviaRecord.triviaCorrectIndex) {
      setTriviaStreak((s) => s + 1);
      onAwardTriviaXp?.(15);
    }
  };

  const handleNextTrivia = () => {
    setSelectedTriviaOption(null);
    setTriviaIdx((prev) => (prev + 1) % CLASSIC_VINYL_RECORDS.length);
  };

  const dialAngle = -108 + (stationIndex / Math.max(1, WORLD_RADIO_PRESETS.length - 1)) * 216;
  const isVinylSaved = savedJukeboxIds.includes(activeVinyl.id);

  return (
    <div className="animate-gentle-appear space-y-6">
      <audio
        ref={audioRef}
        preload="none"
        onPlaying={() => {
          if (stallTimeoutRef.current) window.clearTimeout(stallTimeoutRef.current);
          setStreamStatus('live');
        }}
        onError={() => {
          if (!isPlaying) return;
          if (stationCursor + 1 < stations.length && stationCursor < 4) {
            startLiveStream(stations, stationCursor + 1, activePreset);
          } else {
            engageSynthFallback(activePreset);
          }
        }}
      />

      {/* Top Car-Stereo / Rotary Radio Tuner Console */}
      <div className="rounded-2xl bg-[#25201D] text-[#FAF7F2] border border-[#3E352F] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <p className="text-xs font-medium text-[#E5AE58] mb-0.5">
              Live World Radio API · Unbreakable Web Audio Synth Fallback
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#FFFDF9]">
              Sunbeam Retro Radio &amp; World Jukebox
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSfxMuted((m) => !m)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#4A3F38] bg-[#312A25] hover:bg-[#3B332D] text-xs text-[#EAE2D7] cursor-pointer whitespace-nowrap shrink-0"
            >
              {sfxMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#D9A797]" aria-hidden="true" />
                  <span>Tuning SFX Off</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#E5AE58]" aria-hidden="true" />
                  <span>Static Click On</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setListenAndPlay((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                listenAndPlay
                  ? 'bg-[#3A543D] border-[#7D9B82] text-[#FFFDF9]'
                  : 'bg-[#312A25] border-[#4A3F38] text-[#EAE2D7] hover:bg-[#3B332D]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{listenAndPlay ? 'Listen & Play: Split On' : 'Listen & Play Mode'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-5 items-stretch">
          {/* Left: Tactile Rotary Tuner & Presets */}
          <div className="rounded-xl bg-[#1B1715] border border-[#3A312B] p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              {/* Interactive Rotary Dial SVG */}
              <div className="relative flex flex-col items-center shrink-0">
                <svg
                  viewBox="0 0 140 140"
                  className="w-32 h-32 select-none"
                  aria-label="Rotary radio frequency dial"
                >
                  {WORLD_RADIO_PRESETS.map((st, idx) => {
                    const deg = -108 + (idx / 4) * 216 - 90;
                    const rad = (deg * Math.PI) / 180;
                    const x1 = 70 + Math.cos(rad) * 53;
                    const y1 = 70 + Math.sin(rad) * 53;
                    const x2 = 70 + Math.cos(rad) * 63;
                    const y2 = 70 + Math.sin(rad) * 63;
                    const active = activeSourceMode === 'station' && idx === stationIndex;
                    return (
                      <line
                        key={st.id}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={active ? st.accentHex : '#6F635B'}
                        strokeWidth={active ? 3.5 : 2}
                        strokeLinecap="round"
                      />
                    );
                  })}

                  <circle cx="70" cy="70" r="45" fill="#2B2420" stroke="#53473E" strokeWidth="2.5" />
                  <circle cx="70" cy="70" r="36" fill="#1F1A17" stroke="#3F352E" strokeWidth="1.5" />

                  <g
                    style={{
                      transform: `rotate(${dialAngle}deg)`,
                      transformOrigin: '70px 70px',
                      transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    <line
                      x1="70"
                      y1="70"
                      x2="70"
                      y2="37"
                      stroke={activePreset.accentHex}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <circle cx="70" cy="70" r="7" fill={activePreset.accentHex} />
                  </g>
                </svg>

                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    aria-label="Previous station"
                    onClick={() => void selectStation(stationIndex - 1)}
                    className="p-1.5 rounded-lg bg-[#2E2723] hover:bg-[#3C332E] border border-[#4A3F38] text-[#FAF7F2] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span
                    className="font-mono text-xs font-semibold tabular-nums px-2.5 py-1 rounded-md bg-[#12100E] border border-[#362E29]"
                    style={{ color: activePreset.accentHex }}
                  >
                    {activeSourceMode === 'vinyl'
                      ? 'VINYL 33⅓'
                      : activeSourceMode === 'search'
                        ? 'WORLD FM'
                        : activePreset.dialFreq}
                  </span>
                  <button
                    type="button"
                    aria-label="Next station"
                    onClick={() => void selectStation(stationIndex + 1)}
                    className="p-1.5 rounded-lg bg-[#2E2723] hover:bg-[#3C332E] border border-[#4A3F38] text-[#FAF7F2] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Illuminated Frequency Readout */}
              <div className="flex-1 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5AE58] mb-1">
                  <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {activeSourceMode === 'vinyl'
                      ? 'Classic Turntable'
                      : activeSourceMode === 'search'
                        ? 'Live Global Station Search'
                        : activePreset.eraTag}
                  </span>
                </div>
                <h4 className="font-display text-xl font-semibold text-[#FFFDF9] mb-1">
                  {activeSourceMode === 'vinyl'
                    ? activeVinyl.title
                    : activeSourceMode === 'search' && currentStation
                      ? currentStation.name
                      : `${activePreset.emoji} ${activePreset.label}`}
                </h4>
                <p className="text-xs text-[#C8BEB3] leading-relaxed">
                  {activeSourceMode === 'vinyl'
                    ? `${activeVinyl.artist} · ${activeVinyl.year} · ${activeVinyl.stationName}`
                    : activePreset.description}
                </p>
              </div>
            </div>

            {/* 5 Mood & Country Station Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#2E2723]">
              {WORLD_RADIO_PRESETS.map((preset, idx) => {
                const isSelected = activeSourceMode === 'station' && idx === stationIndex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => void selectStation(idx)}
                    className={`text-left px-3 py-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#332B26] border-[#E5AE58] text-[#FFFDF9]'
                        : 'bg-[#221D1A] border-[#382F2A] text-[#C8BEB3] hover:bg-[#2B2420]'
                    }`}
                  >
                    <span className="text-xs font-medium truncate">
                      {preset.emoji} {preset.shortLabel}
                    </span>
                    <span
                      className="font-mono text-[11px] tabular-nums shrink-0"
                      style={{ color: isSelected ? preset.accentHex : '#8E8278' }}
                    >
                      {preset.dialFreq}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Live World Radio Deck + Search + Synth Fallback */}
          <div className="rounded-xl bg-[#1B1715] border border-[#3A312B] p-4 sm:p-5 flex flex-col justify-between gap-4">
            <form onSubmit={handleSearchWorld} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Globe
                  className="w-4 h-4 text-[#8E8278] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={worldQuery}
                  onChange={(e) => setWorldQuery(e.target.value)}
                  placeholder="Type any country or genre (Lithuania, France, Bossa Nova, Piano)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#12100E] border border-[#382F2A] text-xs text-[#FFFDF9] placeholder:text-[#7B7068] focus:outline-none focus:border-[#E5AE58]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E5AE58] hover:bg-[#D49B45] text-[#1B1715] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>World Search</span>
              </button>
            </form>

            {searchMessage && (
              <p className="text-xs text-[#E5AE58]">{searchMessage}</p>
            )}

            {/* Illuminated Live Deck Display */}
            <div className="rounded-xl bg-[#12100E] border border-[#352C27] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#E5AE58] flex items-center gap-1.5">
                  {streamStatus === 'loading' && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {!isPlaying
                      ? 'Deck Standby'
                      : streamStatus === 'live'
                        ? `Live FM Broadcast · ${currentStation?.country ?? 'World'}`
                        : streamStatus === 'synth'
                          ? 'Built-In Genre Synth Active 🎹'
                          : 'Connecting Radio Browser Signal...'}
                  </span>
                </span>
                <span className="font-mono text-[11px] text-[#9B8E84] tabular-nums">
                  {streamStatus === 'synth'
                    ? 'BUILT-IN SYNTH'
                    : currentStation
                      ? `${currentStation.codec} · ${currentStation.bitrate}k`
                      : 'FM'}
                </span>
              </div>

              <div className="min-h-[46px]">
                <p className="font-display text-base sm:text-lg text-[#FFFDF9] truncate">
                  {streamStatus === 'synth'
                    ? `${activePreset.shortLabel} — Built-In Genre Synth`
                    : currentStation?.name ?? `${activePreset.label} Live Stream`}
                </p>
                {streamStatus !== 'synth' && currentStation && (
                  <p className="text-[11px] text-[#B8ABA0] truncate">
                    {currentStation.country} · Tags: {currentStation.tags || 'live stream'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#26201D]">
                <button
                  type="button"
                  onClick={() => {
                    if (isPlaying) {
                      stopPlayback();
                    } else {
                      void selectStation(stationIndex);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Stop Radio</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tune In Live</span>
                    </>
                  )}
                </button>

                {stations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = (stationCursor + 1) % stations.length;
                      startLiveStream(stations, nextIdx, activePreset);
                    }}
                    className="px-3 py-2 rounded-xl border border-[#4A3F38] bg-[#25201D] hover:bg-[#312A25] text-xs text-[#FAF7F2] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Next Station ({stationCursor + 1}/{stations.length})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => engageSynthFallback(activePreset)}
                  className="px-3 py-2 rounded-xl border border-[#4A3F38] bg-[#25201D] hover:bg-[#312A25] text-xs text-[#E5AE58] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Built-In Genre Synth 🎹
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-[#C8BEB3]">
              <span>Deck Volume</span>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Retro radio volume"
                className="flex-1 accent-[#E5AE58] cursor-pointer"
              />
              <span className="font-mono tabular-nums text-[11px]">{Math.round(volume * 100)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Lower Bay: Spin a Random Classic Vinyl + Listen & Play Mini-Games */}
      <div
        className={`grid grid-cols-1 ${
          listenAndPlay ? 'lg:grid-cols-2' : ''
        } gap-6 items-stretch`}
      >
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-xs font-medium text-[#AC5338] mb-0.5">
                  Turntable Discovery Crate
                </p>
                <h4 className="font-display text-xl font-semibold text-[#2D2622]">
                  Spin a Random Classic
                </h4>
              </div>

              <button
                type="button"
                onClick={handleSpinRandomClassic}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Spin Classic 🎲</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5 rounded-xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 mb-4">
              <div className="shrink-0">
                <svg
                  viewBox="0 0 110 110"
                  className={`w-24 h-24 ${vinylSpinning ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                >
                  <circle cx="55" cy="55" r="50" fill="#231F1D" />
                  <circle cx="55" cy="55" r="42" fill="none" stroke="#39322F" strokeWidth="1" />
                  <circle cx="55" cy="55" r="34" fill="none" stroke="#39322F" strokeWidth="1" />
                  <circle cx="55" cy="55" r="26" fill="none" stroke="#39322F" strokeWidth="1" />
                  <circle cx="55" cy="55" r="18" fill="#AC5338" />
                  <circle cx="55" cy="55" r="14" fill="#E5AE58" />
                  <circle cx="55" cy="55" r="4" fill="#FFFDF9" />
                </svg>
              </div>

              <div className="min-w-0 text-center sm:text-left">
                <p className="text-xs text-[#6B5E55] mb-1 tabular-nums">
                  {activeVinyl.artist} · {activeVinyl.year} · {activeVinyl.stationName}
                </p>
                <h5 className="font-display text-lg font-semibold text-[#2D2622] mb-1.5">
                  {activeVinyl.title}
                </h5>
                <p className="text-xs sm:text-sm text-[#574D46] leading-relaxed">
                  {activeVinyl.story}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playRadioTuneSfx(sfxMuted);
                setActiveSourceMode('vinyl');
                void selectStation(4);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <Disc3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Play Matching Live Lounge</span>
            </button>

            <button
              type="button"
              onClick={handleSaveCurrentVinyl}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                isVinylSaved || justSavedTrackId === activeVinyl.id
                  ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                  : 'bg-[#FFFDF9] border-[#E4DACE] hover:bg-[#F2ECE1] text-[#2D2622]'
              }`}
            >
              {isVinylSaved || justSavedTrackId === activeVinyl.id ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Saved in My Jukebox ❤️</span>
                </>
              ) : (
                <>
                  <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                  <span>Save to My Jukebox ❤️</span>
                </>
              )}
            </button>
          </div>
        </div>

        {listenAndPlay && (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <p className="text-xs font-medium text-[#3A543D] mb-0.5">
                    Listen &amp; Play Split-View
                  </p>
                  <h4 className="font-display text-xl font-semibold text-[#2D2622]">
                    Vinyl Track Trivia
                  </h4>
                </div>
                <span className="text-xs font-medium text-[#6B5E55] tabular-nums">
                  Streak: {triviaStreak} correct
                </span>
              </div>

              <p className="text-xs text-[#6B5E55] mb-2">
                {triviaRecord.title} ({triviaRecord.year})
              </p>
              <p className="text-sm font-medium text-[#2D2622] mb-4">
                {triviaRecord.triviaQuestion}
              </p>

              <div className="space-y-2 mb-4">
                {triviaRecord.triviaOptions.map((option, idx) => {
                  const picked = selectedTriviaOption === idx;
                  const isRight = idx === triviaRecord.triviaCorrectIndex;
                  const showOutcome = selectedTriviaOption !== null;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={showOutcome}
                      onClick={() => handleTriviaChoice(idx)}
                      className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm transition-colors ${
                        showOutcome
                          ? isRight
                            ? 'bg-[#E3ECE4] border-[#3A543D] text-[#3A543D] font-medium'
                            : picked
                              ? 'bg-[#F7E8E2] border-[#AC5338] text-[#AC5338]'
                              : 'bg-[#FFFDF9]/60 border-[#EAE2D7] text-[#8C7F75]'
                          : 'bg-[#FFFDF9] border-[#E4DACE] hover:border-[#3A543D] text-[#2D2622] cursor-pointer'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>

              {selectedTriviaOption !== null && (
                <div className="rounded-xl bg-[#E3ECE4]/75 border border-[#C6D8C8] p-3 mb-4 flex items-center justify-between gap-3">
                  <p className="text-xs text-[#3A543D]">
                    {selectedTriviaOption === triviaRecord.triviaCorrectIndex
                      ? 'Spot on! +15 Seeds XP earned while listening.'
                      : `Good guess! Answer: ${triviaRecord.triviaOptions[triviaRecord.triviaCorrectIndex]}`}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextTrivia}
                    className="px-3 py-1.5 rounded-lg bg-[#3A543D] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Next Track
                  </button>
                </div>
              )}
            </div>

            {onOpenFlamingoGame && (
              <div className="pt-3 border-t border-[#EAE2D7] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#6B5E55]">
                  Want action while the radio plays?
                </span>
                <button
                  type="button"
                  onClick={onOpenFlamingoGame}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D9A797] bg-[#F7E8E2] hover:bg-[#F0D9D0] text-[#AC5338] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Rocket className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Play Catch the Flamingo</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
