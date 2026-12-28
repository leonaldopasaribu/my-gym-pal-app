import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/use-auth';
import type { WorkoutEntry, WorkoutSet } from '@/lib/gym-types';
import {
  gymQueryKeys,
  STORE_STALE_TIME,
  WORKOUTS_PAGE_SIZE,
} from './query-keys';
import { setsTopWeight } from './workout-math';

const EMPTY_WORKOUTS: WorkoutEntry[] = [];
const EMPTY_DATES: string[] = [];

interface DbWorkout {
  id: string;
  user_id: string;
  exercise_id: string;
  date: string;
  sets: WorkoutSet[];
  note: string | null;
  created_at: string;
}

interface WorkoutDbPatch {
  exercise_id?: string;
  date?: string;
  sets?: Json;
  note?: string | null;
}

export interface UseWorkoutsOptions {
  limit?: number;
  sinceDate?: string;
}

const fromDbWo = (r: DbWorkout): WorkoutEntry => ({
  id: r.id,
  exerciseId: r.exercise_id,
  date: r.date,
  sets: Array.isArray(r.sets) ? r.sets : [],
  note: r.note ?? undefined,
  createdAt: new Date(r.created_at).getTime(),
});

export async function fetchWorkouts(
  userId: string,
  limit?: number,
  sinceDate?: string
): Promise<WorkoutEntry[]> {
  if (limit !== undefined && limit <= WORKOUTS_PAGE_SIZE) {
    let query = supabase
      .from('workouts')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });

    if (sinceDate) {
      query = query.gte('date', sinceDate);
    }

    const { data, error } = await query.limit(limit);
    if (error || !data) return [];
    return (data as unknown as DbWorkout[]).map(fromDbWo);
  }

  const allRows: DbWorkout[] = [];
  let from = 0;

  while (true) {
    const remaining = limit !== undefined ? limit - allRows.length : undefined;
    const batchSize =
      remaining !== undefined
        ? Math.min(WORKOUTS_PAGE_SIZE, remaining)
        : WORKOUTS_PAGE_SIZE;
    if (batchSize <= 0) break;

    let query = supabase
      .from('workouts')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });

    if (sinceDate) {
      query = query.gte('date', sinceDate);
    }

    const { data, error } = await query.range(from, from + batchSize - 1);

    if (error || !data || data.length === 0) break;

    allRows.push(...(data as unknown as DbWorkout[]));
    if (data.length < batchSize) break;
    if (limit !== undefined && allRows.length >= limit) break;
    from += data.length;
  }

  return allRows.map(fromDbWo);
}

export async function fetchWorkoutDates(userId: string): Promise<string[]> {
  const dates = new Set<string>();
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('workouts')
      .select('date')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + WORKOUTS_PAGE_SIZE - 1);

    if (error || !data || data.length === 0) break;
    for (const row of data as { date: string }[]) {
      dates.add(row.date);
    }
    if (data.length < WORKOUTS_PAGE_SIZE) break;
    from += data.length;
  }

  return Array.from(dates);
}

export async function fetchWorkoutCount(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('workouts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (error) return 0;
  return count ?? 0;
}

async function fetchLastSession(
  userId: string,
  exerciseId: string
): Promise<WorkoutEntry | null> {
  const { data } = await supabase
    .from('workouts')
    .select('*')
    .eq('user_id', userId)
    .eq('exercise_id', exerciseId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  return data ? fromDbWo(data as unknown as DbWorkout) : null;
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

export function useWorkoutDates() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const { data: workoutDates = EMPTY_DATES, isLoading } = useQuery({
    queryKey: gymQueryKeys.workoutDates(userId),
    queryFn: () => fetchWorkoutDates(userId!),
    enabled: Boolean(userId),
    staleTime: STORE_STALE_TIME,
  });

  return {
    workoutDates,
    isLoading: Boolean(userId) && isLoading,
  };
}

export function useWorkoutCount() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const { data: totalSessions = 0, isLoading } = useQuery({
    queryKey: gymQueryKeys.workoutCount(userId),
    queryFn: () => fetchWorkoutCount(userId!),
    enabled: Boolean(userId),
    staleTime: STORE_STALE_TIME,
  });

  return {
    totalSessions,
    isLoading: Boolean(userId) && isLoading,
  };
}

export function useLastSession(exerciseId: string | null) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const { data: lastSession = null, isLoading } = useQuery({
    queryKey: gymQueryKeys.lastSession(userId, exerciseId),
    queryFn: () => fetchLastSession(userId!, exerciseId!),
    enabled: Boolean(userId && exerciseId),
    staleTime: STORE_STALE_TIME,
  });

  return {
    lastSession,
    isLoading: Boolean(userId && exerciseId) && isLoading,
  };
}

export function useWorkouts(options: UseWorkoutsOptions = {}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { limit, sinceDate } = options;
  const queryClient = useQueryClient();

  const { data: items = EMPTY_WORKOUTS, isLoading } = useQuery({
    queryKey: gymQueryKeys.workouts(userId, limit ?? null, sinceDate ?? null),
    queryFn: () => fetchWorkouts(userId!, limit, sinceDate),
    enabled: Boolean(userId),
    staleTime: STORE_STALE_TIME,
  });

  const invalidateWorkouts = async (includeCount = false) => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: gymQueryKeys.workoutsAll(userId),
      }),
      queryClient.invalidateQueries({
        queryKey: gymQueryKeys.workoutDates(userId),
      }),
      queryClient.invalidateQueries({
        queryKey: gymQueryKeys.lastSessionAll(userId),
      }),
      includeCount
        ? queryClient.invalidateQueries({
            queryKey: gymQueryKeys.workoutCount(userId),
          })
        : Promise.resolve(),
    ]);
  };

  const addMutation = useMutation({
    mutationFn: async (w: Omit<WorkoutEntry, 'id' | 'createdAt'>) => {
      if (!userId) return;
      const { error } = await supabase.from('workouts').insert({
        user_id: userId,
        exercise_id: w.exerciseId,
        date: w.date,
        sets: w.sets as unknown as Json,
        note: w.note ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => invalidateWorkouts(true),
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from('workouts').delete().eq('id', id);
    },
    onSettled: () => invalidateWorkouts(true),
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<Omit<WorkoutEntry, 'id' | 'createdAt'>>;
    }) => {
      const dbPatch: WorkoutDbPatch = {};
      if (patch.exerciseId !== undefined)
        dbPatch.exercise_id = patch.exerciseId;
      if (patch.date !== undefined) dbPatch.date = patch.date;
      if (patch.sets !== undefined)
        dbPatch.sets = patch.sets as unknown as Json;
      if (patch.note !== undefined) dbPatch.note = patch.note ?? null;
      const { error } = await supabase
        .from('workouts')
        .update(dbPatch)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => invalidateWorkouts(false),
  });

  const addWorkout = (w: Omit<WorkoutEntry, 'id' | 'createdAt'>) =>
    addMutation.mutateAsync(w);
  const removeWorkout = (id: string) => removeMutation.mutateAsync(id);
  const updateWorkout = (
    id: string,
    patch: Partial<Omit<WorkoutEntry, 'id' | 'createdAt'>>
  ) => updateMutation.mutateAsync({ id, patch });

  const getExerciseMaxWeight = useCallback(
    async (exerciseId: string): Promise<number | null> => {
      if (!userId) return null;
      return fetchExerciseMaxWeight(userId, exerciseId);
    },
    [userId]
  );

  return {
    workouts: items,
    addWorkout,
    getExerciseMaxWeight,
    removeWorkout,
    updateWorkout,
    isLoading: Boolean(userId) && isLoading,
  };
}
