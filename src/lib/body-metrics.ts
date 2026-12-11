export type Gender = 'male' | 'female';
export type FitnessGoal = 'lose_weight' | 'get_fitter' | 'gain_muscles';
export type WeightUnit = 'kg' | 'lb';
export type HeightUnit = 'cm' | 'ft';

export const GENDER_OPTIONS: readonly { value: Gender; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

export const FITNESS_GOAL_OPTIONS: readonly {
  value: FitnessGoal;
  label: string;
  description: string;
}[] = [
  {
    value: 'lose_weight',
    label: 'Lose Weight',
    description: 'Drop body fat while preserving strength.',
  },
  {
    value: 'get_fitter',
    label: 'Get Fitter',
    description: 'Improve stamina, conditioning, and daily consistency.',
  },
  {
    value: 'gain_muscles',
    label: 'Gain Muscles',
    description: 'Build lean mass with progressive overload.',
  },
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';

export const BMI_ENCOURAGEMENTS: Record<BmiCategory, string> = {
  underweight:
    'Fuel up and lift heavy. Steady calories plus progressive overload will build solid mass.',
  normal:
    'Right in the sweet spot. Keep lifting, recover well, and stay consistent.',
  overweight:
    'Every rep counts, and remember muscle weighs more than fat. Stay consistent and trust the process.',
  obese:
    'Showing up is the hardest part, and you are already here. Take it one session at a time.',
};

export interface BmiResult {
  value: number;
  category: BmiCategory;
  label: string;
  message: string;
  markerPercent: number;
}

export interface WeightDelta {
  diff: number;
  formatted: string;
  direction: 'up' | 'down' | 'same';
}

export interface UserProfile {
  userId: string;
  gender: Gender | null;
  birthDate: string | null;
  heightCm: number | null;
  weightKg: number | null;
  previousWeightKg: number | null;
  fitnessGoal: FitnessGoal | null;
  weightUpdatedAt: string | null;
  onboardingCompletedAt: string | null;
  updatedAt: string | null;
}

export const HEIGHT_MIN_CM = 50;
export const HEIGHT_MAX_CM = 260;
export const WEIGHT_MIN_KG = 20;
export const WEIGHT_MAX_KG = 400;

const LB_PER_KG = 2.20462262;
const CM_PER_INCH = 2.54;

export function parseGender(value: string | null | undefined): Gender | null {
  if (value === 'male' || value === 'female') return value;
  return null;
}

export function formatGenderLabel(gender: Gender | null): string | null {
  if (!gender) return null;
  return gender === 'male' ? 'Male' : 'Female';
}

export function parseFitnessGoal(
  value: string | null | undefined
): FitnessGoal | null {
  if (
    value === 'lose_weight' ||
    value === 'get_fitter' ||
    value === 'gain_muscles'
  ) {
    return value;
  }
  return null;
}

export function formatFitnessGoalLabel(
  goal: FitnessGoal | null
): string | null {
  if (!goal) return null;
  return (
    FITNESS_GOAL_OPTIONS.find((item) => item.value === goal)?.label ?? null
  );
}

export function kgToLb(kg: number): number {
  return Math.round(kg * LB_PER_KG * 10) / 10;
}

export function lbToKg(lb: number): number {
  return Math.round((lb / LB_PER_KG) * 10) / 10;
}

export function cmToTotalInches(cm: number): number {
  return Math.round(cm / CM_PER_INCH);
}

export function totalInchesToCm(totalInches: number): number {
  return Math.round(totalInches * CM_PER_INCH * 10) / 10;
}

export function formatFeetInches(totalInches: number): string {
  const rounded = Math.max(0, Math.round(totalInches));
  const feet = Math.floor(rounded / 12);
  const inches = rounded % 12;
  return `${feet}'${inches}"`;
}

export function daysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

export function formatBirthDateIso(
  year: number,
  month1Based: number,
  day: number
): string {
  const safeDay = Math.min(day, daysInMonth(year, month1Based));
  const mm = String(month1Based).padStart(2, '0');
  const dd = String(safeDay).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function parseBirthDateParts(iso: string | null): {
  year: number;
  month: number;
  day: number;
} {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    if (y >= 1920 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return { year: y, month: m, day: Math.min(d, daysInMonth(y, m)) };
    }
  }
  return { year: 1998, month: 6, day: 15 };
}

export function calculateAge(
  birthDateIso: string | null,
  referenceDate: Date = new Date()
): number | null {
  if (!birthDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(birthDateIso)) return null;
  const [year, month, day] = birthDateIso.split('-').map(Number);
  if (!year || !month || !day) return null;

  let age = referenceDate.getFullYear() - year;
  const monthDiff = referenceDate.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < day)) {
    age -= 1;
  }
  if (age < 0 || age > 130) return null;
  return age;
}

