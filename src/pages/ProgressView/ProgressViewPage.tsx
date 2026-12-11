import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  DrawerFooter,
  DrawerClose,
} from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { MuscleGroupPicker } from '@/components/MuscleGroupPicker';
import { useExercises, useWorkouts } from '@/lib/gym-store';
import { WorkoutUtil } from '@/lib/workout-util';
import { type MuscleGroup } from '@/lib/gym-types';
import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Minus,
  Search,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn, Utils } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import {
  buildProgressPoints,
  CARDIO_METRICS,
  computeProgressSummary,
  filterPointsByRange,
  formatMetricDelta,
  formatMetricValue,
  METRIC_LABEL,
  METRIC_UNIT,
  minutesToMMSS,
  STRENGTH_METRICS,
  TIME_RANGE_OPTIONS,
  type ProgressMetric,
  type ProgressPoint,
  type TimeRange,
} from './progress-utils';

function makeYAxisFormatter(metric: ProgressMetric) {
  return (value: number) => {
    if (metric === 'pace') return minutesToMMSS(value);
    if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
    return String(Math.round(value * 10) / 10);
  };
}

function ChartTooltip({
  active,
  payload,
  metric,
  isCardio,
}: {
  active?: boolean;
  payload?: { payload?: ProgressPoint; value?: number }[];
  metric: ProgressMetric;
  isCardio: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  const rawValue = payload[0]?.value;
  if (!point || rawValue === undefined) return null;

  return (
    <div className="border-border/70 bg-card/95 rounded-xl border px-3.5 py-2.5 shadow-lg backdrop-blur-md">
      <p className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
        {point.fullDate}
      </p>
      <p className="font-display mt-1 text-lg leading-none font-bold tabular-nums">
        {formatMetricValue(metric, rawValue)}
        <span className="text-muted-foreground ml-1 font-mono text-xs font-medium">
          {METRIC_UNIT[metric]}
        </span>
      </p>
      <p className="text-muted-foreground mt-1 font-mono text-[10px]">
        {isCardio
          ? `${point.duration} min${point.distance > 0 ? ` · ${point.distance} km` : ''}`
          : `${point.setsCount} ${point.setsCount === 1 ? 'set' : 'sets'} · ${point.volume.toLocaleString()} kg vol`}
      </p>
    </div>
  );
}

export function ProgressViewPage() {
  const { exercises, isLoading: isLoadingExercises } = useExercises();
  const { workouts, isLoading: isLoadingWorkouts } = useWorkouts();
  const [todayIso] = useState(() => Utils.shiftDays(0));
  const [exerciseId, setExerciseId] = useState<string>('');
  const [metric, setMetric] = useState<ProgressMetric>('top');
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [pickerStep, setPickerStep] = useState<'muscle' | 'exercise'>('muscle');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | null>(null);
  const [search, setSearch] = useState('');

  const isLoading = isLoadingExercises || isLoadingWorkouts;

  // Prefer the most recently trained exercise as initial default
  const defaultExerciseId = useMemo(() => {
    if (workouts.length > 0) {
      const latestWorkout = workouts
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      if (
        latestWorkout &&
        exercises.some((e) => e.id === latestWorkout.exerciseId)
      ) {
        return latestWorkout.exerciseId;
      }
    }
    return exercises[0]?.id ?? '';
  }, [workouts, exercises]);

  const activeId = exerciseId || defaultExerciseId;
  const selectedExercise = exercises.find((e) => e.id === activeId);
  const isCardio = selectedExercise
    ? WorkoutUtil.isCardioGroup(selectedExercise.muscleGroup)
    : false;
  const metricOptions = isCardio ? CARDIO_METRICS : STRENGTH_METRICS;
  const activeMetric: ProgressMetric = metricOptions.some(
    (option) => option.value === metric
  )
    ? metric
    : isCardio
      ? 'duration'
      : 'top';
  const isPace = activeMetric === 'pace';

  const allPoints = useMemo(
    () => (activeId ? buildProgressPoints(workouts, activeId) : []),
    [workouts, activeId]
  );

  const rangedPoints = useMemo(
    () => filterPointsByRange(allPoints, timeRange, todayIso),
    [allPoints, timeRange, todayIso]
  );

  const summary = useMemo(
    () => computeProgressSummary(rangedPoints, activeMetric),
    [rangedPoints, activeMetric]
  );

  const allTimeSummary = useMemo(
    () => computeProgressSummary(allPoints, activeMetric),
    [allPoints, activeMetric]
  );

  const muscleGroups = useMemo(() => {
    const order: MuscleGroup[] = [];
    const counts = new Map<MuscleGroup, number>();
    for (const ex of exercises) {
      if (!counts.has(ex.muscleGroup)) {
        order.push(ex.muscleGroup);
        counts.set(ex.muscleGroup, 0);
      }
      counts.set(ex.muscleGroup, counts.get(ex.muscleGroup)! + 1);
    }
    return order.map((group) => ({ group, count: counts.get(group)! }));
  }, [exercises]);

  const q = search.toLowerCase().trim();
  const groupExercises = useMemo(() => {
    if (!selectedGroup) return [];
    const base = exercises.filter((ex) => ex.muscleGroup === selectedGroup);
    if (!q) return base;
    return base.filter((ex) => ex.name.toLowerCase().includes(q));
  }, [selectedGroup, exercises, q]);

  const handleFilterOpenChange = (next: boolean) => {
    setFilterOpen(next);
    if (next) {
      setPickerStep('muscle');
      setSelectedGroup(null);
      setSearch('');
    }
  };

  const handlePickGroup = (group: MuscleGroup) => {
    setSelectedGroup(group);
    setPickerStep('exercise');
  };

  const handleBackToMuscle = () => {
    setPickerStep('muscle');
    setSelectedGroup(null);
    setSearch('');
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="col-span-2 h-24 rounded-2xl sm:col-span-1 sm:h-28" />
        </div>
        <Card className="surface border-border/60 space-y-4 p-5">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-65 w-full rounded-xl sm:h-80" />
        </Card>
      </div>
    );
  }

  const bestRefValue =
    summary.best && summary.chartPoints.length >= 2
      ? summary.best[activeMetric]
      : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">
          Progressive Overload
        </h2>
        <p className="text-muted-foreground mt-0.5 text-sm">
          {isCardio
            ? 'Track duration, distance, and pace gains across sessions.'
            : 'Track weight, volume, and estimated 1RM over time.'}
        </p>
      </div>

      {/* Controls row: Exercise selector + Metric segmented pill */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Drawer open={filterOpen} onOpenChange={handleFilterOpenChange}>
          <DrawerTrigger asChild>
            <button
              type="button"
              className="surface border-border/70 hover:border-foreground/35 flex h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-full border pr-4 pl-2 transition-all active:scale-[0.99] md:max-w-sm"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="bg-foreground text-background grid h-8 w-8 shrink-0 place-items-center rounded-full">
                  <Dumbbell className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-display truncate text-sm font-bold">
                  {selectedExercise ? selectedExercise.name : 'Select exercise'}
                </span>
                {selectedExercise && (
                  <span className="border-border/70 bg-secondary/70 text-muted-foreground shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px]">
                    {selectedExercise.muscleGroup}
                  </span>
                )}
              </div>
              <ChevronRight
                className="text-muted-foreground h-4 w-4 shrink-0"
                aria-hidden="true"
              />
            </button>
          </DrawerTrigger>

          <DrawerContent className="max-h-[82dvh]">
            <DrawerHeader className="pb-2">
              <DrawerTitle className="font-display flex items-center gap-1 text-lg font-bold">
                {pickerStep === 'exercise' && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={handleBackToMuscle}
                    className="-ml-2 h-8 w-8 shrink-0"
                    aria-label="Back to muscle groups"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                )}
                {pickerStep === 'exercise'
                  ? selectedGroup
                  : 'Select Muscle Group'}
              </DrawerTitle>
            </DrawerHeader>

            {pickerStep === 'exercise' && (
              <div className="px-4 pb-3">
                <div className="relative">
                  <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                  <Input
                    placeholder="Search exercises..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="border-border/60 bg-secondary/40 h-10 pl-9"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-4">
              {exercises.length === 0 ? (
                <div className="text-muted-foreground py-6 text-center text-sm">
                  No exercises yet. Add one in the Library.
                </div>
              ) : pickerStep === 'exercise' ? (
                groupExercises.length === 0 ? (
                  <div className="text-muted-foreground py-10 text-center text-sm">
                    No exercises found in this group.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {groupExercises.map((ex) => {
                      const isActive = activeId === ex.id;
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => {
                            setExerciseId(ex.id);
                            setFilterOpen(false);
                          }}
                          className={cn(
                            'flex w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all active:scale-[0.98]',
                            isActive
                              ? 'border-foreground bg-secondary text-foreground font-semibold'
                              : 'border-border/60 bg-secondary/40 hover:border-foreground/35'
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate text-sm">
                            {ex.name}
                          </span>
                          {isActive && (
                            <span className="bg-foreground h-2 w-2 shrink-0 rounded-full" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )
              ) : (
                <MuscleGroupPicker
                  groups={muscleGroups}
                  onChange={handlePickGroup}
                />
              )}
            </div>

            <DrawerFooter className="pt-2">
              <DrawerClose asChild>
                <Button variant="outline" className="w-full">
                  Close
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>

        {/* Metric segmented pill */}
        <div
          role="tablist"
          aria-label="Progress metric"
          className="border-border/70 bg-secondary/50 grid w-full grid-cols-3 rounded-full border p-1 md:w-auto md:min-w-68"
        >
          {metricOptions.map((option) => {
            const isActive = activeMetric === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setMetric(option.value)}
                className={cn(
                  'font-display flex h-9 cursor-pointer items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-all duration-200',
                  isActive
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Card Bento KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {/* Latest */}
        <Card className="surface border-border/60 flex flex-col justify-between p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-muted-foreground inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase">
              <Activity className="h-3 w-3" aria-hidden="true" />
              Latest
            </span>
            {summary.hasDelta && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap tabular-nums',
                  summary.isPositiveTrend
                    ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : summary.isNegativeTrend
                      ? 'border-destructive/30 bg-destructive/12 text-destructive'
                      : 'border-border/70 bg-secondary/80 text-muted-foreground'
                )}
              >
                {summary.isPositiveTrend && (
                  <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                {summary.isNegativeTrend && (
                  <TrendingDown
                    className="h-3 w-3 shrink-0"
                    aria-hidden="true"
                  />
                )}
                {!summary.isPositiveTrend && !summary.isNegativeTrend && (
                  <Minus className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{formatMetricDelta(activeMetric, summary.delta)}</span>
              </span>
            )}
          </div>

          <div className="mt-3">
            <div className="flex items-baseline gap-1">
              <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums">
                {summary.latest
                  ? formatMetricValue(
                      activeMetric,
                      summary.latest[activeMetric]
                    )
                  : '—'}
              </span>
              {summary.latest && (
                <span className="text-muted-foreground font-mono text-xs">
                  {METRIC_UNIT[activeMetric]}
                </span>
              )}
            </div>
            <p className="text-muted-foreground mt-1.5 font-mono text-[11px]">
              {summary.latest ? summary.latest.date : 'No sessions yet'}
            </p>
          </div>
        </Card>

        {/* All-Time Best */}
        <Card className="surface border-border/60 flex flex-col justify-between p-4 sm:p-5">
          <span className="text-muted-foreground inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase">
            <Trophy className="h-3 w-3" aria-hidden="true" />
            All-Time Best
          </span>

          <div className="mt-3">
            <div className="flex items-baseline gap-1">
              <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums">
                {allTimeSummary.best
                  ? formatMetricValue(
                      activeMetric,
                      allTimeSummary.best[activeMetric]
                    )
                  : '—'}
              </span>
              {allTimeSummary.best && (
                <span className="text-muted-foreground font-mono text-xs">
                  {METRIC_UNIT[activeMetric]}
                </span>
              )}
            </div>
            <p className="text-muted-foreground mt-1.5 font-mono text-[11px]">
              {allTimeSummary.best
                ? allTimeSummary.best.fullDate
                : 'Log to set PR'}
            </p>
          </div>
        </Card>

        {/* Sessions & overall trend */}
        <Card className="surface border-border/60 col-span-2 flex flex-row items-center justify-between gap-3 p-4 sm:col-span-1 sm:flex-col sm:items-start sm:justify-between sm:p-5">
          <div>
            <span className="text-muted-foreground inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase">
              <CalendarDays className="h-3 w-3" aria-hidden="true" />
              Sessions
            </span>
            <div className="mt-2 flex items-baseline gap-1.5 sm:mt-3">
              <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums">
                {summary.chartPoints.length}
              </span>
              <span className="text-muted-foreground font-mono text-xs">
                {timeRange === 'all'
                  ? 'total'
                  : `in ${timeRange.toUpperCase()}`}
              </span>
            </div>
          </div>

          <p className="text-muted-foreground font-mono text-[11px] tabular-nums">
            {summary.overallChangePct !== null
              ? `${summary.overallChangePct > 0 ? '+' : ''}${summary.overallChangePct}% vs start`
              : summary.chartPoints.length === 1
                ? 'Log 1 more for trend'
                : 'No data'}
          </p>
        </Card>
      </div>

      {/* Main Chart Card */}
      <Card className="surface border-border/60 p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold">
                {METRIC_LABEL[activeMetric]}
              </h3>
              {isPace && (
                <span className="border-border/70 bg-secondary/70 text-muted-foreground rounded-full border px-2 py-0.5 font-mono text-[10px]">
                  Lower is faster
                </span>
              )}
            </div>
            {bestRefValue !== null && (
              <p className="text-muted-foreground mt-0.5 font-mono text-[11px]">
                Dashed line marks peak:{' '}
                {formatMetricValue(activeMetric, bestRefValue)}{' '}
                {METRIC_UNIT[activeMetric]}
              </p>
            )}
          </div>

          {/* Timeframe filter pills */}
          <div
            role="radiogroup"
            aria-label="Time range"
            className="border-border/70 bg-secondary/50 inline-grid grid-cols-3 rounded-full border p-0.5"
          >
            {TIME_RANGE_OPTIONS.map((opt) => {
              const active = timeRange === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTimeRange(opt.value)}
                  className={cn(
                    'min-w-11 cursor-pointer rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold transition-all',
                    active
                      ? 'bg-foreground text-background shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {summary.chartPoints.length === 0 ? (
          <div className="border-border/60 bg-secondary/25 text-muted-foreground grid h-65 place-items-center rounded-xl border border-dashed px-4 text-center text-sm sm:h-80">
            {allPoints.length > 0
              ? `No sessions in the last ${timeRange === '1m' ? '30' : '90'} days. Switch to All to view full history.`
              : 'No data for this exercise yet. Log a workout first.'}
          </div>
        ) : (
          <div className="h-65 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={summary.chartPoints}
                margin={{ top: 12, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="progressGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor="hsl(var(--primary))"
                      stopOpacity={0.32}
                    />
                    <stop
                      offset="100%"
                      stopColor="hsl(var(--primary))"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="hsl(var(--border))"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={20}
                />
                <YAxis
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={makeYAxisFormatter(activeMetric)}
                  reversed={isPace}
                  domain={['auto', 'auto']}
                />
                {bestRefValue !== null && (
                  <ReferenceLine
                    y={bestRefValue}
                    stroke="hsl(var(--muted-foreground))"
                    strokeOpacity={0.55}
                    strokeDasharray="4 4"
                  />
                )}
                <Tooltip
                  cursor={{
                    stroke: 'hsl(var(--muted-foreground))',
                    strokeWidth: 1,
                    strokeDasharray: '3 3',
                  }}
                  content={
                    <ChartTooltip metric={activeMetric} isCardio={isCardio} />
                  }
                />
                <Area
                  type="monotone"
                  dataKey={activeMetric}
                  stroke="hsl(var(--primary))"
                  strokeWidth={2.5}
                  fill="url(#progressGrad)"
                  activeDot={{
                    r: 5,
                    fill: 'hsl(var(--background))',
                    stroke: 'hsl(var(--primary))',
                    strokeWidth: 2.5,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
