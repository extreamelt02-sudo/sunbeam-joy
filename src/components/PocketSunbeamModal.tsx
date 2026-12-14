import { FormEvent, useEffect, useState } from 'react';
import { Check, Copy, Gift, Music, Sparkles, Volume2, X } from 'lucide-react';
import { triggerPastelConfetti } from '../utils/confetti';
import {
  PocketMelodyId,
  PocketStickerId,
  PocketSunbeamPayload,
  encodePocketSunbeamUrl,
  playPocketMelody,
} from '../utils/pocketSunbeam';

const STICKER_OPTIONS: { id: PocketStickerId; label: string }[] = [
  { id: 'cat', label: 'Sleepy Cat' },
  { id: 'tea', label: 'Warm Tea' },
  { id: 'star', label: 'Shooting Star' },
  { id: 'sprout', label: 'Pocket Sprout' },
];

const MELODY_OPTIONS: { id: PocketMelodyId; label: string; hint: string }[] = [
  { id: 'chime', label: 'Warm Wind Chime', hint: 'Bright airy bells' },
  { id: 'lullaby', label: 'Music Box Lullaby', hint: 'Soft evening notes' },
  { id: 'sunrise', label: 'Morning Sunrise', hint: 'Uplifting acoustic chord' },
];

const QUICK_MESSAGES = [
  'Thinking of you during exams—take one slow breath!',
  'Hope today treats you gently. You are doing better than you think.',
  'Here is a tiny cup of quiet sunshine just for you.',
];

export function PocketStickerArt({
  sticker,
  className = 'w-24 h-24',
}: {
  sticker: PocketStickerId;
  className?: string;
}) {
  if (sticker === 'tea') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <circle cx="60" cy="64" r="46" fill="#FBF2DC" />
        <path
          d="M44 28 Q40 19 46 12 M60 26 Q56 17 62 10 M76 28 Q72 19 78 12"
          fill="none"
          stroke="#7D9B82"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M34 44 H84 V74 C84 89 72 98 59 98 C46 98 34 89 34 74 Z"
          fill="#FFFDF9"
          stroke="#2D2622"
          strokeWidth="2.6"
        />
        <path
          d="M84 51 C96 51 98 71 84 73"
          fill="none"
          stroke="#2D2622"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <ellipse cx="59" cy="44" rx="23" ry="6" fill="#E8B968" stroke="#2D2622" strokeWidth="2" />
        <circle cx="51" cy="67" r="2.2" fill="#2D2622" />
        <circle cx="67" cy="67" r="2.2" fill="#2D2622" />
        <path d="M56 72 Q59 75 62 72" fill="none" stroke="#AC5338" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (sticker === 'star') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <circle cx="60" cy="60" r="46" fill="#2D2622" />
        <path
          d="M18 82 Q44 64 68 50"
          fill="none"
          stroke="#F4C458"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />
        <polygon
          points="72,26 79,43 97,45 83,57 87,75 72,65 57,75 61,57 47,45 65,43"
          fill="#F4C458"
          stroke="#FFFDF9"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="36" r="2.5" fill="#FFFDF9" />
        <circle cx="92" cy="86" r="2" fill="#E3ECE4" />
      </svg>
    );
  }

  if (sticker === 'sprout') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <circle cx="60" cy="62" r="46" fill="#E3ECE4" />
        <polygon
          points="40,68 80,68 75,100 45,100"
          fill="#C86D51"
          stroke="#2D2622"
          strokeWidth="2.4"
        />
        <rect x="36" y="62" width="48" height="8" rx="3" fill="#D98268" stroke="#2D2622" strokeWidth="2" />
        <path d="M60 62 V34" stroke="#3A543D" strokeWidth="3.5" strokeLinecap="round" />
        <ellipse
          cx="46"
          cy="40"
          rx="14"
          ry="8"
          transform="rotate(-24 46 40)"
          fill="#7D9B82"
          stroke="#2D2622"
          strokeWidth="2"
        />
        <ellipse
          cx="74"
          cy="40"
          rx="14"
          ry="8"
          transform="rotate(24 74 40)"
          fill="#7D9B82"
          stroke="#2D2622"
          strokeWidth="2"
        />
        <circle cx="53" cy="82" r="2.2" fill="#2D2622" />
        <circle cx="67" cy="82" r="2.2" fill="#2D2622" />
        <path d="M57 86 Q60 89 63 86" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  // Sleepy Cat
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="62" r="46" fill="#F2ECE1" />
      <ellipse cx="60" cy="80" rx="28" ry="18" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.4" />
      <circle cx="60" cy="54" r="22" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.4" />
      <polygon points="41,42 46,24 56,36" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2" />
      <polygon points="79,42 74,24 64,36" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2" />
      <path d="M48 54 Q52 58 56 54" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
      <path d="M64 54 Q68 58 72 54" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
      <polygon points="58,59 62,59 60,62" fill="#AC5338" />
      <circle cx="44" cy="59" r="3" fill="#F7D2C6" />
      <circle cx="76" cy="59" r="3" fill="#F7D2C6" />
    </svg>
  );
}

