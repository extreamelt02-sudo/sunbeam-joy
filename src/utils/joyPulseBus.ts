export type JoyPulseKind = 'ritual' | 'meadow' | 'bottle' | 'wave' | 'fireplace';

export interface JoyPulseEventDetail {
  kind: JoyPulseKind;
  regionLabel?: string;
  summary: string;
}

export const JOY_PULSE_EVENT_NAME = 'sunbeam-joy-pulse';

export function detectApproximateRegion(): {
  id: 'na' | 'sa' | 'eu' | 'af' | 'as' | 'oc';
  label: string;
  x: number;
  y: number;
} {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.startsWith('America/')) {
      const southMarkers = ['Sao_Paulo', 'Argentina', 'Buenos_Aires', 'Santiago', 'Bogota', 'Lima', 'Montevideo'];
      if (southMarkers.some((m) => tz.includes(m))) {
        return { id: 'sa', label: 'South America', x: 0.31, y: 0.69 };
      }
      return { id: 'na', label: 'North America', x: 0.22, y: 0.37 };
    }
    if (tz.startsWith('Europe/')) {
      return { id: 'eu', label: 'Europe', x: 0.52, y: 0.31 };
    }
    if (tz.startsWith('Africa/')) {
      return { id: 'af', label: 'Africa', x: 0.53, y: 0.55 };
    }
    if (tz.startsWith('Australia/') || tz.startsWith('Pacific/Auckland')) {
      return { id: 'oc', label: 'Oceania', x: 0.82, y: 0.72 };
    }
    if (tz.startsWith('Asia/')) {
      return { id: 'as', label: 'Asia', x: 0.74, y: 0.39 };
    }
  } catch {
    // Fallback below
  }
  return { id: 'eu', label: 'Global Neighbor', x: 0.52, y: 0.34 };
}

export function emitJoyPulse(kind: JoyPulseKind, summary: string, regionLabel?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<JoyPulseEventDetail>(JOY_PULSE_EVENT_NAME, {
      detail: { kind, summary, regionLabel },
    }),
  );
}
