import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookmarkCheck,
  Check,
  Clock,
  Coffee,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  Heart,
  HelpCircle,
  Link2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  LANGUAGE_SONGS,
  LanguageSongPhrase,
  LanguageSongTrack,
  SUPPORT_CONFIG,
  buildSunbeamShareUrl,
  getDailyRotatedIndex,
  getSunbeamHostLabel,
} from '../../data/content';
import { DailyOverrideConfig, SavedSongProgress } from '../../services/sunbeamStore';
import { recordActivityHeatmapAction } from '../../utils/activityHeatmap';
import {
  formatDailyRefreshCountdown,
  formatFreshTodayBadge,
  useLocalDateKey,
} from '../../utils/dailyRotation';
import { playSfx } from '../../utils/sfx';
import { safeReadStorageJson, safeWriteStorageJson } from '../../utils/storage';
import {
  buildTwitterIntentUrl,
  copyCanvasPngToClipboard,
  downloadCanvasAsPng,
  releaseCanvasMemory,
  renderLyricMasteryCardCanvas,
  revokeAllTrackedBlobUrls,
} from '../../utils/studyAndLyricCards';

interface YTPlayerInstance {
  destroy: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  loadVideoById: (videoId: string, startSeconds?: number) => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState?: {
    PLAYING: number;
    PAUSED: number;
    ENDED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function extractYoutubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace('/', '').slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (url.hostname.includes('youtube.com')) {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      const embedOrShorts = parts[1];
      if (embedOrShorts && /^[a-zA-Z0-9_-]{11}$/.test(embedOrShorts)) return embedOrShorts;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

function formatThreeHourCountdown(): string {
  const now = Date.now();
  const nextWindow = (Math.floor(now / THREE_HOURS_MS) + 1) * THREE_HOURS_MS;
  const remainingSec = Math.max(0, Math.floor((nextWindow - now) / 1000));
  const h = String(Math.floor(remainingSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((remainingSec % 3600) / 60)).padStart(2, '0');
  const s = String(remainingSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

interface LanguageSongGameProps {
  isSignedIn: boolean;
  languageXp: number;
  masteredPhraseIds: string[];
  completedSongIds: string[];
  savedSongs: SavedSongProgress[];
  requestedSongId?: string | null;
  requestedCustomSong?: { title: string; language: string; lines: string[]; key: number } | null;
  dailyOverride?: DailyOverrideConfig | null;
  onSignIn: () => void;
  onPhraseMastered: (phraseId: string, xpEarned: number, completedSongId?: string) => void;
  onSaveSongLock: (payload: {
    songId: string;
    title: string;
    artist: string;
    language: string;
    youtubeId: string;
    isCustom: boolean;
    customLines: string[];
    masteredLineIds: string[];
    isCompleted: boolean;
  }) => Promise<void>;
  onSupportUnlocked?: () => void;
}

const CUSTOM_SONGS_STORAGE_KEY = 'sunbeam_custom_songs_v1';
const SONG_MASTERY_STATS_STORAGE_KEY = 'sunbeam_song_mastery_stats_v1';

interface SongMasteryStat {
  attempts: number;
  correctSubmits: number;
  hintsUsed: number;
  hintedPositions: string[];
}

const CUSTOM_LANGUAGE_OPTIONS: { label: string; langCode: string }[] = [
  { label: 'Spanish', langCode: 'es-MX' },
  { label: 'French', langCode: 'fr-FR' },
  { label: 'Italian', langCode: 'it-IT' },
  { label: 'Japanese', langCode: 'ja-JP' },
  { label: 'Lithuanian', langCode: 'lt-LT' },
  { label: 'Portuguese', langCode: 'pt-BR' },
  { label: 'Arabic', langCode: 'ar-EG' },
  { label: 'Icelandic', langCode: 'is-IS' },
  { label: 'Swahili', langCode: 'sw-KE' },
  { label: 'Hindi', langCode: 'hi-IN' },
  { label: 'Korean', langCode: 'ko-KR' },
  { label: 'English', langCode: 'en-AU' },
  { label: 'Greek', langCode: 'el-GR' },
];

interface StoredCustomSong {
  id: string;
  youtubeId: string;
  title: string;
  language: string;
  langCode: string;
  lines: string[];
  updatedAtMs: number;
}

export function LanguageSongGame({
  isSignedIn,
  languageXp,
  masteredPhraseIds,
  completedSongIds,
  savedSongs,
  requestedSongId,
  requestedCustomSong,
  dailyOverride,
  onSignIn,
  onPhraseMastered,
  onSaveSongLock,
  onSupportUnlocked,
}: LanguageSongGameProps) {
  const todayKey = useLocalDateKey((newKey) => {
    const nextIdx = getDailyRotatedIndex(newKey, LANGUAGE_SONGS.length, 'daily_song');
    setMode('library');
    setTrackIndex(nextIdx);
    setPhraseIndex(0);
    setTypedText('');
    setStatusMessage('idle');
  });
  const activeDailyOverride =
    dailyOverride && dailyOverride.dateKey === todayKey ? dailyOverride : null;
  const overrideSongIndex = activeDailyOverride?.songId
    ? LANGUAGE_SONGS.findIndex((s) => s.id === activeDailyOverride.songId)
    : -1;
  const dailyFreeIndex =
    overrideSongIndex >= 0
      ? overrideSongIndex
      : getDailyRotatedIndex(todayKey, LANGUAGE_SONGS.length, 'daily_song');
  const dailyFreeSong = LANGUAGE_SONGS[dailyFreeIndex] ?? LANGUAGE_SONGS[0];
  const prevFeaturedIdxRef = useRef<number>(dailyFreeIndex);

  const [dropSlot, setDropSlot] = useState(() => Math.floor(Date.now() / THREE_HOURS_MS));
  const [countdownText, setCountdownText] = useState(() => formatThreeHourCountdown());
  const [dailyCountdownText, setDailyCountdownText] = useState(() =>
    formatDailyRefreshCountdown(),
  );
  const threeHourSongIndex = dropSlot % LANGUAGE_SONGS.length;
  const threeHourSong = LANGUAGE_SONGS[threeHourSongIndex];

  const [showTeaRefreshPanel, setShowTeaRefreshPanel] = useState(false);
  const [savingSongLock, setSavingSongLock] = useState(false);
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const [copiedLyricsLink, setCopiedLyricsLink] = useState(false);

  const [mode, setMode] = useState<'library' | 'custom'>('library');
  const [trackIndex, setTrackIndex] = useState(() => dailyFreeIndex);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [slowMode, setSlowMode] = useState(false);
  const [maskLyrics, setMaskLyrics] = useState(false);
  const [showHints, setShowHints] = useState(true);
  const [revealedWordIndices, setRevealedWordIndices] = useState<number[]>([]);
  const [statusMessage, setStatusMessage] = useState<'idle' | 'correct' | 'close'>('idle');
  const [localMastered, setLocalMastered] = useState<string[]>([]);
  const [localCompletedSongs, setLocalCompletedSongs] = useState<string[]>([]);
  const [songStatsMap, setSongStatsMap] = useState<Record<string, SongMasteryStat>>(() =>
    safeReadStorageJson<Record<string, SongMasteryStat>>(SONG_MASTERY_STATS_STORAGE_KEY, {}, (raw) =>
      raw && typeof raw === 'object' ? (raw as Record<string, SongMasteryStat>) : {},
    ),
  );
  const [showMasteryModal, setShowMasteryModal] = useState(false);
  const [copiedMasteryText, setCopiedMasteryText] = useState(false);
  const [copiedMasteryImgState, setCopiedMasteryImgState] = useState<
    'idle' | 'copied' | 'unsupported'
  >('idle');
  const masteryCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const feedbackTimersRef = useRef<number[]>([]);

  const scheduleFeedbackTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      feedbackTimersRef.current = feedbackTimersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    feedbackTimersRef.current.push(id);
  };

  // Custom YouTube link mode with multi-song persistence & language selector
  const [customSongsList, setCustomSongsList] = useState<StoredCustomSong[]>(() =>
    safeReadStorageJson<StoredCustomSong[]>(CUSTOM_SONGS_STORAGE_KEY, [], (raw) =>
      Array.isArray(raw)
        ? raw.filter(
            (x): x is StoredCustomSong =>
              Boolean(x && typeof x.id === 'string' && typeof x.youtubeId === 'string' && Array.isArray(x.lines)),
          )
        : [],
    ),
  );
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [customVideoId, setCustomVideoId] = useState('1nA6f6vDxtg');
  const [customTitle, setCustomTitle] = useState('My Custom Song Practice');
  const [customLanguage, setCustomLanguage] = useState<string>('Spanish');
  const [customLyricsRaw, setCustomLyricsRaw] = useState(
    'Toco mi guitarra con el corazón\nCanto bajo el cielo de mi tierra\nLa música alegra toda la vida',
  );
  const [customError, setCustomError] = useState<string | null>(null);
  const customImportInputRef = useRef<HTMLInputElement | null>(null);

  // YouTube Player state
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const [ytReady, setYtReady] = useState(false);
  const [ytPlaying, setYtPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [embedErrorCode, setEmbedErrorCode] = useState<number | null>(null);
  const [embedFallbackVisible, setEmbedFallbackVisible] = useState(false);

  // Live 3-hour & daily refresh countdown tickers
  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdownText(formatThreeHourCountdown());
      setDailyCountdownText(formatDailyRefreshCountdown());
      const currentSlot = Math.floor(Date.now() / THREE_HOURS_MS);
      setDropSlot((prev) => (prev === currentSlot ? prev : currentSlot));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Sync active featured song when Admin Daily Override changes remotely (unless user is on a deep link)
  useEffect(() => {
    if (prevFeaturedIdxRef.current === dailyFreeIndex) return;
    prevFeaturedIdxRef.current = dailyFreeIndex;
    if (requestedSongId || requestedCustomSong) return;
    setMode('library');
    setTrackIndex(dailyFreeIndex);
    setPhraseIndex(0);
    setTypedText('');
    setRevealedWordIndices([]);
    setStatusMessage('idle');
  }, [dailyFreeIndex, requestedSongId, requestedCustomSong]);

  // Load requested saved song from My Space
  useEffect(() => {
    if (!requestedSongId) return;
    const curatedIdx = LANGUAGE_SONGS.findIndex((s) => s.id === requestedSongId);
    if (curatedIdx >= 0) {
      setMode('library');
      setTrackIndex(curatedIdx);
      setPhraseIndex(0);
      setTypedText('');
      setStatusMessage('idle');
      return;
    }
    const savedCustom = savedSongs.find((s) => s.songId === requestedSongId && s.isCustom);
    if (savedCustom) {
      setMode('custom');
      setCustomVideoId(savedCustom.youtubeId);
      setCustomTitle(savedCustom.title);
      if (savedCustom.language) setCustomLanguage(savedCustom.language);
      if (savedCustom.customLines.length > 0) {
        setCustomLyricsRaw(savedCustom.customLines.join('\n'));
      }
      setPhraseIndex(0);
      setTypedText('');
      setStatusMessage('idle');
    }
  }, [requestedSongId, savedSongs]);

  // Load requested country postcard song into custom lyric studio when no prebuilt track exists
  useEffect(() => {
    if (!requestedCustomSong) return;
    setMode('custom');
    setCustomTitle(requestedCustomSong.title);
    const matchedLang = CUSTOM_LANGUAGE_OPTIONS.find(
      (opt) => opt.label.toLowerCase() === requestedCustomSong.language.toLowerCase(),
    );
    setCustomLanguage(matchedLang ? matchedLang.label : 'English');
    if (requestedCustomSong.lines.length > 0) {
      setCustomLyricsRaw(requestedCustomSong.lines.join('\n'));
    }
    setPhraseIndex(0);
    setTypedText('');
    setRevealedWordIndices([]);
    setStatusMessage('idle');
  }, [requestedCustomSong]);

  const savedSongIdSet = useMemo(() => new Set(savedSongs.map((s) => s.songId)), [savedSongs]);

  const customLangCode =
    CUSTOM_LANGUAGE_OPTIONS.find((opt) => opt.label === customLanguage)?.langCode ?? 'es-MX';

  const customTrack: LanguageSongTrack = useMemo(() => {
    const lines = customLyricsRaw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 18);
    const safeLines = lines.length > 0 ? lines : ['Toco mi guitarra con el corazón'];
    const phrases: LanguageSongPhrase[] = safeLines.map((line, i) => ({
      id: `custom_${customVideoId}_${i}`,
      startSec: i * 10,
      endSec: (i + 1) * 10,
      target: line,
      translation: `${customLanguage} practice line #${i + 1}`,
      tip: `Practice listening at 0.75x speed (${customLanguage}) and use Replay (-5s) as needed.`,
    }));
    return {
      id: `custom_${customVideoId}`,
      title: customTitle.trim() || 'Custom YouTube Song',
      artist: 'Your YouTube Link',
      language: customLanguage,
      langCode: customLangCode,
      youtubeId: customVideoId,
      subtitle: `Custom ${customLanguage} practice from your YouTube link`,
      phrases,
    };
  }, [customLyricsRaw, customTitle, customVideoId, customLanguage, customLangCode]);

  const track = mode === 'library' ? LANGUAGE_SONGS[trackIndex] : customTrack;
  const safePhraseIdx = Math.min(phraseIndex, Math.max(0, track.phrases.length - 1));
  const phrase = track.phrases[safePhraseIdx];

  const savedMasteredForCurrent = useMemo(() => {
    const match = savedSongs.find((s) => s.songId === track.id);
    return match?.masteredLineIds ?? [];
  }, [savedSongs, track.id]);

  const allMastered = useMemo(
    () =>
      Array.from(
        new Set([...masteredPhraseIds, ...localMastered, ...savedMasteredForCurrent]),
      ),
    [masteredPhraseIds, localMastered, savedMasteredForCurrent],
  );
  const allCompletedSongs = useMemo(
    () => Array.from(new Set([...completedSongIds, ...localCompletedSongs])),
    [completedSongIds, localCompletedSongs],
  );
  const totalPhrasesCount = LANGUAGE_SONGS.reduce((sum, t) => sum + t.phrases.length, 0);
  const currentTrackSavedDoc = savedSongs.find((s) => s.songId === track.id);

  // Initialize / update YouTube IFrame API player
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    setEmbedErrorCode(null);
    setEmbedFallbackVisible(false);

    const mountPlayer = () => {
      if (cancelled || !playerContainerRef.current || !window.YT?.Player) return;
      if (playerRef.current) {
        try {
          playerRef.current.loadVideoById(track.youtubeId, 0);
          playerRef.current.setPlaybackRate(slowMode ? 0.75 : 1);
        } catch {
          setEmbedFallbackVisible(true);
        }
        return;
      }

      playerRef.current = new window.YT.Player(playerContainerRef.current, {
        videoId: track.youtubeId,
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            setYtReady(true);
            setEmbedErrorCode(null);
            setEmbedFallbackVisible(false);
            try {
              playerRef.current?.setPlaybackRate(slowMode ? 0.75 : 1);
            } catch {
              // ignore
            }
          },
          onStateChange: (e: { data: number }) => {
            if (cancelled) return;
            setYtPlaying(e.data === 1);
          },
          onError: (e: { data: number }) => {
            if (cancelled) return;
            setYtPlaying(false);
            setEmbedErrorCode(typeof e?.data === 'number' ? e.data : 150);
            setEmbedFallbackVisible(true);
          },
        },
      });
    };

    if (window.YT?.Player) {
      mountPlayer();
    } else {
      const existingScript = document.getElementById('youtube-iframe-api');
      if (!existingScript) {
        const tag = document.createElement('script');
        tag.id = 'youtube-iframe-api';
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
      }
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        mountPlayer();
      };
    }

    return () => {
      cancelled = true;
    };
  }, [track.youtubeId]);

