import type {
  Exercise,
  MuscleGroup,
  WorkoutEntry,
  WorkoutSet,
} from './gym-types';
import { musclesForGroup, type MuscleTarget } from './muscle-map';

// ─── Canvas formats ──────────────────────────────────────────────────────────

export type ShareFormatId = 'story' | 'post' | 'square';

export interface ShareFormat {
  id: ShareFormatId;
  label: string;
  hint: string;
  width: number;
  height: number;
  /** Exercise rows to draw before the body map would get too small. */
  maxExercises: number;
}

export const SHARE_FORMAT_IDS: ShareFormatId[] = ['story', 'post', 'square'];

export const SHARE_FORMATS: Record<ShareFormatId, ShareFormat> = {
  story: {
    id: 'story',
    label: 'Story',
    hint: '9:16',
    width: 1080,
    height: 1920,
    maxExercises: 6,
  },
  post: {
    id: 'post',
    label: 'Post',
    hint: '4:5',
    width: 1080,
    height: 1350,
    maxExercises: 3,
  },
  square: {
    id: 'square',
    label: 'Square',
    hint: '1:1',
    width: 1080,
    height: 1080,
    maxExercises: 0,
  },
};

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ShareExerciseSummary {
  exerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  isCardio: boolean;
  setCount: number;
  bestReps: number;
  topWeight: number;
  volume: number;
  totalReps: number;
  durationMinutes: number;
  distanceKm: number;
  /** Pre-formatted line shown on the card, e.g. `4 × 8 · 60kg`. */
  detail: string;
}

export interface ShareGroupStat {
  group: MuscleGroup;
  /** Total logged sets pointing at this muscle group. */
  sets: number;
  /** How many exercise entries were logged for this group. */
  exercises: number;
  targets: MuscleTarget[];
}

export interface ShareTotals {
  exercises: number;
  sets: number;
  reps: number;
  volume: number;
  durationMinutes: number;
  distanceKm: number;
  topWeight: number;
}

export interface ShareModelEntry {
  name: string;
  muscles: MuscleTarget[];
  frequency: number;
}

export interface ShareSummary {
  date: string;
  /** Long label, e.g. `Monday, October 19, 2026`. */
  dayLabel: string;
  /** Compact label used on the card, e.g. `Mon, Oct 19, 2026`. */
  shortDate: string;
  hasWorkout: boolean;
  groups: ShareGroupStat[];
  exercises: ShareExerciseSummary[];
  totals: ShareTotals;
  /** Headline on the card, e.g. `Chest · Triceps`. */
  focusLabel: string;
  /** Props ready to feed into the body map component. */
  modelData: ShareModelEntry[];
  /** First note logged for the day (shown in the card footer). */
  note?: string;
}

export interface StatTile {
  label: string;
  value: string;
}

// ─── Formatters ──────────────────────────────────────────────────────────────

const round1 = (value: number) => Math.round(value * 10) / 10;

export function formatVolume(kg: number): string {
  if (!kg || kg <= 0) return '0kg';
  if (kg >= 100000) return `${round1(kg / 1000)}t`;
  if (kg >= 1000) return `${round1(kg / 1000)}k`;
  return `${Math.round(kg)}kg`;
}

export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '0min';
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (!hours) return `${rest}min`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function formatDistance(km: number): string {
  return `${round1(km)}km`;
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return count === 1 ? singular : plural;
}

