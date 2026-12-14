import { safeReadStorageString, safeWriteStorageString } from './storage';

const ACTIVITY_HEATMAP_KEY = 'sunbeam_activity_heatmap_v1';
const ACTIVITY_HEATMAP_EVENT = 'sunbeam-activity-heatmap-update';

export type ActivityHeatmapKind = 'care' | 'game' | 'study' | 'song' | 'quest';

export type ActivityHeatmapMap = Record<string, number>;

export interface HeatmapDayCell {
  dateKey: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function getLocalCalendarDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function readActivityHeatmap(): ActivityHeatmapMap {
  const raw = safeReadStorageString(ACTIVITY_HEATMAP_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: ActivityHeatmapMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        out[k] = Math.min(999, Math.round(v));
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeActivityHeatmap(map: ActivityHeatmapMap): void {
  // Keep recent 140 days so localStorage stays lean
  const sortedKeys = Object.keys(map).sort().slice(-140);
  const trimmed: ActivityHeatmapMap = {};
  for (const key of sortedKeys) {
    trimmed[key] = map[key];
  }
  safeWriteStorageString(ACTIVITY_HEATMAP_KEY, JSON.stringify(trimmed));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ACTIVITY_HEATMAP_EVENT, { detail: trimmed }));
  }
}

export function recordActivityHeatmapAction(
  _kind: ActivityHeatmapKind,
  amount = 1,
  date = new Date(),
): ActivityHeatmapMap {
  const key = getLocalCalendarDateKey(date);
  const current = readActivityHeatmap();
  const nextCount = Math.min(999, (current[key] ?? 0) + Math.max(1, Math.round(amount)));
  const updated = { ...current, [key]: nextCount };
  writeActivityHeatmap(updated);
  return updated;
}

export function mergeActivityHeatmap(incoming: ActivityHeatmapMap): ActivityHeatmapMap {
  const current = readActivityHeatmap();
  const merged: ActivityHeatmapMap = { ...current };
  for (const [k, v] of Object.entries(incoming)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      merged[k] = Math.min(999, Math.max(merged[k] ?? 0, Math.round(v)));
    }
  }
  writeActivityHeatmap(merged);
  return merged;
}

export function getLast84DaysHeatmap(map?: ActivityHeatmapMap, referenceDate = new Date()): HeatmapDayCell[] {
  const source = map ?? readActivityHeatmap();
  const cells: HeatmapDayCell[] = [];
  const base = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  for (let offset = 83; offset >= 0; offset--) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - offset);
    const dateKey = getLocalCalendarDateKey(dt);
    const count = source[dateKey] ?? 0;
    const level: 0 | 1 | 2 | 3 | 4 =
      count <= 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4;
    cells.push({ dateKey, count, level });
  }
  return cells;
}

export function subscribeActivityHeatmap(callback: (map: ActivityHeatmapMap) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback(readActivityHeatmap());
  window.addEventListener(ACTIVITY_HEATMAP_EVENT, handler);
  return () => window.removeEventListener(ACTIVITY_HEATMAP_EVENT, handler);
}
