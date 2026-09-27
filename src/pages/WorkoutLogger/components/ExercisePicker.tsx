import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Dumbbell, Search } from 'lucide-react';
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

  // Reset to the muscle-group step whenever the drawer is (re)opened.
  useEffect(() => {
    if (open) {
      setStep('muscle');
      setSelectedGroup(null);
      setSearch('');
    }
  }, [open]);

  const allOrdered = useMemo(
    () => orderedExerciseIds.map((id) => exMap[id]).filter(Boolean),
    [orderedExerciseIds, exMap]
  );

  // Muscle groups, in first-appearance order, with a count of exercises in each.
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

  // Exercises within the selected muscle group (step 2), filtered by the
  // search box if the user types while on that step.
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
    <Drawer open={open} onOpenChange={setOpen}>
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

      <DrawerContent className="max-h-[82dvh]">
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
                placeholder="Search exercises…"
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
                No exercises found.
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
          ) : isSearching ? (
            searchResults.length === 0 ? (
              <div className="text-muted-foreground py-10 text-center text-sm">
                No exercises found.
              </div>
            ) : (
              Array.from(searchGrouped.entries()).map(([group, exList]) => (
                <div key={group}>
                  <div className="text-muted-foreground mb-1.5 px-1 font-mono text-[10px] tracking-widest uppercase">
                    {group}
                  </div>
                  <div className="space-y-1.5">
                    {exList.map((ex) => (
                      <ExerciseRow
                        key={ex.id}
                        name={ex.name}
                        isActive={exerciseId === ex.id}
                        onSelect={() => handleSelect(ex.id)}
                      />
                    ))}
                  </div>
                </div>
              ))
            )
          ) : muscleGroups.length === 0 ? (
            <div className="text-muted-foreground py-10 text-center text-sm">
              No exercises found.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {muscleGroups.map(({ group, count }) => (
                <button
                  key={group}
                  type="button"
                  onClick={() => handlePickGroup(group)}
                  className={cn(
                    'border-border/60 bg-secondary/40 hover:border-primary/40 hover:bg-primary/5',
                    'flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition-all active:scale-[0.98]'
                  )}
                >
                  <MuscleGroupIcon
                    group={group}
                    className="text-primary h-6 w-6"
                  />
                  <span className="text-xs leading-tight font-medium">
                    {group}
                  </span>
                  <span className="text-muted-foreground font-mono text-[10px]">
                    {count}
                  </span>
                </button>
              ))}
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
      {isActive && <div className="bg-primary h-2 w-2 shrink-0 rounded-full" />}
    </button>
  );
}
// ─── MuscleGroupIcon — hand-drawn line illustrations per muscle group ───────

function MuscleGroupIcon({
  group,
  className,
}: {
  group: string;
  className?: string;
}) {
  const base = {
    viewBox: '0 0 24 24',
    fill: 'none' as const,
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
  };

  switch (group) {
    case 'Chest':
      return (
        <svg {...base}>
          <path d="M12 4c-3 0-5.5 2-5.5 5v4c0 3.3 2.5 6 5.5 6s5.5-2.7 5.5-6V9c0-3-2.5-5-5.5-5Z" />
          <path d="M12 4v15" />
        </svg>
      );
    case 'Back':
      return (
        <svg {...base}>
          <path d="M12 3v18" />
          <path d="M12 7c-3.3 0-6.3 2.3-8.3 7" />
          <path d="M12 7c3.3 0 6.3 2.3 8.3 7" />
          <path d="M12 12.5c-2.4 0-4.7 1.4-6 4.7" />
          <path d="M12 12.5c2.4 0 4.7 1.4 6 4.7" />
        </svg>
      );
    case 'Shoulders':
      return (
        <svg {...base}>
          <circle cx="6" cy="9" r="3" />
          <circle cx="18" cy="9" r="3" />
          <path d="M9 9.5h6" />
          <path d="M6 12.5v3.5" />
          <path d="M18 12.5v3.5" />
        </svg>
      );
    case 'Biceps':
      return (
        <svg {...base}>
          <path d="M6.5 20V13" />
          <path d="M6.5 13c0-4.2 2-7.5 5.5-7.5 2 0 3.3 1.4 3.3 3.3 0 2.5-2 4-4.6 4H9" />
          <path d="M5 20h3" />
        </svg>
      );
    case 'Triceps':
      return (
        <svg {...base}>
          <path d="M8 5.5v5.5c0 2-1 3.3-1 6.7" />
          <path d="M15.5 5.5v4c0 4-2.8 5-2.8 9.2" />
          <path d="M5.5 20h3" />
          <path d="M11.5 20.2h3" />
        </svg>
      );
    case 'Legs':
      return (
        <svg {...base}>
          <path d="M9.5 3l-.7 8-1 10" />
          <path d="M14.5 3l.7 8 1 10" />
          <path d="M7.3 21h4" />
          <path d="M12.7 21h4" />
        </svg>
      );
    case 'Glutes':
      return (
        <svg {...base}>
          <path d="M4 19c0-6.6 3.2-11 8-11s8 4.4 8 11" />
          <path d="M12 8.5V19" />
        </svg>
      );
    case 'Forearms':
      return (
        <svg {...base}>
          <rect x="9" y="3" width="6" height="10.5" rx="2.2" />
          <circle cx="12" cy="17.5" r="3.7" />
        </svg>
      );
    case 'Core':
      return (
        <svg {...base}>
          <rect x="7" y="4" width="4" height="4.3" rx="1.2" />
          <rect x="13" y="4" width="4" height="4.3" rx="1.2" />
          <rect x="7" y="9.8" width="4" height="4.3" rx="1.2" />
          <rect x="13" y="9.8" width="4" height="4.3" rx="1.2" />
          <rect x="7" y="15.6" width="4" height="4.3" rx="1.2" />
          <rect x="13" y="15.6" width="4" height="4.3" rx="1.2" />
        </svg>
      );
    case 'Cardio':
      return (
        <svg {...base}>
          <path d="M20.5 8.3c0 4.6-8.5 10.2-8.5 10.2S3.5 12.9 3.5 8.3A4.3 4.3 0 0 1 12 6.8a4.3 4.3 0 0 1 8.5 1.5Z" />
          <path d="M4.5 11h3l1.5-3 2 5 1.5-3h6" />
        </svg>
      );
    default:
      return <Dumbbell className={className} strokeWidth={1.75} />;
  }
}