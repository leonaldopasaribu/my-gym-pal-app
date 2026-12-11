import {
  entryBest1RM,
  entryTopWeight,
  entryTotalDistance,
  entryTotalDuration,
  entryVolume,
} from '@/lib/gym-store';
import type { WorkoutEntry } from '@/lib/gym-types';

export type StrengthMetric = 'top' | 'volume' | 'e1rm';
export type CardioMetric = 'duration' | 'distance' | 'pace';
export type ProgressMetric = StrengthMetric | CardioMetric;
export type TimeRange = '1m' | '3m' | 'all';

export interface ProgressPoint {
  id: string;
  isoDate: string;
  date: string;
  fullDate: string;
  setsCount: number;
  top: number;
  volume: number;
  e1rm: number;
  duration: number;
  distance: number;
  pace: number;
}

export const METRIC_LABEL: Record<ProgressMetric, string> = {
  top: 'Top Set Weight',
  volume: 'Total Volume',
  e1rm: 'Estimated 1RM',
  duration: 'Total Duration',
  distance: 'Total Distance',
  pace: 'Average Pace',
};

export const METRIC_UNIT: Record<ProgressMetric, string> = {
  top: 'kg',
  volume: 'kg',
  e1rm: 'kg',
  duration: 'min',
  distance: 'km',
  pace: '/km',
};

export const STRENGTH_METRICS: readonly {
  value: StrengthMetric;
  label: string;
}[] = [
  { value: 'top', label: 'Top' },
  { value: 'volume', label: 'Volume' },
  { value: 'e1rm', label: 'e1RM' },
];

export const CARDIO_METRICS: readonly {
  value: CardioMetric;
  label: string;
}[] = [
  { value: 'duration', label: 'Duration' },
  { value: 'distance', label: 'Distance' },
  { value: 'pace', label: 'Pace' },
];

export const TIME_RANGE_OPTIONS: readonly {
  value: TimeRange;
  label: string;
}[] = [
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: 'all', label: 'All' },
];

export function minutesToMMSS(value: number): string {
  const totalSeconds = Math.round(value * 60);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function formatMetricValue(
  metric: ProgressMetric,
  value?: number
): string {
  if (value === undefined || Number.isNaN(value) || value === 0) return '—';
  if (metric === 'pace') return minutesToMMSS(value);
  const rounded = Math.round(value * 10) / 10;
  return rounded.toLocaleString();
}

export function formatMetricDelta(
  metric: ProgressMetric,
  delta: number
): string {
  if (metric === 'pace') {
    if (Math.abs(delta) < 0.01) return '0:00';
    return `${delta > 0 ? '+' : '-'}${minutesToMMSS(Math.abs(delta))}`;
  }
  const rounded = Math.round(delta * 10) / 10;
  if (rounded === 0) return '0';
  return `${rounded > 0 ? '+' : ''}${rounded.toLocaleString()}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso.slice(5);
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
  }).format(d);
}

export function formatFullDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function buildProgressPoints(
  workouts: WorkoutEntry[],
  exerciseId: string
): ProgressPoint[] {
  return workouts
    .filter((w) => w.exerciseId === exerciseId)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((w) => {
      const duration = entryTotalDuration(w);
      const distance = entryTotalDistance(w);
      return {
        id: w.id,
        isoDate: w.date,
        date: formatShortDate(w.date),
        fullDate: formatFullDate(w.date),
        setsCount: w.sets.length,
        top: entryTopWeight(w),
        volume: entryVolume(w),
        e1rm: Math.round(entryBest1RM(w) * 10) / 10,
        duration,
        distance: Math.round(distance * 100) / 100,
        pace: distance > 0 ? Math.round((duration / distance) * 100) / 100 : 0,
      };
    });
}

export function filterPointsByRange(
  points: ProgressPoint[],
  range: TimeRange,
  referenceIsoDate: string
): ProgressPoint[] {
  if (range === 'all') return points;
  const days = range === '1m' ? 30 : 90;
  const cutoff = new Date(`${referenceIsoDate}T00:00:00`);
  cutoff.setDate(cutoff.getDate() - days);
  cutoff.setMinutes(cutoff.getMinutes() - cutoff.getTimezoneOffset());
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  return points.filter((p) => p.isoDate >= cutoffIso);
}

export function computeProgressSummary(
  points: ProgressPoint[],
  metric: ProgressMetric
) {
  const validPoints =
    metric === 'pace' ? points.filter((p) => p.pace > 0) : points;
  const isPace = metric === 'pace';

  if (validPoints.length === 0) {
    return {
      chartPoints: validPoints,
      latest: null as ProgressPoint | null,
      best: null as ProgressPoint | null,
      delta: 0,
      hasDelta: false,
      isPositiveTrend: false,
      isNegativeTrend: false,
      overallChangePct: null as number | null,
    };
  }

  const latest = validPoints[validPoints.length - 1];
  const prev =
    validPoints.length >= 2 ? validPoints[validPoints.length - 2] : null;
  const first = validPoints[0];

  const best = validPoints.reduce((acc, cur) => {
    const curVal = cur[metric];
    const accVal = acc[metric];
    if (isPace) return curVal < accVal ? cur : acc;
    return curVal > accVal ? cur : acc;
  }, validPoints[0]);

  const delta = prev ? latest[metric] - prev[metric] : 0;
  const isPositiveTrend = prev ? (isPace ? delta < 0 : delta > 0) : false;
  const isNegativeTrend = prev ? (isPace ? delta > 0 : delta < 0) : false;

  let overallChangePct: number | null = null;
  if (validPoints.length >= 2 && first[metric] > 0) {
    const rawPct = ((latest[metric] - first[metric]) / first[metric]) * 100;
    // For pace, lower is better so negate pct so improvement shows positive
    const directionalPct = isPace ? -rawPct : rawPct;
    overallChangePct = Math.round(directionalPct);
  }

  return {
    chartPoints: validPoints,
    latest,
    best,
    delta,
    hasDelta: Boolean(prev),
    isPositiveTrend,
    isNegativeTrend,
    overallChangePct,
  };
}
