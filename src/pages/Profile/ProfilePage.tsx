import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Dumbbell,
  Flame,
  Minus,
  Pencil,
  Ruler,
  Scale,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Loading } from '@/components/ui/loading';
import { useAuth } from '@/hooks/use-auth';
import { useUserProfile } from '@/lib/gym-store';
import {
  calculateAge,
  calculateBmi,
  calculateWeightDelta,
  cmToTotalInches,
  FITNESS_GOAL_OPTIONS,
  formatFeetInches,
  formatFitnessGoalLabel,
  formatGenderLabel,
  GENDER_OPTIONS,
  type BmiCategory,
  type FitnessGoal,
  type Gender,
  type HeightUnit,
  type WeightUnit,
} from '@/lib/body-metrics';
import { ROUTE_URL } from '@/constants/route-url';
import { cn } from '@/lib/utils';
import { OnboardingWizard } from './components/OnboardingWizard';
import { HeightRuler, WeightRuler } from './components/RulerPicker';

type ProfileTab = 'overview' | 'edit';

const BMI_BADGE_STYLES: Record<BmiCategory, string> = {
  underweight: 'border-sky-500/30 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  normal:
    'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  overweight:
    'border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  obese: 'border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300',
};

const GOAL_ICONS: Record<FitnessGoal, typeof Flame> = {
  lose_weight: Flame,
  get_fitter: Activity,
  gain_muscles: Dumbbell,
};

function formatUpdatedDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function ProfilePage() {
  const { user } = useAuth();
  const { profile, saveProfile, isLoading } = useUserProfile();

  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [genderDraft, setGenderDraft] = useState<Gender | null | undefined>(
    undefined
  );
  const [goalDraft, setGoalDraft] = useState<FitnessGoal | null | undefined>(
    undefined
  );
  const [heightDraft, setHeightDraft] = useState<number | null>(null);
  const [weightDraft, setWeightDraft] = useState<number | null>(null);
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('cm');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [isSaving, setIsSaving] = useState(false);

  const genderValue =
    genderDraft !== undefined ? genderDraft : (profile?.gender ?? null);
  const goalValue =
    goalDraft !== undefined ? goalDraft : (profile?.fitnessGoal ?? null);
  const heightValue = heightDraft ?? profile?.heightCm ?? 172;
  const weightValue = weightDraft ?? profile?.weightKg ?? 70;

  const savedBmi = calculateBmi(
    profile?.heightCm ?? null,
    profile?.weightKg ?? null
  );
  const liveBmi = calculateBmi(heightValue, weightValue);
  const weightDelta = calculateWeightDelta(
    profile?.weightKg ?? null,
    profile?.previousWeightKg ?? null
  );

  const displayName = user?.email ? user.email.split('@')[0] : 'Athlete';
  const userInitial = user?.email?.[0]?.toUpperCase() ?? '?';
  const updatedLabel = formatUpdatedDate(profile?.updatedAt ?? null);
  const genderLabel = formatGenderLabel(profile?.gender ?? null);
  const goalLabel = formatFitnessGoalLabel(profile?.fitnessGoal ?? null);
  const GoalIcon = profile?.fitnessGoal
    ? GOAL_ICONS[profile.fitnessGoal]
    : null;
  const age = calculateAge(profile?.birthDate ?? null);

  const metaParts = [genderLabel, age !== null ? `${age} yrs` : null].filter(
    Boolean
  );

  const resetDrafts = () => {
    setGenderDraft(undefined);
    setGoalDraft(undefined);
    setHeightDraft(null);
    setWeightDraft(null);
  };

  const returnToOverview = () => {
    resetDrafts();
    setActiveTab('overview');
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    try {
      await saveProfile({
        gender: genderValue,
        fitnessGoal: goalValue,
        heightCm: heightValue,
        weightKg: weightValue,
      });
      returnToOverview();
      toast.success('Body stats saved');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to save body stats.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Card className="surface border-border/60 rounded-3xl p-6">
          <div className="flex items-center gap-4">
            <Skeleton className="h-16 w-16 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-3.5 w-48" />
            </div>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-36 rounded-3xl" />
          <Skeleton className="h-36 rounded-3xl" />
        </div>
        <Skeleton className="h-44 rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Athlete Hero Card */}
      <Card className="surface border-border/60 relative overflow-hidden rounded-3xl p-5 sm:p-7">
        {/* Subtle editorial grid & ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage:
              'linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            maskImage:
              'radial-gradient(ellipse at top right, black 25%, transparent 75%)',
          }}
        />
        <div
          aria-hidden="true"
          className="bg-primary/10 pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full blur-3xl"
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="bg-foreground text-background font-display grid h-16 w-16 shrink-0 place-items-center rounded-full text-2xl font-bold shadow-sm sm:h-18 sm:w-18">
              {userInitial}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display truncate text-2xl font-bold tracking-tight sm:text-3xl">
                  {displayName}
                </h2>
                {metaParts.length > 0 && (
                  <span className="border-border/70 bg-secondary/70 text-muted-foreground inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium">
                    {metaParts.join(' · ')}
                  </span>
                )}
              </div>

              <p className="text-muted-foreground truncate font-mono text-xs">
                {user?.email ?? 'Signed in'}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {goalLabel && GoalIcon && (
                  <span className="bg-foreground text-background inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold">
                    <GoalIcon className="h-3 w-3" aria-hidden="true" />
                    {goalLabel}
                  </span>
                )}
                {updatedLabel && (
                  <span className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                    Updated {updatedLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setWizardOpen(true)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Guided Setup
            </Button>
          </div>
        </div>
      </Card>

      {/* Segmented View Switcher */}
      <div
        role="tablist"
        aria-label="Profile views"
        className="border-border/70 bg-secondary/50 grid w-full grid-cols-2 rounded-full border p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={cn(
            'font-display flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all duration-200',
            activeTab === 'overview'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Scale className="h-3.5 w-3.5" aria-hidden="true" />
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'edit'}
          onClick={() => setActiveTab('edit')}
          className={cn(
            'font-display flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all duration-200',
            activeTab === 'edit'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Update Stats
        </button>
      </div>

      {/* Overview Tab: Bento Body Metrics + Shortcuts */}
      {activeTab === 'overview' && (
        <div className="animate-fade-up space-y-4">
          {/* Weight & Height Bento Pair */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {/* Weight tile */}
            <Card className="surface border-border/60 relative flex flex-col justify-between overflow-hidden rounded-3xl p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] tracking-[0.22em] uppercase">
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  Weight
                </span>
                {weightDelta && (
                  <span className="border-border/70 bg-secondary/80 text-foreground inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap tabular-nums">
                    {weightDelta.direction === 'up' && (
                      <TrendingUp
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {weightDelta.direction === 'down' && (
                      <TrendingDown
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {weightDelta.direction === 'same' && (
                      <Minus className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span>{weightDelta.formatted}</span>
                  </span>
                )}
              </div>

              <div className="mt-4">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums sm:text-5xl">
                    {profile?.weightKg != null ? profile.weightKg : '—'}
                  </span>
                  {profile?.weightKg != null && (
                    <span className="text-muted-foreground font-mono text-xs font-medium">
                      kg
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground mt-2 font-mono text-[11px] tabular-nums">
                  {profile?.weightKg != null
                    ? profile.previousWeightKg != null
                      ? `Prev ${profile.previousWeightKg} kg`
                      : 'Current weight'
                    : 'Not logged yet'}
                </p>
              </div>
            </Card>

            {/* Height tile */}
            <Card className="surface border-border/60 relative flex flex-col justify-between overflow-hidden rounded-3xl p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] tracking-[0.22em] uppercase">
                  <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                  Height
                </span>
              </div>

              <div className="mt-4">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums sm:text-5xl">
                    {profile?.heightCm != null ? profile.heightCm : '—'}
                  </span>
                  {profile?.heightCm != null && (
                    <span className="text-muted-foreground font-mono text-xs font-medium">
                      cm
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground mt-2 font-mono text-[11px] tabular-nums">
                  {profile?.heightCm != null
                    ? formatFeetInches(cmToTotalInches(profile.heightCm))
                    : 'Not logged yet'}
                </p>
              </div>
            </Card>
          </div>

          {/* BMI Spotlight Bento Card */}
          <Card className="surface border-border/60 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-muted-foreground font-mono text-[10px] tracking-[0.24em] uppercase">
                  Body Mass Index
                </p>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="font-display text-5xl leading-none font-bold tracking-tight tabular-nums">
                    {savedBmi ? savedBmi.value.toFixed(1) : '—'}
                  </span>
                  {savedBmi && (
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs font-semibold',
                        BMI_BADGE_STYLES[savedBmi.category]
                      )}
                    >
                      {savedBmi.label}
                    </span>
                  )}
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setActiveTab('edit')}
                className="text-muted-foreground hover:text-foreground"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </Button>
            </div>

            {savedBmi ? (
              <div className="mt-6 space-y-3">
                <div className="relative h-3 w-full rounded-full">
                  <div className="grid h-full w-full grid-cols-[17.5%_32.5%_25%_25%] gap-0.5 overflow-hidden rounded-full">
                    <div className="rounded-l-full bg-sky-500/55" />
                    <div className="bg-emerald-500/65" />
                    <div className="bg-amber-500/60" />
                    <div className="rounded-r-full bg-rose-500/60" />
                  </div>
                  <span
                    aria-hidden="true"
                    className="border-background bg-foreground absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] shadow-md transition-all duration-300"
                    style={{ left: `${savedBmi.markerPercent}%` }}
                  />
                </div>

                <div className="text-muted-foreground relative h-4 font-mono text-[10px]">
                  <span className="absolute left-0">15</span>
                  <span className="absolute left-[17.5%] -translate-x-1/2">
                    18.5
                  </span>
                  <span className="absolute left-1/2 -translate-x-1/2">25</span>
                  <span className="absolute left-3/4 -translate-x-1/2">30</span>
                  <span className="absolute right-0">35+</span>
                </div>

                <div className="border-border/50 bg-secondary/40 mt-2 flex items-start gap-2.5 rounded-2xl border px-4 py-3">
                  <Sparkles
                    className="text-primary mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p className="text-foreground/85 text-xs leading-relaxed">
                    {savedBmi.message}
                  </p>
                </div>
              </div>
            ) : (
              <div className="border-border/60 bg-secondary/35 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-4">
                <p className="text-muted-foreground text-xs">
                  Add your height and weight to unlock BMI insights.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveTab('edit')}
                >
                  Set Measurements
                </Button>
              </div>
            )}
          </Card>

          {/* Bento Training Shortcuts */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Link
              to={ROUTE_URL.PERSONAL_RECORDS}
              className="group surface border-border/60 hover:border-foreground/30 flex flex-col justify-between gap-4 rounded-3xl border p-5 transition-all duration-200 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="bg-primary/10 text-primary grid h-11 w-11 place-items-center rounded-2xl">
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="text-muted-foreground group-hover:text-foreground h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-display text-base font-bold">
                  Personal Records
                </p>
                <p className="text-muted-foreground mt-0.5 text-xs">
                  All-time best lifts and estimated 1RM.
                </p>
              </div>
            </Link>

            <Link
              to={ROUTE_URL.WORKOUTS}
              className="group surface border-border/60 hover:border-foreground/30 flex flex-col justify-between gap-4 rounded-3xl border p-5 transition-all duration-200 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between">
                <span className="bg-secondary text-foreground grid h-11 w-11 place-items-center rounded-2xl">
                  <CalendarDays className="h-5 w-5" aria-hidden="true" />
                </span>
                <ArrowUpRight
                  className="text-muted-foreground group-hover:text-foreground h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-display text-base font-bold">
                  Workout History
                </p>
                <p className="text-muted-foreground mt-0.5 text-xs">
                  Review and manage all logged sessions.
                </p>
              </div>
            </Link>
          </div>
        </div>
      )}

      {/* Update Stats Tab: Live Ruler Editor */}
      {activeTab === 'edit' && (
        <Card className="surface border-border/60 animate-fade-up rounded-3xl p-5 sm:p-7">
          <form
            onSubmit={handleSubmit}
            noValidate
            aria-labelledby="update-body-stats-heading"
            className="space-y-6"
          >
            {/* Header + Live BMI preview */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  id="update-body-stats-heading"
                  className="font-display text-lg font-bold"
                >
                  Update Measurements
                </h3>
                <p className="text-muted-foreground mt-0.5 text-xs">
                  Slide the rulers to adjust. Weight change is tracked
                  automatically.
                </p>
              </div>

              {liveBmi && (
                <div
                  aria-live="polite"
                  className="border-border/70 bg-secondary/60 inline-flex items-center gap-2 rounded-full border px-3 py-1.5"
                >
                  <span className="text-muted-foreground font-mono text-[10px] tracking-wider uppercase">
                    Live BMI
                  </span>
                  <span className="font-display text-sm font-bold tabular-nums">
                    {liveBmi.value.toFixed(1)}
                  </span>
                  <span
                    className={cn(
                      'rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold',
                      BMI_BADGE_STYLES[liveBmi.category]
                    )}
                  >
                    {liveBmi.label}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-6">
              <fieldset className="space-y-2">
                <legend className="text-sm leading-none font-medium">
                  Gender
                </legend>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  {GENDER_OPTIONS.map((option) => {
                    const inputId = `profile-gender-${option.value}`;
                    return (
                      <div key={option.value} className="relative">
                        <input
                          id={inputId}
                          type="radio"
                          name="gender"
                          value={option.value}
                          checked={genderValue === option.value}
                          onChange={() => setGenderDraft(option.value)}
                          className="peer sr-only"
                        />
                        <label
                          htmlFor={inputId}
                          className="border-input bg-background text-foreground hover:bg-accent/50 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-ring peer-focus-visible:ring-offset-background flex h-12 cursor-pointer items-center justify-center rounded-full border text-sm font-semibold transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 active:scale-[0.98]"
                        >
                          {option.label}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              <WeightRuler
                headerLabel="Weight"
                weightKg={weightValue}
                unit={weightUnit}
                onUnitChange={setWeightUnit}
                onChange={setWeightDraft}
              />

              <HeightRuler
                headerLabel="Height"
                heightCm={heightValue}
                unit={heightUnit}
                onUnitChange={setHeightUnit}
                onChange={setHeightDraft}
              />

              <fieldset className="space-y-2">
                <legend className="text-sm leading-none font-medium">
                  Fitness Goal
                </legend>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {FITNESS_GOAL_OPTIONS.map((option) => {
                    const inputId = `profile-goal-${option.value}`;
                    return (
                      <div key={option.value} className="relative">
                        <input
                          id={inputId}
                          type="radio"
                          name="fitness_goal"
                          value={option.value}
                          checked={goalValue === option.value}
                          onChange={() => setGoalDraft(option.value)}
                          className="peer sr-only"
                        />
                        <label
                          htmlFor={inputId}
                          className="border-input bg-background text-foreground hover:bg-accent/50 peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-ring peer-focus-visible:ring-offset-background flex h-11 cursor-pointer items-center justify-center rounded-full border px-2 text-center text-xs font-semibold transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 active:scale-[0.98]"
                        >
                          {option.label}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={returnToOverview}
                disabled={isSaving}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="lg"
                className="glow-primary flex-[2]"
                disabled={isSaving}
              >
                {isSaving ? (
                  <Loading
                    size="sm"
                    label="Saving..."
                    className="flex-row gap-2"
                  />
                ) : (
                  'Save Body Stats'
                )}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {wizardOpen && (
        <OnboardingWizard
          open={wizardOpen}
          mode="manual"
          initialProfile={profile}
          onSave={async (input) => {
            await saveProfile(input);
            resetDrafts();
            setActiveTab('overview');
            toast.success('Profile updated');
          }}
          onClose={() => setWizardOpen(false)}
        />
      )}
    </div>
  );
}
