import Model, { IModelProps } from 'react-body-highlighter';
import { cn } from '@/lib/utils';
import type { MuscleGroup } from '@/lib/gym-types';

type MuscleTarget = NonNullable<IModelProps['data']>[number]['muscles'][number];

const PRIMARY_HEX = '#f97316';

const BODY_HEX = '#3f3f46';

const MUSCLE_TARGETS: Record<MuscleGroup, MuscleTarget[]> = {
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

// Groups whose muscles are best shown from the posterior (back) view.
const BACK_VIEW_GROUPS: MuscleGroup[] = ['Back', 'Glutes', 'Triceps'];

export interface MuscleGroupOption {
  group: MuscleGroup;
  count?: number;
}

/**
 * Shared body-map muscle-group picker.
 * Renders each muscle group as a card with a highlighted body diagram.
 * Use `compact` for dialogs / tight spaces (smaller cards, no counts).
 */
export function MuscleGroupPicker({
  groups,
  value,
  onChange,
  compact = false,
  disabled = false,
  className,
}: {
  groups: MuscleGroupOption[];
  value?: MuscleGroup | null;
  onChange: (group: MuscleGroup) => void;
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'grid',
        compact ? 'grid-cols-4 gap-2' : 'grid-cols-3 gap-3 md:grid-cols-5',
        className
      )}
    >
      {groups.map(({ group, count }) => {
        const targetMuscles = MUSCLE_TARGETS[group] ?? [];
        const isBackView = BACK_VIEW_GROUPS.includes(group);
        const isSelected = value === group;

        return (
          <button
            key={group}
            type="button"
            onClick={() => onChange(group)}
            disabled={disabled}
            aria-pressed={isSelected}
            className={cn(
              'border-border/60 bg-secondary/30 hover:border-primary/50 hover:bg-secondary/60',
              'group flex flex-col items-center justify-between rounded-2xl border text-center transition-all active:scale-[0.98]',
              compact ? 'gap-1 p-1.5' : 'aspect-3/4 p-2.5',
              isSelected &&
                'border-primary/60 bg-primary/10 ring-primary/30 ring-1',
              disabled && 'pointer-events-none opacity-60'
            )}
          >
            <div className="border-border/40 bg-card/60 relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border p-1">
              <div className="flex h-full w-full items-center justify-center">
                <Model
                  type={isBackView ? 'posterior' : 'anterior'}
                  style={{ width: '100%', height: '100%' }}
                  bodyColor={BODY_HEX}
                  data={[{ name: group, muscles: targetMuscles }]}
                  highlightedColors={[PRIMARY_HEX, PRIMARY_HEX]}
                />
              </div>
              {!compact && (
                <span className="text-muted-foreground/60 absolute right-1.5 bottom-1 font-mono text-[8px] tracking-wider uppercase">
                  {isBackView ? 'Post' : 'Ant'}
                </span>
              )}
            </div>

            <div className="flex w-full flex-col items-center px-1">
              <span
                className={cn(
                  'w-full truncate font-semibold',
                  compact
                    ? 'text-[10px] leading-tight'
                    : 'text-xs leading-tight md:text-base'
                )}
              >
                {group}
              </span>
              {count !== undefined && (
                <span className="text-muted-foreground font-mono text-[10px] md:text-xs">
                  {count} {count === 1 ? 'Exercise' : 'Exercises'}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
