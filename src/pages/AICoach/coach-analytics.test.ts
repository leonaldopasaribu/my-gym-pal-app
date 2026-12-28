import { describe, expect, it } from 'vitest';
import type { WorkoutEntry } from '@/lib/gym-types';
import {
  buildCoachingContext,
  detectStrengthPlateau,
  detectTag,
} from './coach-analytics';

function makeSession(date: string, weight: number, reps = 10): WorkoutEntry {
  return {
    id: `w-${date}`,
    exerciseId: 'ex-1',
    date,
    sets: [{ id: 's-1', weight, reps }],
    createdAt: Date.parse(`${date}T10:00:00Z`),
  };
}

describe('detectStrengthPlateau', () => {
  it('should detect a plateau when e1RM remains flat across 4 recent sessions without a new PR', () => {
    const referenceDate = new Date('2026-12-28T12:00:00Z');
    const sessions = [
      makeSession('2026-11-01', 60, 10),
      makeSession('2026-12-10', 60, 10),
      makeSession('2026-12-15', 60, 10),
      makeSession('2026-12-20', 60, 10),
      makeSession('2026-12-25', 60, 10),
    ];

    const result = detectStrengthPlateau(sessions, referenceDate);

    expect(result.plateau).toBe(true);
    expect(result.reason).toContain('e1RM flat');
  });

  it('should report progressing when a new PR is achieved inside the 21-day window', () => {
    const referenceDate = new Date('2026-12-28T12:00:00Z');
    const sessions = [
      makeSession('2026-11-01', 50, 10),
      makeSession('2026-12-10', 55, 10),
      makeSession('2026-12-15', 55, 10),
      makeSession('2026-12-20', 57.5, 10),
      makeSession('2026-12-25', 60, 10),
    ];

    const result = detectStrengthPlateau(sessions, referenceDate);

    expect(result.plateau).toBe(false);
    expect(result.reason).toBe('new PR achieved in window');
  });
});

describe('detectTag', () => {
  it('should classify reply tags based on coaching keywords', () => {
    expect(detectTag('Latihan kamu lagi plateau di bench press')).toBe(
      'plateau'
    );
    expect(detectTag('Ini program latihan minggu depan')).toBe('plan');
    expect(detectTag('Progress kamu makin solid')).toBe('good');
    expect(detectTag('Catatan singkat soal tidur')).toBe('info');
  });
});

describe('buildCoachingContext', () => {
  it('should include user body profile metrics when profile data is provided', () => {
    const context = buildCoachingContext([], [], [], {
      userId: 'u-1',
      gender: 'male',
      birthDate: '1998-06-15',
      heightCm: 173,
      weightKg: 80,
      previousWeightKg: null,
      fitnessGoal: 'lose_weight',
      weightUpdatedAt: null,
      onboardingCompletedAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    });

    expect(context).toContain('PROFIL TUBUH USER');
    expect(context).toContain('Tinggi: 173 cm');
    expect(context).toContain('Berat: 80 kg');
    expect(context).toContain('Goal: Lose Weight');
  });
});
