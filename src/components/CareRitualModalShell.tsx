import { CSSProperties, ReactNode, RefObject, useEffect } from 'react';
import { Check, VolumeX, X } from 'lucide-react';
import { stopAllCareTones } from '../utils/sfx';

export interface CareRitualStepMeta {
  id: string;
  label: string;
  statusLabel: string;
  state: 'active' | 'done' | 'upcoming';
}

interface CareRitualModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  titleId: string;
  kickerIcon: ReactNode;
  kickerText: string;
  heading: string;
  alreadyDoneToday: boolean;
  isCompleted: boolean;
  isMuted?: boolean;
  steps: CareRitualStepMeta[];
  stageRef?: RefObject<HTMLDivElement | null>;
  stageStyle?: CSSProperties;
  stageClassName?: string;
  onStagePointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onStagePointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onStagePointerUp?: (e: React.PointerEvent<HTMLDivElement>) => void;
  footerHint: string;
  footerActions?: ReactNode;
  children: ReactNode;
}

export function CareRitualModalShell({
  isOpen,
  onClose,
  titleId,
  kickerIcon,
  kickerText,
  heading,
  alreadyDoneToday,
  isCompleted,
  isMuted = false,
  steps,
  stageRef,
  stageStyle,
  stageClassName = '',
  onStagePointerDown,
  onStagePointerMove,
  onStagePointerUp,
  footerHint,
  footerActions,
  children,
}: CareRitualModalShellProps) {
  useEffect(() => {
    if (!isOpen) {
      stopAllCareTones();
      return undefined;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAllCareTones();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopAllCareTones();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSafeExit = () => {
    stopAllCareTones();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2D2622]/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={handleSafeExit}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-gentle-appear w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#FFFDF9] border border-[#DFD5C6] shadow-2xl p-5 sm:p-6 space-y-4"
      >
        {/* Unified Care Ritual Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5E55] mb-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#3A543D]">
                {kickerIcon}
                <span>{kickerText}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className={alreadyDoneToday ? 'text-[#3A543D] font-semibold' : 'text-[#AC5338] font-semibold'}>
                {alreadyDoneToday ? 'Done today ✓ (Replay anytime)' : '+2 Sun Drops on finish'}
              </span>
              {isMuted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#6B5E55]">
                    <VolumeX className="w-3 h-3" aria-hidden="true" />
                    <span>Visual cues active (muted)</span>
                  </span>
                </>
              )}
            </div>
            <h3
              id={titleId}
              className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622] text-balance"
            >
              {heading}
            </h3>
          </div>

          <button
            type="button"
            onClick={handleSafeExit}
            title={
              isCompleted
                ? 'Close ritual'
                : 'Exit without penalty — you can finish this ritual anytime today'
            }
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer shrink-0 whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isCompleted ? 'Close' : 'Exit'}</span>
          </button>
        </div>

        {/* Shared Step Progress Indicator */}
        <div
          className={`grid gap-2 text-xs ${
            steps.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {steps.map((step) => (
            <div
              key={step.id}
              className={`rounded-xl border px-3 py-2 font-medium flex items-center justify-between gap-2 transition-colors ${
                step.state === 'active'
                  ? 'bg-[#E3ECE4] border-[#7D9B82] text-[#2D2622]'
                  : step.state === 'done'
                    ? 'bg-[#FAF7F2] border-[#9BB69E] text-[#3A543D]'
                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55]'
              }`}
            >
              <span className="truncate">{step.label}</span>
              <span className="tabular-nums font-semibold shrink-0">{step.statusLabel}</span>
            </div>
          ))}
        </div>

        {/* Pointer-Safe Interactive Care Stage */}
        <div
          ref={stageRef}
          onPointerDown={onStagePointerDown}
          onPointerMove={onStagePointerMove}
          onPointerUp={onStagePointerUp}
          onPointerCancel={onStagePointerUp}
          className={`relative h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border-2 border-[#DFD5C6] select-none touch-none ${stageClassName}`}
          style={{
            touchAction: 'none',
            ...stageStyle,
          }}
        >
          {children}
        </div>

        {/* Shared Footer Controls & Safe Exit */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#6B5E55] max-w-md">{footerHint}</p>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isCompleted && (
              <button
                type="button"
                onClick={handleSafeExit}
                className="inline-flex items-center gap-1 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-medium text-[#6B5E55] cursor-pointer whitespace-nowrap"
              >
                <span>Exit without penalty</span>
              </button>
            )}
            {footerActions}
            {isCompleted && (
              <button
                type="button"
                onClick={handleSafeExit}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Done today ✓</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
