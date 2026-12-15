import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate } from 'animejs/animation';
import { spring } from 'animejs/easings/spring';
import { createScope } from 'animejs/scope';
import { createDrawable } from 'animejs/svg';
import { createTimeline } from 'animejs/timeline';
import { stagger } from 'animejs/utils';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  Trophy,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/ui/loading';
import {
  calculateAge,
  calculateBmi,
  FITNESS_GOAL_OPTIONS,
  formatFitnessGoalLabel,
  formatGenderLabel,
  GENDER_OPTIONS,
  type FitnessGoal,
  type Gender,
  type HeightUnit,
  type UserProfile,
  type WeightUnit,
} from '@/lib/body-metrics';
import type { SaveProfileInput } from '@/lib/gym-store';
import { cn } from '@/lib/utils';
import { BirthDateWheelPicker } from './BirthDateWheelPicker';
import { HeightRuler, WeightRuler } from './RulerPicker';

interface OnboardingWizardProps {
  open: boolean;
  mode: 'auto' | 'manual';
  initialProfile: UserProfile | null;
  onSave: (input: SaveProfileInput) => Promise<void>;
  onSkip?: () => Promise<void>;
  onClose: () => void;
}

const TOTAL_STEPS = 5;

const GOAL_ICONS: Record<FitnessGoal, typeof Flame> = {
  lose_weight: Flame,
  get_fitter: Activity,
  gain_muscles: Dumbbell,
};

const GENDER_PORTRAITS: Record<Gender, string> = {
  male: '/images/onboarding/gender-male.jpg',
  female: '/images/onboarding/gender-female.jpg',
};

const OUTRO_PARTICLES = [
  { x: 0, y: -56, size: 6 },
  { x: 42, y: -40, size: 5 },
  { x: 58, y: 0, size: 6 },
  { x: 42, y: 40, size: 5 },
  { x: 0, y: 56, size: 5 },
  { x: -42, y: 40, size: 6 },
  { x: -58, y: 0, size: 5 },
  { x: -42, y: -40, size: 6 },
] as const;

function supportsSvgDrawable(): boolean {
  return (
    typeof SVGGeometryElement !== 'undefined' &&
    typeof SVGGeometryElement.prototype.getTotalLength === 'function'
  );
}

function SelectionBadge({
  selected,
  onPhoto = false,
}: {
  selected: boolean;
  onPhoto?: boolean;
}) {
  const badgeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!selected || !badgeRef.current) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const scope = createScope({ root: badgeRef }).add(() => {
      animate(badgeRef.current!, {
        scale: [0.65, 1],
        ease: spring({ bounce: 0.48, duration: 420 }),
      });

      if (supportsSvgDrawable()) {
        const strokeTargets = badgeRef.current?.querySelectorAll(
          'path, polyline, line'
        );
        if (strokeTargets && strokeTargets.length > 0) {
          animate(createDrawable(strokeTargets), {
            draw: '0 1',
            duration: 280,
            ease: 'outCubic',
          });
        }
      }
    });

    return () => scope.revert();
  }, [selected]);

  return (
    <span
      ref={badgeRef}
      aria-hidden="true"
      className={cn(
        'grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-200',
        onPhoto
          ? selected
            ? 'border-zinc-950 bg-zinc-950 text-white shadow-xs'
            : 'border-zinc-900/55 bg-white/80 text-transparent backdrop-blur-xs'
          : selected
            ? 'border-foreground bg-foreground text-background'
            : 'border-foreground/50 bg-transparent text-transparent'
      )}
    >
      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
    </span>
  );
}