export function parseDecimalMetric(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(parsed * 10) / 10;
}

export function calculateBmi(
  heightCm: number | null,
  weightKg: number | null
): BmiResult | null {
  if (
    heightCm === null ||
    weightKg === null ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    heightCm <= 0 ||
    weightKg <= 0
  ) {
    return null;
  }

  const heightM = heightCm / 100;
  const rawBmi = weightKg / (heightM * heightM);
  const value = Math.round(rawBmi * 10) / 10;

  let category: BmiCategory;
  let label: string;
  if (value < 18.5) {
    category = 'underweight';
    label = 'Underweight';
  } else if (value < 25) {
    category = 'normal';
    label = 'Normal';
  } else if (value < 30) {
    category = 'overweight';
    label = 'Overweight';
  } else {
    category = 'obese';
    label = 'Obese';
  }

  const clamped = Math.min(35, Math.max(15, value));
  const markerPercent = Math.round(((clamped - 15) / 20) * 1000) / 10;

  return {
    value,
    category,
    label,
    message: BMI_ENCOURAGEMENTS[category],
    markerPercent,
  };
}

export function calculateWeightDelta(
  currentKg: number | null,
  previousKg: number | null
): WeightDelta | null {
  if (
    currentKg === null ||
    previousKg === null ||
    !Number.isFinite(currentKg) ||
    !Number.isFinite(previousKg)
  ) {
    return null;
  }

  const diff = Math.round((currentKg - previousKg) * 10) / 10;
  if (diff === 0) {
    return { diff: 0, formatted: '0.0 kg', direction: 'same' };
  }

  const sign = diff > 0 ? '+' : '';
  return {
    diff,
    formatted: `${sign}${diff.toFixed(1)} kg`,
    direction: diff > 0 ? 'up' : 'down',
  };
}

export function computeNextProfileWeightState(
  current: Pick<
    UserProfile,
    'weightKg' | 'previousWeightKg' | 'weightUpdatedAt'
  > | null,
  nextWeightKg: number | null,
  nowIso: string = new Date().toISOString()
): {
  weightKg: number | null;
  previousWeightKg: number | null;
  weightUpdatedAt: string | null;
} {
  if (nextWeightKg === null) {
    return {
      weightKg: null,
      previousWeightKg: current?.previousWeightKg ?? null,
      weightUpdatedAt: current?.weightUpdatedAt ?? null,
    };
  }

  const roundedNext = Math.round(nextWeightKg * 10) / 10;
  const currentWeight = current?.weightKg ?? null;

  if (currentWeight === null) {
    return {
      weightKg: roundedNext,
      previousWeightKg: null,
      weightUpdatedAt: nowIso,
    };
  }

  if (Math.abs(roundedNext - currentWeight) >= 0.05) {
    return {
      weightKg: roundedNext,
      previousWeightKg: currentWeight,
      weightUpdatedAt: nowIso,
    };
  }

  return {
    weightKg: roundedNext,
    previousWeightKg: current?.previousWeightKg ?? null,
    weightUpdatedAt: current?.weightUpdatedAt ?? nowIso,
  };
}
