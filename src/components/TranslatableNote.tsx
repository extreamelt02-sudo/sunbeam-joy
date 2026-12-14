import { useEffect, useState } from 'react';
import { CozyTranslationResult } from '../utils/cozyTranslate';

interface TranslatableNoteProps {
  text: string;
  fallbackText?: string;
  enabled: boolean;
  translations: Record<string, CozyTranslationResult>;
  quoteWrapped?: boolean;
  className?: string;
  toggleClassName?: string;
}

export function TranslatableNote({
  text,
  fallbackText = '',
  enabled,
  translations,
  quoteWrapped = false,
  className = '',
  toggleClassName = '',
}: TranslatableNoteProps) {
  const [showOriginal, setShowOriginal] = useState(false);
  const cleanOriginal = text.replace(/\s+/g, ' ').trim();

  useEffect(() => {
    setShowOriginal(false);
  }, [cleanOriginal]);

  if (!cleanOriginal) {
    return <span className={className}>{fallbackText}</span>;
  }

  const entry = enabled ? translations[cleanOriginal] : undefined;
  const hasDifferentTranslation = Boolean(
    enabled &&
      entry &&
      !entry.fallbackUsed &&
      entry.translatedText &&
      entry.translatedText !== cleanOriginal,
  );

  const hasFallbackNotice = Boolean(
    enabled && entry && entry.fallbackUsed && entry.detectedLang !== entry.targetLang,
  );

  const displayedText =
    hasDifferentTranslation && !showOriginal && entry
      ? entry.translatedText
      : cleanOriginal;

  const formattedText = quoteWrapped ? `“${displayedText}”` : displayedText;
  const targetName = entry?.targetLangLabel || 'Target';

  return (
    <span className="inline-flex flex-col gap-1 min-w-0 max-w-full">
      <span className={`break-words ${className}`}>{formattedText}</span>
      {hasDifferentTranslation && entry && (
        <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px] not-italic text-[#6B5E55] max-w-full">
          <span>
            {showOriginal
              ? `Original (${entry.langLabel})`
              : entry.mode === 'polished'
                ? 'Polished English'
                : `${entry.langLabel} → ${targetName}`}
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setShowOriginal((prev) => !prev)}
            className={`font-semibold text-[#3A543D] hover:underline cursor-pointer min-h-[28px] px-0.5 text-left ${toggleClassName}`}
          >
            {showOriginal ? `Show ${targetName}` : 'View original'}
          </button>
        </span>
      )}
      {!hasDifferentTranslation && hasFallbackNotice && entry && (
        <span className="text-[11px] not-italic text-[#6B5E55]">
          Translation unavailable — showing original ({entry.langLabel})
        </span>
      )}
    </span>
  );
}
