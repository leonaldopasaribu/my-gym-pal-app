import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkouts, useRestDays, useExercises } from '@/lib/gym-store';
import { Flame, Activity, Moon, X } from 'lucide-react';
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

export function DashboardPage() {
  const { workouts, isLoading: isLoadingWorkouts } = useWorkouts();
  const { exercises } = useExercises();
  const {
    restDays,
    addRestDay,
    removeRestDay,
    isLoading: isLoadingRestDays,
  } = useRestDays();
  const isLoading = isLoadingWorkouts || isLoadingRestDays;

  const [restOpen, setRestOpen] = useState(false);
  // Captured once per mount so rendering (and the memos below) stay pure.
  const [today] = useState(() => toISODate(new Date()));
  const workoutDates = useMemo(
    () => new Set(workouts.map((w) => w.date)),
    [workouts]
  );
  const todayHasWorkout = workoutDates.has(today);
  const todayIsRest = useMemo(
    () => restDays.some((r) => r.date === today),
    [restDays, today]
  );

  const { streak, sessions30, restCount30, days } = useMemo(() => {
    const woSet = new Set(workouts.map((w) => w.date));
    const restSet = new Set(restDays.map((r) => r.date));
    const activeSet = new Set([...woSet, ...restSet]);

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
  }, [workouts, restDays, today]);

  const maxCount = Math.max(1, ...days.map((d) => d.count));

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
        <div className="bg-primary/10 pointer-events-none absolute -top-8 -right-8 h-40 w-40 rounded-full blur-3xl" />
        <div className="text-primary mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] uppercase">
          <Flame className="h-3.5 w-3.5" />
          Momentum
        </div>
        <div className="flex items-baseline gap-3">
          <div className="text-gradient-primary font-display text-6xl leading-none font-bold sm:text-7xl">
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
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {todayIsRest && (
            <>
              <div className="border-border/60 bg-secondary/40 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs">
                <Moon className="text-primary h-3.5 w-3.5" />
                <span className="font-mono tracking-wider uppercase">
                  Rest day today
                </span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  void handleRemoveRest(today).catch(() => {});
                }}
                className="h-8 gap-1 text-xs"
              >
                <X className="h-3.5 w-3.5" /> Undo
              </Button>
            </>
          )}
          {!todayIsRest && todayHasWorkout && (
            <>
              <div className="border-border/60 bg-primary/10 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs">
                <Flame className="text-primary h-3.5 w-3.5" />
                <span className="font-mono tracking-wider uppercase">
                  Workout logged today
                </span>
              </div>
              <ShareProgressButton
                date={today}
                workouts={workouts}
                exercises={exercises}
                streak={streak}
                className="h-8 gap-1.5 text-xs"
              />
            </>
          )}
          {!todayHasWorkout && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setRestOpen(true)}
              className="h-8 gap-1.5 text-xs"
            >
              <Moon className="h-3.5 w-3.5" />
              {todayIsRest ? 'Rest days' : 'Log rest day'}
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
      </Card>

      <LevelCard />

      <MuscleBalanceCard />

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
