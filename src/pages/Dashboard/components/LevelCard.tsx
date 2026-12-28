import { useMemo, useEffect, useRef } from 'react';
import { animate } from 'animejs/animation';
import { spring } from 'animejs/easings/spring';
import { createScope, type Scope } from 'animejs/scope';
import { createTimeline } from 'animejs/timeline';
import { stagger } from 'animejs/utils';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkoutCount } from '@/lib/gym-store';
import { Shield } from 'lucide-react';
import { RankBadgeIcon, type RankTierId } from './RankBadgeIcon';

interface RankTier {
  id: RankTierId;
  label: string;
  min: number;
  max: number;
  description: string;
}

const TIERS: readonly RankTier[] = [
  {
    id: 'noob',
    label: 'Noob',
    min: 0,
    max: 11,
    description: 'Every legend starts with an empty bar. Welcome to the floor.',
  },
  {
    id: 'grinder',
    label: 'Grinder',
    min: 12,
    max: 31,
    description: 'Building the foundation. The habit is officially forming.',
  },
  {
    id: 'gymrat',
    label: 'Gymrat',
    min: 32,
    max: 59,
    description: "You're showing up consistently. The gym feels like home.",
  },
  {
    id: 'iron',
    label: 'Iron',
    min: 60,
    max: 99,
    description: 'Molded by the iron. Consistency is your superpower.',
  },
  {
    id: 'veteran',
    label: 'Veteran',
    min: 100,
    max: 169,
    description: 'Crossing into serious territory. Most quit before this.',
  },
  {
    id: 'beast',
    label: 'Beast',
    min: 170,
    max: 249,
    description: "Pure intensity. Heavy weights don't scare you anymore.",
  },
  {
    id: 'savage',
    label: 'Savage',
    min: 250,
    max: 499,
    description: 'Relentless. You make time for the gym.',
  },
  {
    id: 'alpha',
    label: 'Alpha',
    min: 500,
    max: 649,
    description: 'Silverback status. Total dominance on the floor.',
  },
  {
    id: 'legend',
    label: 'Legend',
    min: 650,
    max: 849,
    description: 'Your dedication inspires the whole floor.',
  },
  {
    id: 'goat',
    label: 'GOAT',
    min: 850,
    max: 999,
    description: 'Greatest Of All Time. Master of the discipline.',
  },
  {
    id: 'olympia',
    label: 'Olympian',
    min: 1000,
    max: 1499,
    description: 'The ultimate peak. Pantheon of gods.',
  },
  {
    id: 'titan',
    label: 'Titan',
    min: 1500,
    max: Infinity,
    description: 'Beyond mortal limits. Built like a force of nature.',
  },
];

function getTier(n: number) {
  return TIERS.find((t) => n >= t.min && n <= t.max)!;
}
function getProgress(n: number, tier: (typeof TIERS)[number]) {
  if (tier.max === Infinity) return 100;
  const range = tier.max - tier.min + 1;
  return Math.min(100, Math.round(((n - tier.min) / range) * 100));
}

