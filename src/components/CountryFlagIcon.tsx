import { Globe2 } from 'lucide-react';
import { FLAG_SPECS } from '../utils/countryFlagCanvas';

interface CountryFlagIconProps {
  code: string;
  className?: string;
}

export function CountryFlagIcon({ code, className = 'w-4 h-3 shrink-0' }: CountryFlagIconProps) {
  const upper = (code || '').toUpperCase();
  const spec = FLAG_SPECS[upper];

  if (!spec) {
    return (
      <Globe2
        className="w-3.5 h-3.5 text-[#3A543D] shrink-0"
        aria-hidden="true"
      />
    );
  }

  return (
    <svg
      viewBox="0 0 24 16"
      aria-hidden="true"
      className={`${className} rounded-[2px] border border-[#D4C6B2] overflow-hidden`}
    >
      {spec.kind === 'h' &&
        spec.colors.map((fill, i) => {
          const h = 16 / spec.colors.length;
          return <rect key={i} x={0} y={i * h} width={24} height={h + 0.2} fill={fill} />;
        })}

      {spec.kind === 'v' &&
        spec.colors.map((fill, i) => {
          const w = 24 / spec.colors.length;
          return <rect key={i} x={i * w} y={0} width={w + 0.2} height={16} fill={fill} />;
        })}

      {spec.kind === 'circle' && (
        <>
          <rect x={0} y={0} width={24} height={16} fill={spec.bg} />
          <circle cx={12} cy={8} r={4.2} fill={spec.circle} />
        </>
      )}

      {spec.kind === 'cross' && (
        <>
          <rect x={0} y={0} width={24} height={16} fill={spec.bg} />
          <rect x={spec.offset ? 6.5 : 10} y={0} width={3.6} height={16} fill={spec.cross} />
          <rect x={0} y={6.2} width={24} height={3.6} fill={spec.cross} />
          {spec.inner && (
            <>
              <rect x={spec.offset ? 7.4 : 10.9} y={0} width={1.8} height={16} fill={spec.inner} />
              <rect x={0} y={7.1} width={24} height={1.8} fill={spec.inner} />
            </>
          )}
        </>
      )}

      {spec.kind === 'canton' && (
        <>
          {spec.stripes.map((fill, i) => {
            const h = 16 / spec.stripes.length;
            return <rect key={i} x={0} y={i * h} width={24} height={h + 0.2} fill={fill} />;
          })}
          <rect x={0} y={0} width={11} height={8.5} fill={spec.canton} />
          <circle cx={4} cy={3} r={0.9} fill={spec.accent} />
          <circle cx={7.5} cy={3} r={0.9} fill={spec.accent} />
          <circle cx={5.75} cy={5.6} r={0.9} fill={spec.accent} />
        </>
      )}

      {spec.kind === 'canada' && (
        <>
          <rect x={0} y={0} width={6} height={16} fill="#D80621" />
          <rect x={6} y={0} width={12} height={16} fill="#FFFFFF" />
          <rect x={18} y={0} width={6} height={16} fill="#D80621" />
          <circle cx={12} cy={8} r={2.8} fill="#D80621" />
        </>
      )}

      {spec.kind === 'swiss' && (
        <>
          <rect x={0} y={0} width={24} height={16} fill="#D52B1E" />
          <rect x={10.5} y={3.5} width={3} height={9} fill="#FFFFFF" />
          <rect x={7.5} y={6.5} width={9} height={3} fill="#FFFFFF" />
        </>
      )}

      {spec.kind === 'brazil' && (
        <>
          <rect x={0} y={0} width={24} height={16} fill="#009B3A" />
          <polygon points="12,2 21,8 12,14 3,8" fill="#FEDF00" />
          <circle cx={12} cy={8} r={3} fill="#002776" />
        </>
      )}

      {spec.kind === 'korea' && (
        <>
          <rect x={0} y={0} width={24} height={16} fill="#FFFFFF" />
          <path d="M12,4.2 A3.8,3.8 0 0,1 12,11.8 A1.9,1.9 0 0,1 12,8 A1.9,1.9 0 0,0 12,4.2 Z" fill="#CD2E3A" />
          <path d="M12,11.8 A3.8,3.8 0 0,1 12,4.2 A1.9,1.9 0 0,1 12,8 A1.9,1.9 0 0,0 12,11.8 Z" fill="#0047A0" />
        </>
      )}

      {spec.kind === 'uk' && (
        <>
          <rect x={0} y={0} width={24} height={16} fill="#012169" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" strokeWidth={2.4} />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#C8102E" strokeWidth={1.1} />
          <rect x={10} y={0} width={4} height={16} fill="#FFFFFF" />
          <rect x={0} y={6} width={24} height={4} fill="#FFFFFF" />
          <rect x={10.8} y={0} width={2.4} height={16} fill="#C8102E" />
          <rect x={0} y={6.8} width={24} height={2.4} fill="#C8102E" />
        </>
      )}

      {spec.kind === 'greece' && (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={0} y={i * 3.2} width={24} height={3.3} fill={i % 2 === 0 ? '#0D5EAF' : '#FFFFFF'} />
          ))}
          <rect x={0} y={0} width={9.6} height={9.6} fill="#0D5EAF" />
          <rect x={3.8} y={0} width={2} height={9.6} fill="#FFFFFF" />
          <rect x={0} y={3.8} width={9.6} height={2} fill="#FFFFFF" />
        </>
      )}

      {spec.kind === 'tri' && (
        <>
          <rect x={0} y={0} width={24} height={8} fill={spec.top} />
          <rect x={0} y={8} width={24} height={8} fill={spec.bot} />
          <polygon points="0,0 11,8 0,16" fill={spec.left} />
        </>
      )}
    </svg>
  );
}

interface CountryLabelProps {
  code: string;
  name?: string;
  className?: string;
}

export function CountryLabel({ code, name, className = '' }: CountryLabelProps) {
  const cleanName = (name || '').trim() || 'Worldwide';
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <CountryFlagIcon code={code} />
      <span>{cleanName}</span>
    </span>
  );
}
