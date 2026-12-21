import { useEffect, useMemo, useRef, useState } from 'react';
import { animate } from 'animejs/animation';
import { createScope } from 'animejs/scope';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useWorkouts,
  useWorkoutDates,
  useRestDays,
  useExercises,
} from '@/lib/gym-store';
import { Activity, Flame, Moon } from 'lucide-react';
import { toast } from 'sonner';
import { LevelCard } from './components/LevelCard';
import { MuscleBalanceCard } from './components/MuscleBalanceCard';
import { RestDayDialog } from './components/RestDayDialog';
import { ShareProgressButton } from '@/components/ShareProgressDialog';

function toISODate(d: Date) {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
}

function shiftISODate(isoDate: string, deltaDays: number) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return toISODate(d);
}

export function DashboardPage() {
  // Captured once per mount so rendering (and the memos below) stay pure.
  const [today] = useState(() => toISODate(new Date()));
  const since30Days = useMemo(() => shiftISODate(today, -29), [today]);

  const { workouts, isLoading: isLoadingWorkouts } = useWorkouts({
    sinceDate: since30Days,
  });
  const { workoutDates: allWorkoutDates, isLoading: isLoadingDates } =
    useWorkoutDates();
  const { exercises } = useExercises();
  const {
    restDays,
    addRestDay,
    removeRestDay,
    isLoading: isLoadingRestDays,
  } = useRestDays();
  const isLoading = isLoadingWorkouts || isLoadingDates || isLoadingRestDays;

  const [restOpen, setRestOpen] = useState(false);
  const streakCardRef = useRef<HTMLDivElement>(null);
  const streakCountRef = useRef<HTMLDivElement>(null);
  const workoutDates = useMemo(
    () => new Set(allWorkoutDates),
    [allWorkoutDates]
  );
  const todayHasWorkout = workoutDates.has(today);
  const todayIsRest = useMemo(
    () => restDays.some((r) => r.date === today),
    [restDays, today]
  );

  const { streak, sessions30, restCount30, days } = useMemo(() => {
    const restSet = new Set(restDays.map((r) => r.date));
    const activeSet = new Set([...workoutDates, ...restSet]);

    // Streak: workout OR rest day counts. Toleransi: kalau hari ini kosong, mulai dari kemarin.
    let streak = 0;
    const cursor = new Date(`${today}T00:00:00`);
    if (!activeSet.has(toISODate(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activeSet.has(toISODate(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    // 30 day grid
    const days: { date: string; count: number; isRest: boolean }[] = [];
    let sessions30 = 0;
    let restCount30 = 0;
    const counts: Record<string, number> = {};
    workouts.forEach((w) => {
      counts[w.date] = (counts[w.date] || 0) + 1;
    });
    for (let i = 29; i >= 0; i--) {
      const d = new Date(`${today}T00:00:00`);
      d.setDate(d.getDate() - i);
      const iso = toISODate(d);
      const c = counts[iso] || 0;
      const isRest = restSet.has(iso);
      sessions30 += c;
      if (isRest) restCount30++;
      days.push({ date: iso, count: c, isRest });
    }

    return { streak, sessions30, restCount30, days };
  }, [workouts, workoutDates, restDays, today]);

  const maxCount = Math.max(1, ...days.map((d) => d.count));

  useEffect(() => {
    if (isLoading || !streakCardRef.current) return;
    const countEl = streakCountRef.current;
    const supportsMatchMedia =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function';

    const scope = createScope({
      root: streakCardRef,
      mediaQueries: supportsMatchMedia
        ? { reduceMotion: '(prefers-reduced-motion: reduce)' }
        : undefined,
    }).add((self) => {
      if (self?.matches.reduceMotion) {
        if (countEl) countEl.textContent = String(streak);
        return;
      }

      const counter = { value: 0 };
      animate(counter, {
        value: streak,
        duration: 300,
        ease: 'outCubic',
        onUpdate: () => {
          if (countEl) {
            countEl.textContent = String(Math.round(counter.value));
          }
        },
        onComplete: () => {
          if (countEl) {
            countEl.textContent = String(streak);
          }
        },
      });

      return () => {
        if (countEl) countEl.textContent = String(streak);
      };
    });

    return () => scope.revert();
  }, [isLoading, streak]);

  const handleSaveRest = async (
    dateIso: string,
    note?: string,
    options?: { isUpdate: boolean; isFuture: boolean }
  ) => {
    try {
      await addRestDay(dateIso, note);
      if (options?.isUpdate) {
        toast.success('Rest day updated');
      } else if (options?.isFuture) {
        toast.success('Rest day scheduled');
      } else {
        toast.success('Rest day logged. Recovery is part of progress.');
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to save rest day.'
      );
      throw error;
    }
  };

  const handleRemoveRest = async (dateIso: string) => {
    try {
      await removeRestDay(dateIso);
      toast.success('Rest day removed');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to remove rest day.'
      );
      throw error;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Card className="surface border-border/60 space-y-4 p-6 sm:p-8">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-16 w-48" />
          <Skeleton className="h-4 w-3/4" />
        </Card>
        <Card className="surface border-border/60 space-y-4 p-5 sm:p-6">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-12 w-32" />
          <div className="grid grid-cols-10 gap-1.5">
            {Array.from({ length: 30 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square rounded-[5px]" />
            ))}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Momentum / Streak */}
      <Card className="surface border-border/60 relative overflow-hidden p-6 sm:p-8">
        <div ref={streakCardRef}>
          <div className="bg-primary/10 pointer-events-none absolute -top-8 -right-8 h-40 w-40 rounded-full blur-3xl" />
          <div className="text-primary mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] uppercase">
            <Flame className="h-3.5 w-3.5" />
            Momentum
          </div>
          <div className="flex items-baseline gap-3">
            <div
              ref={streakCountRef}
              className="text-gradient-primary font-display text-6xl leading-none font-bold tabular-nums sm:text-7xl"
            >
              {streak}
            </div>
            <div className="text-muted-foreground text-lg font-medium sm:text-xl">
              {streak === 1 ? 'Day' : 'Days'} Streak
            </div>
          </div>
          <p className="text-muted-foreground mt-3 text-sm">
            {streak === 0
              ? 'Log a workout or mark a rest day to start your streak.'
              : 'Keep showing up. Rest days count too — recovery is progress.'}
          </p>

          {/* Today action */}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2.5">
            {todayHasWorkout && !todayIsRest ? (
              <>
                <span className="text-foreground/85 inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.14em] uppercase">
                  <span
                    aria-hidden="true"
                    className="bg-primary h-2 w-2 rounded-full"
                  />
                  Workout logged today
                </span>
                <ShareProgressButton
                  date={today}
                  workouts={workouts}
                  exercises={exercises}
                  streak={streak}
                />
              </>
            ) : todayIsRest ? (
              <>
                <span className="text-muted-foreground inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.14em] uppercase">
                  <Moon
                    className="text-primary h-3.5 w-3.5"
                    aria-hidden="true"
                  />
                  Rest day today
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRestOpen(true)}
                >
                  <Moon className="h-3.5 w-3.5" /> Log Rest Day
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRestOpen(true)}
              >
                <Moon className="h-3.5 w-3.5" /> Log Rest Day
              </Button>
            )}
          </div>

          <RestDayDialog
            open={restOpen}
            onOpenChange={setRestOpen}
            today={today}
            restDays={restDays}
            workoutDates={workoutDates}
            onSave={handleSaveRest}
            onRemove={handleRemoveRest}
          />
        </div>
      </Card>

      <LevelCard />

      <MuscleBalanceCard sinceDate={since30Days} />

      {/* 30-day velocity */}
      <Card className="surface border-border/60 p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-primary mb-2 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] uppercase">
              <Activity className="h-3.5 w-3.5" />
              30 Day Velocity
            </div>
            <div className="flex items-baseline gap-2">
              <div className="font-display text-4xl font-bold sm:text-5xl">
                {sessions30}
              </div>
              <div className="text-muted-foreground text-sm">
                {sessions30 === 1 ? 'session' : 'sessions'}
              </div>
            </div>
          </div>
          {restCount30 > 0 && (
            <div className="text-right">
              <div className="text-muted-foreground mb-1 flex items-center justify-end gap-1 font-mono text-[10px] tracking-[0.2em] uppercase">
                <Moon className="h-3 w-3" /> Rest
              </div>
              <div className="font-display text-muted-foreground text-2xl font-bold">
                {restCount30}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-10 gap-1.5">
          {days.map((d) => {
            const intensity =
              d.count === 0 ? 0 : Math.min(1, d.count / maxCount);
            const opacity = d.count === 0 ? 0.08 : 0.25 + intensity * 0.75;
            const tip = d.isRest
              ? `${d.date} · Rest day`
              : `${d.date} · ${d.count} session${d.count === 1 ? '' : 's'}`;
            return (
              <div
                key={d.date}
                title={tip}
                className="border-border/40 relative aspect-square rounded-[5px] border"
                style={{
                  backgroundColor:
                    d.count > 0
                      ? `hsl(var(--primary) / ${opacity})`
                      : d.isRest
                        ? `hsl(var(--muted-foreground) / 0.25)`
                        : `hsl(var(--primary) / 0.08)`,
                }}
              >
                {d.isRest && d.count === 0 && (
                  <Moon className="text-muted-foreground absolute inset-0 m-auto h-2.5 w-2.5" />
                )}
              </div>
            );
          })}
        </div>

        <div className="text-muted-foreground mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-wider uppercase">
          <span>30 days ago</span>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              <span className="mr-1">Less</span>
              {[0.08, 0.35, 0.6, 0.85, 1].map((o, i) => (
                <div
                  key={i}
                  className="border-border/40 h-2.5 w-2.5 rounded-[3px] border"
                  style={{ backgroundColor: `hsl(var(--primary) / ${o})` }}
                />
              ))}
              <span className="ml-1">More</span>
            </div>
            <span className="opacity-50">·</span>
            <div className="flex items-center gap-1">
              <div
                className="border-border/40 flex h-2.5 w-2.5 items-center justify-center rounded-[3px] border"
                style={{
                  backgroundColor: `hsl(var(--muted-foreground) / 0.25)`,
                }}
              >
                <Moon className="h-2 w-2" />
              </div>
              <span>Rest</span>
            </div>
          </div>
          <span>Today</span>
        </div>
      </Card>
    </div>
  );
}
