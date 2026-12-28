import {
  epley1RM,
  entryTopWeight,
  entryVolume,
  entryTotalDistance,
  entryTotalDuration,
  type RestDay,
} from '@/lib/gym-store';
import {
  calculateAge,
  calculateBmi,
  formatFitnessGoalLabel,
  formatGenderLabel,
  type UserProfile,
} from '@/lib/body-metrics';
import type { Exercise, WorkoutEntry } from '@/lib/gym-types';
import { WorkoutUtil } from '@/lib/workout-util';

export type CoachMessageTag = 'plateau' | 'good' | 'plan' | 'info';

export function toISODate(d: Date): string {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
}

function linearRegressionSlope(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (values[i] - meanY);
    den += (i - meanX) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

function withinDays<T extends { date: string }>(
  sessions: T[],
  days: number,
  referenceDate = new Date()
): T[] {
  const cutoff = new Date(referenceDate);
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = toISODate(cutoff);
  return sessions.filter((s) => s.date >= cutoffStr);
}

export function detectStrengthPlateau(
  sessions: WorkoutEntry[],
  referenceDate = new Date()
): { plateau: boolean; reason: string } {
  const recent = withinDays(sessions, 21, referenceDate)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-8);

  if (recent.length < 4)
    return {
      plateau: false,
      reason: 'not enough data (need >=4 sessions / 21 days)',
    };

  const e1RMs = recent.map((s) =>
    s.sets.reduce((m, set) => Math.max(m, epley1RM(set.weight, set.reps)), 0)
  );

  const slope = linearRegressionSlope(e1RMs);

  const overallBestE1RM = sessions
    .filter((s) => !recent.includes(s))
    .flatMap((s) => s.sets.map((set) => epley1RM(set.weight, set.reps)))
    .reduce((m, v) => Math.max(m, v), 0);

  const windowBestE1RM = Math.max(...e1RMs);
  const hasNewPR = windowBestE1RM > overallBestE1RM * 1.005;

  if (hasNewPR) return { plateau: false, reason: 'new PR achieved in window' };

  const mean = e1RMs.reduce((a, b) => a + b, 0) / e1RMs.length;
  const cv =
    mean > 0
      ? Math.sqrt(
          e1RMs.reduce((a, b) => a + (b - mean) ** 2, 0) / e1RMs.length
        ) / mean
      : 0;

  const plateau = slope < 0.3 && cv < 0.03;
  const reason = plateau
    ? `e1RM flat across last ${recent.length} sessions`
    : 'e1RM progressing';

  return { plateau, reason };
}

export function detectCardioPlateau(
  sessions: WorkoutEntry[],
  referenceDate = new Date()
): { plateau: boolean; reason: string } {
  const recent = withinDays(sessions, 21, referenceDate)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-6);

  if (recent.length < 3)
    return {
      plateau: false,
      reason: 'not enough data (need >=3 sessions / 21 days)',
    };

  const paceData = recent
    .map((s) => {
      const dur = entryTotalDuration(s);
      const dist = entryTotalDistance(s);
      if (dist > 0.1 && dur > 0) return dur / dist;
      return null;
    })
    .filter((v): v is number => v !== null);

  if (paceData.length >= 3) {
    const slope = linearRegressionSlope(paceData.map((v) => -v));
    const plateau = slope < 0.005;
    return {
      plateau,
      reason: plateau
        ? `pace steady across last ${paceData.length} sessions`
        : 'pace improving',
    };
  }

  const durations = recent.map(entryTotalDuration);
  const slope = linearRegressionSlope(durations);
  const plateau = slope < 1;
  return {
    plateau,
    reason: plateau
      ? `duration steady across last ${durations.length} sessions`
      : 'duration increasing',
  };
}

export function detectTag(text: string): CoachMessageTag {
  const lower = text.toLowerCase();
  if (
    lower.includes('plateau') ||
    lower.includes('stuck') ||
    lower.includes('stagnan')
  )
    return 'plateau';
  if (
    lower.includes('program') ||
    lower.includes('plan') ||
    lower.includes('minggu') ||
    lower.includes('interval')
  )
    return 'plan';
  if (
    lower.includes('bagus') ||
    lower.includes('great') ||
    lower.includes('progress') ||
    lower.includes('naik') ||
    lower.includes('solid')
  )
    return 'good';
  return 'info';
}

