export const STORE_STALE_TIME = 1000 * 60 * 5;
export const WORKOUTS_PAGE_SIZE = 1000;

export const gymQueryKeys = {
  exercises: (userId: string | null) => ['exercises', userId] as const,
  workoutsAll: (userId: string | null) => ['workouts', userId] as const,
  workouts: (
    userId: string | null,
    limit: number | null = null,
    sinceDate: string | null = null
  ) => ['workouts', userId, limit, sinceDate] as const,
  workoutDates: (userId: string | null) => ['workout-dates', userId] as const,
  workoutCount: (userId: string | null) => ['workout-count', userId] as const,
  lastSessionAll: (userId: string | null) => ['last-session', userId] as const,
  lastSession: (userId: string | null, exerciseId: string | null) =>
    ['last-session', userId, exerciseId] as const,
  restDays: (userId: string | null) => ['rest-days', userId] as const,
  userProfile: (userId: string | null) => ['user-profile', userId] as const,
};
