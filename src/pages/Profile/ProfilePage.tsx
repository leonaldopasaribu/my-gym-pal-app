import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  ChevronRight,
  Minus,
  Ruler,
  Scale,
  SlidersHorizontal,
  Target,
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

const BMI_BADGE_STYLES: Record<BmiCategory, string> = {
  underweight: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  normal:
    'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  overweight:
    'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  obese: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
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

  const bmi = calculateBmi(
    profile?.heightCm ?? null,
    profile?.weightKg ?? null
  );
  const weightDelta = calculateWeightDelta(
    profile?.weightKg ?? null,
    profile?.previousWeightKg ?? null
  );

  const displayName = user?.email ? user.email.split('@')[0] : 'Athlete';
  const userInitial = user?.email?.[0]?.toUpperCase() ?? '?';
  const updatedLabel = formatUpdatedDate(profile?.updatedAt ?? null);
  const genderLabel = formatGenderLabel(profile?.gender ?? null);
  const goalLabel = formatFitnessGoalLabel(profile?.fitnessGoal ?? null);
  const age = calculateAge(profile?.birthDate ?? null);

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
      setGenderDraft(undefined);
      setGoalDraft(undefined);
      setHeightDraft(null);
      setWeightDraft(null);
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
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Card className="surface border-border/60 space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-3.5">
            <Skeleton className="h-12 w-12 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
        </Card>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="surface border-border/60 space-y-4 p-5 sm:p-6">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </Card>
          <Card className="surface border-border/60 space-y-4 p-5 sm:p-6">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-full" />
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Profile</h2>
          <p className="text-muted-foreground text-sm">
            Track your gender, age, height, body weight, BMI, and goal.
          </p>
        </div>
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

      {/* Account identity */}
      <Card className="surface border-border/60 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="bg-foreground text-background font-display grid h-12 w-12 shrink-0 place-items-center rounded-full text-lg font-bold">
              {userInitial}
            </div>
            <div className="min-w-0">
              <p className="font-display truncate text-base font-bold">
                {displayName}
              </p>
              <p className="text-muted-foreground truncate font-mono text-xs">
                {user?.email ?? 'Signed in'}
              </p>
            </div>
          </div>
          {updatedLabel && (
            <span className="text-muted-foreground font-mono text-[11px] tracking-wider uppercase">
              Updated {updatedLabel}
            </span>
          )}
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Body metrics & BMI overview */}
        <Card className="surface border-border/60 flex flex-col justify-between space-y-5 p-5 sm:p-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-primary flex items-center gap-2 font-mono text-[11px] tracking-[0.28em] uppercase">
                <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                Body Metrics
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {genderLabel && (
                  <span className="border-border/60 bg-secondary/60 text-foreground inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium">
                    {genderLabel}
                  </span>
                )}
                {age !== null && (
                  <span className="border-border/60 bg-secondary/60 text-foreground inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums">
                    {age} yrs
                  </span>
                )}
              </div>
            </div>

            {goalLabel && (
              <div className="border-border/60 bg-secondary/35 flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5">
                <span className="text-muted-foreground inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase">
                  <Target className="h-3.5 w-3.5" aria-hidden="true" />
                  Goal
                </span>
                <span className="font-display text-sm font-bold">
                  {goalLabel}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="border-border/60 bg-secondary/40 rounded-2xl border p-4">
                <div className="text-muted-foreground mb-1.5 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase">
                  <Ruler className="h-3 w-3" aria-hidden="true" />
                  Height
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-bold tabular-nums">
                    {profile?.heightCm != null ? profile.heightCm : '—'}
                  </span>
                  {profile?.heightCm != null && (
                    <span className="text-muted-foreground font-mono text-xs">
                      cm
                    </span>
                  )}
                </div>
                {profile?.heightCm != null && (
                  <p className="text-muted-foreground mt-2 font-mono text-[11px] tabular-nums">
                    {formatFeetInches(cmToTotalInches(profile.heightCm))}
                  </p>
                )}
              </div>

              <div className="border-border/60 bg-secondary/40 rounded-2xl border p-4">
                <div className="text-muted-foreground mb-1.5 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.2em] uppercase">
                  <Scale className="h-3 w-3" aria-hidden="true" />
                  Weight
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-bold tabular-nums">
                    {profile?.weightKg != null ? profile.weightKg : '—'}
                  </span>
                  {profile?.weightKg != null && (
                    <span className="text-muted-foreground font-mono text-xs">
                      kg
                    </span>
                  )}
                </div>

                {weightDelta && (
                  <div className="text-muted-foreground mt-2 inline-flex items-center gap-1 font-mono text-[11px]">
                    {weightDelta.direction === 'up' && (
                      <TrendingUp
                        className="text-foreground h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {weightDelta.direction === 'down' && (
                      <TrendingDown
                        className="text-foreground h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {weightDelta.direction === 'same' && (
                      <Minus
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{weightDelta.formatted} vs prev</span>
                  </div>
                )}
              </div>
            </div>

            {/* BMI block */}
            <div className="border-border/60 bg-secondary/30 rounded-2xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-muted-foreground font-mono text-[10px] tracking-[0.2em] uppercase">
                    Body Mass Index
                  </p>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <span className="font-display text-4xl leading-none font-bold tabular-nums">
                      {bmi ? bmi.value.toFixed(1) : '—'}
                    </span>
                    {bmi && (
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium',
                          BMI_BADGE_STYLES[bmi.category]
                        )}
                      >
                        {bmi.label}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {bmi ? (
                <div className="mt-4 space-y-2">
                  <div className="relative h-2.5 w-full rounded-full">
                    <div className="grid h-full w-full grid-cols-[17.5%_32.5%_25%_25%] overflow-hidden rounded-full">
                      <div className="bg-sky-500/45" />
                      <div className="bg-emerald-500/55" />
                      <div className="bg-amber-500/50" />
                      <div className="bg-rose-500/50" />
                    </div>
                    <span
                      aria-hidden="true"
                      className="border-background bg-foreground absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm transition-all duration-300"
                      style={{ left: `${bmi.markerPercent}%` }}
                    />
                  </div>
                  <div className="text-muted-foreground relative h-4 font-mono text-[10px]">
                    <span className="absolute left-0">15</span>
                    <span className="absolute left-[17.5%] -translate-x-1/2">
                      18.5
                    </span>
                    <span className="absolute left-1/2 -translate-x-1/2">
                      25
                    </span>
                    <span className="absolute left-3/4 -translate-x-1/2">
                      30
                    </span>
                    <span className="absolute right-0">35+</span>
                  </div>
                  <p className="border-border/50 text-muted-foreground border-t pt-3 text-xs leading-relaxed">
                    {bmi.message}
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground mt-2 text-xs">
                  Save both height and weight to calculate your BMI.
                </p>
              )}
            </div>
          </div>
        </Card>

        {/* Update Height & Weight form */}
        <Card className="surface border-border/60 p-5 sm:p-6">
          <form
            onSubmit={handleSubmit}
            noValidate
            aria-labelledby="update-body-stats-heading"
            className="space-y-5"
          >
            <div>
              <h3
                id="update-body-stats-heading"
                className="font-display text-lg font-bold"
              >
                Update Measurements
              </h3>
              <p className="text-muted-foreground mt-0.5 text-xs">
                Updating your weight automatically tracks the change from your
                previous entry.
              </p>
            </div>

            <div className="space-y-4">
              <fieldset className="space-y-1.5">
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

              <fieldset className="space-y-1.5">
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

            <Button
              type="submit"
              size="lg"
              className="glow-primary w-full"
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
          </form>
        </Card>
      </div>

      {/* Training shortcuts */}
      <Card className="surface border-border/60 divide-border/50 divide-y overflow-hidden p-0">
        <Link
          to={ROUTE_URL.PERSONAL_RECORDS}
          className="hover:bg-secondary/40 flex items-center justify-between gap-3 px-5 py-4 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <span className="bg-primary/10 text-primary grid h-10 w-10 shrink-0 place-items-center rounded-full">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-sm font-bold">Personal Records</p>
              <p className="text-muted-foreground text-xs">
                All-time best lifts and estimated 1RM.
              </p>
            </div>
          </div>
          <ChevronRight
            className="text-muted-foreground h-4 w-4 shrink-0"
            aria-hidden="true"
          />
        </Link>

        <Link
          to={ROUTE_URL.WORKOUTS}
          className="hover:bg-secondary/40 flex items-center justify-between gap-3 px-5 py-4 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <span className="bg-secondary text-foreground grid h-10 w-10 shrink-0 place-items-center rounded-full">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-sm font-bold">Workout History</p>
              <p className="text-muted-foreground text-xs">
                Review and manage all logged sessions.
              </p>
            </div>
          </div>
          <ChevronRight
            className="text-muted-foreground h-4 w-4 shrink-0"
            aria-hidden="true"
          />
        </Link>
      </Card>

      {wizardOpen && (
        <OnboardingWizard
          open={wizardOpen}
          mode="manual"
          initialProfile={profile}
          onSave={async (input) => {
            await saveProfile(input);
            setGenderDraft(undefined);
            setGoalDraft(undefined);
            setHeightDraft(null);
            setWeightDraft(null);
            toast.success('Profile updated');
          }}
          onClose={() => setWizardOpen(false)}
        />
      )}
    </div>
  );
}
