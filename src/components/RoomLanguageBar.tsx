import { ArrowLeftRight, Globe } from 'lucide-react';
import {
  TRANSLATION_TARGET_LANGUAGES,
  TranslateSourceCode,
  TranslateTargetCode,
} from '../utils/cozyTranslate';

interface RoomLanguageBarProps {
  enabled: boolean;
  sourceLang: TranslateSourceCode;
  targetLang: TranslateTargetCode;
  onToggleEnabled: () => void;
  onChangeSource: (next: TranslateSourceCode) => void;
  onChangeTarget: (next: TranslateTargetCode) => void;
  onSwap: () => void;
  compact?: boolean;
}

export function RoomLanguageBar({
  enabled,
  sourceLang,
  targetLang,
  onToggleEnabled,
  onChangeSource,
  onChangeTarget,
  onSwap,
  compact = false,
}: RoomLanguageBarProps) {
  const canSwap = sourceLang !== 'auto' && sourceLang !== targetLang;

  return (
    <div
      role="group"
      aria-label="Room translation language controls"
      className={`flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#DFD5C6] bg-[#FAF7F2] px-2.5 py-2 w-full sm:w-auto min-w-0 max-w-full ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <button
        type="button"
        onClick={onToggleEnabled}
        aria-pressed={enabled}
        className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 py-1.5 rounded-xl border font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
          enabled
            ? 'bg-[#E3ECE4] border-[#3A543D] text-[#29422C]'
            : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#5C5047] hover:bg-[#F2ECE1]'
        }`}
      >
        <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Translate</span>
        <span className="font-bold">{enabled ? 'ON' : 'OFF'}</span>
      </button>

      <label className="inline-flex items-center gap-1 min-w-0 flex-1 sm:flex-initial max-w-full">
        <span className="text-[11px] font-medium text-[#6B5E55] shrink-0">From</span>
        <select
          aria-label="Source language"
          value={sourceLang}
          onChange={(e) => onChangeSource(e.target.value as TranslateSourceCode)}
          className="min-h-[40px] w-full sm:w-auto min-w-0 max-w-[116px] sm:max-w-[144px] truncate rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-2 py-1 text-xs font-medium text-[#2D2622] cursor-pointer focus:outline-none focus:border-[#3A543D]"
        >
          <option value="auto">Auto-Detect</option>
          {TRANSLATION_TARGET_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.optionLabel}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={onSwap}
        disabled={!canSwap}
        aria-label="Swap source and target languages"
        title={
          sourceLang === 'auto'
            ? 'Pick a specific From language to swap'
            : 'Swap From and To languages'
        }
        className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] px-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] disabled:opacity-45 disabled:cursor-not-allowed text-[#2D2622] cursor-pointer shrink-0 transition-colors"
      >
        <ArrowLeftRight className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
      </button>

      <label className="inline-flex items-center gap-1 min-w-0 flex-1 sm:flex-initial max-w-full">
        <span className="text-[11px] font-medium text-[#6B5E55] shrink-0">To</span>
        <select
          aria-label="Target language"
          value={targetLang}
          onChange={(e) => onChangeTarget(e.target.value as TranslateTargetCode)}
          className="min-h-[40px] w-full sm:w-auto min-w-0 max-w-[116px] sm:max-w-[144px] truncate rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] px-2 py-1 text-xs font-medium text-[#2D2622] cursor-pointer focus:outline-none focus:border-[#3A543D]"
        >
          {TRANSLATION_TARGET_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.optionLabel}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
