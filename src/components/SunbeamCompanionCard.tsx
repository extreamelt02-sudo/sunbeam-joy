import { CompanionAccessory, CompanionSpecies } from '../data/content';

export function CompanionIllustration({
  species,
  accessory,
  napping,
  className = 'w-28 h-28',
}: {
  species: CompanionSpecies;
  accessory: CompanionAccessory;
  napping?: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 140 140" className={className} aria-hidden="true">
      {/* Cushion Accessory behind companion */}
      {accessory === 'cushion' && (
        <ellipse cx="70" cy="116" rx="50" ry="14" fill="#E3ECE4" stroke="#3A543D" strokeWidth="2.2" />
      )}

      {/* Soft ground shadow */}
      {accessory !== 'cushion' && (
        <ellipse cx="70" cy="118" rx="38" ry="8" fill="#E4DACE" />
      )}

      {species === 'cat' && (
        <g>
          {/* Tail */}
          <path
            d="M100 100 Q124 94 120 74"
            fill="none"
            stroke="#2D2622"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Body */}
          <ellipse cx="70" cy="92" rx="32" ry="24" fill="#F2ECE1" stroke="#2D2622" strokeWidth="2.4" />
          {/* Head */}
          <circle cx="70" cy="58" r="24" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2.4" />
          {/* Ears */}
          <polygon points="48,44 53,24 64,37" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2.2" />
          <polygon points="92,44 87,24 76,37" fill="#E6C6A8" stroke="#2D2622" strokeWidth="2.2" />
          {/* Eyes */}
          {napping ? (
            <>
              <path d="M56 58 Q61 62 65 58" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M75 58 Q80 62 84 58" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="60" cy="57" r="2.6" fill="#2D2622" />
              <circle cx="80" cy="57" r="2.6" fill="#2D2622" />
            </>
          )}
          {/* Nose & Blush */}
          <polygon points="68,63 72,63 70,66" fill="#AC5338" />
          <circle cx="53" cy="63" r="3.5" fill="#F7D2C6" />
          <circle cx="87" cy="63" r="3.5" fill="#F7D2C6" />
        </g>
      )}

      {species === 'sprout' && (
        <g>
          {/* Terracotta Pot */}
          <polygon points="46,78 94,78 88,114 52,114" fill="#C86D51" stroke="#2D2622" strokeWidth="2.4" />
          <rect x="42" y="72" width="56" height="9" rx="3" fill="#D98268" stroke="#2D2622" strokeWidth="2.2" />
          {/* Stem & Leaves */}
          <path d="M70 72 Q70 50 70 40" fill="none" stroke="#3A543D" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="55" cy="46" rx="16" ry="9" transform="rotate(-24 55 46)" fill="#7D9B82" stroke="#2D2622" strokeWidth="2.2" />
          <ellipse cx="85" cy="46" rx="16" ry="9" transform="rotate(24 85 46)" fill="#7D9B82" stroke="#2D2622" strokeWidth="2.2" />
          {/* Cute pot face */}
          {napping ? (
            <>
              <path d="M58 94 Q62 97 65 94" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
              <path d="M75 94 Q78 97 82 94" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="61" cy="94" r="2.3" fill="#2D2622" />
              <circle cx="79" cy="94" r="2.3" fill="#2D2622" />
              <path d="M67 98 Q70 101 73 98" fill="none" stroke="#2D2622" strokeWidth="2" strokeLinecap="round" />
            </>
          )}
        </g>
      )}

      {species === 'fox' && (
        <g>
          {/* Fluffy Tail */}
          <path d="M98 102 Q128 84 114 66 Q100 72 92 94" fill="#D4744A" stroke="#2D2622" strokeWidth="2.2" />
          {/* Body */}
          <ellipse cx="70" cy="94" rx="30" ry="22" fill="#D4744A" stroke="#2D2622" strokeWidth="2.4" />
          <ellipse cx="70" cy="98" rx="16" ry="14" fill="#FFFDF9" />
          {/* Head */}
          <ellipse cx="70" cy="58" rx="25" ry="21" fill="#D4744A" stroke="#2D2622" strokeWidth="2.4" />
          <path d="M48 62 Q70 78 92 62 Q70 76 48 62" fill="#FFFDF9" />
          {/* Ears */}
          <polygon points="48,45 50,22 65,37" fill="#D4744A" stroke="#2D2622" strokeWidth="2.2" />
          <polygon points="92,45 90,22 75,37" fill="#D4744A" stroke="#2D2622" strokeWidth="2.2" />
          {/* Eyes */}
          {napping ? (
            <>
              <path d="M56 56 Q61 60 65 56" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M75 56 Q80 60 84 56" fill="none" stroke="#2D2622" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="60" cy="55" r="2.5" fill="#2D2622" />
              <circle cx="80" cy="55" r="2.5" fill="#2D2622" />
            </>
          )}
          <circle cx="70" cy="64" r="3" fill="#2D2622" />
        </g>
      )}

      {/* Accessories */}
      {accessory === 'scarf' && (
        <g>
          <rect x="48" y="75" width="44" height="10" rx="5" fill="#AC5338" stroke="#2D2622" strokeWidth="2" />
          <rect x="76" y="81" width="10" height="16" rx="3" fill="#AC5338" stroke="#2D2622" strokeWidth="2" />
        </g>
      )}

      {accessory === 'hat' && (
        <g>
          <ellipse cx="70" cy="34" rx="26" ry="6" fill="#E5B869" stroke="#2D2622" strokeWidth="2" />
          <path d="M56 33 Q70 15 84 33 Z" fill="#E5B869" stroke="#2D2622" strokeWidth="2" />
        </g>
      )}

      {accessory === 'teacup' && (
        <g>
          <path d="M22 96 H42 V110 C42 114 37 117 32 117 C27 117 22 114 22 110 Z" fill="#FFFDF9" stroke="#2D2622" strokeWidth="2" />
          <path d="M28 89 Q26 83 30 78 M35 89 Q33 83 37 78" fill="none" stroke="#7D9B82" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {accessory === 'collar' && (
        <g>
          <path d="M52 78 Q70 84 88 78" fill="none" stroke="#3A543D" strokeWidth="4" strokeLinecap="round" />
          <circle cx="70" cy="83" r="4" fill="#E5B869" stroke="#2D2622" strokeWidth="1.6" />
        </g>
      )}

      {/* Sleep Zzz when napping */}
      {napping && (
        <text x="98" y="34" fill="#6B5E55" fontSize="14" fontFamily="Fraunces, serif" fontWeight="600">
          z z
        </text>
      )}
    </svg>
  );
}
