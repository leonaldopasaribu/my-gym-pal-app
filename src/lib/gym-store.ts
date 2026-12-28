// Thin barrel re-exporting domain stores and pure workout math helpers.

export {
  gymQueryKeys,
  STORE_STALE_TIME,
  WORKOUTS_PAGE_SIZE,
} from './store/query-keys';
export { useExercises } from './store/exercises-store';
export {
  fetchWorkoutCount,
  fetchWorkoutDates,
  fetchWorkouts,
  useLastSession,
  useWorkoutCount,
  useWorkoutDates,
  useWorkouts,
  type UseWorkoutsOptions,
} from './store/workouts-store';
export { useRestDays, type RestDay } from './store/rest-days-store';
export { useUserProfile, type SaveProfileInput } from './store/profile-store';
export {
  bestSet,
  detectNewWeightRecord,
  entryBest1RM,
  entryTopWeight,
  entryTotalDistance,
  entryTotalDuration,
  entryVolume,
  epley1RM,
  setsTopWeight,
  type NewWeightRecord,
} from './store/workout-math';
