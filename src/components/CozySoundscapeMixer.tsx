import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Globe,
  Headphones,
  Loader2,
  Pause,
  Play,
  Radio,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { WORLD_RADIO_PRESETS, WorldRadioPreset } from '../data/content';
import {
  isGlobalSfxMuted,
  subscribeGlobalSfxMute,
  toggleGlobalSfxMuted,
} from '../utils/sfx';
import {
  AmbientRadioSynth,
  LiveRadioStation,
  fetchLiveRadioByPreset,
  searchLiveWorldRadio,
} from '../utils/radioBrowser';
import { broadcastActiveRadioMood } from '../utils/discoveryCombos';

export interface SoundLevels {
  rain: number;
  fire: number;
  bells: number;
  waves: number;
  cafe: number;
}

const PRESETS: { id: string; label: string; levels: SoundLevels }[] = [
  {
    id: 'rainy_study',
    label: 'Rainy Study Session',
    levels: { rain: 72, fire: 15, bells: 20, waves: 0, cafe: 42 },
  },
  {
    id: 'midnight_fire',
    label: 'Midnight Fireplace',
    levels: { rain: 35, fire: 78, bells: 0, waves: 0, cafe: 0 },
  },
  {
    id: 'sunny_morning',
    label: 'Sunny Morning',
    levels: { rain: 0, fire: 0, bells: 58, waves: 46, cafe: 18 },
  },
];

const CHANNEL_META: { key: keyof SoundLevels; label: string }[] = [
  { key: 'rain', label: 'Soft Rain' },
  { key: 'fire', label: 'Crackling Fireplace' },
  { key: 'bells', label: 'Gentle Wind Bells' },
  { key: 'waves', label: 'Ocean Waves' },
  { key: 'cafe', label: 'Cozy Café Murmur' },
];