export function LevelCard() {
  const { totalSessions, isLoading } = useWorkoutCount();
  const cardRef = useRef<HTMLDivElement>(null);
  const scopeRef = useRef<Scope | null>(null);
  const sessionsCountRef = useRef<HTMLSpanElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);

  const { tier, nextTier, progress, sessionsToNext, activeIdx } =
    useMemo(() => {
      const tier = getTier(totalSessions);
      const activeIdx = TIERS.findIndex((t) => t.id === tier.id);
      const nextTier =
        activeIdx < TIERS.length - 1 ? TIERS[activeIdx + 1] : null;
      const progress = getProgress(totalSessions, tier);
      const sessionsToNext = nextTier ? nextTier.min - totalSessions : 0;
      return {
        tier,
        nextTier,
        progress,
        sessionsToNext,
        activeIdx,
      };
    }, [totalSessions]);

  // Auto-scroll active tier ke tengah
  useEffect(() => {
    if (isLoading || !scrollRef.current || !activeRef.current) return;
    const container = scrollRef.current;
    const active = activeRef.current;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const offset =
      active.offsetLeft - container.clientWidth / 2 + active.clientWidth / 2;
    container.scrollTo({
      left: offset,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [isLoading, tier.id]);

  // Anime.js entrance choreography + interactive badge spring
  useEffect(() => {
    if (isLoading || !cardRef.current) return;
    const sessionsEl = sessionsCountRef.current;
    const supportsMatchMedia =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function';

    const scope = createScope({
      root: cardRef,
      mediaQueries: supportsMatchMedia
        ? { reduceMotion: '(prefers-reduced-motion: reduce)' }
        : undefined,
    }).add((self) => {
      const reduceMotion = Boolean(self?.matches.reduceMotion);

      self?.add('pulseBadge', () => {
        if (reduceMotion) return;
        animate('[data-rank-hero-badge]', {
          scale: [0.96, 1.08, 1],
          rotate: [0, -6, 3, 0],
          ease: spring({ bounce: 0.42, duration: 280 }),
        });
      });

      if (reduceMotion) {
        if (sessionsEl) {
          sessionsEl.textContent = String(totalSessions);
        }
        return;
      }

      const counter = { value: 0 };
      const tl = createTimeline();

      tl.add(
        '[data-rank-hero-badge]',
        {
          scale: [0.82, 1],
          rotate: [-8, 0],
          ease: spring({ bounce: 0.38, duration: 300 }),
        },
        0
      )
        .add(
          '[data-rank-hero-badge]',
          {
            opacity: [0, 1],
            duration: 200,
            ease: 'outQuad',
          },
          0
        )
        .add(
          '[data-rank-progress-pill]',
          {
            scale: [0.8, 1],
            translateY: [6, 0],
            ease: spring({ bounce: 0.34, duration: 260 }),
          },
          70
        )
        .add(
          '[data-rank-progress-pill]',
          {
            opacity: [0, 1],
            duration: 200,
            ease: 'outQuad',
          },
          70
        )
        .add(
          counter,
          {
            value: totalSessions,
            duration: 300,
            ease: 'outCubic',
            onUpdate: () => {
              if (sessionsEl) {
                sessionsEl.textContent = String(Math.round(counter.value));
              }
            },
          },
          40
        )
        .add(
          '[data-rank-progress-fill]',
          {
            scaleX: [0, 1],
            duration: 300,
            ease: 'outCubic',
          },
          80
        )
        .add(
          '[data-rank-progress-glint]',
          {
            translateX: ['-110%', '220%'],
            opacity: [0, 0.7, 0],
            duration: 300,
            ease: 'outCubic',
          },
          260
        )
        .add(
          '[data-rank-ladder-item]',
          {
            translateY: [8, 0],
            opacity: [0, 1],
            duration: 240,
            ease: 'outCubic',
            delay: stagger(50, { from: activeIdx }),
          },
          100
        )
        .add(
          '[data-rank-ladder-active]',
          {
            scale: [0.9, 1],
            ease: spring({ bounce: 0.36, duration: 280 }),
          },
          140
        );

      return () => {
        if (sessionsEl) {
          sessionsEl.textContent = String(totalSessions);
        }
      };
    });

    scopeRef.current = scope;
    return () => {
      scope.revert();
      scopeRef.current = null;
    };
  }, [isLoading, tier.id, totalSessions, progress, activeIdx]);

  const handleBadgePulse = () => {
    scopeRef.current?.methods.pulseBadge?.();
  };

  if (isLoading) {
    return (
      <Card className="surface border-border/60 overflow-hidden p-0">
        <div className="space-y-4 p-5">
          <Skeleton className="h-3 w-24" />
          <div className="flex items-start gap-5">
            <Skeleton className="h-16 w-16 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
      </Card>
    );
  }

  return (
    <Card className="surface border-border/60 overflow-hidden p-0">
      <div ref={cardRef}>
        {/* Header */}
        <div className="border-border/40 flex items-center justify-between px-5 pt-5 pb-3">
          <div className="text-primary flex items-center gap-2">
            <Shield className="h-3.5 w-3.5" />
            <span className="font-mono text-[11px] font-bold tracking-[0.2em] uppercase">
              Ranking
            </span>
          </div>
        </div>

        {/* Main row */}
        <div className="p-5">
          <div className="flex items-start gap-5">
            {/* Badge */}
            <div className="relative shrink-0">
              <button
                type="button"
                data-rank-hero-badge
                onClick={handleBadgePulse}
                aria-label={`${tier.label} rank badge`}
                className={[
                  'from-primary/15 to-secondary border-primary/25 focus-visible:ring-primary flex h-16 w-16 cursor-pointer items-center justify-center rounded-2xl border bg-linear-to-br focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
                  activeIdx >= 8
                    ? 'ring-primary/25 ring-offset-background ring-2 ring-offset-2'
                    : '',
                ].join(' ')}
              >
                <RankBadgeIcon
                  tierId={tier.id}
                  className="h-11 w-11 drop-shadow-xs"
                />
              </button>
              <div
                data-rank-progress-pill
                className="border-border bg-background text-foreground absolute -right-1 -bottom-2 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold"
              >
                {nextTier ? `${progress}%` : 'MAX'}
              </div>
            </div>

            {/* Info */}
            <div className="flex-1 pt-1">
              <h3 className="font-display text-2xl leading-none font-bold">
                {tier.label}
              </h3>
              <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">
                {tier.description}
              </p>
            </div>

            <div className="flex flex-col items-end gap-0 px-2 py-1">
              <span
                ref={sessionsCountRef}
                className="text-primary font-mono text-[30px] font-bold tabular-nums"
              >
                {totalSessions}
              </span>
              <span className="text-muted-foreground text-[9px] font-medium tracking-tight uppercase">
                {totalSessions === 1 ? 'session' : 'sessions'}
              </span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-5">
            <div className="mb-2 flex items-end justify-between">
              <span className="text-muted-foreground inline-flex items-center gap-1.5 text-[10px] font-medium tracking-wider uppercase">
                {nextTier ? (
                  <>
                    <span>Next:</span>
                    <RankBadgeIcon
                      tierId={nextTier.id}
                      className="h-4 w-4 shrink-0"
                    />
                    <span>{nextTier.label}</span>
                  </>
                ) : (
                  'Max Rank Achieved'
                )}
              </span>
              {nextTier && (
                <span className="text-foreground/80 font-mono text-[10px] font-medium">
                  {sessionsToNext}{' '}
                  {sessionsToNext === 1 ? 'session' : 'sessions'} to go
                </span>
              )}
            </div>
            <div
              role="progressbar"
              aria-label={
                nextTier
                  ? `Progress toward ${nextTier.label} rank`
                  : 'Max rank progress'
              }
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="bg-secondary h-2 w-full overflow-hidden rounded-full"
            >
              <div
                data-rank-progress-fill
                className="bg-primary relative h-full origin-left overflow-hidden rounded-full shadow-[0_0_10px_hsl(var(--primary)/0.4)]"
                style={{ width: `${progress}%` }}
              >
                <span
                  aria-hidden="true"
                  data-rank-progress-glint
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-linear-to-r from-transparent via-white/55 to-transparent opacity-0"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Rank ladder */}
        <div className="border-border/40 bg-secondary/20 px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-muted-foreground/70 text-[9px] font-bold tracking-widest uppercase">
              Rank Ladder
            </span>
            <span className="text-muted-foreground/70 font-mono text-[9px] font-bold">
              {activeIdx + 1} / {TIERS.length}
            </span>
          </div>

          {/* Scroll container dengan fade edges */}
          <div className="relative">
            <div className="from-secondary/20 pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-linear-to-r to-transparent" />
            <div className="from-secondary/20 pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-linear-to-l to-transparent" />

            <div
              ref={scrollRef}
              className="no-scrollbar flex gap-2 overflow-x-auto pb-1"
              style={{ scrollbarWidth: 'none' }}
            >
              {TIERS.map((t, i) => {
                const isActive = i === activeIdx;
                const isPast = i < activeIdx;
                return (
                  <div
                    key={t.id}
                    ref={isActive ? activeRef : null}
                    data-rank-ladder-item
                    className="flex shrink-0 flex-col items-center gap-1"
                    style={{ marginLeft: '5px', width: 72 }}
                  >
                    {/* Tier box */}
                    <div
                      data-rank-ladder-active={isActive ? '' : undefined}
                      title={`${t.label} · ${t.max === Infinity ? `${t.min}+` : `${t.min}–${t.max}`} sessions`}
                      className={[
                        'mt-1 flex h-14 w-full items-center justify-center rounded-xl border transition-colors duration-300',
                        isActive
                          ? 'border-primary/50 bg-primary/10 scale-105 shadow-[0_0_12px_-4px_hsl(var(--primary)/0.4)]'
                          : isPast
                            ? 'border-border/50 bg-secondary/50 opacity-60'
                            : 'border-border/25 bg-secondary/20 opacity-30',
                      ].join(' ')}
                    >
                      <RankBadgeIcon
                        tierId={t.id}
                        className={
                          isActive ? 'h-9 w-9 drop-shadow-xs' : 'h-7 w-7'
                        }
                      />
                    </div>

                    {/* Nama rank */}
                    <span
                      className={[
                        'font-mono text-[9px] tracking-wider uppercase transition-colors',
                        isActive
                          ? 'text-primary font-semibold'
                          : 'text-muted-foreground/40',
                      ].join(' ')}
                    >
                      {t.label}
                    </span>

                    {/* Session range */}
                    <span className="text-muted-foreground/30 font-mono text-[8px]">
                      {t.max === Infinity ? `${t.min}+` : `${t.min}–${t.max}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
