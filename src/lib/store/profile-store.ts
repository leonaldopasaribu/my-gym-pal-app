import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import {
  computeNextProfileWeightState,
  parseFitnessGoal,
  parseGender,
  type FitnessGoal,
  type Gender,
  type UserProfile,
} from '@/lib/body-metrics';
import { gymQueryKeys, STORE_STALE_TIME } from './query-keys';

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
  const queryKey = gymQueryKeys.userProfile(userId);

  const {
    data: profile = null,
    isLoading,
    isError: hasError,
  } = useQuery({
    queryKey,
    queryFn: () => fetchUserProfile(userId!),
    enabled: Boolean(userId),
    retry: false,
    staleTime: STORE_STALE_TIME,
  });

  const saveMutation = useMutation({
    mutationFn: async (
      input: SaveProfileInput
    ): Promise<UserProfile | null> => {
      if (!userId) return null;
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

      return data ? fromDbProfile(data as DbUserProfile) : null;
    },
    onSuccess: async (updated) => {
      if (updated) {
        queryClient.setQueryData(queryKey, updated);
      } else {
        await queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  const skipMutation = useMutation({
    mutationFn: async (): Promise<UserProfile | null> => {
      if (!userId) return null;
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

      return data ? fromDbProfile(data as DbUserProfile) : null;
    },
    onSuccess: async (updated) => {
      if (updated) {
        queryClient.setQueryData(queryKey, updated);
      } else {
        await queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  const saveProfile = async (input: SaveProfileInput) => {
    await saveMutation.mutateAsync(input);
  };

  const skipOnboarding = async () => {
    await skipMutation.mutateAsync();
  };

  return {
    profile,
    saveProfile,
    skipOnboarding,
    isLoading: Boolean(userId) && isLoading,
    hasError,
  };
}
