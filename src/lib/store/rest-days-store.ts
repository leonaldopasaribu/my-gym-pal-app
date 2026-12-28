import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { Utils } from '@/lib/utils';
import {
  gymQueryKeys,
  STORE_STALE_TIME,
  WORKOUTS_PAGE_SIZE,
} from './query-keys';

const EMPTY_REST_DAYS: RestDay[] = [];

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
  const allRows: DbRestDay[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('rest_days')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + WORKOUTS_PAGE_SIZE - 1);

    if (error || !data || data.length === 0) break;
    allRows.push(...(data as DbRestDay[]));
    if (data.length < WORKOUTS_PAGE_SIZE) break;
    from += data.length;
  }

  return allRows.map((r) => ({
    id: r.id,
    date: r.date,
    note: r.note ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export function useRestDays() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();

  const { data: items = EMPTY_REST_DAYS, isLoading } = useQuery({
    queryKey: gymQueryKeys.restDays(userId),
    queryFn: () => fetchRestDays(userId!),
    enabled: Boolean(userId),
    staleTime: STORE_STALE_TIME,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: gymQueryKeys.restDays(userId),
    });

  const addMutation = useMutation({
    mutationFn: async ({
      date,
      note,
    }: {
      date: Date | string;
      note?: string;
    }) => {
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
    },
    onSuccess: () => invalidate(),
  });

  const removeMutation = useMutation({
    mutationFn: async (date: string) => {
      if (!userId) return;
      await supabase
        .from('rest_days')
        .delete()
        .eq('user_id', userId)
        .eq('date', date)
        .throwOnError();
    },
    onSuccess: () => invalidate(),
  });

  const addRestDay = (date: Date | string, note?: string) =>
    addMutation.mutateAsync({ date, note });
  const removeRestDay = (date: string) => removeMutation.mutateAsync(date);

  return {
    restDays: items,
    addRestDay,
    removeRestDay,
    isLoading: Boolean(userId) && isLoading,
  };
}
