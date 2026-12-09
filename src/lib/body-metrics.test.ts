import { describe, expect, it } from 'vitest';
import {
  calculateAge,
  calculateBmi,
  calculateWeightDelta,
  cmToTotalInches,
  computeNextProfileWeightState,
  daysInMonth,
  formatFeetInches,
  kgToLb,
  lbToKg,
  parseDecimalMetric,
  parseFitnessGoal,
  parseGender,
  totalInchesToCm,
} from './body-metrics';

describe('body-metrics', () => {
  it('should calculate normal BMI and accurate marker position when height and weight are valid', () => {
    const heightCm = 175;
    const weightKg = 70;

    const result = calculateBmi(heightCm, weightKg);

    expect(result).toEqual({
      value: 22.9,
      category: 'normal',
      label: 'Normal',
      message:
        'Right in the sweet spot. Keep lifting, recover well, and stay consistent.',
      markerPercent: 39.5,
    });
  });

  it('should classify underweight overweight and obese categories when BMI crosses WHO thresholds', () => {
    const underweight = calculateBmi(180, 55);
    const overweight = calculateBmi(170, 78);
    const obese = calculateBmi(170, 95);

    expect(underweight?.category).toBe('underweight');
    expect(underweight?.message).toMatch(/fuel up/i);
    expect(overweight?.category).toBe('overweight');
    expect(overweight?.message).toMatch(/every rep counts/i);
    expect(obese?.category).toBe('obese');
    expect(obese?.message).toMatch(/showing up/i);
  });

  it('should return null BMI when height or weight is missing or non-positive', () => {
    expect(calculateBmi(null, 70)).toBeNull();
    expect(calculateBmi(175, null)).toBeNull();
    expect(calculateBmi(0, 70)).toBeNull();
    expect(calculateBmi(175, -5)).toBeNull();
  });

  it('should format positive negative and unchanged weight deltas when previous weight exists', () => {
    const gain = calculateWeightDelta(71.4, 70.8);
    const loss = calculateWeightDelta(69.2, 70.5);
    const unchanged = calculateWeightDelta(70, 70);

    expect(gain).toEqual({ diff: 0.6, formatted: '+0.6 kg', direction: 'up' });
    expect(loss).toEqual({
      diff: -1.3,
      formatted: '-1.3 kg',
      direction: 'down',
    });
    expect(unchanged).toEqual({
      diff: 0,
      formatted: '0.0 kg',
      direction: 'same',
    });
  });

  it('should shift current weight into previousWeightKg when weight changes on update', () => {
    const current = {
      weightKg: 72.5,
      previousWeightKg: 74,
      weightUpdatedAt: '2026-12-01T00:00:00.000Z',
    };

    const next = computeNextProfileWeightState(
      current,
      71.2,
      '2026-12-09T00:00:00.000Z'
    );

    expect(next).toEqual({
      weightKg: 71.2,
      previousWeightKg: 72.5,
      weightUpdatedAt: '2026-12-09T00:00:00.000Z',
    });
  });

  it('should preserve previousWeightKg when weight is unchanged during height-only update', () => {
    const current = {
      weightKg: 72.5,
      previousWeightKg: 74,
      weightUpdatedAt: '2026-12-01T00:00:00.000Z',
    };

    const next = computeNextProfileWeightState(
      current,
      72.5,
      '2026-12-09T00:00:00.000Z'
    );

    expect(next).toEqual({
      weightKg: 72.5,
      previousWeightKg: 74,
      weightUpdatedAt: '2026-12-01T00:00:00.000Z',
    });
  });

  it('should parse comma and dot decimals when users enter measurements on mobile keyboards', () => {
    expect(parseDecimalMetric('172,5')).toBe(172.5);
    expect(parseDecimalMetric(' 68.44 ')).toBe(68.4);
    expect(parseDecimalMetric('abc')).toBeNull();
  });

  it('should parse supported gender values and ignore unknown values when reading profile data', () => {
    expect(parseGender('male')).toBe('male');
    expect(parseGender('female')).toBe('female');
    expect(parseGender('other')).toBeNull();
    expect(parseGender(null)).toBeNull();
  });

  it('should convert weight and height accurately between metric and imperial units when toggling units', () => {
    expect(kgToLb(70)).toBe(154.3);
    expect(lbToKg(154.3)).toBe(70);
    expect(cmToTotalInches(180)).toBe(71);
    expect(formatFeetInches(71)).toBe('5\'11"');
    expect(totalInchesToCm(71)).toBe(180.3);
  });

  it('should calculate exact age and leap-year month lengths when birth date is provided', () => {
    const refDate = new Date(2026, 11, 9);

    expect(calculateAge('1998-06-15', refDate)).toBe(28);
    expect(calculateAge('1998-12-20', refDate)).toBe(27);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2025, 2)).toBe(28);
  });

  it('should parse supported fitness goals and reject unknown strings when reading profile data', () => {
    expect(parseFitnessGoal('lose_weight')).toBe('lose_weight');
    expect(parseFitnessGoal('get_fitter')).toBe('get_fitter');
    expect(parseFitnessGoal('gain_muscles')).toBe('gain_muscles');
    expect(parseFitnessGoal('invalid')).toBeNull();
  });
});
