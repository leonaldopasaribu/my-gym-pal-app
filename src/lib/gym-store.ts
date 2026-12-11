// gym-store.ts

import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/use-auth';
import { Utils } from '@/lib/utils';
import {
  computeNextProfileWeightState,
  parseFitnessGoal,
  parseGender,
  type FitnessGoal,
  type Gender,
  type UserProfile,
} from '@/lib/body-metrics';
import type {
  Exercise,
  MuscleGroup,
  WorkoutEntry,
  WorkoutSet,
} from './gym-types';

const SEED: Omit<Exercise, 'id' | 'createdAt'>[] = [
  { name: 'Bench Press', muscleGroup: 'Chest' },
  { name: 'Back Squat', muscleGroup: 'Legs' },
  { name: 'Deadlift', muscleGroup: 'Back' },
];

const LEGACY_EX = 'ironlog.exercises.v1';
const LEGACY_WO = 'ironlog.workouts.v1';
const MIGRATED_FLAG = 'ironlog.migrated.v1';

interface DbExercise {
  id: string;
  user_id: string;
  name: string;
  muscle_group: string;
  notes: string | null;
  created_at: string;
}

interface DbWorkout {
  id: string;
  user_id: string;
  exercise_id: string;
  date: string;
  sets: WorkoutSet[];
  note: string | null;
  created_at: string;
}

/** Shape of the rows persisted by the pre-Supabase (localStorage) version. */
interface LegacyExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  notes?: string | null;
}

interface LegacyWorkout {
  exerciseId: string;
  date: string;
  sets: WorkoutSet[];
  note?: string | null;
}

/** Columns we actually write back when patching an exercise row. */
interface ExerciseDbPatch {
  name?: string;
  muscle_group?: MuscleGroup;
  notes?: string | null;
}

/** Columns we actually write back when patching a workout row. */
interface WorkoutDbPatch {
  exercise_id?: string;
  date?: string;
  sets?: Json;
  note?: string | null;
}

const fromDbEx = (r: DbExercise): Exercise => ({
  id: r.id,
  name: r.name,
  muscleGroup: r.muscle_group as MuscleGroup,
  notes: r.notes ?? undefined,
  createdAt: new Date(r.created_at).getTime(),
});

const fromDbWo = (r: DbWorkout): WorkoutEntry => ({
  id: r.id,
  exerciseId: r.exercise_id,
  date: r.date,
  sets: Array.isArray(r.sets) ? r.sets : [],
  note: r.note ?? undefined,
  createdAt: new Date(r.created_at).getTime(),
});

async function migrateLocalData(userId: string) {
  if (typeof window === 'undefined') return;
  if (localStorage.getItem(MIGRATED_FLAG)) return;

  try {
    const rawEx = localStorage.getItem(LEGACY_EX);
    const rawWo = localStorage.getItem(LEGACY_WO);
    const localEx: LegacyExercise[] = rawEx ? JSON.parse(rawEx) : [];
    const localWo: LegacyWorkout[] = rawWo ? JSON.parse(rawWo) : [];

    const idMap: Record<string, string> = {};

    if (localEx.length > 0) {
      const rows = localEx.map((e) => ({
        user_id: userId,
        name: e.name,
        muscle_group: e.muscleGroup,
        notes: e.notes ?? null,
      }));
      const { data: inserted, error } = await supabase
        .from('exercises')
        .insert(rows)
        .select();
      if (error) throw error;
      inserted?.forEach((row, i: number) => {
        idMap[localEx[i].id] = row.id;
      });
    }

    if (localWo.length > 0) {
      const rows = localWo
        .filter((w) => idMap[w.exerciseId])
        .map((w) => ({
          user_id: userId,
          exercise_id: idMap[w.exerciseId],
          date: w.date,
          sets: w.sets as unknown as Json,
          note: w.note ?? null,
        }));
      if (rows.length) {
        const { error } = await supabase.from('workouts').insert(rows);
        if (error) throw error;
      }
    }

    localStorage.setItem(MIGRATED_FLAG, '1');
  } catch (e) {
    console.error('Migration failed:', e);
  }
}

async function ensureSeed(userId: string) {
  const seedKey = `ironlog.seeded.${userId}`;
  if (typeof window !== 'undefined' && localStorage.getItem(seedKey)) return;

  const { count } = await supabase
    .from('exercises')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  if ((count ?? 0) === 0) {
    await supabase.from('exercises').insert(
      SEED.map((s) => ({
        user_id: userId,
        name: s.name,
        muscle_group: s.muscleGroup,
      }))
    );
  }
  if (typeof window !== 'undefined') localStorage.setItem(seedKey, '1');
}

