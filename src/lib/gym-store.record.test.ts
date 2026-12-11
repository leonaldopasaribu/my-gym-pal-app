import { describe, expect, it } from 'vitest';
import { detectNewWeightRecord, setsTopWeight } from './gym-store';
import type { WorkoutSet } from './gym-types';

describe('detectNewWeightRecord', () => {
  it('should return new record details when set weight exceeds previous all-time max', () => {
    const sets: WorkoutSet[] = [
      { id: '1', reps: 10, weight: 15 },
      { id: '2', reps: 8, weight: 20 },
    ];

    const record = detectNewWeightRecord({
      exerciseName: 'Bench Press',
      muscleGroup: 'Chest',
      previousMaxWeight: 10,
      sets,
    });

    expect(record).toEqual({
      exerciseName: 'Bench Press',
      muscleGroup: 'Chest',
      previousWeight: 10,
      newWeight: 20,
      improvement: 10,
      bestReps: 8,
    });
  });

  it('should return null when exercise has no previous weight record', () => {
    const sets: WorkoutSet[] = [{ id: '1', reps: 8, weight: 20 }];

    const record = detectNewWeightRecord({
      exerciseName: 'Bench Press',
      muscleGroup: 'Chest',
      previousMaxWeight: 0,
      sets,
    });

    expect(record).toBeNull();
  });

  it('should return null when new top weight equals or stays below previous record', () => {
    const equalSets: WorkoutSet[] = [{ id: '1', reps: 10, weight: 10 }];
    const lowerSets: WorkoutSet[] = [{ id: '2', reps: 12, weight: 7.5 }];

    const equalRecord = detectNewWeightRecord({
      exerciseName: 'Bench Press',
      previousMaxWeight: 10,
      sets: equalSets,
    });
    const lowerRecord = detectNewWeightRecord({
      exerciseName: 'Bench Press',
      previousMaxWeight: 10,
      sets: lowerSets,
    });

    expect(equalRecord).toBeNull();
    expect(lowerRecord).toBeNull();
  });

  it('should pick highest reps at top weight and round decimal gains when multiple sets match', () => {
    const sets: WorkoutSet[] = [
      { id: '1', reps: 6, weight: 12.5 },
      { id: '2', reps: 10, weight: 12.5 },
      { id: '3', reps: 12, weight: 10 },
    ];

    const record = detectNewWeightRecord({
      exerciseName: 'Dumbbell Curl',
      muscleGroup: 'Biceps',
      previousMaxWeight: 12.2,
      sets,
    });

    expect(record).toEqual({
      exerciseName: 'Dumbbell Curl',
      muscleGroup: 'Biceps',
      previousWeight: 12.2,
      newWeight: 12.5,
      improvement: 0.3,
      bestReps: 10,
    });
  });
});

describe('setsTopWeight', () => {
  it('should return highest finite weight when given multiple sets', () => {
    const sets: WorkoutSet[] = [
      { id: '1', reps: 8, weight: 10 },
      { id: '2', reps: 6, weight: 22.5 },
      { id: '3', reps: 10, weight: 15 },
    ];

    const top = setsTopWeight(sets);

    expect(top).toBe(22.5);
  });
});
