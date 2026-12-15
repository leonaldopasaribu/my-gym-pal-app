import { useEffect, useRef } from 'react';
import { animate } from 'animejs/animation';
import { spring } from 'animejs/easings/spring';
import { createScope, type Scope } from 'animejs/scope';
import { createTimeline } from 'animejs/timeline';
import { ArrowRight, Sparkles, TrendingUp, Trophy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { NewWeightRecord } from '@/lib/gym-store';

export interface NewRecordModalProps {
  record: NewWeightRecord | null;
  onClose: () => void;
}

const BURST_PARTICLES = [
  { x: 0, y: -44, size: 6 },
  { x: 32, y: -30, size: 5 },
  { x: 46, y: 0, size: 6 },
  { x: 32, y: 30, size: 5 },
  { x: 0, y: 44, size: 5 },
  { x: -32, y: 30, size: 6 },
  { x: -46, y: 0, size: 5 },
  { x: -32, y: -30, size: 6 },
] as const;

function formatAnimatedWeight(value: number, decimals: number): string {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return `${decimals > 0 ? rounded.toFixed(decimals) : Math.round(rounded)}kg`;
}

export function NewRecordModal({ record, onClose }: NewRecordModalProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const newWeightRef = useRef<HTMLDivElement>(null);
  const scopeRef = useRef<Scope | null>(null);

  useEffect(() => {
    if (!record || !contentRef.current) return;
    const weightEl = newWeightRef.current;
    const supportsMatchMedia =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function';
    const decimals =
      Number.isInteger(record.newWeight) &&
      Number.isInteger(record.previousWeight)
        ? 0
        : 1;

    const triggerBurst = () => {
      animate('[data-pr-ring]', {
        scale: [0.85, 1.65],
        opacity: [0.65, 0],
        duration: 620,
        ease: 'outCubic',
      });

      const particles =
        contentRef.current?.querySelectorAll<HTMLElement>('[data-pr-particle]');
      particles?.forEach((el, index) => {
        const spec = BURST_PARTICLES[index % BURST_PARTICLES.length];
        animate(el, {
          translateX: [0, spec.x],
          translateY: [0, spec.y],
          scale: [0.4, 1.15, 0],
          opacity: [0, 1, 0],
          duration: 680,
          delay: index * 18,
          ease: 'outExpo',
        });
      });
    };

    const scope = createScope({
      root: contentRef,
      mediaQueries: supportsMatchMedia
        ? { reduceMotion: '(prefers-reduced-motion: reduce)' }
        : undefined,
    }).add((self) => {
      const reduceMotion = Boolean(self?.matches.reduceMotion);

      self?.add('celebrate', () => {
        if (reduceMotion) return;
        animate('[data-pr-trophy]', {
          scale: [1, 1.14, 1],
          rotate: [0, -10, 6, 0],
          ease: spring({ bounce: 0.48, duration: 540 }),
        });
        triggerBurst();
      });

      if (reduceMotion) {
        if (weightEl) {
          weightEl.textContent = `${record.newWeight}kg`;
        }
        return;
      }

      const counter = { value: record.previousWeight };
      const tl = createTimeline();

      tl.add(
        '[data-pr-trophy]',
        {
          scale: [0.55, 1],
          rotate: [-14, 0],
          ease: spring({ bounce: 0.48, duration: 700 }),
        },
        0
      )
        .add(
          '[data-pr-trophy]',
          {
            opacity: [0, 1],
            duration: 220,
            ease: 'outQuad',
          },
          0
        )
        .call(triggerBurst, 40)
        .add(
          '[data-pr-sparkle]',
          {
            scale: [0, 1],
            rotate: [-45, 0],
            ease: spring({ bounce: 0.5, duration: 520 }),
          },
          160
        )
        .add(
          '[data-pr-badge]',
          {
            translateY: [8, 0],
            opacity: [0, 1],
            duration: 320,
            ease: 'outCubic',
          },
          120
        )
        .add(
          '[data-pr-header]',
          {
            translateY: [10, 0],
            opacity: [0, 1],
            duration: 360,
            ease: 'outCubic',
          },
          180
        )
        .add(
          '[data-pr-prev]',
          {
            translateX: [-10, 0],
            opacity: [0, 1],
            duration: 320,
            ease: 'outCubic',
          },
          240
        )
        .add(
          '[data-pr-delta]',
          {
            scale: [0.65, 1],
            ease: spring({ bounce: 0.45, duration: 520 }),
          },
          300
        )
        .add(
          '[data-pr-delta]',
          {
            opacity: [0, 1],
            duration: 200,
            ease: 'outQuad',
          },
          300
        )
        .add(
          '[data-pr-new]',
          {
            scale: [0.86, 1],
            ease: spring({ bounce: 0.4, duration: 600 }),
          },
          340
        )
        .add(
          '[data-pr-new]',
          {
            opacity: [0, 1],
            duration: 220,
            ease: 'outQuad',
          },
          340
        )
        .add(
          counter,
          {
            value: [record.previousWeight, record.newWeight],
            duration: 640,
            ease: 'outExpo',
            onUpdate: () => {
              if (weightEl) {
                weightEl.textContent = formatAnimatedWeight(
                  counter.value,
                  decimals
                );
              }
            },
            onComplete: () => {
              if (weightEl) {
                weightEl.textContent = `${record.newWeight}kg`;
              }
            },
          },
          340
        );

      return () => {
        if (weightEl) {
          weightEl.textContent = `${record.newWeight}kg`;
        }
      };
    });

    scopeRef.current = scope;
    return () => {
      scope.revert();
      scopeRef.current = null;
    };
  }, [record]);

  return (
    <Dialog
      open={!!record}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="surface border-border/60 w-[calc(100%-2rem)] max-w-sm rounded-2xl p-6 text-center sm:w-full">
        {record && (
          <div ref={contentRef} className="space-y-5">
            <div className="flex flex-col items-center gap-3">
              <div className="relative flex h-16 w-16 items-center justify-center">
                <span
                  aria-hidden="true"
                  data-pr-ring
                  className="border-primary/50 pointer-events-none absolute inset-0 rounded-full border-2 opacity-0"
                />
                {BURST_PARTICLES.map((particle, idx) => (
                  <span
                    key={idx}
                    aria-hidden="true"
                    data-pr-particle
                    className="bg-primary pointer-events-none absolute rounded-full opacity-0"
                    style={{ width: particle.size, height: particle.size }}
                  />
                ))}
                <button
                  type="button"
                  data-pr-trophy
                  onClick={() => scopeRef.current?.methods.celebrate?.()}
                  aria-label="Replay personal record celebration"
                  className="bg-primary/10 ring-primary/20 focus-visible:ring-primary relative flex h-16 w-16 cursor-pointer items-center justify-center rounded-full ring-1 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <Trophy className="text-primary h-8 w-8" aria-hidden="true" />
                  <Sparkles
                    data-pr-sparkle
                    className="text-primary absolute -top-1 -right-1 h-4 w-4"
                    aria-hidden="true"
                  />
                </button>
              </div>

              <Badge
                data-pr-badge
                className="bg-primary text-primary-foreground gap-1 px-2.5 py-0.5 font-mono text-[10px] tracking-widest uppercase"
              >
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                New Personal Record
              </Badge>
            </div>

            <DialogHeader
              data-pr-header
              className="items-center text-center sm:text-center"
            >
              <DialogTitle className="font-display text-2xl font-bold tracking-tight">
                Congrats! New Record
              </DialogTitle>
              <DialogDescription className="text-muted-foreground text-sm">
                You beat your all-time max on{' '}
                <span className="text-foreground font-semibold">
                  {record.exerciseName}
                </span>
                .
              </DialogDescription>
            </DialogHeader>

            <div className="border-border/60 bg-secondary/40 rounded-xl border p-4">
              <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
                <span className="font-display text-sm font-semibold">
                  {record.exerciseName}
                </span>
                {record.muscleGroup && (
                  <Badge
                    variant="outline"
                    className="text-[10px] tracking-widest uppercase"
                  >
                    {record.muscleGroup}
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <div
                  data-pr-prev
                  className="border-border/50 bg-background/70 rounded-lg border px-3 py-2.5"
                >
                  <div className="text-muted-foreground font-mono text-[10px] tracking-widest uppercase">
                    Previous
                  </div>
                  <div className="font-display text-muted-foreground mt-1 text-lg font-bold tabular-nums">
                    {record.previousWeight}kg
                  </div>
                </div>

                <div data-pr-delta className="flex flex-col items-center gap-1">
                  <ArrowRight
                    className="text-primary h-4 w-4"
                    aria-hidden="true"
                  />
                  <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 font-mono text-[10px] font-bold">
                    +{record.improvement}kg
                  </span>
                </div>

                <div
                  data-pr-new
                  className="border-primary/40 bg-primary/10 rounded-lg border px-3 py-2.5"
                >
                  <div className="text-primary font-mono text-[10px] tracking-widest uppercase">
                    New PR
                  </div>
                  <div
                    ref={newWeightRef}
                    className="font-display text-foreground mt-1 text-xl font-bold tabular-nums"
                  >
                    {record.newWeight}kg
                  </div>
                </div>
              </div>

              {record.bestReps > 0 && (
                <p className="text-muted-foreground mt-3 font-mono text-xs">
                  Top set: {record.bestReps} × {record.newWeight}kg
                </p>
              )}
            </div>

            <Button
              type="button"
              onClick={onClose}
              size="lg"
              className="glow-primary w-full text-base font-semibold"
            >
              Keep Going
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