export function useExercises() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [items, setItems] = useState<Exercise[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setIsLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('exercises')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (!error && data) setItems((data as DbExercise[]).map(fromDbEx));
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!userId) {
        setItems([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      await migrateLocalData(userId);
      await ensureSeed(userId);
      if (!cancelled) {
        await refresh();
        setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, refresh]);

  const addExercise = async (
    e: Omit<Exercise, 'id' | 'createdAt'>
  ): Promise<Exercise | undefined> => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('exercises')
      .insert({
        user_id: userId,
        name: e.name,
        muscle_group: e.muscleGroup,
        notes: e.notes ?? null,
      })
      .select()
      .single();
    await refresh();
    if (error || !data) return;
    return fromDbEx(data as unknown as DbExercise);
  };
  const removeExercise = async (id: string) => {
    await supabase.from('exercises').delete().eq('id', id);
    await refresh();
  };
  const updateExercise = async (id: string, patch: Partial<Exercise>) => {
    const dbPatch: ExerciseDbPatch = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.muscleGroup !== undefined)
      dbPatch.muscle_group = patch.muscleGroup;
    if (patch.notes !== undefined) dbPatch.notes = patch.notes;
    await supabase.from('exercises').update(dbPatch).eq('id', id);
    await refresh();
  };

  return {
    exercises: items,
    addExercise,
    removeExercise,
    updateExercise,
    isLoading,
  };
}

interface UseWorkoutsOptions {
  limit?: number;
}

async function fetchWorkouts(
  userId: string,
  limit?: number
): Promise<WorkoutEntry[]> {
  let query = supabase
    .from('workouts')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (limit !== undefined) {
    query = query.limit(limit);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return (data as unknown as DbWorkout[]).map(fromDbWo);
}

export function useWorkouts(options: UseWorkoutsOptions = {}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { limit } = options;
  const [items, setItems] = useState<WorkoutEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setIsLoading(false);
      return;
    }
    setItems(await fetchWorkouts(userId, limit));
    setIsLoading(false);
  }, [userId, limit]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!userId) {
        setItems([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      const rows = await fetchWorkouts(userId, limit);
      if (cancelled) return;
      setItems(rows);
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, limit]);

  const addWorkout = async (w: Omit<WorkoutEntry, 'id' | 'createdAt'>) => {
    if (!userId) return;
    const { error } = await supabase.from('workouts').insert({
      user_id: userId,
      exercise_id: w.exerciseId,
      date: w.date,
      sets: w.sets as unknown as Json,
      note: w.note ?? null,
    });
    if (error) throw error;
    await refresh();
  };
  const getExerciseMaxWeight = useCallback(
    async (exerciseId: string): Promise<number | null> => {
      if (!userId) return null;
      return fetchExerciseMaxWeight(userId, exerciseId);
    },
    [userId]
  );
  const removeWorkout = async (id: string) => {
    await supabase.from('workouts').delete().eq('id', id);
    await refresh();
  };
  const updateWorkout = async (
    id: string,
    patch: Partial<Omit<WorkoutEntry, 'id' | 'createdAt'>>
  ) => {
    const dbPatch: WorkoutDbPatch = {};
    if (patch.exerciseId !== undefined) dbPatch.exercise_id = patch.exerciseId;
    if (patch.date !== undefined) dbPatch.date = patch.date;
    if (patch.sets !== undefined) dbPatch.sets = patch.sets as unknown as Json;
    if (patch.note !== undefined) dbPatch.note = patch.note ?? null;
    const { error } = await supabase
      .from('workouts')
      .update(dbPatch)
      .eq('id', id);
    if (error) throw error;
    await refresh();
  };

  return {
    workouts: items,
    addWorkout,
    getExerciseMaxWeight,
    removeWorkout,
    updateWorkout,
    isLoading,
  };
}

export interface RestDay {
  id: string;
  date: string;
  note?: string;
  createdAt: number;
}

interface DbRestDay {
  id: string;
  user_id: string;
  date: string;
  note: string | null;
  created_at: string;
}

