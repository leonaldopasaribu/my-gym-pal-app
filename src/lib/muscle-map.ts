import type { IModelProps } from 'react-body-highlighter';
import type { MuscleGroup } from './gym-types';

/** Single muscle id understood by `react-body-highlighter`. */
export type MuscleTarget = NonNullable<
  IModelProps['data']
>[number]['muscles'][number];

/** Muscle group → muscles highlighted on the body diagram. */
export const MUSCLE_TARGETS: Record<MuscleGroup, MuscleTarget[]> = {
  Chest: ['chest'],
  Back: ['upper-back', 'lower-back', 'trapezius'],
  Shoulders: ['front-deltoids', 'back-deltoids'],
  Biceps: ['biceps'],
  Triceps: ['triceps'],
  Legs: ['quadriceps', 'hamstring', 'calves'],
  Glutes: ['gluteal'],
  Forearms: ['forearm'],
  Core: ['abs', 'obliques'],
  Cardio: ['quadriceps', 'chest', 'abs'],
  Other: [],
};

/** Groups whose muscles are best shown from the posterior (back) view. */
export const BACK_VIEW_GROUPS: MuscleGroup[] = ['Back', 'Glutes', 'Triceps'];

/** Body map colors — shared by the exercise picker and the share card. */
export const BODY_BASE_COLOR = '#3f3f46';
export const BODY_HIGHLIGHT_COLOR = '#f97316';

export function musclesForGroup(group: MuscleGroup): MuscleTarget[] {
  return MUSCLE_TARGETS[group] ?? [];
}

/** De-duplicated muscle list for a set of groups, preserving group order. */
export function musclesForGroups(groups: MuscleGroup[]): MuscleTarget[] {
  const muscles: MuscleTarget[] = [];
  groups.forEach((group) =>
    musclesForGroup(group).forEach((muscle) => {
      if (!muscles.includes(muscle)) muscles.push(muscle);
    })
  );
  return muscles;
}

export function isBackViewGroup(group: MuscleGroup): boolean {
  return BACK_VIEW_GROUPS.includes(group);
}