export function CozySoundscapeMixer() {
  const [expanded, setExpanded] = useState(false);
  const [desktopDocked, setDesktopDocked] = useState(false);
  const [activeTab, setActiveTab] = useState<'mixer' | 'radio'>('mixer');
  const [playing, setPlaying] = useState(false);
  const [levels, setLevels] = useState<SoundLevels>(PRESETS[0].levels);
  const [activePreset, setActivePreset] = useState<string>('rainy_study');

  // Live Global Radio state
  const [activePresetId, setActivePresetId] = useState<string>(WORLD_RADIO_PRESETS[0].id);
  const [stations, setStations] = useState<LiveRadioStation[]>([]);
  const [stationCursor, setStationCursor] = useState(0);
  const [radioActive, setRadioActive] = useState(false);
  const [radioVolume, setRadioVolume] = useState(0.65);
  const [radioMuted, setRadioMuted] = useState(false);
  const [radioStatus, setRadioStatus] = useState<'idle' | 'loading' | 'live' | 'synth'>('idle');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => isGlobalSfxMuted());

  useEffect(() => {
    return subscribeGlobalSfxMute(setSfxMuted);
  }, []);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthRef = useRef<AmbientRadioSynth | null>(null);
  const stallTimeoutRef = useRef<number | null>(null);

  const currentMoodPreset: WorldRadioPreset =
    WORLD_RADIO_PRESETS.find((p) => p.id === activePresetId) ?? WORLD_RADIO_PRESETS[0];
  const currentStation = stations[stationCursor] ?? null;

  useEffect(() => {
    broadcastActiveRadioMood({
      presetId: currentMoodPreset.id,
      label: currentMoodPreset.label,
      shortLabel: currentMoodPreset.shortLabel,
      isPlaying: radioActive,
    });
  }, [currentMoodPreset.id, currentMoodPreset.label, currentMoodPreset.shortLabel, radioActive]);

  const engineRef = useRef<{
    ctx: AudioContext | null;
    masterGain: GainNode | null;
    rainGain: GainNode | null;
    fireGain: GainNode | null;
    wavesGain: GainNode | null;
    cafeGain: GainNode | null;
    timerId: number | null;
  }>({
    ctx: null,
    masterGain: null,
    rainGain: null,
    fireGain: null,
    wavesGain: null,
    cafeGain: null,
    timerId: null,
  });

  const levelsRef = useRef<SoundLevels>(levels);
  levelsRef.current = levels;
  const playingRef = useRef<boolean>(playing);
  playingRef.current = playing;
  const isMountedRef = useRef(true);
  const radioSessionSeqRef = useRef(0);

  const getSynth = () => {
    if (!synthRef.current) {
      synthRef.current = new AmbientRadioSynth();
    }
    return synthRef.current;
  };

  const radioMutedRef = useRef(radioMuted);
  radioMutedRef.current = radioMuted;
  const radioVolumeRef = useRef(radioVolume);
  radioVolumeRef.current = radioVolume;

  const getEffectiveRadioVolume = () => (radioMutedRef.current ? 0 : radioVolumeRef.current);

  const engageSynthFallback = (preset: WorldRadioPreset, seq = radioSessionSeqRef.current) => {
    if (!isMountedRef.current || seq !== radioSessionSeqRef.current) return;
    window.dispatchEvent(new CustomEvent('sunbeam-radio-exclusive', { detail: { source: 'mixer' } }));
    if (stallTimeoutRef.current) {
      window.clearTimeout(stallTimeoutRef.current);
      stallTimeoutRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setRadioStatus('synth');
    getSynth().start(preset.synthFlavor, getEffectiveRadioVolume());
  };

  const stopAllRadio = () => {
    radioSessionSeqRef.current += 1;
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
    setRadioActive(false);
    setRadioStatus('idle');
  };

  const startStationStream = (
    list: LiveRadioStation[],
    idx: number,
    preset: WorldRadioPreset,
    seq = radioSessionSeqRef.current,
  ) => {
    if (!isMountedRef.current || seq !== radioSessionSeqRef.current) return;
    window.dispatchEvent(new CustomEvent('sunbeam-radio-exclusive', { detail: { source: 'mixer' } }));
    if (!list[idx]) {
      setRadioActive(true);
      engageSynthFallback(preset, seq);
      return;
    }

    synthRef.current?.stop();
    setRadioActive(true);
    setRadioStatus('loading');
    setStationCursor(idx);

    const el = audioRef.current;
    if (!el) {
      engageSynthFallback(preset, seq);
      return;
    }

    if (stallTimeoutRef.current) window.clearTimeout(stallTimeoutRef.current);
    el.muted = radioMutedRef.current;
    el.volume = radioVolumeRef.current;
    el.src = list[idx].url;

    stallTimeoutRef.current = window.setTimeout(() => {
      if (!isMountedRef.current || seq !== radioSessionSeqRef.current) return;
      // If external stream is still connecting after 2.5s, auto-switch to next candidate or genre synth
      if (idx + 1 < list.length && idx < 4) {
        startStationStream(list, idx + 1, preset, seq);
      } else {
        engageSynthFallback(preset, seq);
      }
    }, 2500);

    el.play()
      .then(() => {
        if (!isMountedRef.current || seq !== radioSessionSeqRef.current) {
          el.pause();
          return;
        }
        if (stallTimeoutRef.current) window.clearTimeout(stallTimeoutRef.current);
        setRadioStatus('live');
      })
      .catch(() => {
        if (!isMountedRef.current || seq !== radioSessionSeqRef.current) return;
        if (idx + 1 < list.length && idx < 4) {
          startStationStream(list, idx + 1, preset, seq);
        } else {
          engageSynthFallback(preset, seq);
        }
      });
  };

  const tunePreset = async (preset: WorldRadioPreset) => {
    const seq = ++radioSessionSeqRef.current;
    setActivePresetId(preset.id);
    setSearchNotice(null);
    setRadioActive(true);
    setRadioStatus('loading');

    const fetched = await fetchLiveRadioByPreset(preset);
    if (!isMountedRef.current || seq !== radioSessionSeqRef.current) return;
    setStations(fetched);
    startStationStream(fetched, 0, preset, seq);
  };

  const handleWorldSearch = async (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    const seq = ++radioSessionSeqRef.current;
    setSearchNotice(null);
    setRadioActive(true);
    setRadioStatus('loading');

    const found = await searchLiveWorldRadio(q);
    if (!isMountedRef.current || seq !== radioSessionSeqRef.current) return;
    if (found.length === 0) {
      setSearchNotice(`No HTTPS stream responded for "${q}" — playing built-in genre synth instead.`);
      engageSynthFallback(currentMoodPreset, seq);
      return;
    }
    setStations(found);
    startStationStream(found, 0, currentMoodPreset, seq);
  };

  const ensureEngine = () => {
    if (typeof window === 'undefined') return null;
    if (!engineRef.current.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      const ctx = new Ctx();

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0;
      masterGain.connect(ctx.destination);

      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
      }

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1150;
      rainFilter.Q.value = 0.55;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(masterGain);
      rainSrc.start();

      const fireSrc = ctx.createBufferSource();
      fireSrc.buffer = noiseBuffer;
      fireSrc.loop = true;
      const fireFilter = ctx.createBiquadFilter();
      fireFilter.type = 'lowpass';
      fireFilter.frequency.value = 240;
      const fireGain = ctx.createGain();
      fireGain.gain.value = 0;
      fireSrc.connect(fireFilter);
      fireFilter.connect(fireGain);
      fireGain.connect(masterGain);
      fireSrc.start();

      const waveSrc = ctx.createBufferSource();
      waveSrc.buffer = noiseBuffer;
      waveSrc.loop = true;
      const waveFilter = ctx.createBiquadFilter();
      waveFilter.type = 'lowpass';
      waveFilter.frequency.value = 420;
      const waveLfo = ctx.createOscillator();
      waveLfo.frequency.value = 0.14;
      const waveLfoGain = ctx.createGain();
      waveLfoGain.gain.value = 210;
      waveLfo.connect(waveLfoGain);
      waveLfoGain.connect(waveFilter.frequency);
      const wavesGain = ctx.createGain();
      wavesGain.gain.value = 0;
      waveSrc.connect(waveFilter);
      waveFilter.connect(wavesGain);
      wavesGain.connect(masterGain);
      waveSrc.start();
      waveLfo.start();

      const cafeSrc = ctx.createBufferSource();
      cafeSrc.buffer = noiseBuffer;
      cafeSrc.loop = true;
      const cafeFilter = ctx.createBiquadFilter();
      cafeFilter.type = 'bandpass';
      cafeFilter.frequency.value = 460;
      cafeFilter.Q.value = 1.1;
      const cafeGain = ctx.createGain();
      cafeGain.gain.value = 0;
      cafeSrc.connect(cafeFilter);
      cafeFilter.connect(cafeGain);
      cafeGain.connect(masterGain);
      cafeSrc.start();

      const pentatonicHz = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const timerId = window.setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        const eng = engineRef.current;
        if (!eng.ctx || !eng.masterGain || !playingRef.current) return;
        const lv = levelsRef.current;

        if (lv.fire > 5 && Math.random() > 0.5) {
          const osc = eng.ctx.createOscillator();
          const g = eng.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(1200 + Math.random() * 1900, eng.ctx.currentTime);
          g.gain.setValueAtTime((lv.fire / 100) * 0.035, eng.ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.0005, eng.ctx.currentTime + 0.032);
          osc.connect(g);
          g.connect(eng.masterGain);
          osc.start();
          osc.stop(eng.ctx.currentTime + 0.04);
        }

        if (lv.bells > 5 && Math.random() > 0.86) {
          const osc = eng.ctx.createOscillator();
          const g = eng.ctx.createGain();
          osc.type = 'sine';
          const freq = pentatonicHz[Math.floor(Math.random() * pentatonicHz.length)];
          const now = eng.ctx.currentTime;
          osc.frequency.setValueAtTime(freq, now);
          g.gain.setValueAtTime(0.0005, now);
          g.gain.linearRampToValueAtTime((lv.bells / 100) * 0.04, now + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0004, now + 1.8);
          osc.connect(g);
          g.connect(eng.masterGain);
          osc.start(now);
          osc.stop(now + 1.9);
        }
      }, 240);

      engineRef.current = {
        ctx,
        masterGain,
        rainGain,
        fireGain,
        wavesGain,
        cafeGain,
        timerId,
      };
    }

    if (engineRef.current.ctx && engineRef.current.ctx.state === 'suspended') {
      void engineRef.current.ctx.resume();
    }
    return engineRef.current;
  };

  useEffect(() => {
    const eng = playing ? ensureEngine() : engineRef.current;
    if (!eng || !eng.ctx) return;
    const now = eng.ctx.currentTime;
    eng.masterGain?.gain.setTargetAtTime(playing ? 1 : 0, now, 0.14);
    eng.rainGain?.gain.setTargetAtTime((levels.rain / 100) * 0.25, now, 0.12);
    eng.fireGain?.gain.setTargetAtTime((levels.fire / 100) * 0.34, now, 0.12);
    eng.wavesGain?.gain.setTargetAtTime((levels.waves / 100) * 0.32, now, 0.12);
    eng.cafeGain?.gain.setTargetAtTime((levels.cafe / 100) * 0.22, now, 0.12);
  }, [playing, levels]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = radioMuted;
      audioRef.current.volume = radioVolume;
    }
    synthRef.current?.setVolume(radioMuted ? 0 : radioVolume);
  }, [radioVolume, radioMuted]);

  useEffect(() => {
    isMountedRef.current = true;
    const audioEl = audioRef.current;
    const handleFocusMode = (silentDrawer = false) => {
      setActivePreset('rainy_study');
      setLevels(PRESETS[0].levels);
      setPlaying(true);
      setActiveTab('mixer');
      if (!silentDrawer) {
        setExpanded(true);
      }
    };
    const handleOpenRadio = (event: Event) => {
      const detail = (event as CustomEvent<{ presetId?: string }>).detail;
      const targetPreset =
        WORLD_RADIO_PRESETS.find((p) => p.id === detail?.presetId) ?? WORLD_RADIO_PRESETS[0];
      setActiveTab('radio');
      setExpanded(true);
      void tunePreset(targetPreset);
    };
    const handleFocusRadio = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          mode?: 'mixer' | 'radio' | 'stop';
          presetId?: string;
          mixerPresetId?: string;
          silentDrawer?: boolean;
          stopOther?: boolean;
        }>
      ).detail;
      if (detail?.mode === 'stop') {
        setPlaying(false);
        stopAllRadio();
        return;
      }
      if (detail?.mode === 'radio') {
        if (detail.stopOther) {
          setPlaying(false);
        }
        const targetPreset =
          WORLD_RADIO_PRESETS.find((p) => p.id === detail?.presetId) ??
          WORLD_RADIO_PRESETS.find((p) => p.id === 'solo_piano') ??
          WORLD_RADIO_PRESETS[0];
        setActiveTab('radio');
        if (!detail.silentDrawer) {
          setExpanded(true);
        }
        void tunePreset(targetPreset);
      } else {
        if (detail?.stopOther) {
          stopAllRadio();
        }
        const matchedMixer =
          PRESETS.find((p) => p.id === detail?.mixerPresetId) ?? PRESETS[0];
        setActivePreset(matchedMixer.id);
        setLevels(matchedMixer.levels);
        setPlaying(true);
        setActiveTab('mixer');
        if (!detail?.silentDrawer) {
          setExpanded(true);
        }
      }
    };
    const handleExclusiveRadio = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: string }>).detail;
      if (detail?.source && detail.source !== 'mixer') {
        stopAllRadio();
      }
    };
    const handleRadioControl = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          muted?: boolean;
          volume?: number;
          stop?: boolean;
        }>
      ).detail;
      if (typeof detail?.muted === 'boolean') {
        setRadioMuted(detail.muted);
      }
      if (typeof detail?.volume === 'number' && Number.isFinite(detail.volume)) {
        const clamped = Math.max(0.05, Math.min(1, detail.volume));
        setRadioVolume(clamped);
      }
      if (detail?.stop) {
        stopAllRadio();
      }
    };
    const handleToggleAudioDrawer = () => {
      setExpanded((prev) => !prev);
    };
    const onActivateFocusEvent = () => handleFocusMode(false);
    window.addEventListener('sunbeam-activate-focus', onActivateFocusEvent);
    window.addEventListener('sunbeam-open-radio', handleOpenRadio);
    window.addEventListener('sunbeam-focus-radio', handleFocusRadio);
    window.addEventListener('sunbeam-radio-exclusive', handleExclusiveRadio);
    window.addEventListener('sunbeam-radio-control', handleRadioControl);
    window.addEventListener('sunbeam-toggle-audio-drawer', handleToggleAudioDrawer);
    return () => {
      isMountedRef.current = false;
      window.removeEventListener('sunbeam-activate-focus', onActivateFocusEvent);
      window.removeEventListener('sunbeam-open-radio', handleOpenRadio);
      window.removeEventListener('sunbeam-focus-radio', handleFocusRadio);
      window.removeEventListener('sunbeam-radio-exclusive', handleExclusiveRadio);
      window.removeEventListener('sunbeam-radio-control', handleRadioControl);
      window.removeEventListener('sunbeam-toggle-audio-drawer', handleToggleAudioDrawer);
      if (stallTimeoutRef.current) window.clearTimeout(stallTimeoutRef.current);
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load();
      }
      if (engineRef.current.timerId) window.clearInterval(engineRef.current.timerId);
      if (engineRef.current.ctx) void engineRef.current.ctx.close().catch(() => undefined);
      synthRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const mixerPresetLabel =
      PRESETS.find((p) => p.id === activePreset)?.label ?? 'Rainy Study Session';
    const atmosphereLabel = radioActive
      ? playing
        ? `${currentMoodPreset.shortLabel} + ${mixerPresetLabel}`
        : currentMoodPreset.shortLabel
      : playing
        ? mixerPresetLabel
        : 'Quiet Desk';
    const detail = {
      active: playing || radioActive,
      expanded,
      playing,
      radioActive,
      radioStatus,
      radioVolume,
      radioMuted,
      activePreset,
      activeRadioId: activePresetId,
      atmosphereLabel,
    };
    (window as unknown as { __sunbeamAudioState?: typeof detail }).__sunbeamAudioState = detail;
    window.dispatchEvent(new CustomEvent('sunbeam-audio-state', { detail }));
  }, [
    playing,
    radioActive,
    radioStatus,
    radioVolume,
    radioMuted,
    expanded,
    activePreset,
    activePresetId,
    currentMoodPreset.shortLabel,
  ]);

  const applyPreset = (presetId: string) => {
    const found = PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePreset(presetId);
    setLevels(found.levels);
    setPlaying(true);
  };

  const activeCount = CHANNEL_META.filter((c) => levels[c.key] > 0).length;

  const panelBody = (
    <>
      {/* Mobile Quick Controls Sheet Header (< 768px) */}
      <div className="md:hidden mb-3.5 pb-3 border-b border-[#EAE2D7] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#2D2622]">Cozy Audio Controls</span>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-label="Close Cozy Audio sheet"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] text-[#2D2622] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('radio')}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
              activeTab === 'radio'
                ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Radio</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mixer')}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
              activeTab === 'mixer'
                ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
            }`}
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mixer</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              window.dispatchEvent(new CustomEvent('sunbeam-open-playground-tool', { detail: 'fidget' }));
            }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#E4DACE] bg-[#FBF2DC] text-xs font-semibold text-[#7A5410] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Space Fidget</span>
          </button>

          <button
            type="button"
            onClick={() => setSfxMuted(toggleGlobalSfxMuted())}
            aria-pressed={sfxMuted}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
              sfxMuted
                ? 'bg-[#F7E8E2] border-[#E2B7A9] text-[#AC5338]'
                : 'bg-[#E3ECE4] border-[#C6D8C8] text-[#3A543D]'
            }`}
          >
            {sfxMuted ? (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{sfxMuted ? 'SFX Off' : 'SFX On'}</span>
          </button>
        </div>
      </div>

      {/* Two-tab switcher */}
          <div
            className="inline-flex w-full items-center gap-1 p-1 rounded-xl bg-[#F2ECE1] mb-4"
            role="tablist"
            aria-label="Cozy Audio tabs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'mixer'}
              onClick={() => setActiveTab('mixer')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'mixer'
                  ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                  : 'text-[#6B5E55] hover:text-[#2D2622]'
              }`}
            >
              Rain &amp; Fire Mixer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'radio'}
              onClick={() => setActiveTab('radio')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                activeTab === 'radio'
                  ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                  : 'text-[#6B5E55] hover:text-[#2D2622]'
              }`}
            >
              <Radio className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>Live World Radio</span>
            </button>
          </div>

          {activeTab === 'mixer' ? (
            <>
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <p className="text-xs font-semibold text-[#3A543D]">Cozy Soundscape Mixer</p>
                  <p className="text-xs text-[#6B5E55]">Layer rain &amp; fireplace with live radio</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPlaying((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                    playing ? 'bg-[#AC5338] text-[#FFFDF9]' : 'bg-[#E3ECE4] text-[#3A543D]'
                  }`}
                >
                  {playing ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Listen</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-4">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                      activePreset === preset.id && playing
                        ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                        : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {CHANNEL_META.map((ch) => (
                  <div key={ch.key}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <label htmlFor={`sound-${ch.key}`} className="font-medium text-[#2D2622]">
                        {ch.label}
                      </label>
                      <span className="text-[#6B5E55] tabular-nums">{levels[ch.key]}%</span>
                    </div>
                    <input
                      id={`sound-${ch.key}`}
                      type="range"
                      min={0}
                      max={100}
                      value={levels[ch.key]}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value);
                        setActivePreset('custom');
                        setLevels((prev) => ({ ...prev, [ch.key]: nextVal }));
                        if (nextVal > 0 && !playing) setPlaying(true);
                      }}
                      className="w-full accent-[#3A543D] cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#3A543D]">
                    Live Global Radio · Radio Browser API
                  </p>
                  <p className="text-[11px] text-[#6B5E55]">
                    HTTPS streams + automatic Web Audio piano fallback
                  </p>
                </div>
                {radioActive && (
                  <button
                    type="button"
                    onClick={stopAllRadio}
                    className="px-2.5 py-1 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] text-xs font-medium text-[#AC5338] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Stop
                  </button>
                )}
              </div>

              {/* 1-Click Mood & Country Presets */}
              <div className="grid grid-cols-1 gap-1.5">
                {WORLD_RADIO_PRESETS.map((preset) => {
                  const isCurrent = preset.id === activePresetId && radioActive;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => void tunePreset(preset)}
                      className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#E3ECE4] border-[#3A543D]'
                          : 'bg-[#FAF7F2] border-[#E4DACE] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#2D2622]">
                          {preset.emoji} {preset.label}
                        </span>
                        <span className="text-[11px] font-medium text-[#3A543D] whitespace-nowrap shrink-0">
                          {isCurrent
                            ? radioStatus === 'loading'
                              ? 'Tuning...'
                              : radioStatus === 'synth'
                                ? 'Synth Mode'
                                : 'Live'
                            : 'Tune in'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Live World Search */}
              <form onSubmit={handleWorldSearch} className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Globe
                    className="w-3.5 h-3.5 text-[#8A7D73] absolute left-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search country or genre (Lithuania, Piano, Jazz)..."
                    className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-[#DED4C5] bg-[#FAF7F2] text-xs text-[#2D2622] placeholder:text-[#8A7D73] focus:outline-none focus:border-[#3A543D]"
                  />
                </div>
                <button
                  type="submit"
                  aria-label="Search live stations"
                  className="p-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] cursor-pointer shrink-0"
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </form>

              {searchNotice && (
                <p className="text-[11px] text-[#AC5338]">{searchNotice}</p>
              )}

              {/* Active Radio Status Card */}
              <div className="rounded-xl bg-[#F5EFE6] border border-[#E4DACE] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#3A543D] flex items-center gap-1">
                      {radioStatus === 'loading' && (
                        <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      )}
                      <span>
                        {!radioActive
                          ? 'Ready to play'
                          : radioStatus === 'live'
                            ? `Live FM Stream · ${currentStation?.country ?? 'World'}`
                            : radioStatus === 'synth'
                              ? 'Built-In Genre Synth 🎹'
                              : 'Connecting HTTPS stream...'}
                      </span>
                    </p>
                    <p className="text-xs font-medium text-[#2D2622] truncate">
                      {radioStatus === 'synth'
                        ? `${currentMoodPreset.shortLabel} Built-In Genre Synth`
                        : currentStation?.name ?? currentMoodPreset.label}
                    </p>
                    {currentStation?.tags && radioStatus !== 'synth' && (
                      <p className="text-[10px] text-[#6B5E55] truncate">
                        Tags: {currentStation.tags}
                        {stations.length > 1 ? ` · ${stationCursor + 1}/${stations.length}` : ''}
                      </p>
                    )}
                  </div>

                  {!radioActive ? (
                    <button
                      type="button"
                      onClick={() => void tunePreset(currentMoodPreset)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#AC5338] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      <span>Play</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (stations.length > 1) {
                          const nextIdx = (stationCursor + 1) % stations.length;
                          startStationStream(stations, nextIdx, currentMoodPreset);
                        } else {
                          void tunePreset(currentMoodPreset);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#D9CBB8] bg-[#FFFDF9] text-[11px] font-medium text-[#2D2622] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Next Signal
                    </button>
                  )}
                </div>

                {/* Volume Slider & Local Mute */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRadioMuted((m) => !m)}
                    aria-pressed={radioMuted}
                    aria-label={radioMuted ? 'Unmute local radio' : 'Mute local radio'}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[#DDD3C4] bg-[#FFFDF9] text-[#2D2622] cursor-pointer shrink-0"
                    title={radioMuted ? 'Unmute radio' : 'Mute radio'}
                  >
                    {radioMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={radioVolume}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setRadioVolume(next);
                      if (radioMuted && next > 0) setRadioMuted(false);
                    }}
                    aria-label="Radio volume"
                    className="flex-1 accent-[#AC5338] cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setRadioActive(true);
                      engageSynthFallback(currentMoodPreset);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFFDF9] border border-[#DDD3C4] text-[11px] text-[#3A543D] cursor-pointer whitespace-nowrap shrink-0"
                    title="Switch to zero-lag built-in genre synth"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    <span>Built-In Synth</span>
                  </button>
                </div>
              </div>
            </div>
          )}
    </>
  );

  return (
    <>
      {/* Persistent background HTML5 radio stream (never unmounted when drawer collapses) */}
      <audio
        ref={audioRef}
        preload="none"
        onPlaying={() => {
          if (stallTimeoutRef.current) window.clearTimeout(stallTimeoutRef.current);
          setRadioStatus('live');
        }}
        onError={() => {
          if (!radioActive) return;
          if (stationCursor + 1 < stations.length && stationCursor < 4) {
            startStationStream(stations, stationCursor + 1, currentMoodPreset);
          } else {
            engageSynthFallback(currentMoodPreset);
          }
        }}
      />

      {/* Mobile (<768px): Top-bar triggered sheet — zero bottom-left floating pills */}
      {expanded && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-[#2D2622]/40 backdrop-blur-[1px] flex items-start justify-center pt-16 px-3"
          onClick={() => setExpanded(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cozy Audio controls"
        >
          <div
            className="animate-gentle-appear w-full max-w-[395px] max-h-[75dvh] overflow-y-auto rounded-2xl bg-[#FFFDF9] border border-[#D9CBB8] shadow-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            {panelBody}
          </div>
        </div>
      )}

      {/* Desktop (>=768px): Compact Sticky Pill Bar & Drawer (Bottom-Left) */}
      <div
        style={{ left: '20px', bottom: '20px' }}
        className="hidden md:flex fixed bottom-5 left-5 z-40 flex-col items-start max-w-[calc(100vw-40px)]"
      >
        {expanded && !desktopDocked && (
          <div className="animate-gentle-appear mb-2 w-[min(395px,calc(100vw-32px))] max-h-[65dvh] overflow-y-auto rounded-2xl bg-[#FFFDF9] border border-[#D9CBB8] shadow-xl p-5">
            {panelBody}
          </div>
        )}

        {desktopDocked ? (
          <button
            type="button"
            onClick={() => setDesktopDocked(false)}
            aria-label="Restore Cozy Audio bar"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#2D2622] hover:bg-[#3A312C] text-[#FFFDF9] border border-[#453B35] shadow-lg px-3 py-2 text-xs font-medium cursor-pointer"
          >
            {playing || radioActive ? (
              <Volume2 className="w-3.5 h-3.5 text-[#E5B869]" aria-hidden="true" />
            ) : (
              <Headphones className="w-3.5 h-3.5 text-[#C9BCAE]" aria-hidden="true" />
            )}
            <span>Audio</span>
            <ChevronUp className="w-3.5 h-3.5 text-[#C9BCAE]" aria-hidden="true" />
          </button>
        ) : (
        <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-[#2D2622] text-[#FFFDF9] border border-[#453B35] shadow-lg px-3.5 py-2 max-w-full">
        <button
          type="button"
          onClick={() => setPlaying((prev) => !prev)}
          aria-label={playing ? 'Pause cozy audio' : 'Play cozy audio'}
          className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[28px] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
        >
          {playing || radioActive ? (
            <Volume2 className="w-4 h-4 text-[#E5B869]" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4 text-[#C9BCAE]" aria-hidden="true" />
          )}
          <span>{radioActive ? 'Radio + Audio' : 'Cozy Audio'}</span>
          <span className="text-[#C9BCAE] tabular-nums">
            {playing ? `· On (${activeCount})` : radioActive ? (radioStatus === 'synth' ? '· Synth' : '· Live') : '· Off'}
          </span>
        </button>

        <span className="h-4 w-px bg-[#453B35]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            setActiveTab('radio');
            setExpanded((prev) => !prev || activeTab !== 'radio');
          }}
          className="inline-flex items-center gap-1 min-h-[28px] text-xs text-[#E5B869] hover:text-[#FFFDF9] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Radio className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Radio</span>
        </button>

        <span className="h-4 w-px bg-[#453B35]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse audio mixer' : 'Expand audio mixer'}
          className="inline-flex items-center gap-1 min-h-[28px] text-xs text-[#E3ECE4] hover:text-[#FFFDF9] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Mixer</span>
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>

        <span className="h-4 w-px bg-[#453B35]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(new CustomEvent('sunbeam-open-playground-tool', { detail: 'fidget' }));
          }}
          className="inline-flex items-center gap-1 min-h-[28px] text-xs text-[#F6D365] hover:text-[#FFFDF9] cursor-pointer whitespace-nowrap shrink-0"
          title="Open Anti-Doomscroll Space Fidget Clicker"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Space Fidget</span>
        </button>

        <span className="h-4 w-px bg-[#453B35]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setSfxMuted(toggleGlobalSfxMuted())}
          aria-pressed={sfxMuted}
          aria-label={sfxMuted ? 'Unmute game sound effects' : 'Mute game sound effects'}
          title={sfxMuted ? 'Game SFX Muted (click to unmute)' : 'Game SFX On (click to mute)'}
          className={`inline-flex items-center gap-1 min-h-[28px] px-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
            sfxMuted
              ? 'bg-[#453B35]/70 text-[#C9BCAE] hover:text-[#FFFDF9]'
              : 'text-[#E3ECE4] hover:text-[#FFFDF9]'
          }`}
        >
          {sfxMuted ? (
            <VolumeX className="w-3.5 h-3.5 text-[#D99180]" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-[#9CC9A3]" aria-hidden="true" />
          )}
          <span>{sfxMuted ? 'SFX Off' : 'SFX'}</span>
        </button>

        <span className="h-4 w-px bg-[#453B35]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            setExpanded(false);
            setDesktopDocked(true);
          }}
          aria-label="Minimize Cozy Audio bar"
          title="Minimize audio bar"
          className="inline-flex items-center justify-center w-6 h-6 rounded-lg text-[#C9BCAE] hover:text-[#FFFDF9] hover:bg-[#453B35]/60 cursor-pointer shrink-0"
        >
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
        )}
    </div>
    </>
  );
}