async function fetchRestDays(userId: string): Promise<RestDay[]> {
  const { data, error } = await supabase
    .from('rest_days')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false });

  if (error || !data) return [];

  return (data as DbRestDay[]).map((r) => ({
    id: r.id,
    date: r.date,
    note: r.note ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export function useRestDays() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [items, setItems] = useState<RestDay[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setIsLoading(false);
      return;
    }
    setItems(await fetchRestDays(userId));
    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!userId) {
        setItems([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      const rows = await fetchRestDays(userId);
      if (cancelled) return;
      setItems(rows);
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const addRestDay = async (date: Date | string, note?: string) => {
    if (!userId) return;
    const isoDate = typeof date === 'string' ? date : Utils.dateToISO(date);
    await supabase
      .from('rest_days')
      .upsert(
        {
          user_id: userId,
          date: isoDate,
          note: note ?? null,
        },
        { onConflict: 'user_id,date' }
      )
      .throwOnError();
    await refresh();
  };

  const removeRestDay = async (date: string) => {
    if (!userId) return;
    await supabase
      .from('rest_days')
      .delete()
      .eq('user_id', userId)
      .eq('date', date)
      .throwOnError();
    await refresh();
  };

  return { restDays: items, addRestDay, removeRestDay, isLoading };
}

// ─── useUserProfile ───────────────────────────────────────────────────────────

interface DbUserProfile {
  user_id: string;
  gender: string | null;
  birth_date: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  previous_weight_kg: number | null;
  fitness_goal: string | null;
  weight_updated_at: string | null;
  onboarding_completed_at: string | null;
  updated_at: string;
}

function fromDbProfile(row: DbUserProfile): UserProfile {
  return {
    userId: row.user_id,
    gender: parseGender(row.gender),
    birthDate: row.birth_date,
    heightCm: row.height_cm === null ? null : Number(row.height_cm),
    weightKg: row.weight_kg === null ? null : Number(row.weight_kg),
    previousWeightKg:
      row.previous_weight_kg === null ? null : Number(row.previous_weight_kg),
    fitnessGoal: parseFitnessGoal(row.fitness_goal),
    weightUpdatedAt: row.weight_updated_at,
    onboardingCompletedAt: row.onboarding_completed_at,
    updatedAt: row.updated_at,
  };
}

async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return fromDbProfile(data as DbUserProfile);
}

export interface SaveProfileInput {
  gender?: Gender | null;
  birthDate?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  fitnessGoal?: FitnessGoal | null;
  markOnboardingComplete?: boolean;
}

export function useUserProfile() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();
  const queryKey = ['user-profile', userId] as const;

  const {
    data: profile = null,
    isLoading,
    isError: hasError,
  } = useQuery({
    queryKey,
    queryFn: () => fetchUserProfile(userId!),
    enabled: Boolean(userId),
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  const saveProfile = async (input: SaveProfileInput) => {
    if (!userId) return;
    const nowIso = new Date().toISOString();

    const nextGender =
      input.gender !== undefined ? input.gender : (profile?.gender ?? null);
    const nextBirthDate =
      input.birthDate !== undefined
        ? input.birthDate
        : (profile?.birthDate ?? null);
    const nextHeightRaw =
      input.heightCm !== undefined
        ? input.heightCm
        : (profile?.heightCm ?? null);
    const nextWeightRaw =
      input.weightKg !== undefined
        ? input.weightKg
        : (profile?.weightKg ?? null);
    const nextFitnessGoal =
      input.fitnessGoal !== undefined
        ? input.fitnessGoal
        : (profile?.fitnessGoal ?? null);

    const nextWeight = computeNextProfileWeightState(
      profile,
      nextWeightRaw,
      nowIso
    );
    const roundedHeight =
      nextHeightRaw === null ? null : Math.round(nextHeightRaw * 10) / 10;
    const onboardingCompletedAt =
      input.markOnboardingComplete || profile?.onboardingCompletedAt
        ? (profile?.onboardingCompletedAt ?? nowIso)
        : nowIso;

    const { data } = await supabase
      .from('user_profiles')
      .upsert(
        {
          user_id: userId,
          gender: nextGender,
          birth_date: nextBirthDate,
          height_cm: roundedHeight,
          weight_kg: nextWeight.weightKg,
          previous_weight_kg: nextWeight.previousWeightKg,
          fitness_goal: nextFitnessGoal,
          weight_updated_at: nextWeight.weightUpdatedAt,
          onboarding_completed_at: onboardingCompletedAt,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single()
      .throwOnError();

    if (data) {
      queryClient.setQueryData(queryKey, fromDbProfile(data as DbUserProfile));
    } else {
      await queryClient.invalidateQueries({ queryKey });
    }
  };

  const skipOnboarding = async () => {
    if (!userId) return;
    const nowIso = new Date().toISOString();
    const { data } = await supabase
      .from('user_profiles')
      .upsert(
        {
          user_id: userId,
          onboarding_completed_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: 'user_id' }
      )
      .select('*')
      .single()
      .throwOnError();

    if (data) {
      queryClient.setQueryData(queryKey, fromDbProfile(data as DbUserProfile));
    } else {
      await queryClient.invalidateQueries({ queryKey });
    }
  };

  return {
    profile,
    saveProfile,
    skipOnboarding,
    isLoading: Boolean(userId) && isLoading,
    hasError,
  };
}

// ─── useLastSession ───────────────────────────────────────────────────────────

export function useLastSession(exerciseId: string | null) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [lastSession, setLastSession] = useState<WorkoutEntry | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!userId || !exerciseId) {
        setLastSession(null);
        return;
      }

      setIsLoading(true);

      const { data } = await supabase
        .from('workouts')
        .select('*')
        .eq('user_id', userId)
        .eq('exercise_id', exerciseId)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (cancelled) return;
      setLastSession(data ? fromDbWo(data as unknown as DbWorkout) : null);
      setIsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, exerciseId]);

  return { lastSession, isLoading };
}

async function fetchExerciseMaxWeight(
  userId: string,
  exerciseId: string
): Promise<number | null> {
  const { data, error } = await supabase
    .from('workouts')
    .select('sets')
    .eq('user_id', userId)
    .eq('exercise_id', exerciseId);

  if (error || !data) return null;

  let maxWeight = 0;
  for (const row of data as unknown as { sets: WorkoutSet[] | null }[]) {
    if (!Array.isArray(row.sets)) continue;
    const top = setsTopWeight(row.sets);
    if (top > maxWeight) maxWeight = top;
  }
  return maxWeight;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
