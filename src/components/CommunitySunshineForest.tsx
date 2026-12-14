import { FormEvent, MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  Calendar,
  CloudRain,
  Coffee,
  Droplets,
  Eye,
  Flower2,
  Heart,
  Sparkles,
  Sun,
  Trees,
  X,
} from 'lucide-react';
import {
  ECOSYSTEM_ELEMENTS_CATALOG,
  EcosystemCatalogItem,
  EcosystemKind,
  FOREST_GOAL_TARGET,
  SEEDED_FOREST_PLANTINGS,
  SUPPORT_CONFIG,
  WorldCountryPostcard,
} from '../data/content';
import { db } from '../firebase';
import {
  EcosystemElement,
  ForestFloraKind,
  ForestPlanting,
  addEcosystemElement,
  getMonthKey,
  getRecentMonthKeys,
  pokeEcosystemGardener,
} from '../services/sunbeamStore';
import { triggerPastelConfetti } from '../utils/confetti';
import { emitJoyPulse } from '../utils/joyPulseBus';
import { containsInappropriateLanguage } from '../utils/moderation';
import { normalizeArray, safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';
import { GlobalJoyPulse } from './GlobalJoyPulse';
import { SupporterPreviewAmount, SupporterPreviewPromptCard } from './SupporterPreviewPromptCard';

interface MeadowWildflower {
  id: string;
  x: number;
  y: number;
  shade: 'chamomile' | 'lavender' | 'poppy' | 'buttercup';
}

interface CommunitySunshineForestProps {
  user?: User | null;
  totalPlanted: number;
  plantings: ForestPlanting[];
  canDedicate: boolean;
  defaultPlanterName: string;
  onDedicateFlora: (kind: ForestFloraKind, planterName: string, wish: string) => Promise<void>;
  onSupportUnlocked: () => void;
  onWaveSent?: (regionLabel: string) => void;
  onPracticeCountrySong?: (country: WorldCountryPostcard) => void;
}

const LOCAL_ECO_STORAGE_KEY = 'sunbeam_monthly_ecosystem_v1';

const INITIAL_WILDFLOWERS: MeadowWildflower[] = [
  { id: 'wf_1', x: 145, y: 312, shade: 'chamomile' },
  { id: 'wf_2', x: 268, y: 362, shade: 'lavender' },
  { id: 'wf_3', x: 412, y: 296, shade: 'buttercup' },
  { id: 'wf_4', x: 568, y: 345, shade: 'poppy' },
  { id: 'wf_5', x: 728, y: 278, shade: 'chamomile' },
  { id: 'wf_6', x: 898, y: 372, shade: 'lavender' },
  { id: 'wf_7', x: 1058, y: 318, shade: 'buttercup' },
  { id: 'wf_8', x: 1238, y: 352, shade: 'poppy' },
  { id: 'wf_9', x: 1442, y: 294, shade: 'chamomile' },
];

const SEEDED_PANORAMA_ELEMENTS: EcosystemElement[] = [
  {
    id: 'seed_eco_1',
    monthKey: 'seed',
    authorId: 'seed_clara',
    donorName: 'Clara · Kyoto',
    kind: 'tree',
    tier: 5,
    wish: 'May your week feel spacious and unhurried.',
    x: 210,
    y: 235,
    pokeCount: 14,
    featured: true,
    createdAtMs: 1,
  },
  {
    id: 'seed_eco_2',
    monthKey: 'seed',
    authorId: 'seed_kenji',
    donorName: 'Kenji · Osaka',
    kind: 'cloud',
    tier: 2,
    wish: 'Click me to sprinkle warm valley rain!',
    x: 420,
    y: 92,
    pokeCount: 22,
    createdAtMs: 2,
  },
  {
    id: 'seed_eco_3',
    monthKey: 'seed',
    authorId: 'seed_mateo',
    donorName: 'Mateo · Madrid',
    kind: 'stream',
    tier: 5,
    wish: 'Sending steady river calm to every student here.',
    x: 785,
    y: 285,
    pokeCount: 19,
    featured: true,
    createdAtMs: 3,
  },
  {
    id: 'seed_eco_4',
    monthKey: 'seed',
    authorId: 'seed_linnea',
    donorName: 'Linnea · Oslo',
    kind: 'sunbeam',
    tier: 3,
    wish: 'Golden morning light on your tea cup today.',
    x: 1020,
    y: 165,
    pokeCount: 11,
    createdAtMs: 4,
  },
  {
    id: 'seed_eco_5',
    monthKey: 'seed',
    authorId: 'seed_sora',
    donorName: 'Sora · Seoul',
    kind: 'bush',
    tier: 3,
    wish: 'Small blossoms grow one patient day at a time.',
    x: 1190,
    y: 315,
    pokeCount: 9,
    createdAtMs: 5,
  },
  {
    id: 'seed_eco_6',
    monthKey: 'seed',
    authorId: 'seed_hana',
    donorName: 'Hana · Vilnius',
    kind: 'fireflies',
    tier: 2,
    wish: 'Little lanterns for anyone awake past midnight.',
    x: 1420,
    y: 265,
    pokeCount: 16,
    createdAtMs: 6,
  },
];

type EcosystemPreviewFocus = 'showcase' | 'tree' | 'stream' | 'fireflies' | 'sunbeam';

const ECOSYSTEM_PREVIEW_ITEMS: {
  id: EcosystemPreviewFocus;
  label: string;
  catalogKind: EcosystemKind;
}[] = [
  { id: 'showcase', label: 'All 4 Showcase', catalogKind: 'tree' },
  { id: 'tree', label: 'Giant Tree', catalogKind: 'tree' },
  { id: 'stream', label: 'Waterfall Stream', catalogKind: 'stream' },
  { id: 'fireflies', label: 'Fireflies', catalogKind: 'fireflies' },
  { id: 'sunbeam', label: 'Sunbeam Ray', catalogKind: 'sunbeam' },
];

function buildLocalPreviewElements(
  focus: EcosystemPreviewFocus,
  monthKey: string,
): EcosystemElement[] {
  const base: EcosystemElement[] = [
    {
      id: 'preview_tree',
      monthKey,
      authorId: 'preview',
      donorName: '5s Preview · Giant Tree',
      kind: 'tree',
      tier: 5,
      wish: 'Previewing how a Giant Cherry / Oak Tree anchors this valley.',
      x: 290,
      y: 256,
      pokeCount: 0,
      featured: true,
      createdAtMs: Date.now(),
    },
    {
      id: 'preview_stream',
      monthKey,
      authorId: 'preview',
      donorName: '5s Preview · Waterfall Stream',
      kind: 'stream',
      tier: 5,
      wish: 'Previewing a shimmering Winding Waterfall Stream.',
      x: 470,
      y: 296,
      pokeCount: 0,
      featured: true,
      createdAtMs: Date.now(),
    },
    {
      id: 'preview_fireflies',
      monthKey,
      authorId: 'preview',
      donorName: '5s Preview · Fireflies',
      kind: 'fireflies',
      tier: 2,
      wish: 'Previewing glowing amber Firefly lanterns.',
      x: 615,
      y: 268,
      pokeCount: 0,
      featured: true,
      createdAtMs: Date.now(),
    },
    {
      id: 'preview_sunbeam',
      monthKey,
      authorId: 'preview',
      donorName: '5s Preview · Sunbeam Ray',
      kind: 'sunbeam',
      tier: 3,
      wish: 'Previewing a warm morning Sunbeam Ray.',
      x: 385,
      y: 158,
      pokeCount: 0,
      featured: true,
      createdAtMs: Date.now(),
    },
  ];
  if (focus === 'showcase') return base;
  return base.filter((item) => item.kind === focus);
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const date = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(date.getTime())) return monthKey;
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function playWildflowerChime() {
  if (typeof window === 'undefined') return;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;

  try {
    const ctx = new Ctx();
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const base = notes[Math.floor(Math.random() * notes.length)];
    const now = ctx.currentTime;

    [base, base * 1.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.001, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.06 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.06 + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.95);
    });

    window.setTimeout(() => void ctx.close().catch(() => undefined), 1200);
  } catch {
    // Audio optional
  }
}

