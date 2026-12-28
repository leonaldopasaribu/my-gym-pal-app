import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/use-auth';
import type { Exercise, MuscleGroup, WorkoutSet } from '@/lib/gym-types';
import { gymQueryKeys, STORE_STALE_TIME } from './query-keys';

const SEED: Omit<Exercise, 'id' | 'createdAt'>[] = [
  { name: 'Bench Press', muscleGroup: 'Chest' },
  { name: 'Back Squat', muscleGroup: 'Legs' },
  { name: 'Deadlift', muscleGroup: 'Back' },
];

const LEGACY_EX = 'ironlog.exercises.v1';
const LEGACY_WO = 'ironlog.workouts.v1';
const MIGRATED_FLAG = 'ironlog.migrated.v1';
const EMPTY_EXERCISES: Exercise[] = [];

interface DbExercise {
  id: string;
  user_id: string;
  name: string;
  muscle_group: string;
  notes: string | null;
  created_at: string;
}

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

interface ExerciseDbPatch {
  name?: string;
  muscle_group?: MuscleGroup;
  notes?: string | null;
}

const fromDbEx = (r: DbExercise): Exercise => ({
  id: r.id,
  name: r.name,
  muscleGroup: r.muscle_group as MuscleGroup,
  notes: r.notes ?? undefined,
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

async function fetchExercises(userId: string): Promise<Exercise[]> {
  await migrateLocalData(userId);
  await ensureSeed(userId);
  const { data, error } = await supabase
    .from('exercises')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as DbExercise[]).map(fromDbEx);
}

export function useExercises() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();

  const { data: items = EMPTY_EXERCISES, isLoading } = useQuery({
    queryKey: gymQueryKeys.exercises(userId),
    queryFn: () => fetchExercises(userId!),
    enabled: Boolean(userId),
    staleTime: STORE_STALE_TIME,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: gymQueryKeys.exercises(userId),
    });

  const addMutation = useMutation({
    mutationFn: async (
      e: Omit<Exercise, 'id' | 'createdAt'>
    ): Promise<Exercise | undefined> => {
      if (!userId) return undefined;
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
      if (error || !data) return undefined;
      return fromDbEx(data as unknown as DbExercise);
    },
    onSettled: () => invalidate(),
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from('exercises').delete().eq('id', id);
    },
    onSettled: () => invalidate(),
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<Exercise>;
    }) => {
      const dbPatch: ExerciseDbPatch = {};
      if (patch.name !== undefined) dbPatch.name = patch.name;
      if (patch.muscleGroup !== undefined)
        dbPatch.muscle_group = patch.muscleGroup;
      if (patch.notes !== undefined) dbPatch.notes = patch.notes;
      await supabase.from('exercises').update(dbPatch).eq('id', id);
    },
    onSettled: () => invalidate(),
  });

  const addExercise = (e: Omit<Exercise, 'id' | 'createdAt'>) =>
    addMutation.mutateAsync(e);
  const removeExercise = (id: string) => removeMutation.mutateAsync(id);
  const updateExercise = (id: string, patch: Partial<Exercise>) =>
    updateMutation.mutateAsync({ id, patch });

  return {
    exercises: items,
    addExercise,
    removeExercise,
    updateExercise,
    isLoading: Boolean(userId) && isLoading,
  };
}