export function calculateStreak(
  workouts: WorkoutEntry[],
  restDays: RestDay[],
  referenceDate = new Date()
): number {
  const activeDateSet = new Set([
    ...workouts.map((w) => w.date),
    ...restDays.map((r) => r.date),
  ]);
  let streak = 0;
  const cursor = new Date(referenceDate);
  if (!activeDateSet.has(toISODate(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDateSet.has(toISODate(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function buildCoachingContext(
  exercises: Exercise[],
  workouts: WorkoutEntry[],
  restDays: RestDay[],
  profile: UserProfile | null
): string {
  const profileParts: string[] = [];
  const genderLabel = formatGenderLabel(profile?.gender ?? null);
  const age = calculateAge(profile?.birthDate ?? null);
  const bmi = calculateBmi(
    profile?.heightCm ?? null,
    profile?.weightKg ?? null
  );
  const goalLabel = formatFitnessGoalLabel(profile?.fitnessGoal ?? null);

  if (genderLabel) profileParts.push(`Gender: ${genderLabel}`);
  if (age !== null) profileParts.push(`Umur: ${age} thn`);
  if (profile?.heightCm != null)
    profileParts.push(`Tinggi: ${profile.heightCm} cm`);
  if (profile?.weightKg != null)
    profileParts.push(`Berat: ${profile.weightKg} kg`);
  if (bmi) profileParts.push(`BMI: ${bmi.value.toFixed(1)} (${bmi.label})`);
  if (goalLabel) profileParts.push(`Goal: ${goalLabel}`);

  const profileSection =
    profileParts.length > 0
      ? `=== PROFIL TUBUH USER ===\n${profileParts.join(' | ')}\n\n`
      : '';

  if (exercises.length === 0) {
    return `${profileSection}User belum punya exercise data.`.trim();
  }

  const streak = calculateStreak(workouts, restDays);

  const thirtyAgo = new Date();
  thirtyAgo.setDate(thirtyAgo.getDate() - 30);
  const sessions30 = workouts.filter(
    (w) => w.date >= toISODate(thirtyAgo)
  ).length;
  const restCount30 = restDays.filter(
    (r) => r.date >= toISODate(thirtyAgo)
  ).length;

  const oneWeekAgo = toISODate(
    (() => {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      return d;
    })()
  );
  const twoWeeksAgo = toISODate(
    (() => {
      const d = new Date();
      d.setDate(d.getDate() - 14);
      return d;
    })()
  );

  const exMap = Object.fromEntries(exercises.map((e) => [e.id, e]));

  const strengthWorkouts = workouts.filter((w) => {
    const ex = exMap[w.exerciseId];
    return ex && !WorkoutUtil.isCardioGroup(ex.muscleGroup);
  });
  const cardioWorkouts = workouts.filter((w) => {
    const ex = exMap[w.exerciseId];
    return ex && WorkoutUtil.isCardioGroup(ex.muscleGroup);
  });

  const volNow = strengthWorkouts
    .filter((w) => w.date >= oneWeekAgo)
    .reduce((m, w) => m + entryVolume(w), 0);
  const volPrev = strengthWorkouts
    .filter((w) => w.date >= twoWeeksAgo && w.date < oneWeekAgo)
    .reduce((m, w) => m + entryVolume(w), 0);
  const delta =
    volPrev > 0 ? `${(((volNow - volPrev) / volPrev) * 100).toFixed(0)}%` : '—';

  const cardioNow = cardioWorkouts.filter((w) => w.date >= oneWeekAgo);
  const totalCardioMin = cardioNow.reduce(
    (m, w) => m + entryTotalDuration(w),
    0
  );
  const totalCardioDist = cardioNow.reduce(
    (m, w) => m + entryTotalDistance(w),
    0
  );
  const cardioSummary =
    cardioNow.length > 0
      ? `Cardio 7 hari: ${cardioNow.length} sesi, ${totalCardioMin}min${totalCardioDist > 0 ? `, ${totalCardioDist.toFixed(1)}km` : ''}`
      : 'Cardio 7 hari: tidak ada sesi';

  const exerciseEntries = exercises
    .map((ex) => {
      const sessions = workouts
        .filter((w) => w.exerciseId === ex.id)
        .sort((a, b) => b.date.localeCompare(a.date));

      if (sessions.length === 0) {
        return {
          lastDate: '',
          plateau: false,
          line: `${ex.name} (${ex.muscleGroup}): belum ada sesi`,
        };
      }

      const lastDate = sessions[0].date;
      const isCardio = WorkoutUtil.isCardioGroup(ex.muscleGroup);

      if (isCardio) {
        const { plateau, reason } = detectCardioPlateau(sessions);
        const recent = sessions
          .slice(0, 3)
          .map((s) => {
            const dur = entryTotalDuration(s);
            const dist = entryTotalDistance(s);
            const pace = dist > 0 ? WorkoutUtil.formatPace(dur, dist) : null;
            return `${s.date}: ${dur}min${dist > 0 ? ` ${dist}km` : ''}${pace ? ` @${pace}` : ''}`;
          })
          .join(' | ');

        return {
          lastDate,
          plateau,
          line: `${ex.name} (${ex.muscleGroup}): ${plateau ? `PLATEAU (${reason})` : 'progressing'} | Recent: ${recent}`,
        };
      }

      const { plateau, reason } = detectStrengthPlateau(sessions);
      const maxE1RM = sessions.reduce((max, s) => {
        const e = s.sets.reduce(
          (m, set) => Math.max(m, epley1RM(set.weight, set.reps)),
          0
        );
        return Math.max(max, e);
      }, 0);

      const recent = sessions
        .slice(0, 3)
        .map(
          (s) =>
            `${s.date}: ${entryTopWeight(s)}kg x ${s.sets.reduce((m, set) => m + set.reps, 0)}reps (e1RM ~${s.sets.reduce((m, set) => Math.max(m, epley1RM(set.weight, set.reps)), 0).toFixed(1)}kg)`
        )
        .join(' | ');

      return {
        lastDate,
        plateau,
        line: `${ex.name} (${ex.muscleGroup}): best e1RM ~${maxE1RM.toFixed(1)}kg | ${plateau ? `PLATEAU (${reason})` : 'progressing'} | Recent: ${recent}`,
      };
    })
    .filter((entry) => entry.lastDate !== '')
    .sort((a, b) => {
      if (a.plateau !== b.plateau) return a.plateau ? -1 : 1;
      return b.lastDate.localeCompare(a.lastDate);
    });

  const activeSummaries = exerciseEntries.slice(0, 14).map((e) => e.line);
  const olderCount = Math.max(
    0,
    exerciseEntries.length - activeSummaries.length
  );

  const latestRest = restDays
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const restInsight = latestRest
    ? `${latestRest.date}${latestRest.note ? ` (${latestRest.note})` : ''}`
    : 'belum ada rest day tercatat';

  return `
${profileSection}=== DATA LATIHAN USER ===
Streak: ${streak} hari | Sesi 30 hari: ${sessions30} | Rest 30 hari: ${restCount30}
Strength volume minggu ini: ${volNow.toLocaleString()}kg (${delta !== '—' ? delta + ' vs minggu lalu' : 'belum ada pembanding'})
${cardioSummary}
Last rest day: ${restInsight}

=== EXERCISE AKTIF TERBARU${olderCount > 0 ? ` (+${olderCount} exercise lama tidak ditampilkan)` : ''} ===
${activeSummaries.length > 0 ? activeSummaries.join('\n') : 'Belum ada sesi latihan tercatat.'}
`.trim();
}

export function countPlateaus(
  exercises: Exercise[],
  workouts: WorkoutEntry[]
): number {
  return exercises.filter((ex) => {
    const isCardio = WorkoutUtil.isCardioGroup(ex.muscleGroup);
    const sessions = workouts
      .filter((w) => w.exerciseId === ex.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    if (isCardio) return detectCardioPlateau(sessions).plateau;
    return detectStrengthPlateau(sessions).plateau;
  }).length;
}
