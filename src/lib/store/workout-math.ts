import type { MuscleGroup, WorkoutEntry, WorkoutSet } from '@/lib/gym-types';

export interface NewWeightRecord {
  exerciseName: string;
  muscleGroup?: MuscleGroup;
  previousWeight: number;
  newWeight: number;
  improvement: number;
  bestReps: number;
}

export function setsTopWeight(sets: WorkoutSet[]): number {
  return sets.reduce(
    (max, s) => (Number.isFinite(s.weight) && s.weight > max ? s.weight : max),
    0
  );
}

export function detectNewWeightRecord({
  exerciseName,
  muscleGroup,
  previousMaxWeight,
  sets,
}: {
  exerciseName: string;
  muscleGroup?: MuscleGroup;
  previousMaxWeight: number;
  sets: WorkoutSet[];
}): NewWeightRecord | null {
  if (previousMaxWeight <= 0) return null;

  const newWeight = setsTopWeight(sets);
  if (newWeight <= previousMaxWeight) return null;

  const bestReps = sets.reduce(
    (max, s) => (s.weight === newWeight && s.reps > max ? s.reps : max),
    0
  );
  const improvement = Math.round((newWeight - previousMaxWeight) * 100) / 100;

  return {
    exerciseName,
    muscleGroup,
    previousWeight: previousMaxWeight,
    newWeight,
    improvement,
    bestReps,
  };
}

export function bestSet(entries: WorkoutEntry[]) {
  let best = { weight: 0, reps: 0 };
  entries.forEach((e) =>
    e.sets.forEach((s) => {
      if (
        s.weight > best.weight ||
        (s.weight === best.weight && s.reps > best.reps)
      ) {
        best = { weight: s.weight, reps: s.reps };
      }
    })
  );
  return best;
}

export function epley1RM(weight: number, reps: number) {
  if (reps <= 0 || weight <= 0) return 0;
  return weight * (1 + reps / 30);
}

export function entryTopWeight(e: WorkoutEntry) {
  const isCardio = e.sets.some((s) => s.durationMinutes !== undefined);
  if (isCardio) {
    return e.sets.reduce((m, s) => Math.max(m, s.distanceKm ?? 0), 0);
  }
  return e.sets.reduce((m, s) => Math.max(m, s.weight), 0);
}

export function entryVolume(e: WorkoutEntry) {
  const isCardio = e.sets.some((s) => s.durationMinutes !== undefined);
  if (isCardio) {
    return e.sets.reduce((m, s) => m + (s.durationMinutes ?? 0), 0);
  }
  return e.sets.reduce((m, s) => m + s.weight * s.reps, 0);
}

export function entryBest1RM(e: WorkoutEntry) {
  return e.sets.reduce((m, s) => Math.max(m, epley1RM(s.weight, s.reps)), 0);
}

export function entryTotalDistance(e: WorkoutEntry): number {
  return e.sets.reduce((m, s) => m + (s.distanceKm ?? 0), 0);
}

export function entryTotalDuration(e: WorkoutEntry): number {
  return e.sets.reduce((m, s) => m + (s.durationMinutes ?? 0), 0);
}