  useEffect(() => {
    if (!ytReady || !playerRef.current) return;
    try {
      playerRef.current.setPlaybackRate(slowMode ? 0.75 : 1);
    } catch {
      // ignore
    }
  }, [slowMode, ytReady]);

  useEffect(() => {
    if (!ytPlaying || !ytReady) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const t = playerRef.current?.getCurrentTime() ?? 0;
        setCurrentSec(t);
      } catch {
        // ignore
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [ytPlaying, ytReady]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      try {
        playerRef.current?.destroy();
        playerRef.current = null;
      } catch {
        // ignore
      }
    };
  }, []);

  const karaokeIndex = useMemo(() => {
    return track.phrases.findIndex((p) => currentSec >= p.startSec && currentSec < p.endSec);
  }, [currentSec, track.phrases]);

  const handleTrackSwitch = (idx: number) => {
    setMode('library');
    setTrackIndex(idx);
    setPhraseIndex(0);
    setTypedText('');
    setRevealedWordIndices([]);
    setStatusMessage('idle');
    setCurrentSec(0);
  };

  const handleDealThreeRandomSongs = () => {
    const pool = LANGUAGE_SONGS.filter((s) => s.id !== track.id);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, 3);
    if (picked.length > 0) {
      const targetIdx = LANGUAGE_SONGS.findIndex((s) => s.id === picked[0].id);
      if (targetIdx >= 0) {
        setMode('library');
        setTrackIndex(targetIdx);
        setPhraseIndex(0);
        setTypedText('');
        setStatusMessage('idle');
      }
    }
    setShowTeaRefreshPanel(false);
    setLockMessage(
      `Picked 3 fresh songs to sing (${picked.map((p) => p.title).join(', ')})!`,
    );
    onSupportUnlocked?.();
    scheduleFeedbackTimer(() => setLockMessage(null), 5000);
  };

  const handleCopyLyricsDeepLink = async () => {
    const deepUrl = buildSunbeamShareUrl('/?tab=playground&tool=lyrics');
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(deepUrl);
      }
    } catch {
      // Clipboard optional in preview iframe
    }
    setCopiedLyricsLink(true);
    scheduleFeedbackTimer(() => setCopiedLyricsLink(false), 2600);
  };

  const handleSaveForever = async (explicitMastered?: string[]) => {
    if (savingSongLock) return;
    setSavingSongLock(true);
    try {
      const mergedLines = track.phrases
        .map((p) => p.id)
        .filter((id) => (explicitMastered ?? allMastered).includes(id));
      const isDone = track.phrases.every((p) => mergedLines.includes(p.id));
      await onSaveSongLock({
        songId: track.id,
        title: track.title,
        artist: track.artist,
        language: track.language,
        youtubeId: track.youtubeId,
        isCustom: mode === 'custom',
        customLines: mode === 'custom' ? track.phrases.map((p) => p.target) : [],
        masteredLineIds: mergedLines,
        isCompleted: isDone,
      });
      setLockMessage(
        isSignedIn
          ? `“${track.title}” & your lyric progress are permanently locked in My Space!`
          : `“${track.title}” saved locally in My Space! Sign in to sync permanently across devices.`,
      );
      scheduleFeedbackTimer(() => setLockMessage(null), 4000);
    } finally {
      setSavingSongLock(false);
    }
  };

  const persistCustomSongLocally = (
    videoId: string,
    title: string,
    language: string,
    lines: string[],
  ) => {
    const langCode =
      CUSTOM_LANGUAGE_OPTIONS.find((opt) => opt.label === language)?.langCode ?? 'es-MX';
    const entry: StoredCustomSong = {
      id: `custom_${videoId}`,
      youtubeId: videoId,
      title: title.trim() || 'Custom YouTube Song',
      language,
      langCode,
      lines,
      updatedAtMs: Date.now(),
    };
    const nextList = [entry, ...customSongsList.filter((s) => s.id !== entry.id)].slice(0, 12);
    setCustomSongsList(nextList);
    safeWriteStorageJson(CUSTOM_SONGS_STORAGE_KEY, nextList);
    return entry;
  };

  const handleLoadCustomYoutube = (e: FormEvent) => {
    e.preventDefault();
    const id = customUrlInput.trim() ? extractYoutubeVideoId(customUrlInput) : customVideoId;
    if (!id) {
      setCustomError(
        'Please paste a valid YouTube link (e.g., https://www.youtube.com/watch?v=...).',
      );
      return;
    }
    setCustomError(null);
    setCustomVideoId(id);
    const lines = customLyricsRaw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 18);
    persistCustomSongLocally(id, customTitle, customLanguage, lines);
    if (isSignedIn) {
      void onSaveSongLock({
        songId: `custom_${id}`,
        title: customTitle.trim() || 'Custom YouTube Song',
        artist: 'Your YouTube Link',
        language: customLanguage,
        youtubeId: id,
        isCustom: true,
        customLines: lines,
        masteredLineIds: [],
        isCompleted: false,
      });
    }
    setPhraseIndex(0);
    setTypedText('');
    setRevealedWordIndices([]);
    setStatusMessage('idle');
    setCurrentSec(0);
  };

  const handleExportCustomLyricPack = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      songs:
        customSongsList.length > 0
          ? customSongsList
          : [
              {
                id: `custom_${customVideoId}`,
                youtubeId: customVideoId,
                title: customTitle,
                language: customLanguage,
                langCode: customLangCode,
                lines: customLyricsRaw
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean),
                updatedAtMs: Date.now(),
              },
            ],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sunbeam-custom-lyrics-pack.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleImportCustomLyricPack = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { songs?: unknown };
      if (!parsed || !Array.isArray(parsed.songs)) {
        setCustomError('Invalid lyric pack JSON file.');
        return;
      }
      const imported: StoredCustomSong[] = [];
      for (const item of parsed.songs.slice(0, 12)) {
        if (!item || typeof item !== 'object') continue;
        const row = item as Record<string, unknown>;
        const ytId = typeof row.youtubeId === 'string' ? extractYoutubeVideoId(row.youtubeId) : null;
        if (!ytId) continue;
        const lines = Array.isArray(row.lines)
          ? row.lines.filter((l): l is string => typeof l === 'string' && l.trim().length > 0).slice(0, 18)
          : [];
        if (lines.length === 0) continue;
        const lang = typeof row.language === 'string' ? row.language : 'Spanish';
        const code =
          CUSTOM_LANGUAGE_OPTIONS.find((o) => o.label === lang)?.langCode ?? 'es-MX';
        imported.push({
          id: `custom_${ytId}`,
          youtubeId: ytId,
          title: typeof row.title === 'string' ? row.title.slice(0, 60) : 'Imported Song',
          language: lang,
          langCode: code,
          lines,
          updatedAtMs: Date.now(),
        });
      }
      if (imported.length === 0) {
        setCustomError('No valid YouTube lyric tracks found in JSON.');
        return;
      }
      const merged = [...imported];
      for (const existing of customSongsList) {
        if (!merged.some((m) => m.id === existing.id)) merged.push(existing);
      }
      const capped = merged.slice(0, 12);
      setCustomSongsList(capped);
      safeWriteStorageJson(CUSTOM_SONGS_STORAGE_KEY, capped);
      const first = imported[0];
      setCustomVideoId(first.youtubeId);
      setCustomTitle(first.title);
      setCustomLanguage(first.language);
      setCustomLyricsRaw(first.lines.join('\n'));
      setCustomError(null);
      setLockMessage(`Imported ${imported.length} custom lyric track(s)!`);
      scheduleFeedbackTimer(() => setLockMessage(null), 4000);
    } catch {
      setCustomError('Could not parse JSON lyric pack.');
    }
  };

  const handleTogglePlayPause = () => {
    if (!playerRef.current || !ytReady) return;
    try {
      if (ytPlaying) {
        playerRef.current.pauseVideo();
      } else {
        playerRef.current.playVideo();
      }
    } catch {
      // ignore
    }
  };

  const handleSeekToLine = (sec: number, idx?: number) => {
    if (typeof idx === 'number') {
      setPhraseIndex(idx);
      setTypedText('');
      setRevealedWordIndices([]);
      setStatusMessage('idle');
    }
    if (!playerRef.current || !ytReady) return;
    try {
      playerRef.current.seekTo(sec, true);
      playerRef.current.playVideo();
      setCurrentSec(sec);
    } catch {
      // ignore
    }
  };

  const handleRewind5s = () => {
    if (!playerRef.current || !ytReady) return;
    try {
      const now = playerRef.current.getCurrentTime();
      const targetSec = Math.max(0, now - 5);
      playerRef.current.seekTo(targetSec, true);
      playerRef.current.playVideo();
      setCurrentSec(targetSec);
    } catch {
      // ignore
    }
  };

  const speakCurrentPhrase = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(phrase.target);
    utter.lang = track.langCode;
    utter.rate = slowMode ? 0.72 : 0.94;
    window.speechSynthesis.speak(utter);
  }, [phrase.target, slowMode, track.langCode]);

  const updateTrackStat = useCallback(
    (trackId: string, updater: (prev: SongMasteryStat) => SongMasteryStat) => {
      setSongStatsMap((prevMap) => {
        const current = prevMap[trackId] ?? {
          attempts: 0,
          correctSubmits: 0,
          hintsUsed: 0,
          hintedPositions: [],
        };
        const nextMap = { ...prevMap, [trackId]: updater(current) };
        safeWriteStorageJson(SONG_MASTERY_STATS_STORAGE_KEY, nextMap);
        return nextMap;
      });
    },
    [],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const expected = normalizeForMatch(phrase.target);
    const actual = normalizeForMatch(typedText);
    if (!actual) return;

    const isMatch = actual === expected;
    updateTrackStat(track.id, (prev) => ({
      ...prev,
      attempts: prev.attempts + 1,
      correctSubmits: prev.correctSubmits + (isMatch ? 1 : 0),
    }));

    if (isMatch) {
      setStatusMessage('correct');
      const nextMastered = Array.from(new Set([...allMastered, phrase.id]));
      const trackComplete = track.phrases.every((p) => nextMastered.includes(p.id));
      const completedId = trackComplete ? track.id : undefined;

      if (!allMastered.includes(phrase.id)) {
        setLocalMastered((prev) => [...prev, phrase.id]);
        if (completedId) {
          setLocalCompletedSongs((prev) => Array.from(new Set([...prev, completedId])));
          playSfx('chime');
        }
        recordActivityHeatmapAction('song');
        onPhraseMastered(phrase.id, completedId ? 50 : 25, completedId);
      } else if (completedId && !allCompletedSongs.includes(completedId)) {
        setLocalCompletedSongs((prev) => Array.from(new Set([...prev, completedId])));
        playSfx('chime');
        recordActivityHeatmapAction('song');
        onPhraseMastered(phrase.id, 25, completedId);
      }

      // Auto-sync saved song progress lock when signed in or already bookmarked
      if (isSignedIn || currentTrackSavedDoc) {
        void onSaveSongLock({
          songId: track.id,
          title: track.title,
          artist: track.artist,
          language: track.language,
          youtubeId: track.youtubeId,
          isCustom: mode === 'custom',
          customLines: mode === 'custom' ? track.phrases.map((p) => p.target) : [],
          masteredLineIds: nextMastered.filter((id) =>
            track.phrases.some((p) => p.id === id),
          ),
          isCompleted: trackComplete,
        });
      }
    } else {
      setStatusMessage('close');
    }
  };

  const handleNextPhrase = () => {
    setTypedText('');
    setRevealedWordIndices([]);
    setStatusMessage('idle');
    setPhraseIndex((prev) => (prev < track.phrases.length - 1 ? prev + 1 : 0));
  };

  const toggleRevealWord = (wordIdx: number) => {
    const currentlyHidden = maskLyrics && !revealedWordIndices.includes(wordIdx);
    if (currentlyHidden) {
      const posKey = `${phrase.id}:${wordIdx}`;
      updateTrackStat(track.id, (prev) => {
        if (prev.hintedPositions.includes(posKey)) return prev;
        return {
          ...prev,
          hintsUsed: prev.hintsUsed + 1,
          hintedPositions: [...prev.hintedPositions, posKey],
        };
      });
    }
    setRevealedWordIndices((prev) =>
      prev.includes(wordIdx) ? prev.filter((i) => i !== wordIdx) : [...prev, wordIdx],
    );
  };

  const targetWords = phrase.target.split(' ');
  const typedWords = normalizeForMatch(typedText).split(' ').filter(Boolean);
  const isTrackCompleted = track.phrases.every((p) => allMastered.includes(p.id));
  const currentStats = songStatsMap[track.id] ?? {
    attempts: 0,
    correctSubmits: 0,
    hintsUsed: 0,
    hintedPositions: [],
  };
  const decodedLinesCount = track.phrases.filter((p) => allMastered.includes(p.id)).length;
  const accuracyPct =
    currentStats.attempts > 0
      ? Math.min(100, Math.max(0, Math.round((currentStats.correctSubmits / currentStats.attempts) * 100)))
      : 100;
  const hintsUsedCount = currentStats.hintsUsed;

  const masteryShareUrl = buildSunbeamShareUrl('/?tab=playground&tool=lyrics');
  const masteryShareText = `Decoded all ${track.phrases.length} lines of "${track.title}" (${track.language}) at ${accuracyPct}% accuracy (${hintsUsedCount} ${hintsUsedCount === 1 ? 'hint' : 'hints'}) on Sunbeam 🎵✨ #studytwt #vibecheck ${masteryShareUrl}`;
  const masteryTweetHref = buildTwitterIntentUrl(masteryShareText);

  const featuredPhrase = track.phrases[track.phrases.length - 1] ?? phrase;

  useEffect(() => {
    if (!showMasteryModal || !masteryCanvasRef.current) {
      revokeAllTrackedBlobUrls();
      return undefined;
    }
    const canvas = masteryCanvasRef.current;
    setCopiedMasteryImgState('idle');
    renderLyricMasteryCardCanvas(canvas, {
      songTitle: track.title,
      artist: track.artist,
      language: track.language,
      isCustom: mode === 'custom',
      linesDecoded: decodedLinesCount,
      totalLines: track.phrases.length,
      accuracyPct,
      hintsUsed: hintsUsedCount,
      featuredLine: featuredPhrase.target,
      featuredTranslation: mode === 'library' ? featuredPhrase.translation : undefined,
      dateLabel: todayKey,
    });
    return () => {
      releaseCanvasMemory(canvas);
      revokeAllTrackedBlobUrls();
    };
  }, [
    showMasteryModal,
    track.title,
    track.artist,
    track.language,
    track.phrases.length,
    mode,
    decodedLinesCount,
    accuracyPct,
    hintsUsedCount,
    featuredPhrase.target,
    featuredPhrase.translation,
    todayKey,
  ]);

  useEffect(() => {
    return () => {
      feedbackTimersRef.current.forEach((id) => window.clearTimeout(id));
      feedbackTimersRef.current = [];
      revokeAllTrackedBlobUrls();
    };
  }, []);

  const handleDownloadMasteryPng = async () => {
    const offscreen = masteryCanvasRef.current ? null : document.createElement('canvas');
    const canvas = masteryCanvasRef.current ?? offscreen;
    if (!canvas) return;
    try {
      renderLyricMasteryCardCanvas(canvas, {
        songTitle: track.title,
        artist: track.artist,
        language: track.language,
        isCustom: mode === 'custom',
        linesDecoded: decodedLinesCount,
        totalLines: track.phrases.length,
        accuracyPct,
        hintsUsed: hintsUsedCount,
        featuredLine: featuredPhrase.target,
        featuredTranslation: mode === 'library' ? featuredPhrase.translation : undefined,
        dateLabel: todayKey,
      });
      const ok = await downloadCanvasAsPng(canvas, `sunbeam-lyric-mastery-${track.id}.png`);
      if (ok) playSfx('chime');
    } finally {
      if (offscreen) releaseCanvasMemory(offscreen);
    }
  };

  const handleCopyMasteryImage = async () => {
    if (!masteryCanvasRef.current) return;
    const res = await copyCanvasPngToClipboard(masteryCanvasRef.current);
    setCopiedMasteryImgState(res);
    if (res === 'copied') playSfx('chime');
    scheduleFeedbackTimer(() => setCopiedMasteryImgState('idle'), 3200);
  };

  const handleCopyMasteryText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(masteryShareText);
      }
      setCopiedMasteryText(true);
      playSfx('chime');
      scheduleFeedbackTimer(() => setCopiedMasteryText(false), 2400);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="animate-gentle-appear space-y-5">
      {/* 3-Hour Rotating Drop / Public Daily Free Loop Banner */}
      <div className="rounded-2xl bg-[#F4EFE6]/90 border border-[#DFD5C6] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] border border-[#C6D8C8] text-[11px] font-semibold text-[#3A543D]">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>{formatFreshTodayBadge(todayKey)}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3A543D] tabular-nums">
              <Clock className="w-3 h-3 text-[#AC5338]" aria-hidden="true" />
              <span>Next Daily Refresh in {dailyCountdownText}</span>
            </span>
            {overrideSongIndex >= 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBF2DC] border border-[#E5D39E] text-[11px] font-semibold text-[#7A5410]">
                <Sparkles className="w-3 h-3 text-[#AC5338]" aria-hidden="true" />
                <span>Featured Today</span>
              </span>
            )}
          </div>
          {isSignedIn ? (
            <>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#3A543D] mb-1">
                <Sparkles className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                <span>3-Hour Mystery Track &amp; Lyric Drop · Next drop in </span>
                <span className="font-mono tabular-nums text-[#AC5338]">{countdownText}</span>
              </div>
              <p className="text-sm font-medium text-[#2D2622]">
                Daily Song:{' '}
                <button
                  type="button"
                  onClick={() => handleTrackSwitch(dailyFreeIndex)}
                  className="text-[#AC5338] font-semibold hover:underline cursor-pointer"
                >
                  {dailyFreeSong.title} ({dailyFreeSong.language})
                </button>{' '}
                · Featured Drop:{' '}
                <button
                  type="button"
                  onClick={() => handleTrackSwitch(threeHourSongIndex)}
                  className="text-[#3A543D] font-semibold hover:underline cursor-pointer"
                >
                  {threeHourSong.title}
                </button>
              </p>
            </>
          ) : (
            <>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#3A543D] mb-1">
                <Clock className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                <span>Daily Featured Sing &amp; Learn · All {LANGUAGE_SONGS.length} Songs Open Free</span>
              </div>
              <p className="text-sm text-[#2D2622]">
                Today’s daily highlight is{' '}
                <button
                  type="button"
                  onClick={() => handleTrackSwitch(dailyFreeIndex)}
                  className="font-semibold text-[#AC5338] hover:underline cursor-pointer"
                >
                  {dailyFreeSong.title} ({dailyFreeSong.language})
                </button>
                .{' '}
                <button
                  type="button"
                  onClick={onSignIn}
                  className="font-semibold text-[#3A543D] hover:underline cursor-pointer"
                >
                  Sign in with Google
                </button>{' '}
                anytime to sync lyric progress across devices.
              </p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyLyricsDeepLink()}
            title="Copy direct link to Sing & Learn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            {copiedLyricsLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                <span className="text-[#3A543D]">Link Copied</span>
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowTeaRefreshPanel((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Randomize 3 Songs</span>
          </button>

          <button
            type="button"
            disabled={savingSongLock}
            onClick={() => void handleSaveForever()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              currentTrackSavedDoc
                ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                : 'bg-[#FFFDF9] border-[#C6D8C8] hover:bg-[#E3ECE4] text-[#3A543D]'
            }`}
          >
            <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {currentTrackSavedDoc ? 'Locked in My Space ✓' : 'Save Song & Progress Forever'}
            </span>
          </button>
        </div>
      </div>

      {/* Instant Supporter Refresh Drawer */}
      {showTeaRefreshPanel && (
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#D9A797] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-gentle-appear">
          <div className="max-w-xl">
            <p className="text-xs font-semibold text-[#AC5338] mb-1">
              Honor-System Supporter Perk · Keep Sunbeam Ad-Free
            </p>
            <p className="text-sm text-[#2D2622] leading-relaxed">
              Tips go through Buy Me a Coffee or PayPal externally and are self-confirmed (not
              auto-verified). Deal 3 fresh curated tracks anytime below or support Sunbeam with a tea!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDealThreeRandomSongs}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Deal 3 Songs Free</span>
            </button>
            <a
              href={SUPPORT_CONFIG.buyMeACoffeeUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleDealThreeRandomSongs}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Buy Me a Tea &amp; Deal 3</span>
            </a>
            <a
              href={`${SUPPORT_CONFIG.paypalUrl}/2`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleDealThreeRandomSongs}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>PayPal $2 &amp; Deal 3</span>
            </a>
          </div>
        </div>
      )}

      {lockMessage && (
        <p
          className="rounded-xl bg-[#E3ECE4] border border-[#7D9B82] px-4 py-2.5 text-xs font-medium text-[#3A543D]"
          aria-live="polite"
        >
          {lockMessage}
        </p>
      )}

      {/* Mode & Language Song Picker */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-[#F2ECE1] max-w-full">
          <button
            type="button"
            onClick={() => handleTrackSwitch(dailyFreeIndex)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'library' && trackIndex === dailyFreeIndex
                ? 'bg-[#FFFDF9] text-[#AC5338] shadow-xs'
                : 'text-[#3A543D] hover:bg-[#FFFDF9]/70'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Today’s Pick</span>
          </button>

          <select
            aria-label="Choose language song from library"
            value={mode === 'library' ? trackIndex : -1}
            onChange={(e) => {
              const idx = Number(e.target.value);
              if (idx >= 0) handleTrackSwitch(idx);
            }}
            className={`max-w-[260px] sm:max-w-[320px] rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
              mode === 'library'
                ? 'border-[#DFD5C6] bg-[#FFFDF9] text-[#2D2622]'
                : 'border-transparent bg-[#FAF7F2] text-[#6B5E55]'
            }`}
          >
            {mode === 'custom' && <option value={-1}>Choose from {LANGUAGE_SONGS.length} library songs...</option>}
            {LANGUAGE_SONGS.map((t, idx) => {
              const done = allCompletedSongs.includes(t.id);
              const isSavedForever = savedSongIdSet.has(t.id);
              const suffix = done ? ' ✓' : isSavedForever ? ' ★' : '';
              return (
                <option key={t.id} value={idx}>
                  {idx === dailyFreeIndex ? '☀ ' : ''}
                  {t.language}: {t.title.split('(')[0].trim()} ({t.artist}){suffix}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={() =>
              handleTrackSwitch((trackIndex + 1) % LANGUAGE_SONGS.length)
            }
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#FAF7F2] text-[#2D2622] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Next Song</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('custom');
              setPhraseIndex(0);
              setTypedText('');
              setStatusMessage('idle');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'custom'
                ? 'bg-[#FFFDF9] text-[#AC5338] shadow-xs'
                : 'text-[#6B5E55] hover:text-[#2D2622]'
            }`}
          >
            <Link2 className="w-3 h-3" aria-hidden="true" />
            <span>Paste YouTube Link</span>
          </button>
        </div>

        <div className="text-xs text-[#6B5E55] tabular-nums">
          <span>
            {allMastered.length} of {totalPhrasesCount} library lines
          </span>
          <span aria-hidden="true"> · </span>
          <span>{savedSongs.length} locked forever</span>
          <span aria-hidden="true"> · </span>
          <strong className="text-[#3A543D]">{languageXp} XP</strong>
        </div>
      </div>

      {/* Paste Any YouTube Link Panel */}
      {mode === 'custom' && (
        <form
          onSubmit={handleLoadCustomYoutube}
          className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#3A543D]">
              Paste any YouTube song URL, choose language &amp; save multiple practice songs
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCustomLyricPack}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E4DACE] bg-[#FFFDF9] text-[11px] font-medium text-[#2D2622] cursor-pointer"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>Export JSON</span>
              </button>
              <button
                type="button"
                onClick={() => customImportInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E4DACE] bg-[#FFFDF9] text-[11px] font-medium text-[#2D2622] cursor-pointer"
              >
                <Upload className="w-3 h-3" aria-hidden="true" />
                <span>Import JSON</span>
              </button>
              <input
                ref={customImportInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(ev) => void handleImportCustomLyricPack(ev)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={customUrlInput}
              onChange={(e) => {
                setCustomUrlInput(e.target.value);
                if (customError) setCustomError(null);
              }}
              placeholder="https://www.youtube.com/watch?v=..."
              aria-label="YouTube video link"
              className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] px-3.5 py-2.5 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
            />
            <input
              type="text"
              maxLength={60}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Song title (optional)"
              aria-label="Custom song title"
              className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] px-3.5 py-2.5 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
            />
            <select
              value={customLanguage}
              onChange={(e) => setCustomLanguage(e.target.value)}
              aria-label="Target language for pronunciation"
              className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] px-3.5 py-2.5 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
            >
              {CUSTOM_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.label}>
                  {opt.label} Voice ({opt.langCode})
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={3}
            value={customLyricsRaw}
            onChange={(e) => setCustomLyricsRaw(e.target.value)}
            placeholder="Paste lyric lines here, one phrase per line..."
            aria-label="Custom song lyrics"
            className="w-full rounded-xl border border-[#E4DACE] bg-[#FFFDF9] px-3.5 py-2.5 text-xs sm:text-sm text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
          />

          {customSongsList.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#6B5E55]">Saved Custom Songs:</span>
              {customSongsList.map((saved) => (
                <button
                  key={saved.id}
                  type="button"
                  onClick={() => {
                    setCustomVideoId(saved.youtubeId);
                    setCustomTitle(saved.title);
                    setCustomLanguage(saved.language);
                    setCustomLyricsRaw(saved.lines.join('\n'));
                    setPhraseIndex(0);
                    setTypedText('');
                    setStatusMessage('idle');
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                    customVideoId === saved.youtubeId
                      ? 'bg-[#E3ECE4] border-[#3A543D] text-[#3A543D]'
                      : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  {saved.title} ({saved.language})
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {customError ? (
              <p className="text-xs text-[#AC5338] font-medium">{customError}</p>
            ) : (
              <p className="text-xs text-[#6B5E55]">
                Loaded video ID: <span className="font-mono">{customVideoId}</span> · {customLanguage}
              </p>
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              Load &amp; Save Custom Song
            </button>
          </div>
        </form>
      )}

      {/* YouTube Player + Line-by-Line Karaoke Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6">
        {/* Left: Real YouTube IFrame Player + Learner Controls */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-xs text-[#6B5E55]">
                  {track.artist} · {track.language}
                </p>
                <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                  {track.title}
                </h3>
              </div>
              {isTrackCompleted && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3A543D] whitespace-nowrap shrink-0">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Saved to My Space</span>
                </span>
              )}
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#232B24] border border-[#E4DACE] mb-4">
              <div ref={playerContainerRef} className="w-full h-full" />

              {embedFallbackVisible && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#2D2622]/94 p-5 text-center text-[#FFFDF9]">
                  <div className="w-10 h-10 rounded-full bg-[#AC5338]/25 border border-[#D9A797] flex items-center justify-center text-[#FCE5B4]">
                    <AlertCircle className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <p className="text-sm font-semibold">
                      Video embed unavailable{embedErrorCode ? ` (YouTube #${embedErrorCode})` : ''}
                    </p>
                    <p className="text-xs text-[#DFD5C6] leading-relaxed">
                      You can swap to another song, open this track directly on YouTube, or keep
                      practicing offline with voiced lines below.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleTrackSwitch((trackIndex + 1) % LANGUAGE_SONGS.length)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#496A4D] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Swap Track</span>
                    </button>
                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${track.title} ${track.artist}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open on YouTube</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        speakCurrentPhrase();
                        setEmbedFallbackVisible(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFD5C6]/40 bg-[#FFFDF9]/10 hover:bg-[#FFFDF9]/20 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Practice Offline</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlayPause}
              disabled={!ytReady}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              {ytPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Play song</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRewind5s}
              disabled={!ytReady}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] disabled:opacity-50 text-[#2D2622] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Replay (-5s)</span>
            </button>

            <button
              type="button"
              onClick={() => setSlowMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                slowMode
                  ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                  : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55]'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{slowMode ? '0.75x Slow: On' : '0.75x Slow Mode'}</span>
            </button>

            <button
              type="button"
              onClick={speakCurrentPhrase}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#6B5E55] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Speak line</span>
            </button>

            <button
              type="button"
              onClick={() => setEmbedFallbackVisible((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#6B5E55] text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0 ml-auto"
              title="Open fallback options if video refuses to embed"
            >
              <AlertCircle className="w-3 h-3" aria-hidden="true" />
              <span>{embedFallbackVisible ? 'Show Video' : 'Video Stuck?'}</span>
            </button>
          </div>
        </div>

        {/* Right: Line-by-Line Karaoke Highlighting & Practice Box */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold text-[#3A543D]">
                Karaoke Line Sync (click any line to jump)
              </p>
              <span className="text-xs text-[#6B5E55] tabular-nums">{Math.floor(currentSec)}s</span>
            </div>

            <div className="space-y-2 mb-5 max-h-[190px] overflow-y-auto pr-1">
              {track.phrases.map((line, idx) => {
                const isSelected = idx === safePhraseIdx;
                const isPlayingNow = idx === karaokeIndex;
                const isDone = allMastered.includes(line.id);

                return (
                  <button
                    key={line.id}
                    type="button"
                    onClick={() => handleSeekToLine(line.startSec, idx)}
                    className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isPlayingNow
                        ? 'bg-[#E3ECE4] border-[#3A543D] text-[#2D2622]'
                        : isSelected
                          ? 'bg-[#FFFDF9] border-[#AC5338] text-[#2D2622]'
                          : 'bg-[#FFFDF9]/70 border-[#EAE2D7] text-[#6B5E55] hover:bg-[#FFFDF9]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs tabular-nums text-[#6B5E55] mb-0.5">
                        Line {idx + 1} · {line.startSec}s
                        {isPlayingNow ? ' · Playing now' : ''}
                      </p>
                      <p className="text-sm font-medium truncate">
                        {maskLyrics && isSelected ? '•••• •••• ••••' : line.target}
                      </p>
                    </div>
                    {isDone && (
                      <Check className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Phrase Word Chips with Click-to-Reveal Hint */}
            <div className="rounded-xl bg-[#FFFDF9] border border-[#EAE2D7] p-4 mb-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-[#3A543D]">
                  Meaning: “{phrase.translation}”
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowHints((prev) => !prev)}
                    className={`inline-flex items-center gap-1 text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                      showHints ? 'text-[#3A543D] font-semibold' : 'text-[#6B5E55]'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{showHints ? 'Hints: On' : 'Hints: Off'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMaskLyrics((prev) => !prev);
                      setRevealedWordIndices([]);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[#6B5E55] hover:text-[#2D2622] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {maskLyrics ? (
                      <>
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Show all words</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Quiz mode (click tricky words)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {phrase.displayOriginal && (
                <p className="text-sm text-[#6B5E55] mb-2">{phrase.displayOriginal}</p>
              )}

              <div className="flex flex-wrap gap-2 mt-2">
                {targetWords.map((word, idx) => {
                  const matched = typedWords[idx] === normalizeForMatch(word);
                  const revealed = !maskLyrics || revealedWordIndices.includes(idx) || matched;

                  return (
                    <button
                      key={`${word}-${idx}`}
                      type="button"
                      onClick={() => toggleRevealWord(idx)}
                      title={revealed ? 'Word visible' : 'Click to reveal hint'}
                      className={`font-display text-base sm:text-lg px-2 py-0.5 rounded-lg border transition-colors cursor-pointer ${
                        matched
                          ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#3A543D]'
                          : revealed
                            ? 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                            : 'bg-[#F2ECE1] border-[#D9CBB8] text-[#6B5E55] hover:border-[#AC5338]'
                      }`}
                    >
                      {revealed
                        ? word
                        : showHints
                          ? `${word.charAt(0)}${'•'.repeat(Math.max(2, word.length - 1))}`
                          : '•'.repeat(Math.max(3, word.length))}
                    </button>
                  );
                })}
              </div>
              {showHints && (
                <p className="text-xs text-[#6B5E55] mt-2.5 bg-[#FAF7F2] rounded-lg px-2.5 py-1.5 border border-[#EDE5D9]">
                  <strong>Tip:</strong> {phrase.tip}
                </p>
              )}
              {maskLyrics && (
                <p className="text-xs text-[#6B5E55] mt-2">
                  Click any hidden word above to reveal it cleanly.
                </p>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={typedText}
              onChange={(e) => {
                setTypedText(e.target.value);
                if (statusMessage !== 'idle') setStatusMessage('idle');
              }}
              placeholder={`Type line ${safePhraseIdx + 1}...`}
              aria-label="Type the current lyric line"
              className="flex-1 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] px-4 py-2.5 text-sm text-[#2D2622] placeholder:text-[#9A8E84] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Check</span>
            </button>
          </form>

          {statusMessage === 'correct' && (
            <div className="animate-gentle-appear mt-4 rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#3A543D] mb-0.5">
                  Line mastered! +{isTrackCompleted ? 50 : 25} XP
                </p>
                <p className="text-xs text-[#2D2622]">{phrase.tip}</p>
              </div>
              <button
                type="button"
                onClick={handleNextPhrase}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3A543D] text-[#FFFDF9] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Next line</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {statusMessage === 'close' && (
            <p className="mt-2.5 text-xs text-[#AC5338]">
              Close! Use 0.75x Slow Mode, Replay (-5s), or click a hidden word for a hint.
            </p>
          )}
        </div>
      </div>

      {/* Lyric Mastery Score Card (Built-in & Custom YouTube Tracks) */}
      {isTrackCompleted && (
        <div className="animate-gentle-appear rounded-2xl bg-[#FFFDF9] border-2 border-[#7D9B82] p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D] mb-1">
                <Award className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                <span>
                  Lyric Mastery Card · {track.language} ·{' '}
                  {mode === 'custom' ? 'Custom YouTube Track' : 'Curated Track'}
                </span>
              </p>
              <h4 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] break-words">
                {track.title}
              </h4>
              <p className="text-xs text-[#6B5E55]">
                by {track.artist} · {getSunbeamHostLabel()}/?tab=playground&amp;tool=lyrics
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#EAE2D7] text-center">
            <div>
              <p className="text-[11px] font-medium text-[#6B5E55]">Accuracy</p>
              <p className="font-display text-xl sm:text-2xl font-semibold text-[#3A543D] tabular-nums">
                {accuracyPct}%
              </p>
            </div>
            <div className="border-x border-[#EAE2D7]">
              <p className="text-[11px] font-medium text-[#6B5E55]">Lines Decoded</p>
              <p className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] tabular-nums">
                {decodedLinesCount} / {track.phrases.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#6B5E55]">Hints Used</p>
              <p className="font-display text-xl sm:text-2xl font-semibold text-[#AC5338] tabular-nums">
                {hintsUsedCount}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCopiedMasteryImgState('idle');
                setCopiedMasteryText(false);
                setShowMasteryModal(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2F4632] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mastery Card PNG</span>
            </button>

            <a
              href={masteryTweetHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Post to X</span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyMasteryText()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedMasteryText ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                  <span>Copied Share Text!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#6B5E55]" aria-hidden="true" />
                  <span>Share Text</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Song Completion Callout */}
      <div className="rounded-xl bg-[#F2ECE1]/80 border border-[#E4DACE] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B5E55]">
        <span className="inline-flex items-center gap-2">
          <Music className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
          <span>
            Click Save Song &amp; Progress Forever (or master a line while signed in) to lock it permanently in My Space.
          </span>
        </span>
        <button
          type="button"
          onClick={() => handleSeekToLine(phrase.startSec)}
          className="text-[#3A543D] font-semibold hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
        >
          Jump to current line ({phrase.startSec}s)
        </button>
      </div>

      {/* Lyric Mastery PNG Preview Modal */}
      {showMasteryModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2D2622]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lyric-mastery-modal-title"
          onClick={() => setShowMasteryModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FFFDF9] border border-[#DFD5C6] p-4 sm:p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4
                  id="lyric-mastery-modal-title"
                  className="font-display text-lg font-semibold text-[#2D2622] break-words"
                >
                  Lyric Mastery · {track.title}
                </h4>
                <p className="text-xs text-[#6B5E55]">
                  {track.language} · {accuracyPct}% accuracy · {hintsUsedCount} hints
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMasteryModal(false)}
                aria-label="Close Lyric Mastery Card preview"
                className="w-10 h-10 rounded-full border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] flex items-center justify-center text-[#2D2622] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#E4DACE] bg-[#FAF7F2] max-w-[310px] mx-auto">
              <canvas
                ref={masteryCanvasRef}
                className="w-full h-auto block"
                aria-label="Generated Sing and Learn Lyric Mastery Card PNG"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => void handleDownloadMasteryPng()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2F4632] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Download PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyMasteryImage()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
                  >
                    {copiedMasteryImgState === 'copied' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3A543D] shrink-0" aria-hidden="true" />
                        <span>Image Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#AC5338] shrink-0" aria-hidden="true" />
                        <span>Copy Image</span>
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={masteryTweetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleCopyMasteryImage()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold w-full sm:w-auto"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Image + Open X</span>
                </a>
              </div>

              {copiedMasteryImgState === 'copied' && (
                <p className="text-[11px] font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-3 py-2">
                  2x Retina PNG copied! Paste (Ctrl/Cmd + V) directly into your X post.
                </p>
              )}
              {copiedMasteryImgState === 'unsupported' && (
                <p className="text-[11px] font-medium text-[#7A5410] bg-[#FBF2DC] border border-[#E5D39E] rounded-xl px-3 py-2">
                  Image clipboard copy was blocked by this browser—tap Download PNG above to attach your card in X.
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleCopyMasteryText()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C5047] hover:text-[#2D2622] cursor-pointer py-1"
                >
                  {copiedMasteryText ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                      <span>Copied Text!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Caption Text Only</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
