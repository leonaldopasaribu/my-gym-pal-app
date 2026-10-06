import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Search,
  Sparkles,
} from 'lucide-react';
import Model, { IModelProps } from 'react-body-highlighter';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  DrawerFooter,
  DrawerClose,
} from '@/components/ui/drawer';
import { cn } from '@/lib/utils';
import { useExercises } from '@/lib/gym-store';
import { MuscleGroup } from '@/lib/gym-types';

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

type PickerStep = 'muscle' | 'exercise';

export function ExercisePicker({
  exerciseId,
  setExerciseId,
  exercises,
  orderedExerciseIds,
  exMap,
}: {
  exerciseId: string;
  setExerciseId: (id: string) => void;
  exercises: ReturnType<typeof useExercises>['exercises'];
  orderedExerciseIds: string[];
  exMap: Record<string, (typeof exercises)[number]>;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [step, setStep] = useState<PickerStep>('muscle');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);

  const selectedEx = exerciseId ? exMap[exerciseId] : null;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setStep('muscle');
      setSelectedGroup(null);
      setSearch('');
    }
  };

  const allOrdered = useMemo(
    () => orderedExerciseIds.map((id) => exMap[id]).filter(Boolean),
    [orderedExerciseIds, exMap]
  );

  const muscleGroups = useMemo(() => {
    const order: string[] = [];
    const counts = new Map<string, number>();
    for (const ex of allOrdered) {
      if (!counts.has(ex.muscleGroup)) {
        order.push(ex.muscleGroup);
        counts.set(ex.muscleGroup, 0);
      }
      counts.set(ex.muscleGroup, counts.get(ex.muscleGroup)! + 1);
    }
    return order.map((group) => ({ group, count: counts.get(group)! }));
  }, [allOrdered]);

  const q = search.toLowerCase().trim();
  const isSearching = q.length > 0;

  // Exercise dalam grup terpilih, difilter search kalau lagi searching
  const groupExercises = useMemo(() => {
    if (!selectedGroup) return [];
    const base = allOrdered.filter((ex) => ex.muscleGroup === selectedGroup);
    if (!isSearching) return base;
    return base.filter((ex) => ex.name.toLowerCase().includes(q));
  }, [selectedGroup, allOrdered, isSearching, q]);

  const handleSelect = (id: string) => {
    setExerciseId(id);
    setOpen(false);
  };

  const handlePickGroup = (group: string) => {
    setSelectedGroup(group);
    setStep('exercise');
  };

  const handleBack = () => {
    setStep('muscle');
    setSelectedGroup(null);
    setSearch('');
  };

  if (exercises.length === 0) {
    return (
      <div className="border-border/60 bg-secondary/40 text-muted-foreground rounded-md border p-3 text-sm">
        Create an exercise first in the Library tab.
      </div>
    );
  }

  const title = step === 'exercise' ? selectedGroup : 'Select Muscle Group';

  return (
    <Drawer open={open} onOpenChange={handleOpenChange}>
      <DrawerTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex h-12 w-full items-center justify-between gap-3 overflow-hidden rounded-xl border px-4 transition-all',
            'active:scale-[0.98]',
            selectedEx
              ? 'border-primary/40 bg-primary/10 text-foreground hover:border-primary/60'
              : 'border-border/60 bg-secondary/40 text-muted-foreground hover:border-primary/40'
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Dumbbell
              className={cn(
                'h-4 w-4 shrink-0',
                selectedEx ? 'text-primary' : 'text-muted-foreground'
              )}
            />
            <span className="truncate text-sm font-medium">
              {selectedEx ? selectedEx.name : 'Select exercise…'}
            </span>
            {selectedEx && (
              <Badge variant="outline" className="shrink-0 text-[10px]">
                {selectedEx.muscleGroup}
              </Badge>
            )}
          </div>
          <ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
        </button>
      </DrawerTrigger>

      <DrawerContent className="max-h-[85dvh]">
        <DrawerHeader className="pb-2">
          <DrawerTitle className="font-display flex items-center gap-1 text-lg font-bold">
            {step === 'exercise' && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={handleBack}
                className="-ml-2 h-8 w-8 shrink-0"
                aria-label="Back to muscle groups"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            )}
            {title}
          </DrawerTitle>
        </DrawerHeader>

        {step === 'exercise' && (
          <div className="px-4 pb-3">
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <Input
                placeholder={`Search exercises in ${selectedGroup}…`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border-border/60 bg-secondary/40 h-10 pl-9"
                autoFocus={false}
              />
            </div>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-4">
          {step === 'exercise' ? (
            groupExercises.length === 0 ? (
              <div className="text-muted-foreground py-10 text-center text-sm">
                No exercises found in this group.
              </div>
            ) : (
              <div className="space-y-1.5">
                {groupExercises.map((ex) => (
                  <ExerciseRow
                    key={ex.id}
                    name={ex.name}
                    isActive={exerciseId === ex.id}
                    onSelect={() => handleSelect(ex.id)}
                  />
                ))}
              </div>
            )
          ) : muscleGroups.length === 0 ? (
            <div className="text-muted-foreground flex flex-col items-center gap-3 py-10 text-center text-sm">
              <Sparkles className="text-muted/50 h-8 w-8" />
              No exercises found. Create one in the Library.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 md:grid-cols-5">
              {muscleGroups.map(({ group, count }) => {
                const targetMuscles = MUSCLE_TARGETS[group] || [];
                const isBackView =
                  group === 'Back' || group === 'Glutes' || group === 'Triceps';

                return (
                  <button
                    key={group}
                    type="button"
                    onClick={() => handlePickGroup(group)}
                    className={cn(
                      'border-border/60 bg-secondary/30 hover:border-primary/50 hover:bg-secondary/60',
                      'group flex flex-col items-center justify-between rounded-2xl border p-2.5 text-center transition-all active:scale-[0.98]',
                      'aspect-3/4'
                    )}
                  >
                    <div className="border-border/40 bg-card/60 relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border p-1">
                      <div className="flex h-full w-full items-center justify-center">
                        <Model
                          type={isBackView ? 'posterior' : 'anterior'}
                          style={{ width: '100%', height: '100%' }}
                          bodyColor={BODY_HEX}
                          data={[
                            {
                              name: group,
                              muscles: targetMuscles,
                            },
                          ]}
                          highlightedColors={[PRIMARY_HEX, PRIMARY_HEX]}
                        />
                      </div>
                      <span className="text-muted-foreground/60 absolute right-1.5 bottom-1 font-mono text-[8px] tracking-wider uppercase">
                        {isBackView ? 'Post' : 'Ant'}
                      </span>
                    </div>

                    <div className="flex w-full flex-col items-center px-1">
                      <span className="w-full truncate text-xs leading-tight font-semibold md:text-base">
                        {group}
                      </span>
                      <span className="text-muted-foreground font-mono text-[10px] md:text-xs">
                        {count} {count === 1 ? 'Exercise' : 'Exercises'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <DrawerFooter className="pt-2">
          <DrawerClose asChild>
            <Button variant="outline" className="w-full">
              Cancel
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

function ExerciseRow({
  name,
  isActive,
  onSelect,
}: {
  name: string;
  isActive: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-all active:scale-[0.98]',
        isActive
          ? 'border-primary/50 bg-primary/15 text-foreground'
          : 'border-border/60 bg-secondary/40 hover:border-primary/40 hover:bg-primary/5'
      )}
    >
      <span className="text-sm font-medium">{name}</span>
      {isActive && (
        <div className="bg-primary glow-primary h-2 w-2 shrink-0 rounded-full" />
      )}
    </button>
  );
}