export function OnboardingWizard({
  open,
  mode,
  initialProfile,
  onSave,
  onSkip,
  onClose,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [gender, setGender] = useState<Gender | null>(
    initialProfile?.gender ?? null
  );
  const [birthDate, setBirthDate] = useState<string>(
    initialProfile?.birthDate ?? '1998-06-15'
  );
  const [weightKg, setWeightKg] = useState<number>(
    initialProfile?.weightKg ?? 70
  );
  const [heightCm, setHeightCm] = useState<number>(
    initialProfile?.heightCm ?? 172
  );
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal | null>(
    initialProfile?.fitnessGoal ?? null
  );
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [heightUnit, setHeightUnit] = useState<HeightUnit>('cm');
  const [stepHint, setStepHint] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogCardRef = useRef<HTMLDivElement>(null);
  const directionRef = useRef<1 | -1>(1);
  const isOutro = step > TOTAL_STEPS;

  // Lock page scroll while full-screen onboarding is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Anime.js step transitions and outro celebration choreography
  useEffect(() => {
    if (!open || !dialogCardRef.current) return;
    const cardEl = dialogCardRef.current;
    const supportsMatchMedia =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function';

    const scope = createScope({
      root: dialogCardRef,
      mediaQueries: supportsMatchMedia
        ? { reduceMotion: '(prefers-reduced-motion: reduce)' }
        : undefined,
    }).add((self) => {
      if (self?.matches.reduceMotion) return;

      if (!isOutro) {
        const slideFrom = directionRef.current * 18;
        const tl = createTimeline();

        tl.add(
          '[data-onboarding-step]',
          {
            translateX: [slideFrom, 0],
            opacity: [0, 1],
            duration: 320,
            ease: 'outCubic',
          },
          0
        );

        if (cardEl.querySelector('[data-onboarding-segment-active]')) {
          tl.add(
            '[data-onboarding-segment-active]',
            {
              scaleX: [0.45, 1],
              duration: 360,
              ease: 'outQuart',
            },
            0
          );
        }

        if (cardEl.querySelector('[data-onboarding-option]')) {
          tl.add(
            '[data-onboarding-option]',
            {
              translateY: [12, 0],
              opacity: [0, 1],
              duration: 360,
              ease: 'outCubic',
              delay: stagger(65),
            },
            60
          );
        }
        return;
      }

      const tl = createTimeline();

      tl.add(
        '[data-outro-trophy]',
        {
          scale: [0.6, 1],
          rotate: [-10, 0],
          ease: spring({ bounce: 0.46, duration: 720 }),
        },
        0
      )
        .add(
          '[data-outro-trophy]',
          {
            opacity: [0, 1],
            duration: 220,
            ease: 'outQuad',
          },
          0
        )
        .call(() => {
          const particles = cardEl.querySelectorAll<HTMLElement>(
            '[data-outro-particle]'
          );
          particles.forEach((el, index) => {
            const spec = OUTRO_PARTICLES[index % OUTRO_PARTICLES.length];
            animate(el, {
              translateX: [0, spec.x],
              translateY: [0, spec.y],
              scale: [0.4, 1.15, 0],
              opacity: [0, 1, 0],
              duration: 720,
              delay: index * 20,
              ease: 'outExpo',
            });
          });
        }, 50)
        .add(
          '[data-outro-check]',
          {
            scale: [0, 1],
            ease: spring({ bounce: 0.5, duration: 520 }),
          },
          180
        )
        .call(() => {
          if (!supportsSvgDrawable()) return;
          const checkPaths = cardEl.querySelectorAll(
            '[data-outro-check] path, [data-outro-check] polyline'
          );
          if (checkPaths.length > 0) {
            animate(createDrawable(checkPaths), {
              draw: '0 1',
              duration: 320,
              ease: 'outCubic',
            });
          }
        }, 220)
        .add(
          '[data-outro-copy]',
          {
            translateY: [10, 0],
            opacity: [0, 1],
            duration: 360,
            ease: 'outCubic',
          },
          220
        )
        .add(
          '[data-outro-stat]',
          {
            translateY: [12, 0],
            opacity: [0, 1],
            duration: 380,
            ease: 'outCubic',
            delay: stagger(70),
          },
          300
        );
    });

    return () => scope.revert();
  }, [open, step, isOutro]);

  if (!open) return null;

  const age = calculateAge(birthDate);
  const bmi = calculateBmi(heightCm, weightKg);

  const handleBack = () => {
    setStepHint(null);
    directionRef.current = -1;
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleNext = async () => {
    if (isSubmitting) return;
    setStepHint(null);

    if (step === 1 && !gender) {
      setStepHint('Select your gender to continue.');
      return;
    }

    if (step === 5 && !fitnessGoal) {
      setStepHint('Choose a fitness goal to finish.');
      return;
    }

    if (step < TOTAL_STEPS) {
      directionRef.current = 1;
      setStep((prev) => prev + 1);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        gender,
        birthDate,
        heightCm,
        weightKg,
        fitnessGoal,
        markOnboardingComplete: true,
      });
      directionRef.current = 1;
      setStep(TOTAL_STEPS + 1);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to save your profile.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkipOrDismiss = async () => {
    if (isSubmitting) return;
    if (mode === 'auto' && onSkip) {
      setIsSubmitting(true);
      try {
        await onSkip();
      } catch {
        // Still let the user dismiss locally if offline
      } finally {
        setIsSubmitting(false);
      }
    }
    onClose();
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-step-title"
      className="bg-background/95 fixed inset-0 z-[70] flex h-dvh w-screen items-center justify-center p-0 backdrop-blur-md sm:p-6"
    >
      <div
        ref={dialogCardRef}
        className="bg-secondary/50 sm:border-border/60 relative flex h-full w-full flex-col overflow-hidden sm:h-auto sm:max-h-[90dvh] sm:max-w-md sm:rounded-[32px] sm:border sm:shadow-2xl"
      >
        {/* Top bar: 5-segment progress bar + skip/close */}
        <div className="flex shrink-0 items-center gap-3 px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-2 sm:pt-6">
          {!isOutro ? (
            <div
              role="progressbar"
              aria-label="Onboarding progress"
              aria-valuemin={1}
              aria-valuemax={TOTAL_STEPS}
              aria-valuenow={step}
              className="flex flex-1 items-center gap-1.5"
            >
              {Array.from({ length: TOTAL_STEPS }, (_, idx) => {
                const segmentStep = idx + 1;
                const isCompleted = segmentStep < step;
                const isActive = segmentStep === step;
                return (
                  <span
                    key={segmentStep}
                    data-onboarding-segment-active={isActive ? '' : undefined}
                    className={cn(
                      'flex-1 origin-left rounded-full transition-colors duration-300',
                      isActive
                        ? 'bg-foreground h-1.5'
                        : isCompleted
                          ? 'bg-foreground/75 h-1'
                          : 'bg-foreground/18 h-1'
                    )}
                  />
                );
              })}
            </div>
          ) : (
            <div className="flex-1" />
          )}

          {!isOutro && (
            <button
              type="button"
              onClick={handleSkipOrDismiss}
              disabled={isSubmitting}
              aria-label={mode === 'auto' ? 'Skip onboarding' : 'Close setup'}
              className="text-muted-foreground hover:text-foreground inline-flex h-8 cursor-pointer items-center justify-center rounded-full px-2.5 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors"
            >
              {mode === 'auto' ? (
                'Skip'
              ) : (
                <X className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Main scrollable step content */}
        <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
          <div
            key={step}
            data-onboarding-step
            className="flex min-h-full flex-col"
          >
            {step === 1 && (
              <div className="flex flex-1 flex-col items-center">
                <h2
                  id="onboarding-step-title"
                  className="font-display text-center text-2xl font-bold tracking-tight"
                >
                  What is your gender?
                </h2>
                <p className="text-muted-foreground mt-2 max-w-xs text-center text-sm">
                  To provide a better experience for you, we need to know your
                  gender.
                </p>

                <div
                  role="radiogroup"
                  aria-label="Gender"
                  className="mt-7 grid w-full grid-cols-2 gap-3.5"
                >
                  {GENDER_OPTIONS.map((option) => {
                    const selected = gender === option.value;
                    const portrait = GENDER_PORTRAITS[option.value];
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-onboarding-option
                        onClick={() => {
                          setGender(option.value);
                          setStepHint(null);
                        }}
                        className={cn(
                          'bg-card group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border-[1.5px] transition-all duration-200 active:scale-[0.98]',
                          selected
                            ? 'border-foreground shadow-md'
                            : 'border-border/70 hover:border-foreground/40'
                        )}
                      >
                        <div className="bg-secondary/60 relative aspect-[4/5] w-full overflow-hidden">
                          <img
                            src={portrait}
                            alt=""
                            width={512}
                            height={512}
                            loading="eager"
                            decoding="async"
                            className={cn(
                              'h-full w-full object-cover object-top transition-transform duration-300',
                              selected
                                ? 'scale-[1.03]'
                                : 'group-hover:scale-[1.02]'
                            )}
                          />
                          <div className="absolute top-3 left-3">
                            <SelectionBadge selected={selected} onPhoto />
                          </div>
                        </div>

                        <span className="font-display py-3 text-center text-sm font-bold">
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-1 flex-col items-center">
                <h2
                  id="onboarding-step-title"
                  className="font-display text-center text-2xl font-bold tracking-tight"
                >
                  How old are you?
                </h2>
                <p className="text-muted-foreground mt-2 max-w-xs text-center text-sm">
                  This is used to provide personalized results and plans for
                  you.
                </p>

                <div className="mt-7 w-full">
                  <BirthDateWheelPicker
                    value={birthDate}
                    onChange={setBirthDate}
                  />
                </div>

                {age !== null && (
                  <div className="border-border/60 bg-card mt-5 inline-flex items-center rounded-full border px-4 py-1.5 font-mono text-xs font-medium">
                    {age} years old
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-1 flex-col items-center">
                <h2
                  id="onboarding-step-title"
                  className="font-display text-center text-2xl font-bold tracking-tight"
                >
                  How much do you weigh?
                </h2>
                <p className="text-muted-foreground mt-2 max-w-xs text-center text-sm">
                  This is used to calculate your BMI and track body weight
                  changes.
                </p>

                <div className="mt-6 w-full">
                  <WeightRuler
                    weightKg={weightKg}
                    unit={weightUnit}
                    onUnitChange={setWeightUnit}
                    onChange={setWeightKg}
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="flex flex-1 flex-col items-center">
                <h2
                  id="onboarding-step-title"
                  className="font-display text-center text-2xl font-bold tracking-tight"
                >
                  What is your height?
                </h2>
                <p className="text-muted-foreground mt-2 max-w-xs text-center text-sm">
                  This is used together with weight to compute your BMI.
                </p>

                <div className="mt-6 w-full">
                  <HeightRuler
                    heightCm={heightCm}
                    unit={heightUnit}
                    onUnitChange={setHeightUnit}
                    onChange={setHeightCm}
                  />
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="flex flex-1 flex-col items-center">
                <h2
                  id="onboarding-step-title"
                  className="font-display text-center text-2xl font-bold tracking-tight"
                >
                  Choose your goal
                </h2>
                <p className="text-muted-foreground mt-2 max-w-xs text-center text-sm">
                  This helps align your workouts and progress tracking.
                </p>

                <div
                  role="radiogroup"
                  aria-label="Fitness goal"
                  className="mt-7 flex w-full flex-col gap-3"
                >
                  {FITNESS_GOAL_OPTIONS.map((option) => {
                    const selected = fitnessGoal === option.value;
                    const Icon = GOAL_ICONS[option.value];
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-onboarding-option
                        onClick={() => {
                          setFitnessGoal(option.value);
                          setStepHint(null);
                        }}
                        className={cn(
                          'bg-card flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border-[1.5px] p-4 text-left transition-all duration-200 active:scale-[0.99]',
                          selected
                            ? 'border-foreground shadow-md'
                            : 'border-border/70 hover:border-foreground/40'
                        )}
                      >
                        <SelectionBadge selected={selected} />
                        <span
                          className={cn(
                            'grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors',
                            selected
                              ? 'bg-foreground text-background'
                              : 'bg-secondary text-foreground'
                          )}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-base font-bold">
                            {option.label}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {option.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isOutro && (
              <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
                {/* Celebratory trophy emblem */}
                <div className="relative mb-6 flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute h-28 w-28 rounded-full bg-amber-400/20 blur-2xl"
                  />
                  {OUTRO_PARTICLES.map((particle, idx) => (
                    <span
                      key={idx}
                      aria-hidden="true"
                      data-outro-particle
                      className="pointer-events-none absolute rounded-full bg-amber-500 opacity-0"
                      style={{ width: particle.size, height: particle.size }}
                    />
                  ))}
                  <div
                    data-outro-trophy
                    className="border-border/60 bg-card relative grid h-24 w-24 place-items-center rounded-3xl border shadow-md"
                  >
                    <Trophy
                      className="h-11 w-11 text-amber-500"
                      aria-hidden="true"
                    />
                    <span
                      data-outro-check
                      className="border-background bg-foreground text-background absolute -top-2.5 -right-2.5 grid h-8 w-8 place-items-center rounded-full border-2 shadow-sm"
                    >
                      <Check
                        className="h-4 w-4 stroke-[2.75]"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>

                <div data-outro-copy>
                  <h2
                    id="onboarding-step-title"
                    className="font-display text-2xl font-bold tracking-tight"
                  >
                    Congratulations
                  </h2>
                  <p className="text-muted-foreground mt-2 max-w-xs text-sm">
                    Your body profile is ready. You can update these anytime
                    from Profile.
                  </p>
                </div>

                <div className="border-border/60 bg-card mt-6 grid w-full grid-cols-2 gap-2.5 rounded-2xl border p-4 text-left">
                  <div data-outro-stat>
                    <p className="text-muted-foreground font-mono text-[10px] uppercase">
                      Profile
                    </p>
                    <p className="font-display text-sm font-bold">
                      {formatGenderLabel(gender) ?? '—'}
                      {age !== null ? ` · ${age}y` : ''}
                    </p>
                  </div>
                  <div data-outro-stat>
                    <p className="text-muted-foreground font-mono text-[10px] uppercase">
                      Body Stats
                    </p>
                    <p className="font-display text-sm font-bold tabular-nums">
                      {weightKg.toFixed(1)} kg · {Math.round(heightCm)} cm
                    </p>
                  </div>
                  <div data-outro-stat>
                    <p className="text-muted-foreground font-mono text-[10px] uppercase">
                      BMI
                    </p>
                    <p className="font-display text-sm font-bold tabular-nums">
                      {bmi ? `${bmi.value.toFixed(1)} · ${bmi.label}` : '—'}
                    </p>
                  </div>
                  <div data-outro-stat>
                    <p className="text-muted-foreground font-mono text-[10px] uppercase">
                      Goal
                    </p>
                    <p className="font-display text-sm font-bold">
                      {formatFitnessGoalLabel(fitnessGoal) ?? '—'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pinned bottom navigation controls */}
        <div className="border-border/40 bg-background/75 shrink-0 border-t px-6 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:border-t-0 sm:bg-transparent sm:pt-2 sm:pb-6 sm:backdrop-blur-none">
          {stepHint && !isOutro && (
            <p
              role="status"
              aria-live="polite"
              className="text-destructive mb-3 text-center text-xs font-medium"
            >
              {stepHint}
            </p>
          )}

          {!isOutro ? (
            <div className="flex items-center justify-between gap-4">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleBack}
                  disabled={isSubmitting}
                  aria-label="Previous step"
                  className="h-12 w-12 shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <div className="h-12 w-12 shrink-0" aria-hidden="true" />
              )}

              <Button
                type="button"
                size="lg"
                onClick={handleNext}
                disabled={isSubmitting}
                className="glow-primary min-w-36"
              >
                {isSubmitting ? (
                  <Loading
                    size="sm"
                    label="Saving..."
                    className="flex-row gap-2"
                  />
                ) : step === TOTAL_STEPS ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Finish</span>
                  </>
                ) : (
                  <>
                    <span>Continue</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              size="lg"
              onClick={onClose}
              className="glow-primary w-full"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Done</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