function formatDateLabel(iso: string, options: Intl.DateTimeFormatOptions) {
  const date = new Date(`${iso}T00:00:00`);
  if (isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', options).format(date);
}

// ─── Summary builder ─────────────────────────────────────────────────────────

export function buildShareSummary({
  date,
  workouts,
  exercises,
}: {
  date: string;
  workouts: WorkoutEntry[];
  exercises: Exercise[];
}): ShareSummary {
  const exerciseMap = new Map(
    exercises.map((exercise) => [exercise.id, exercise])
  );
  const dayWorkouts = workouts.filter((workout) => workout.date === date);

  const exerciseSummaries = dayWorkouts.map((workout) => {
    const exercise = exerciseMap.get(workout.exerciseId);
    const muscleGroup: MuscleGroup = exercise?.muscleGroup ?? 'Other';
    const isCardio =
      muscleGroup === 'Cardio' ||
      workout.sets.some((set) => set.durationMinutes !== undefined);

    return buildExerciseSummary(
      workout,
      exercise?.name ?? 'Unknown exercise',
      muscleGroup,
      isCardio
    );
  });

  const groupMap = new Map<MuscleGroup, ShareGroupStat>();
  exerciseSummaries.forEach((entry) => {
    const current = groupMap.get(entry.muscleGroup) ?? {
      group: entry.muscleGroup,
      sets: 0,
      exercises: 0,
      targets: musclesForGroup(entry.muscleGroup),
    };
    current.sets += entry.setCount;
    current.exercises += 1;
    groupMap.set(entry.muscleGroup, current);
  });

  const groups = Array.from(groupMap.values()).sort((a, b) => {
    if (b.sets !== a.sets) return b.sets - a.sets;
    return a.group.localeCompare(b.group);
  });

  const totals = exerciseSummaries.reduce<ShareTotals>(
    (acc, entry) => ({
      exercises: acc.exercises + 1,
      sets: acc.sets + entry.setCount,
      reps: acc.reps + entry.totalReps,
      volume: acc.volume + entry.volume,
      durationMinutes: acc.durationMinutes + entry.durationMinutes,
      distanceKm: round1(acc.distanceKm + entry.distanceKm),
      topWeight: Math.max(acc.topWeight, entry.topWeight),
    }),
    {
      exercises: 0,
      sets: 0,
      reps: 0,
      volume: 0,
      durationMinutes: 0,
      distanceKm: 0,
      topWeight: 0,
    }
  );

  const focusGroups = groups.filter((entry) => entry.group !== 'Other');
  const ranked = (focusGroups.length ? focusGroups : groups).slice(0, 3);

  const modelData = groups
    .map((entry) => ({
      name: entry.group,
      muscles: entry.targets,
      frequency: Math.max(1, entry.sets),
    }))
    .filter((entry) => entry.muscles.length > 0);

  return {
    date,
    dayLabel: formatDateLabel(date, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    shortDate: formatDateLabel(date, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    hasWorkout: exerciseSummaries.length > 0,
    groups,
    exercises: exerciseSummaries,
    totals,
    focusLabel: ranked.length
      ? ranked.map((entry) => entry.group).join(' · ')
      : 'Session',
    modelData,
    note:
      dayWorkouts.find((workout) => workout.note?.trim())?.note?.trim() ||
      undefined,
  };
}

function buildExerciseSummary(
  workout: WorkoutEntry,
  name: string,
  muscleGroup: MuscleGroup,
  isCardio: boolean
): ShareExerciseSummary {
  const sets = workout.sets;
  const topWeight = sets.reduce(
    (max, set) => Math.max(max, set.weight ?? 0),
    0
  );
  const volume = sets.reduce(
    (sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0),
    0
  );
  const totalReps = sets.reduce((sum, set) => sum + (set.reps ?? 0), 0);
  const durationMinutes = sets.reduce(
    (sum, set) => sum + (set.durationMinutes ?? 0),
    0
  );
  const distanceKm = round1(
    sets.reduce((sum, set) => sum + (set.distanceKm ?? 0), 0)
  );

  const bestSet = sets.reduce<WorkoutSet | null>((best, set) => {
    if (!best) return set;
    if ((set.weight ?? 0) > (best.weight ?? 0)) return set;
    if (
      (set.weight ?? 0) === (best.weight ?? 0) &&
      (set.reps ?? 0) > (best.reps ?? 0)
    ) {
      return set;
    }
    return best;
  }, null);

  const detail = isCardio
    ? [
        durationMinutes > 0 ? formatDuration(durationMinutes) : '',
        distanceKm > 0 ? formatDistance(distanceKm) : '',
      ]
        .filter(Boolean)
        .join(' · ') || '—'
    : sets.length > 0
      ? `${sets.length} × ${bestSet?.reps ?? 0} · ${topWeight}kg`
      : '—';

  return {
    exerciseId: workout.exerciseId,
    name,
    muscleGroup,
    isCardio,
    setCount: sets.length,
    bestReps: bestSet?.reps ?? 0,
    topWeight,
    volume,
    totalReps,
    durationMinutes,
    distanceKm,
    detail,
  };
}

/** Stat tiles drawn on the card — cardio and strength days get different ones. */
export function buildStatTiles(
  summary: ShareSummary,
  streak?: number
): StatTile[] {
  const totals = summary.totals;
  const tiles: StatTile[] = [
    { label: 'Exercises', value: `${totals.exercises}` },
    { label: 'Sets', value: `${totals.sets}` },
  ];

  const isCardioDay =
    totals.volume === 0 &&
    (totals.distanceKm > 0 || totals.durationMinutes > 0);

  if (isCardioDay) {
    if (totals.durationMinutes > 0) {
      tiles.push({
        label: 'Time',
        value: formatDuration(totals.durationMinutes),
      });
    }
    if (totals.distanceKm > 0) {
      tiles.push({
        label: 'Distance',
        value: formatDistance(totals.distanceKm),
      });
    }
  } else {
    if (totals.volume > 0) {
      tiles.push({ label: 'Volume', value: formatVolume(totals.volume) });
    }
    if (totals.topWeight > 0) {
      tiles.push({ label: 'Top set', value: `${totals.topWeight}kg` });
    }
  }

  if (streak && streak > 0) {
    tiles.push({ label: 'Streak', value: `${streak}d` });
  }

  return tiles.slice(0, 4);
}

// ─── Caption ─────────────────────────────────────────────────────────────────

const BASE_HASHTAGS = [
  '#gym',
  '#gymmotivation',
  '#fitness',
  '#workout',
  '#progressiveoverload',
  '#mygympall',
];

export function buildHashtags(summary: ShareSummary): string[] {
  const groupTags = summary.groups
    .filter((entry) => entry.group !== 'Other')
    .slice(0, 4)
    .map((entry) => `#${entry.group.toLowerCase().replace(/[^a-z]/g, '')}day`);

  return Array.from(new Set([...BASE_HASHTAGS, ...groupTags])).slice(0, 10);
}

export function buildShareCaption(
  summary: ShareSummary,
  streak?: number
): string {
  const totals = summary.totals;
  const lines: string[] = [];

  lines.push(`${summary.focusLabel} day in the books 💪`);
  lines.push('');

  const bits = [
    `${totals.exercises} ${pluralize(totals.exercises, 'exercise')}`,
    `${totals.sets} ${pluralize(totals.sets, 'set')}`,
  ];
  if (totals.volume > 0) bits.push(`${formatVolume(totals.volume)} lifted`);
  if (totals.distanceKm > 0) bits.push(formatDistance(totals.distanceKm));
  if (totals.durationMinutes > 0 && totals.volume === 0) {
    bits.push(formatDuration(totals.durationMinutes));
  }
  lines.push(bits.join(' · '));

  if (streak && streak > 0) {
    lines.push(`🔥 ${streak}-day streak`);
  }

  lines.push('');
  lines.push('Tracked with My Gym Pal');
  lines.push('');
  lines.push(buildHashtags(summary).join(' '));

  return lines.join('\n');
}

export function shareFileName(date: string, formatId: ShareFormatId): string {
  return `mygympal-${date}-${formatId}.png`;
}