function WildflowerIllustration({ shade }: { shade: MeadowWildflower['shade'] }) {
  const petalFill =
    shade === 'lavender'
      ? '#C3B1E1'
      : shade === 'poppy'
        ? '#E89077'
        : shade === 'buttercup'
          ? '#F6D365'
          : '#FFFDF9';
  const centerFill = shade === 'buttercup' ? '#AC5338' : '#E5B869';

  return (
    <g className="animate-grass-sway">
      <path d="M0 2 Q-1 9 0 15" stroke="#4D6E52" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <ellipse cx="-3.5" cy="11" rx="3" ry="1.4" fill="#6D8D72" transform="rotate(-24 -3.5 11)" />
      {[0, 72, 144, 216, 288].map((deg) => (
        <circle
          key={deg}
          cx="0"
          cy="-4.2"
          r="2.6"
          fill={petalFill}
          stroke="#2D2622"
          strokeWidth="0.6"
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="2.2" fill={centerFill} />
    </g>
  );
}

function EcosystemSvgElement({
  kind,
  featured,
  raining,
  watered,
}: {
  kind: EcosystemKind;
  featured?: boolean;
  raining?: boolean;
  watered?: boolean;
}) {
  return (
    <g>
      {watered && (
        <g className="animate-gentle-appear">
          <circle cx="-12" cy="-28" r="3" fill="#68B5E8" />
          <circle cx="0" cy="-35" r="3.4" fill="#8CCAF2" />
          <circle cx="13" cy="-26" r="2.8" fill="#68B5E8" />
        </g>
      )}

      {kind === 'cloud' && (
        <g>
          <path
            d="M-36 8 C-36 -10, -8 -16, 5 -4 C16 -18, 46 -14, 52 3 C66 5, 68 20, 54 24 L-34 24 C-46 24, -46 8, -36 8 Z"
            fill="#FFFDF9"
            stroke="#2D2622"
            strokeWidth="2"
          />
          {raining && (
            <g stroke="#5FA4D6" strokeWidth="2.2" strokeLinecap="round">
              <line x1="-18" y1="30" x2="-22" y2="58" />
              <line x1="0" y1="32" x2="-4" y2="62" />
              <line x1="18" y1="30" x2="14" y2="58" />
              <line x1="34" y1="32" x2="30" y2="60" />
            </g>
          )}
        </g>
      )}

      {kind === 'fireflies' && (
        <g>
          <circle cx="0" cy="0" r="26" fill="#F4C458" opacity="0.22" />
          {[
            { x: -14, y: -10, r: 3.4 },
            { x: 10, y: -15, r: 2.8 },
            { x: 16, y: 6, r: 3.2 },
            { x: -8, y: 12, r: 2.6 },
            { x: 2, y: -1, r: 4 },
          ].map((f, idx) => (
            <g key={idx}>
              <circle cx={f.x} cy={f.y} r={f.r * 2} fill="#F7D070" opacity="0.38" />
              <circle cx={f.x} cy={f.y} r={f.r} fill="#FFF3B0" stroke="#A6741E" strokeWidth="0.8" />
            </g>
          ))}
        </g>
      )}

      {kind === 'bush' && (
        <g>
          <ellipse cx="0" cy="22" rx="26" ry="7" fill="#88A88E" opacity="0.55" />
          <circle cx="-14" cy="4" r="15" fill="#5D7D62" stroke="#2D2622" strokeWidth="2" />
          <circle cx="14" cy="5" r="14" fill="#6B8B70" stroke="#2D2622" strokeWidth="2" />
          <circle cx="0" cy="-6" r="17" fill="#7D9B82" stroke="#2D2622" strokeWidth="2" />
          {[
            [-9, -6],
            [8, -9],
            [-4, 7],
            [11, 6],
            [0, -14],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="3.4" fill="#F3949D" stroke="#2D2622" strokeWidth="0.9" />
          ))}
        </g>
      )}

      {kind === 'stone' && (
        <g>
          <ellipse cx="0" cy="18" rx="25" ry="6" fill="#88A88E" opacity="0.5" />
          <path
            d="M-24 16 C-24 -6, -8 -16, 4 -15 C18 -14, 26 -2, 24 16 Z"
            fill="#9BA3A8"
            stroke="#2D2622"
            strokeWidth="2"
          />
          <path d="M-16 0 Q-4 -10 10 -4 Q2 2 -14 4 Z" fill="#6F9474" opacity="0.85" />
        </g>
      )}

      {kind === 'sunbeam' && (
        <g opacity="0.72">
          <polygon points="-14,-45 20,-45 55,140 -45,140" fill="#F7D070" opacity="0.34" />
          <circle cx="3" cy="-42" r="13" fill="#F7D070" stroke="#D19528" strokeWidth="1.5" />
        </g>
      )}

      {kind === 'tree' && (
        <g>
          <ellipse cx="0" cy="34" rx="28" ry="7" fill="#8AA990" opacity="0.55" />
          <path
            d="M-8 6 L-10 34 L10 34 L8 6 Z"
            fill="#846046"
            stroke="#2D2622"
            strokeWidth="2.2"
          />
          <circle cx="-22" cy="-6" r="20" fill="#E397A5" stroke="#2D2622" strokeWidth="2" />
          <circle cx="22" cy="-4" r="19" fill="#DA8293" stroke="#2D2622" strokeWidth="2" />
          <circle cx="0" cy="-24" r="28" fill="#F3A7B4" stroke="#2D2622" strokeWidth="2.2" />
          <circle cx="-8" cy="-30" r="11" fill="#FADCE0" opacity="0.7" />
        </g>
      )}

      {kind === 'stream' && (
        <g>
          <path
            d="M-38 35 Q-10 10 8 15 T44 -10"
            fill="none"
            stroke="#6AAFD6"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <path
            d="M-38 35 Q-10 10 8 15 T44 -10"
            fill="none"
            stroke="#C5E7FA"
            strokeWidth="6"
            strokeDasharray="8 6"
            strokeLinecap="round"
          />
        </g>
      )}

      {kind === 'wildflower' && (
        <g>
          <circle
            cx="0"
            cy="0"
            r={featured ? 32 : 24}
            fill="#F4C458"
            opacity={featured ? '0.48' : '0.24'}
          />
          <path d="M0 4 V27" stroke="#3A543D" strokeWidth="3.4" strokeLinecap="round" />
          <ellipse cx="-8" cy="18" rx="6.5" ry="3.2" fill="#7D9B82" transform="rotate(-25 -8 18)" />
          <ellipse cx="8" cy="15" rx="6.5" ry="3.2" fill="#7D9B82" transform="rotate(25 8 15)" />
          {Array.from({ length: 10 }).map((_, idx) => (
            <ellipse
              key={idx}
              cx="0"
              cy="-14"
              rx="4.2"
              ry="8"
              fill={idx % 2 === 0 ? '#F4C458' : '#EBB344'}
              stroke="#2D2622"
              strokeWidth="1.1"
              transform={`rotate(${idx * 36})`}
            />
          ))}
          <circle cx="0" cy="0" r="7.5" fill="#6F4C38" stroke="#2D2622" strokeWidth="2" />
        </g>
      )}
    </g>
  );
}

export function CommunitySunshineForest({
  user,
  totalPlanted,
  plantings,
  canDedicate: _canDedicate,
  defaultPlanterName,
  onDedicateFlora,
  onSupportUnlocked,
  onWaveSent,
  onPracticeCountrySong,
}: CommunitySunshineForestProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const currentMonth = getMonthKey();
  const archiveMonths = useMemo(() => getRecentMonthKeys(4), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [monthlyElements, setMonthlyElements] = useState<EcosystemElement[]>([]);
  const [guestElements, setGuestElements] = useState<EcosystemElement[]>(() =>
    safeReadStorageJson<EcosystemElement[]>(LOCAL_ECO_STORAGE_KEY, [], (raw) =>
      normalizeArray<EcosystemElement>(raw, 40),
    ),
  );

  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [rainingIds, setRainingIds] = useState<Record<string, boolean>>({});
  const [wateredIds, setWateredIds] = useState<Record<string, boolean>>({});
  const [pokeFeedback, setPokeFeedback] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCatalog, setSelectedCatalog] = useState<EcosystemCatalogItem>(
    ECOSYSTEM_ELEMENTS_CATALOG[0],
  );
  const [nameDraft, setNameDraft] = useState(defaultPlanterName);
  const [wishDraft, setWishDraft] = useState('May calm and sunshine find you today ✨');
  const [tipUnlocked, setTipUnlocked] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [planting, setPlanting] = useState(false);
  const submitBtnRef = useRef<HTMLButtonElement | null>(null);

  const [wildflowers, setWildflowers] = useState<MeadowWildflower[]>(INITIAL_WILDFLOWERS);
  const [sessionWildflowerCount, setSessionWildflowerCount] = useState(0);
  const [stormMode, setStormMode] = useState(false);
  const [goldenDuskMode, setGoldenDuskMode] = useState(false);
  const [swayPhase, setSwayPhase] = useState(0);

  // Wave 43: 5-second local preview state for supporter nature elements (zero Firestore writes)
  const [ecoPreviewActive, setEcoPreviewActive] = useState(false);
  const [ecoPreviewSecondsLeft, setEcoPreviewSecondsLeft] = useState(5);
  const [ecoPreviewFocus, setEcoPreviewFocus] = useState<EcosystemPreviewFocus>('showcase');
  const [ecoSupportCardVisible, setEcoSupportCardVisible] = useState(false);
  const [ecoSupportCardReason, setEcoSupportCardReason] = useState<'ended' | 'cta'>('ended');
  const [ecoSupportAmount, setEcoSupportAmount] = useState<SupporterPreviewAmount>(5);
  const ecoScrollRef = useRef<HTMLDivElement | null>(null);
  const ecoPreviewIntervalRef = useRef<number | null>(null);
  const ecoTimeoutIdsRef = useRef<number[]>([]);

  const clearEcoPreviewTimer = () => {
    if (ecoPreviewIntervalRef.current !== null) {
      window.clearInterval(ecoPreviewIntervalRef.current);
      ecoPreviewIntervalRef.current = null;
    }
  };

  useEffect(() => {
    const timeoutIds = ecoTimeoutIdsRef.current;
    return () => {
      clearEcoPreviewTimer();
      timeoutIds.forEach((id) => window.clearTimeout(id));
      ecoTimeoutIdsRef.current = [];
    };
  }, []);

  // Subtle visibility- & motion-aware valley canopy/rain animation phase
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;
    let rafId = 0;
    let lastSync = 0;
    const step = (ts: number) => {
      if (!document.hidden && ts - lastSync >= 60) {
        lastSync = ts;
        setSwayPhase(ts * 0.0022);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Subscribe to chosen month's Firestore ecosystem collection
  useEffect(() => {
    const q = query(
      collection(db, 'ecosystems', selectedMonth, 'elements'),
      limit(80),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as EcosystemElement);
        setMonthlyElements(list.sort((a, b) => b.createdAtMs - a.createdAtMs));
      },
      () => {
        setMonthlyElements([]);
      },
    );
    return () => unsub();
  }, [selectedMonth]);

  useEffect(() => {
    safeWriteStorageJson(LOCAL_ECO_STORAGE_KEY, guestElements.slice(0, 40));
  }, [guestElements]);

  const previewElements = useMemo(
    () => (ecoPreviewActive ? buildLocalPreviewElements(ecoPreviewFocus, selectedMonth) : []),
    [ecoPreviewActive, ecoPreviewFocus, selectedMonth],
  );

  // Combine Firestore monthly elements + seeded valley flora + legacy plantings + ephemeral 5s preview
  const allValleyElements: EcosystemElement[] = useMemo(() => {
    const localForMonth = guestElements.filter((g) => g.monthKey === selectedMonth);
    const legacyMapped: EcosystemElement[] =
      selectedMonth === currentMonth
        ? [
            ...SEEDED_FOREST_PLANTINGS.slice(0, 5).map((s, idx) => ({
              id: `leg_${s.id}`,
              monthKey: selectedMonth,
              authorId: `seed_${s.id}`,
              donorName: s.planterName,
              kind: (s.kind === 'tree' ? 'tree' : 'wildflower') as EcosystemKind,
              tier: (s.kind === 'tree' ? 5 : 2) as 0 | 2 | 3 | 5,
              wish: s.wish,
              x: 110 + idx * 310,
              y: Math.min(390, Math.max(240, s.y + 40)),
              pokeCount: 4,
              createdAtMs: idx + 10,
            })),
            ...plantings.slice(0, 12).map((p) => ({
              id: `legacy_${p.id}`,
              monthKey: selectedMonth,
              authorId: p.authorId,
              donorName: p.planterName,
              kind: (p.kind === 'tree' ? 'tree' : 'wildflower') as EcosystemKind,
              tier: (p.kind === 'tree' ? 5 : 2) as 0 | 2 | 3 | 5,
              wish: p.wish,
              x: Math.round((p.x / 1000) * 1500),
              y: Math.min(400, Math.max(230, p.y + 45)),
              pokeCount: 2,
              featured: p.featured,
              createdAtMs: p.createdAtMs,
            })),
          ]
        : [];

    const combined = [
      ...previewElements,
      ...monthlyElements,
      ...localForMonth,
      ...legacyMapped,
      ...SEEDED_PANORAMA_ELEMENTS,
    ];
    return combined.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [previewElements, monthlyElements, guestElements, plantings, selectedMonth, currentMonth]);

  const activeSelected = allValleyElements.find((d) => d.id === selectedElementId) ?? null;
  const displayedTotal = totalPlanted + sessionWildflowerCount + monthlyElements.length;
  const pct = Math.min(100, Math.round((displayedTotal / FOREST_GOAL_TARGET) * 100));

  const startEcoFiveSecondPreview = (focus: EcosystemPreviewFocus = ecoPreviewFocus) => {
    clearEcoPreviewTimer();
    setEcoSupportCardVisible(false);
    setEcoPreviewFocus(focus);
    setEcoPreviewSecondsLeft(5);
    setEcoPreviewActive(true);
    playWildflowerChime();

    if (ecoScrollRef.current && ecoScrollRef.current.scrollLeft > 420) {
      ecoScrollRef.current.scrollTo({ left: 120, behavior: 'smooth' });
    }

    ecoPreviewIntervalRef.current = window.setInterval(() => {
      setEcoPreviewSecondsLeft((prev) => {
        if (prev <= 1) {
          clearEcoPreviewTimer();
          setEcoPreviewActive(false);
          setSelectedElementId((curr) => (curr && curr.startsWith('preview_') ? null : curr));
          setEcoSupportCardReason('ended');
          setEcoSupportCardVisible(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleToggleEcoPreview = () => {
    if (ecoPreviewActive) {
      clearEcoPreviewTimer();
      setEcoPreviewActive(false);
      setSelectedElementId((curr) => (curr && curr.startsWith('preview_') ? null : curr));
      return;
    }
    startEcoFiveSecondPreview(ecoPreviewFocus);
  };

  const handleMakeEcoLiveClick = () => {
    clearEcoPreviewTimer();
    setEcoPreviewActive(false);
    setSelectedElementId((curr) => (curr && curr.startsWith('preview_') ? null : curr));
    setEcoSupportCardReason('cta');
    setEcoSupportCardVisible(true);
  };

  const handleOpenNatureModalFromPreview = (preUnlockTip = false) => {
    clearEcoPreviewTimer();
    setEcoPreviewActive(false);
    setEcoSupportCardVisible(false);
    const chosenMeta =
      ECOSYSTEM_PREVIEW_ITEMS.find((p) => p.id === ecoPreviewFocus) ?? ECOSYSTEM_PREVIEW_ITEMS[0];
    const catalogMatch =
      ECOSYSTEM_ELEMENTS_CATALOG.find((c) => c.kind === chosenMeta.catalogKind) ??
      ECOSYSTEM_ELEMENTS_CATALOG[0];
    setSelectedCatalog(catalogMatch);
    setNameDraft(defaultPlanterName);
    setWishDraft((prev) => prev.trim() || 'May calm and sunshine find you today ✨');
    setTipUnlocked(preUnlockTip);
    setFormError(null);
    setModalOpen(true);
  };

  const handleMeadowClick = (e: MouseEvent<SVGSVGElement>) => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const svgX = ((e.clientX - rect.left) / rect.width) * 1600;
    const svgY = ((e.clientY - rect.top) / rect.height) * 440;

    if (svgY < 205) return;

    const shades: MeadowWildflower['shade'][] = ['chamomile', 'lavender', 'poppy', 'buttercup'];
    const shade = shades[Math.floor(Math.random() * shades.length)];
    const clampedX = Math.max(40, Math.min(1560, Math.round(svgX)));
    const clampedY = Math.max(215, Math.min(410, Math.round(svgY)));

    setWildflowers((prev) => [
      ...prev.slice(-34),
      {
        id: `wf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        x: clampedX,
        y: clampedY,
        shade,
      },
    ]);
    setSessionWildflowerCount((c) => c + 1);
    playWildflowerChime();
    triggerPastelConfetti(e.clientX, e.clientY);
    emitJoyPulse('meadow', 'Planted a wildflower in the monthly valley');
  };

  const handleSelectValleyElement = (el: EcosystemElement) => {
    setSelectedElementId(el.id);
    if (el.kind === 'cloud') {
      setRainingIds((prev) => ({ ...prev, [el.id]: true }));
      const tId = window.setTimeout(() => {
        setRainingIds((prev) => ({ ...prev, [el.id]: false }));
      }, 3600);
      ecoTimeoutIdsRef.current.push(tId);
    }
  };

  const handleWaterPoke = async (el: EcosystemElement) => {
    setWateredIds((prev) => ({ ...prev, [el.id]: true }));
    playWildflowerChime();
    const wTimer = window.setTimeout(() => {
      setWateredIds((prev) => ({ ...prev, [el.id]: false }));
    }, 2600);
    ecoTimeoutIdsRef.current.push(wTimer);

    setPokeFeedback(`Watered ${el.donorName}’s ${el.kind} 💧👋`);
    const pTimer = window.setTimeout(() => setPokeFeedback(null), 3500);
    ecoTimeoutIdsRef.current.push(pTimer);

    const isFirestoreElement =
      !el.id.startsWith('seed_') &&
      !el.id.startsWith('leg_') &&
      !el.id.startsWith('legacy_') &&
      !el.id.startsWith('preview_');
    if (user && user.emailVerified && isFirestoreElement) {
      await pokeEcosystemGardener({
        monthKey: el.monthKey,
        elementId: el.id,
        elementKind: el.kind,
        targetAuthorId: el.authorId,
        fromUserId: user.uid,
        fromName: defaultPlanterName,
      });
    } else if (el.id.startsWith('eco_')) {
      setGuestElements((prev) =>
        prev.map((item) =>
          item.id === el.id ? { ...item, pokeCount: item.pokeCount + 1 } : item,
        ),
      );
    }
  };

  const handleSubmitElement = async (e: FormEvent) => {
    e.preventDefault();
    if (planting) return;

    const cleanName = nameDraft.trim() || defaultPlanterName || 'Sunbeam Friend';
    const cleanWish = wishDraft.trim().slice(0, 60);

    if (cleanWish.length < 2) {
      setFormError('Write a short positive wish (up to 60 characters).');
      return;
    }
    if (containsInappropriateLanguage(cleanWish) || containsInappropriateLanguage(cleanName)) {
      setFormError('Please keep wishes gentle and welcoming.');
      return;
    }

    const posX = 95 + Math.round(Math.random() * 1410);
    const posY =
      selectedCatalog.kind === 'cloud' || selectedCatalog.kind === 'sunbeam'
        ? 85 + Math.round(Math.random() * 70)
        : 245 + Math.round(Math.random() * 145);

    setFormError(null);
    setPlanting(true);
    try {
      if (user && user.emailVerified) {
        await addEcosystemElement({
          monthKey: currentMonth,
          authorId: user.uid,
          donorName: cleanName,
          kind: selectedCatalog.kind,
          tier: selectedCatalog.tier,
          wish: cleanWish,
          x: posX,
          y: posY,
        });
      } else {
        const localItem: EcosystemElement = {
          id: `eco_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          monthKey: currentMonth,
          authorId: 'guest',
          donorName: cleanName.slice(0, 36),
          kind: selectedCatalog.kind,
          tier: selectedCatalog.tier,
          wish: cleanWish,
          x: posX,
          y: posY,
          pokeCount: 0,
          createdAtMs: Date.now(),
        };
        setGuestElements((prev) => [localItem, ...prev]);
      }

      if (selectedCatalog.kind === 'tree' || selectedCatalog.kind === 'wildflower') {
        await onDedicateFlora(
          selectedCatalog.kind === 'tree' ? 'tree' : 'sunflower',
          cleanName,
          cleanWish.slice(0, 50),
        );
      }

      setSelectedMonth(currentMonth);
      emitJoyPulse('meadow', `Planted a ${selectedCatalog.label} in the Monthly Ecosystem`);
      triggerPastelConfetti(window.innerWidth / 2, window.innerHeight / 2);
      setWishDraft('May calm and sunshine find you today ✨');
      setTipUnlocked(false);
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to plant right now.');
    } finally {
      setPlanting(false);
    }
  };

  return (
    <section
      id="forest"
      className="border-t border-[#E5DDD0] bg-gradient-to-b from-[#FAF7F2] to-[#E3ECE4]/55 py-14 lg:py-18"
    >
      <div className="max-w-6xl mx-auto px-6">
        <div className="mb-10">
          <GlobalJoyPulse
            onWaveSent={onWaveSent}
            onPracticeCountrySong={onPracticeCountrySong}
          />
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-[#3A543D] mb-1.5">
              Monthly Living Ecosystem · Resets Fresh on the 1st of Every Month
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2D2622] text-balance">
              {formatMonthLabel(selectedMonth)} Panoramic Valley
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-xs">
              <Calendar className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
              <label htmlFor="eco-archive-select" className="text-[#6B5E55] font-medium">
                Past Monthly Gardens:
              </label>
              <select
                id="eco-archive-select"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setSelectedElementId(null);
                }}
                className="bg-transparent font-semibold text-[#2D2622] focus:outline-none cursor-pointer"
              >
                {archiveMonths.map((m) => (
                  <option key={m} value={m}>
                    {m === currentMonth ? `${formatMonthLabel(m)} (Live)` : formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setGoldenDuskMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                goldenDuskMode
                  ? 'bg-[#C96C4A] border-[#96442B] text-[#FFFDF9]'
                  : 'bg-[#FFFDF9] border-[#E4DACE] hover:bg-[#FAF1DC] text-[#AC5338]'
              }`}
            >
              <Sun className="w-4 h-4" aria-hidden="true" />
              <span>{goldenDuskMode ? 'Daylight Sky' : 'Golden Dusk'}</span>
            </button>

            <button
              type="button"
              onClick={() => setStormMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stormMode
                  ? 'bg-[#284E68] border-[#1F3F55] text-[#FFFDF9]'
                  : 'bg-[#FFFDF9] border-[#9EC5DF] hover:bg-[#EAF4FB] text-[#285E82]'
              }`}
            >
              <CloudRain className="w-4 h-4" aria-hidden="true" />
              <span>{stormMode ? 'Clear Storm Cloud' : 'Spawn Rain / Storm Cloud'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleEcoPreview}
              aria-pressed={ecoPreviewActive}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                ecoPreviewActive
                  ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                  : 'bg-[#E3ECE4] border-[#C6D8C8] hover:bg-[#D5E3D7] text-[#3A543D]'
              }`}
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>
                {ecoPreviewActive ? `Previewing (${ecoPreviewSecondsLeft}s)` : '5s Live Preview'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                clearEcoPreviewTimer();
                setEcoPreviewActive(false);
                setEcoSupportCardVisible(false);
                setNameDraft(defaultPlanterName);
                setWishDraft((prev) => prev.trim() || 'May calm and sunshine find you today ✨');
                setTipUnlocked(false);
                setFormError(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 sm:px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-medium text-center max-w-full transition-colors sm:whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trees className="w-4 h-4 text-[#F4C458] shrink-0" aria-hidden="true" />
              <span>Add Nature Element ($2 / $3 / $5+)</span>
            </button>
          </div>
        </div>

        <p className="text-sm text-[#6B5E55] leading-relaxed max-w-3xl mb-6">
          Scroll sideways across the wide panoramic valley. Tap grass to plant free wildflowers,
          click drifting clouds for a gentle sun-shower, or click any supporter tree, stream, or firefly
          cluster to water it and wave hello to the gardener!
        </p>

        {/* Milestone Progress Bar */}
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="text-xs sm:text-sm font-semibold text-[#2D2622] tabular-nums">
              Community Sunshine Milestone —{' '}
              {displayedTotal.toLocaleString()}/{FOREST_GOAL_TARGET.toLocaleString()} blooms &amp; trees
            </span>
            <span className="text-xs font-semibold text-[#3A543D] tabular-nums">{pct}% grown</span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#F2ECE1] overflow-hidden border border-[#E4DACE]">
            <div
              className="h-full bg-gradient-to-r from-[#7D9B82] via-[#3A543D] to-[#E5B869] transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Wide Horizontally Scrollable Panoramic SVG Canvas */}
        <div className="relative rounded-2xl border border-[#C6D8C8] bg-[#EDF3EE] overflow-hidden shadow-xs">
          {ecoPreviewActive && (
            <div
              role="status"
              aria-live="polite"
              className="border-b border-[#C6D8C8] bg-[#E3ECE4]/90 px-4 sm:px-5 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 animate-gentle-appear"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold text-[#2F4933] tabular-nums">
                  5-Second Live Preview · Reverting cleanly in {ecoPreviewSecondsLeft}s
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {ECOSYSTEM_PREVIEW_ITEMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => startEcoFiveSecondPreview(item.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                        ecoPreviewFocus === item.id
                          ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                          : 'bg-[#FFFDF9] border-[#B8CEBA] text-[#2D2622] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleMakeEcoLiveClick}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold text-center max-w-full cursor-pointer sm:whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Make It Live for Everyone</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleEcoPreview}
                  aria-label="Stop 5-second valley preview"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] text-[#5C5047] hover:text-[#2D2622] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          <div ref={ecoScrollRef} className="overflow-x-auto">
            <svg
              ref={svgRef}
              viewBox="0 0 1600 440"
              onClick={handleMeadowClick}
              className="w-[1600px] min-w-[1600px] h-[400px] sm:h-[440px] block cursor-crosshair select-none"
              role="img"
              aria-label="Scrollable Panoramic Monthly Living Ecosystem"
            >
              <defs>
                {(() => {
                  const hour = new Date().getHours();
                  const isNight = !goldenDuskMode && (hour < 6 || hour >= 20);
                  const isDawn = !goldenDuskMode && hour >= 6 && hour < 9;
                  const isDusk = goldenDuskMode || (hour >= 17 && hour < 20);
                  const topColor = stormMode
                    ? '#435368'
                    : isNight
                      ? '#1F2944'
                      : isDawn
                        ? '#F8DFC9'
                        : isDusk
                          ? '#DF9B84'
                          : '#DCEEF9';
                  const midColor = stormMode
                    ? '#7D92A6'
                    : isNight
                      ? '#344266'
                      : isDawn || isDusk
                        ? '#F7DEC2'
                        : '#FAF1DC';
                  const bottomColor = stormMode
                    ? '#A6BCB4'
                    : isNight
                      ? '#4C646B'
                      : isDusk
                        ? '#F4D9B6'
                        : '#E3ECE4';
                  return (
                    <linearGradient id="ecoSky" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={topColor} />
                      <stop offset="58%" stopColor={midColor} />
                      <stop offset="100%" stopColor={bottomColor} />
                    </linearGradient>
                  );
                })()}
                <linearGradient id="ecoHillFar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={goldenDuskMode ? '#C8D3C2' : '#D7E5D8'} />
                  <stop offset="100%" stopColor={goldenDuskMode ? '#B4C3B0' : '#C7DAC9'} />
                </linearGradient>
                <linearGradient id="ecoHillMid" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={goldenDuskMode ? '#BCCBA9' : '#C9DEC9'} />
                  <stop offset="100%" stopColor={goldenDuskMode ? '#A4B999' : '#B6CEB9'} />
                </linearGradient>
                <linearGradient id="ecoHillNear" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={goldenDuskMode ? '#B0C29F' : '#B9D2BD'} />
                  <stop offset="100%" stopColor={goldenDuskMode ? '#92AB88' : '#9FBFA4'} />
                </linearGradient>
                <linearGradient id="ecoStreamWater" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#8FD0EE" />
                  <stop offset="50%" stopColor="#65B0D8" />
                  <stop offset="100%" stopColor="#5398C0" />
                </linearGradient>
              </defs>

              <rect width="1600" height="440" fill="url(#ecoSky)" />
              {(() => {
                const hour = new Date().getHours() + new Date().getMinutes() / 60;
                const isNight = !goldenDuskMode && (hour < 6 || hour >= 20);
                const arcProgress = goldenDuskMode
                  ? 0.86
                  : isNight
                    ? ((hour >= 20 ? hour - 20 : hour + 4) / 10)
                    : ((hour - 6) / 14);
                const sunX = 160 + Math.max(0, Math.min(1, arcProgress)) * 1280;
                const sunY = 165 - Math.sin(Math.max(0, Math.min(1, arcProgress)) * Math.PI) * 96;
                return (
                  <g opacity={stormMode ? 0.35 : 0.94}>
                    <circle
                      cx={sunX}
                      cy={sunY}
                      r={goldenDuskMode ? '94' : '72'}
                      fill={isNight ? '#DFECFF' : goldenDuskMode ? '#F49E66' : '#F4C458'}
                      opacity={goldenDuskMode ? '0.26' : '0.16'}
                    />
                    <circle
                      cx={sunX}
                      cy={sunY}
                      r={isNight ? '26' : goldenDuskMode ? '42' : '36'}
                      fill={isNight ? '#FFF7DF' : goldenDuskMode ? '#FFBD73' : '#F7D070'}
                      opacity="0.86"
                    />
                  </g>
                );
              })()}

              {/* Continuous Sunlit Drifting Clouds across the Valley Sky */}
              {!stormMode && (
                <g pointerEvents="none" opacity={goldenDuskMode ? 0.82 : 0.9}>
                  {[
                    { baseX: 140, y: 64, scale: 0.95, speed: 9 },
                    { baseX: 520, y: 48, scale: 1.15, speed: 6.5 },
                    { baseX: 930, y: 78, scale: 0.88, speed: 8 },
                    { baseX: 1320, y: 54, scale: 1.05, speed: 7.2 },
                  ].map((cl, idx) => {
                    const cx = ((cl.baseX + swayPhase * cl.speed) % 1760) - 80;
                    const bobY = cl.y + Math.sin(swayPhase * 0.6 + idx * 1.4) * 3.5;
                    return (
                      <g key={cl.baseX} transform={`translate(${cx.toFixed(1)}, ${bobY.toFixed(1)}) scale(${cl.scale})`}>
                        <path
                          d="M-46 10 C-46 -8, -14 -14, 4 -4 C18 -18, 52 -12, 60 6 C76 8, 76 22, 60 25 L-42 25 C-56 25, -56 10, -46 10 Z"
                          fill={goldenDuskMode ? '#FFEBD6' : '#FFFDF9'}
                          stroke={goldenDuskMode ? '#D8A28A' : '#CFE0EA'}
                          strokeWidth="1.5"
                        />
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Interactive Storm Mode Rain Cloud & Continuous Rain Curtains */}
              {stormMode && (
                <g pointerEvents="none">
                  {[260, 620, 980, 1340].map((cx, idx) => {
                    const drift = Math.sin(swayPhase * 0.45 + idx) * 18;
                    return (
                      <g key={cx} transform={`translate(${cx + drift}, ${66 + (idx % 2) * 18})`}>
                        <path
                          d="M-64 12 C-64 -18, -16 -26, 6 -8 C26 -30, 74 -22, 84 6 C108 8, 108 32, 84 36 L-58 36 C-78 36, -78 12, -64 12 Z"
                          fill="#687D92"
                          stroke="#2D3C4E"
                          strokeWidth="2"
                        />
                        {Array.from({ length: 10 }).map((_, rIdx) => {
                          const rx = -52 + rIdx * 15;
                          const ry = ((swayPhase * 65 + rIdx * 23 + idx * 17) % 210);
                          return (
                            <line
                              key={rIdx}
                              x1={rx}
                              y1={42 + ry}
                              x2={rx - 7}
                              y2={62 + ry}
                              stroke="#8BC5EA"
                              strokeWidth="2"
                              strokeLinecap="round"
                              opacity="0.72"
                            />
                          );
                        })}
                      </g>
                    );
                  })}
                </g>
              )}

              <path d="M0 218 Q360 152 780 212 T1600 192 V440 H0 Z" fill="url(#ecoHillFar)" />
              <path d="M0 268 Q450 210 920 262 T1600 240 V440 H0 Z" fill="url(#ecoHillMid)" />
              <path d="M0 324 Q520 278 1060 326 T1600 302 V440 H0 Z" fill="url(#ecoHillNear)" />

              {/* Winding Meadow Trail */}
              <path
                d="M120 438 Q420 355 760 315 T1460 250"
                fill="none"
                stroke="#E9E0D1"
                strokeWidth="16"
                strokeLinecap="round"
                opacity="0.42"
              />

              {/* Living Panoramic Stream with Continuous Animated Water Ripples */}
              <g pointerEvents="none">
                <path
                  d="M460 442 Q615 360 770 330 T1110 255 T1480 226"
                  fill="none"
                  stroke="#D8EAD9"
                  strokeWidth="36"
                  strokeLinecap="round"
                  opacity="0.75"
                />
                <path
                  d="M460 442 Q615 360 770 330 T1110 255 T1480 226"
                  fill="none"
                  stroke="url(#ecoStreamWater)"
                  strokeWidth="26"
                  strokeLinecap="round"
                  opacity="0.92"
                />
                <path
                  d="M460 442 Q615 360 770 330 T1110 255 T1480 226"
                  fill="none"
                  stroke="#E7F7FF"
                  strokeWidth="4.5"
                  strokeDasharray="16 24"
                  strokeDashoffset={(-swayPhase * 34).toFixed(1)}
                  strokeLinecap="round"
                  opacity="0.88"
                />
                <path
                  d="M475 446 Q625 366 782 335 T1120 260 T1485 230"
                  fill="none"
                  stroke="#C9EEFF"
                  strokeWidth="2.5"
                  strokeDasharray="9 28"
                  strokeDashoffset={(-swayPhase * 22 + 12).toFixed(1)}
                  strokeLinecap="round"
                  opacity="0.75"
                />
              </g>

              {/* Softly Fluttering Butterflies & Glowing Ambient Fireflies */}
              <g pointerEvents="none">
                {[
                  { x: 310, y: 292, wing: '#F7D070', speed: 0.9 },
                  { x: 745, y: 274, wing: '#F3A7B4', speed: 1.15 },
                  { x: 1120, y: 288, wing: '#C3B1E1', speed: 0.8 },
                  { x: 1390, y: 258, wing: '#8CCAF2', speed: 1.05 },
                ].map((bf, idx) => {
                  const bx = bf.x + Math.sin(swayPhase * bf.speed + idx) * 28;
                  const by = bf.y + Math.cos(swayPhase * (bf.speed * 1.4) + idx * 1.7) * 14;
                  const wingScaleX = 0.42 + Math.abs(Math.sin(swayPhase * 4.5 + idx)) * 0.65;
                  return (
                    <g key={bf.x} transform={`translate(${bx.toFixed(1)}, ${by.toFixed(1)})`}>
                      <g transform={`scale(${wingScaleX.toFixed(2)}, 1)`}>
                        <ellipse cx="-4.2" cy="-2" rx="4.5" ry="3.2" fill={bf.wing} stroke="#2D2622" strokeWidth="0.7" />
                        <ellipse cx="4.2" cy="-2" rx="4.5" ry="3.2" fill={bf.wing} stroke="#2D2622" strokeWidth="0.7" />
                        <ellipse cx="-3" cy="2.6" rx="3" ry="2.2" fill={bf.wing} stroke="#2D2622" strokeWidth="0.7" />
                        <ellipse cx="3" cy="2.6" rx="3" ry="2.2" fill={bf.wing} stroke="#2D2622" strokeWidth="0.7" />
                      </g>
                      <line x1="0" y1="-3" x2="0" y2="4" stroke="#2D2622" strokeWidth="1.2" strokeLinecap="round" />
                    </g>
                  );
                })}

                {[
                  { x: 195, y: 275 },
                  { x: 485, y: 318 },
                  { x: 660, y: 268 },
                  { x: 890, y: 298 },
                  { x: 1265, y: 276 },
                  { x: 1495, y: 310 },
                ].map((ff, idx) => {
                  const fx = ff.x + Math.sin(swayPhase * 0.7 + idx * 2.1) * 12;
                  const fy = ff.y + Math.cos(swayPhase * 0.9 + idx * 1.3) * 8;
                  const glow = 0.25 + (Math.sin(swayPhase * 2.2 + idx * 1.5) * 0.5 + 0.5) * 0.65;
                  return (
                    <g key={ff.x} transform={`translate(${fx.toFixed(1)}, ${fy.toFixed(1)})`} opacity={glow.toFixed(2)}>
                      <circle cx="0" cy="0" r="8" fill="#F7D070" opacity="0.35" />
                      <circle cx="0" cy="0" r="2.6" fill="#FFF7C8" />
                    </g>
                  );
                })}
              </g>

              {/* Free wildflowers with gentle breeze sway */}
              {wildflowers.map((wf, idx) => {
                const flowerSway = Math.sin(swayPhase * 1.3 + idx * 0.7) * (stormMode ? 7 : 3.2);
                return (
                  <g
                    key={wf.id}
                    transform={`translate(${wf.x}, ${wf.y}) rotate(${flowerSway.toFixed(2)}, 0, 15)`}
                    className="pointer-events-none"
                  >
                    <WildflowerIllustration shade={wf.shade} />
                  </g>
                );
              })}

              {/* Golden-hour atmospheric wash when dusk/golden mode is active */}
              {goldenDuskMode && !stormMode && (
                <rect
                  width="1600"
                  height="440"
                  fill="#F4A261"
                  opacity="0.11"
                  pointerEvents="none"
                />
              )}

              {/* Monthly Living Ecosystem Tiered Elements */}
              {allValleyElements.map((el, idx) => {
                const isSelected = selectedElementId === el.id;
                const isPreviewEl = el.id.startsWith('preview_');
                const swayDeg =
                  el.kind === 'tree' || el.kind === 'bush'
                    ? Math.sin(swayPhase + idx * 0.9) * (stormMode ? 2.4 : 1.1)
                    : 0;
                const cloudHover =
                  el.kind === 'cloud' ? Math.sin(swayPhase * 0.7 + idx) * 6 : 0;
                return (
                  <g
                    key={el.id}
                    transform={`translate(${el.x + cloudHover}, ${el.y}) rotate(${swayDeg.toFixed(2)}) scale(${isSelected ? 1.15 : 1})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectValleyElement(el);
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`${el.kind} by ${el.donorName}: ${el.wish}`}
                    className="cursor-pointer outline-none transition-transform duration-150"
                  >
                    {isPreviewEl && (
                      <circle
                        cx="0"
                        cy="0"
                        r="42"
                        fill="none"
                        stroke="#F4C458"
                        strokeWidth="2.5"
                        strokeDasharray="6 5"
                        opacity="0.82"
                      />
                    )}
                    <EcosystemSvgElement
                      kind={el.kind}
                      featured={el.featured}
                      raining={Boolean(rainingIds[el.id]) || (stormMode && el.kind === 'cloud')}
                      watered={Boolean(wateredIds[el.id])}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive Gardener Popover Bar */}
          <div className="border-t border-[#C6D8C8] bg-[#FFFDF9]/95 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            {activeSelected ? (
              <>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-xs font-semibold text-[#3A543D]">
                      {activeSelected.donorName}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F2ECE1] text-[#6B5E55]">
                      {activeSelected.tier > 0 ? `$${activeSelected.tier} Supporter Tier` : 'Community'} ·{' '}
                      {activeSelected.kind}
                    </span>
                    <span className="text-[11px] text-[#6B5E55] tabular-nums">
                      {activeSelected.pokeCount} waters
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#2D2622]">
                    “{activeSelected.wish || 'Sending gentle sunlight across the valley.'}”
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeSelected.kind === 'cloud' && (
                    <button
                      type="button"
                      onClick={() => handleSelectValleyElement(activeSelected)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#9EC5DF] bg-[#EAF4FB] text-[#285E82] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sprinkle Sun-Rain</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleWaterPoke(activeSelected)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Droplets className="w-3.5 h-3.5 text-[#8CCAF2]" aria-hidden="true" />
                    <span>Water / Poke Gardener 💧👋</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-[#6B5E55]">
                  Drag or scroll horizontally across the 1,600px valley. Click any tree, cloud, stream, or fireflies to read its note &amp; wave!
                </p>
                <span className="text-xs text-[#6B5E55] whitespace-nowrap shrink-0 tabular-nums">
                  {allValleyElements.length} elements · {wildflowers.length} wildflowers
                </span>
              </>
            )}
          </div>

          {pokeFeedback && (
            <div className="border-t border-[#C6D8C8] bg-[#E3ECE4] px-5 py-2 text-xs font-medium text-[#3A543D]">
              {pokeFeedback}
            </div>
          )}

          {ecoSupportCardVisible && !modalOpen && (
            <SupporterPreviewPromptCard
              title={
                ecoSupportCardReason === 'ended'
                  ? 'Your 5-second valley preview returned to the live ecosystem'
                  : 'Plant your previewed nature element in the live monthly valley'
              }
              subtitle={
                ecoSupportCardReason === 'ended'
                  ? 'Enjoyed seeing giant trees, waterfalls, fireflies & sunbeams? Support Sunbeam below and plant yours permanently this month'
                  : 'Drop a quick voluntary tip below, then place your tree, stream, fireflies, or sunbeam in the shared monthly valley'
              }
              previewSummary={
                ECOSYSTEM_PREVIEW_ITEMS.find((p) => p.id === ecoPreviewFocus)?.label ?? 'Showcase'
              }
              selectedAmount={ecoSupportAmount}
              onSelectAmount={setEcoSupportAmount}
              onTipOpened={() => {
                onSupportUnlocked();
                setTipUnlocked(true);
              }}
              onMakeItLive={() => handleOpenNatureModalFromPreview(tipUnlocked)}
              makeItLiveLabel="Plant Nature Element"
              onDismiss={() => setEcoSupportCardVisible(false)}
            />
          )}
        </div>
      </div>

      {/* Tiered Supporter Nature Element Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 pb-20 bg-[#2D2622]/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="eco-modal-title"
        >
          <div className="animate-gentle-appear w-full max-w-lg rounded-3xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-7 pb-10 shadow-2xl max-h-[84vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-medium text-[#3A543D] mb-1">
                  {formatMonthLabel(currentMonth)} Living Ecosystem
                </p>
                <h3 id="eco-modal-title" className="font-display text-2xl font-semibold text-[#2D2622]">
                  Plant a Tiered Nature Element
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] text-[#6B5E55] hover:text-[#2D2622] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitElement} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#2D2622] mb-2">
                  Choose Supporter Nature Element ($2 / $3 / $5+ Tiers)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ECOSYSTEM_ELEMENTS_CATALOG.map((item) => {
                    const selected = selectedCatalog.kind === item.kind;
                    return (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => setSelectedCatalog(item)}
                        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#E3ECE4] border-[#3A543D]'
                            : 'bg-[#FAF7F2] border-[#E4DACE] hover:bg-[#F2ECE1]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="text-xs font-semibold text-[#2D2622]">{item.label}</span>
                          <span className="text-[11px] font-semibold text-[#AC5338] whitespace-nowrap shrink-0">
                            {item.tierLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6B5E55]">{item.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="eco-donor-name" className="block text-xs font-semibold text-[#2D2622] mb-1">
                    Gardener Name
                  </label>
                  <input
                    id="eco-donor-name"
                    type="text"
                    maxLength={36}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Your name or nickname"
                    className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="eco-wish" className="font-semibold text-[#2D2622]">
                      Positive Wish
                    </label>
                    <span className="text-[#6B5E55] tabular-nums">{wishDraft.length}/60</span>
                  </div>
                  <input
                    id="eco-wish"
                    type="text"
                    maxLength={60}
                    value={wishDraft}
                    onChange={(e) => setWishDraft(e.target.value)}
                    placeholder="May calm find you today..."
                    className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                  />
                </div>
              </div>

              {/* Dual Tip Links for chosen tier */}
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#2D2622]">
                  {tipUnlocked
                    ? `Self-confirm (${selectedCatalog.tierLabel} honor system — external tips aren't auto-verified):`
                    : `Tap Buy Me a Coffee or PayPal (${selectedCatalog.tierLabel}) to support & unlock:`}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={SUPPORT_CONFIG.buyMeACoffeeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setTipUnlocked(true);
                      onSupportUnlocked();
                      window.setTimeout(() => {
                        submitBtnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }, 80);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buy Me a Coffee</span>
                  </a>
                  <a
                    href={`${SUPPORT_CONFIG.paypalUrl}/${selectedCatalog.tier || 2}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setTipUnlocked(true);
                      onSupportUnlocked();
                      window.setTimeout(() => {
                        submitBtnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }, 80);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#C6D8C8] bg-[#FFFDF9] hover:bg-[#E3ECE4] text-[#3A543D] text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    <Heart className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                    <span>PayPal ${selectedCatalog.tier || 2}</span>
                  </a>
                </div>
              </div>

              {formError && <p className="text-xs font-medium text-[#AC5338]">{formError}</p>}

              <button
                ref={submitBtnRef}
                type="submit"
                disabled={!tipUnlocked || planting}
                className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition-colors ${
                  tipUnlocked
                    ? 'bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] cursor-pointer'
                    : 'bg-[#E9E2D7] text-[#7D7066] cursor-not-allowed'
                } disabled:opacity-80`}
              >
                <Flower2
                  className={`w-4 h-4 ${tipUnlocked ? 'text-[#F4C458]' : 'text-[#8E8278]'}`}
                  aria-hidden="true"
                />
                <span>
                  {planting
                    ? 'Planting...'
                    : tipUnlocked
                      ? 'I Supported — Self-Confirm & Place ✨'
                      : 'Click Buy Me a Coffee or PayPal Above to Unlock'}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
