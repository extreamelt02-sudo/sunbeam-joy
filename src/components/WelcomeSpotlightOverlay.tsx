import { useState } from 'react';
import { ArrowRight, BookOpen, Radio, Sparkles, X } from 'lucide-react';
import { safeReadStorageString, safeWriteStorageString } from '../utils/storage';

const WELCOME_SEEN_KEY = 'sunbeam_welcome_seen_v1';

interface WelcomeSpotlightOverlayProps {
  suppressed?: boolean;
  onJumpToTab: (tab: 'today' | 'myspace' | 'study') => void;
  onOpenWorldRadio: () => void;
}

interface SpotlightStep {
  badge: string;
  title: string;
  description: string;
  ctaLabel: string;
  accent: string;
  icon: 'mascot' | 'radio' | 'sanctuary';
}

const SPOTLIGHT_STEPS: SpotlightStep[] = [
  {
    badge: 'Stop 1 of 3 · Shared Living Centerpiece',
    title: 'Meet the Live Global Mascot Stage',
    description:
      'Every cozy supporter can transform the shared Sunbeam Flamingo, Cat, Shiba, or Owl—changing the weather and sky for everyone around the world in real time.',
    ctaLabel: 'See Mascot Stage',
    accent: '#AC5338',
    icon: 'mascot',
  },
  {
    badge: 'Stop 2 of 3 · Instant Soundtrack',
    title: 'Japan City Pop & Solo Piano World Radio',
    description:
      'Open the compact bar in the bottom-left corner anytime to stream live HTTPS radio stations from Tokyo, Paris, or Solo Classical Piano—layered with gentle rain or fireplace crackle.',
    ctaLabel: 'Open Live Radio Now',
    accent: '#3A543D',
    icon: 'radio',
  },
  {
    badge: 'Stop 3 of 3 · Your Cozy Home & Pet',
    title: 'My Cozy Home, Pond & Study Room',
    description:
      'Adopt and evolve your custom companion from 12 species inside My Space, explore the Koi Pond & Garden quests, invite friends to your room, or focus gently in the Study Room.',
    ctaLabel: 'Visit My Space & Pet',
    accent: '#9B6B22',
    icon: 'sanctuary',
  },
];

export function WelcomeSpotlightOverlay({
  suppressed = false,
  onJumpToTab,
  onOpenWorldRadio,
}: WelcomeSpotlightOverlayProps) {
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const dismiss = () => {
    setOpen(false);
    safeWriteStorageString(WELCOME_SEEN_KEY, '1');
  };

  if (!open || suppressed) return null;

  const step = SPOTLIGHT_STEPS[stepIndex];

  const handleAction = () => {
    if (step.icon === 'mascot') {
      onJumpToTab('today');
    } else if (step.icon === 'radio') {
      onOpenWorldRadio();
    } else {
      onJumpToTab('myspace');
    }
    if (stepIndex < SPOTLIGHT_STEPS.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      dismiss();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="15-Second Welcome Spotlight"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#FFFDF9] border border-[#DFD5C6] shadow-2xl p-6 sm:p-7 space-y-5 animate-gentle-appear">
        <div className="flex items-start justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#3A543D]">
            <Sparkles className="w-4 h-4 text-[#AC5338]" aria-hidden="true" />
            <span>{step.badge}</span>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Skip welcome tour"
            className="min-h-[40px] px-3 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-medium text-[#6B5E55] inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE2D7] p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#E3ECE4] text-[#3A543D] flex items-center justify-center">
            {step.icon === 'mascot' && <Sparkles className="w-5 h-5" aria-hidden="true" />}
            {step.icon === 'radio' && <Radio className="w-5 h-5 text-[#AC5338]" aria-hidden="true" />}
            {step.icon === 'sanctuary' && <BookOpen className="w-5 h-5" aria-hidden="true" />}
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#2D2622]">
            {step.title}
          </h2>
          <p className="text-sm text-[#5C5047] leading-relaxed">{step.description}</p>
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {SPOTLIGHT_STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIndex ? 'w-6 bg-[#AC5338]' : 'w-2 bg-[#DFD5C6]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAction}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] hover:bg-[#D5E3D7] text-[#3A543D] text-xs font-semibold cursor-pointer"
            >
              {step.ctaLabel}
            </button>
            {stepIndex < SPOTLIGHT_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => i + 1)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={dismiss}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                Start Exploring
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
