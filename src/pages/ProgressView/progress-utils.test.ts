import { describe, expect, it } from 'vitest';
import type { WorkoutEntry } from '@/lib/gym-types';
import {
  buildProgressPoints,
  computeProgressSummary,
  filterPointsByRange,
  formatMetricDelta,
  minutesToMMSS,
} from './progress-utils';

const SAMPLE_WORKOUTS: WorkoutEntry[] = [
  {
    id: 'w1',
    exerciseId: 'ex-bench',
    date: '2026-08-01',
    sets: [{ id: 's1', reps: 10, weight: 60 }],
    createdAt: 1,
  },
  {
    id: 'w2',
    exerciseId: 'ex-bench',
    date: '2026-11-01',
    sets: [{ id: 's2', reps: 10, weight: 75 }],
    createdAt: 2,
  },
  {
    id: 'w3',
    exerciseId: 'ex-bench',
    date: '2026-12-05',
    sets: [{ id: 's3', reps: 10, weight: 80 }],
    createdAt: 3,
  },
  {
    id: 'c1',
    exerciseId: 'ex-run',
    date: '2026-12-01',
    sets: [
      { id: 'cs1', reps: 1, weight: 0, durationMinutes: 20, distanceKm: 2 },
    ],
    createdAt: 4,
  },
  {
    id: 'c2',
    exerciseId: 'ex-run',
    date: '2026-12-08',
    sets: [
      { id: 'cs2', reps: 1, weight: 0, durationMinutes: 18, distanceKm: 2 },
    ],
    createdAt: 5,
  },
];

describe('progress-utils', () => {
  it('should filter progress points by 1M 3M and All ranges when reference date is given', () => {
    const points = buildProgressPoints(SAMPLE_WORKOUTS, 'ex-bench');

    const oneMonth = filterPointsByRange(points, '1m', '2026-12-11');
    const threeMonths = filterPointsByRange(points, '3m', '2026-12-11');
    const allTime = filterPointsByRange(points, 'all', '2026-12-11');

    expect(oneMonth.map((p) => p.id)).toEqual(['w3']);
    expect(threeMonths.map((p) => p.id)).toEqual(['w2', 'w3']);
    expect(allTime.map((p) => p.id)).toEqual(['w1', 'w2', 'w3']);
  });

  it('should compute highest peak positive trend and overall percentage for strength metrics when weight rises', () => {
    const points = buildProgressPoints(SAMPLE_WORKOUTS, 'ex-bench');

    const summary = computeProgressSummary(points, 'top');

    expect(summary.latest?.top).toBe(80);
    expect(summary.best?.top).toBe(80);
    expect(summary.delta).toBe(5);
    expect(summary.isPositiveTrend).toBe(true);
    expect(summary.overallChangePct).toBe(33);
  });

  it('should treat lower pace as faster best and positive improvement when cardio pace drops', () => {
    const points = buildProgressPoints(SAMPLE_WORKOUTS, 'ex-run');

    const summary = computeProgressSummary(points, 'pace');

    expect(summary.best?.id).toBe('c2');
    expect(summary.latest?.pace).toBe(9);
    expect(summary.isPositiveTrend).toBe(true);
    expect(formatMetricDelta('pace', summary.delta)).toBe('-1:00');
    expect(minutesToMMSS(9.5)).toBe('9:30');
  });
});