interface CraftModalProps {
  isOpen: boolean;
  defaultSenderName: string;
  onClose: () => void;
  onGiftCrafted?: () => void;
}

export function PocketSunbeamCraftModal({
  isOpen,
  defaultSenderName,
  onClose,
  onGiftCrafted,
}: CraftModalProps) {
  const [sticker, setSticker] = useState<PocketStickerId>('cat');
  const [melody, setMelody] = useState<PocketMelodyId>('chime');
  const [sender, setSender] = useState(defaultSenderName);
  const [message, setMessage] = useState(QUICK_MESSAGES[0]);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSender(defaultSenderName);
  }, [defaultSenderName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    const url = encodePocketSunbeamUrl({
      from: sender,
      message,
      sticker,
      melody,
    });
    setGeneratedUrl(url);
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 3000);
      }
    } catch {
      // Clipboard may require explicit click below
    }
    triggerPastelConfetti(window.innerWidth / 2, window.innerHeight / 2);
    onGiftCrafted?.();
  };

  const handleCopyOnly = async () => {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/55 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pocket-craft-title"
    >
      <div
        className="animate-gentle-appear relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#FAF7F2] border border-[#E4DACE] shadow-2xl p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium text-[#3A543D] mb-1">
              15-Second Self-Contained Gift Link · Zero Database Bloat
            </p>
            <h2 id="pocket-craft-title" className="font-display text-2xl font-semibold text-[#2D2622]">
              Craft a Custom Pocket Sunbeam
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] text-[#2D2622] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-[0.9fr_1.1fr] gap-5 items-center">
            {/* Live Preview Card */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 text-center space-y-3">
              <PocketStickerArt sticker={sticker} className="w-24 h-24 mx-auto" />
              <p className="font-display text-sm text-[#2D2622] leading-snug line-clamp-3">
                “{message.trim() || 'Sending you a warm ray of calm today.'}”
              </p>
              <p className="text-xs text-[#6B5E55]">— {sender.trim() || 'A friend'}</p>
            </div>

            {/* Sticker & Melody Selectors */}
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#2D2622] mb-1.5">1. Pick an animated sticker</p>
                <div className="grid grid-cols-2 gap-2">
                  {STICKER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSticker(opt.id);
                        setGeneratedUrl(null);
                      }}
                      className={`px-3 py-2 rounded-xl border text-xs font-medium text-left cursor-pointer whitespace-nowrap truncate ${
                        sticker === opt.id
                          ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                          : 'bg-[#FFFDF9] border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs font-semibold text-[#2D2622]">2. Choose unwrap chime</p>
                  <button
                    type="button"
                    onClick={() => playPocketMelody(melody)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#AC5338] hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Preview</span>
                  </button>
                </div>
                <div className="space-y-1.5">
                  {MELODY_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMelody(m.id);
                        setGeneratedUrl(null);
                        playPocketMelody(m.id);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                        melody === m.id
                          ? 'bg-[#F7E8E2] border-[#AC5338] text-[#2D2622] font-semibold'
                          : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                        <span>{m.label}</span>
                      </span>
                      <span className="text-[11px] opacity-80">{m.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pocket-from" className="block text-xs font-semibold text-[#2D2622] mb-1">
                From
              </label>
              <input
                id="pocket-from"
                type="text"
                maxLength={30}
                value={sender}
                onChange={(e) => {
                  setSender(e.target.value);
                  setGeneratedUrl(null);
                }}
                placeholder="Your first name"
                className="w-full rounded-xl border border-[#E4DACE] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#2D2622]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#2D2622] mb-1">
                Quick inspiration
              </span>
              <div className="flex gap-1.5">
                {QUICK_MESSAGES.map((qm, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setMessage(qm);
                      setGeneratedUrl(null);
                    }}
                    className="flex-1 px-2.5 py-2.5 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-medium text-[#6B5E55] cursor-pointer whitespace-nowrap"
                  >
                    Preset #{idx + 1}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="pocket-msg" className="font-semibold text-[#2D2622]">
                3. Your custom note
              </label>
              <span className="text-[#6B5E55] tabular-nums">{message.length}/180</span>
            </div>
            <textarea
              id="pocket-msg"
              rows={2}
              maxLength={180}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setGeneratedUrl(null);
              }}
              placeholder="Thinking of you during exams!"
              className="w-full rounded-xl border border-[#E4DACE] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#2D2622]"
            />
          </div>

          <button
            type="submit"
            disabled={!message.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-50 text-[#FFFDF9] text-sm font-medium cursor-pointer"
          >
            <Gift className="w-4 h-4" aria-hidden="true" />
            <span>Generate &amp; Copy Pocket Sunbeam Link</span>
          </button>
        </form>

        {generatedUrl && (
          <div className="mt-5 rounded-2xl bg-[#E3ECE4] border border-[#C6D8C8] p-4 space-y-2 animate-gentle-appear">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#3A543D]">
                {copied ? 'Copied! Ready to text or DM your friend:' : 'Your Pocket Sunbeam gift link:'}
              </span>
              <button
                type="button"
                onClick={handleCopyOnly}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#C6D8C8] text-xs font-medium text-[#3A543D] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs font-mono text-[#2D2622] break-all bg-[#FFFDF9] rounded-xl p-2.5 border border-[#C6D8C8]">
              {generatedUrl}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

interface UnwrapModalProps {
  gift: PocketSunbeamPayload | null;
  onExplore: () => void;
  onCraftOwn: () => void;
}

export function PocketSunbeamUnwrapModal({ gift, onExplore, onCraftOwn }: UnwrapModalProps) {
  const [unwrapped, setUnwrapped] = useState(false);

  useEffect(() => {
    setUnwrapped(false);
  }, [gift]);

  if (!gift) return null;

  const handleUnwrap = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    triggerPastelConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2);
    playPocketMelody(gift.melody);
    setUnwrapped(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pocket-unwrap-title"
    >
      <div className="animate-gentle-appear relative w-full max-w-lg rounded-3xl bg-[#FAF7F2] border border-[#E4DACE] shadow-2xl p-7 sm:p-9 text-center">
        {!unwrapped ? (
          <div className="space-y-6 py-4">
            {/* Illustrated Wrapped Gift Box */}
            <svg viewBox="0 0 140 140" className="w-32 h-32 mx-auto" aria-hidden="true">
              <ellipse cx="70" cy="120" rx="44" ry="8" fill="#E4DACE" />
              <rect
                x="30"
                y="54"
                width="80"
                height="62"
                rx="10"
                fill="#FFFDF9"
                stroke="#2D2622"
                strokeWidth="2.6"
              />
              <rect
                x="24"
                y="40"
                width="92"
                height="20"
                rx="6"
                fill="#F7E8E2"
                stroke="#2D2622"
                strokeWidth="2.6"
              />
              <rect x="62" y="40" width="16" height="76" fill="#AC5338" />
              <path
                d="M70 40 C56 20 34 26 46 40 C54 44 66 42 70 40 Z"
                fill="#AC5338"
                stroke="#2D2622"
                strokeWidth="2"
              />
              <path
                d="M70 40 C84 20 106 26 94 40 C86 44 74 42 70 40 Z"
                fill="#AC5338"
                stroke="#2D2622"
                strokeWidth="2"
              />
            </svg>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#3A543D]">
                A Pocket Sunbeam arrived for you
              </p>
              <h2
                id="pocket-unwrap-title"
                className="font-display text-3xl font-semibold text-[#2D2622]"
              >
                From {gift.from}
              </h2>
              <p className="text-sm text-[#6B5E55]">
                Someone wanted to brighten your corner of the day with a small surprise.
              </p>
            </div>

            <button
              type="button"
              onClick={handleUnwrap}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-semibold shadow-md cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Unwrap Your Sunbeam</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5 py-2 animate-gentle-appear">
            <PocketStickerArt sticker={gift.sticker} className="w-28 h-28 mx-auto" />
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-3">
              <p className="font-display text-2xl text-[#2D2622] leading-snug">
                “{gift.message}”
              </p>
              <p className="text-xs font-semibold text-[#3A543D]">Sent with warmth by {gift.from}</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={onExplore}
                className="px-5 py-3 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                Explore Sunbeam Sanctuary
              </button>
              <button
                type="button"
                onClick={onCraftOwn}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                <Gift className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
                <span>Send One to a Friend</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
