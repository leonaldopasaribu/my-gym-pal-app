import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  cmToTotalInches,
  formatFeetInches,
  kgToLb,
  lbToKg,
  totalInchesToCm,
  type HeightUnit,
  type WeightUnit,
} from '@/lib/body-metrics';
import { cn } from '@/lib/utils';

interface RulerPickerProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  majorEvery: number;
  midEvery?: number;
  pxPerStep?: number;
  unitLabel: string;
  formatCallout: (value: number) => string;
  formatMajorTick: (value: number) => string;
  onChange: (value: number) => void;
}

const VISIBLE_HALF_TICKS = 26;

function snapValue(
  raw: number,
  min: number,
  max: number,
  step: number
): number {
  const clamped = Math.min(max, Math.max(min, raw));
  const steps = Math.round((clamped - min) / step);
  const precision = step < 1 ? 1 : 0;
  return Number((min + steps * step).toFixed(precision));
}

export function RulerPicker({
  label,
  value,
  min,
  max,
  step,
  majorEvery,
  midEvery,
  pxPerStep = 11,
  unitLabel,
  formatCallout,
  formatMajorTick,
  onChange,
}: RulerPickerProps) {
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const rulerRef = useRef<HTMLDivElement>(null);
  const wheelAccumRef = useRef(0);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startValue: number;
  } | null>(null);

  const latestRef = useRef({ value, min, max, step, pxPerStep, onChange });
  useEffect(() => {
    latestRef.current = { value, min, max, step, pxPerStep, onChange };
  });

  // Attach non-passive wheel & touchmove listeners so horizontal trackpad swipes
  // and touch drags on the ruler never trigger browser Back/Forward navigation.
  useEffect(() => {
    const el = rulerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
      e.preventDefault();
      const {
        value: cur,
        min: lo,
        max: hi,
        step: st,
        pxPerStep: pps,
        onChange: emit,
      } = latestRef.current;
      wheelAccumRef.current += e.deltaX;
      const stepDelta = Math.trunc(wheelAccumRef.current / pps);
      if (stepDelta !== 0) {
        wheelAccumRef.current -= stepDelta * pps;
        const next = snapValue(cur + stepDelta * st, lo, hi, st);
        if (next !== cur) emit(next);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  const totalSteps = Math.round((max - min) / step);
  const exactIndex = (value - min) / step - dragOffsetPx / pxPerStep;
  const clampedExactIndex = Math.min(totalSteps, Math.max(0, exactIndex));
  const previewValue = snapValue(
    min + clampedExactIndex * step,
    min,
    max,
    step
  );

  const centerTickIndex = Math.round(clampedExactIndex);
  const startTick = Math.max(0, centerTickIndex - VISIBLE_HALF_TICKS);
  const endTick = Math.min(totalSteps, centerTickIndex + VISIBLE_HALF_TICKS);

  const commitDeltaSteps = (deltaSteps: number) => {
    const next = snapValue(value + deltaSteps * step, min, max, step);
    if (next !== value) onChange(next);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startValue: value,
    };
    setIsDragging(true);
    setDragOffsetPx(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const nextValue = snapValue(
      drag.startValue - (dx / pxPerStep) * step,
      min,
      max,
      step
    );
    const consumedSteps = (nextValue - drag.startValue) / step;
    const remainderPx = dx + consumedSteps * pxPerStep;

    setDragOffsetPx(remainderPx);
    if (nextValue !== value) {
      onChange(nextValue);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const multiplier = e.shiftKey ? majorEvery : 1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      commitDeltaSteps(multiplier);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      commitDeltaSteps(-multiplier);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(max);
    }
  };

  const ticks: number[] = [];
  for (let i = startTick; i <= endTick; i++) {
    ticks.push(i);
  }

  return (
    <div className="w-full space-y-2 select-none">
      {/* Callout box with fine-step +/- controls */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => commitDeltaSteps(-1)}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="border-border/70 bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full border transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="relative flex flex-col items-center">
          <div className="border-foreground/85 bg-card flex min-w-36 items-baseline justify-center gap-1.5 rounded-2xl border-[1.5px] px-5 py-3 shadow-sm">
            <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums">
              {formatCallout(previewValue)}
            </span>
            <span className="text-muted-foreground font-mono text-xs font-medium">
              {unitLabel}
            </span>
          </div>
          {/* Downward pointer triangle */}
          <span
            aria-hidden="true"
            className="border-t-foreground mt-1 h-0 w-0 border-x-[6px] border-t-[7px] border-x-transparent"
          />
        </div>

        <button
          type="button"
          onClick={() => commitDeltaSteps(1)}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
          className="border-border/70 bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full border transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Interactive horizontal ruler strip */}
      <div
        ref={rulerRef}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={previewValue}
        aria-valuetext={`${formatCallout(previewValue)} ${unitLabel}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onKeyDown={handleKeyDown}
        className={cn(
          'border-border/60 bg-card focus-visible:ring-ring relative h-24 w-full touch-none overflow-hidden overscroll-none rounded-2xl border outline-none focus-visible:ring-2',
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        )}
      >
        {/* Center vertical dashed guide line */}
        <div
          aria-hidden="true"
          className="border-foreground/80 pointer-events-none absolute top-0 bottom-6 left-1/2 z-10 -translate-x-1/2 border-l border-dashed"
        />

        {/* Edge fade masks */}
        <div
          aria-hidden="true"
          className="from-card pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-linear-to-r to-transparent"
        />
        <div
          aria-hidden="true"
          className="from-card pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-linear-to-l to-transparent"
        />

        {/* Tick marks */}
        {ticks.map((tickIndex) => {
          const tickVal = snapValue(min + tickIndex * step, min, max, step);
          const isMajor = tickIndex % majorEvery === 0;
          const isMid =
            !isMajor && midEvery ? tickIndex % midEvery === 0 : false;
          const offsetPx = (tickIndex - clampedExactIndex) * pxPerStep;

          return (
            <div
              key={tickIndex}
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 flex flex-col items-center"
              style={{
                left: `calc(50% + ${offsetPx}px)`,
                transform: 'translateX(-50%)',
              }}
            >
              <span
                className={cn(
                  'block rounded-full',
                  isMajor
                    ? 'bg-foreground h-7 w-[1.5px]'
                    : isMid
                      ? 'bg-foreground/55 h-4.5 w-[1.25px]'
                      : 'bg-muted-foreground/40 h-3 w-px'
                )}
              />
              {isMajor && (
                <span className="text-foreground/80 mt-2 font-mono text-[11px] font-medium tabular-nums">
                  {formatMajorTick(tickVal)}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-muted-foreground text-center font-mono text-[10px] tracking-wider uppercase">
        Slide ruler or tap minus and plus
      </p>
    </div>
  );
}

export function UnitToggle<T extends string>({
  label,
  options,
  value,
  onChange,
  size = 'md',
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="border-foreground/25 bg-card inline-grid grid-cols-2 rounded-full border p-1 shadow-xs"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'cursor-pointer rounded-full font-mono font-semibold transition-all duration-200',
              size === 'sm'
                ? 'min-w-12 px-3 py-1 text-[11px]'
                : 'min-w-18 px-4 py-1.5 text-xs',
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
  );
}

export function WeightRuler({
  weightKg,
  unit,
  onUnitChange,
  onChange,
  headerLabel,
}: {
  weightKg: number;
  unit: WeightUnit;
  onUnitChange: (unit: WeightUnit) => void;
  onChange: (nextWeightKg: number) => void;
  headerLabel?: string;
}) {
  const toggle = (
    <UnitToggle<WeightUnit>
      label="Weight unit"
      options={[
        { value: 'kg', label: 'kg' },
        { value: 'lb', label: 'lb' },
      ]}
      value={unit}
      onChange={onUnitChange}
      size={headerLabel ? 'sm' : 'md'}
    />
  );

  return (
    <div className={cn('w-full', headerLabel ? 'space-y-3' : 'space-y-6')}>
      {headerLabel ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm leading-none font-medium">
            {headerLabel}
          </span>
          {toggle}
        </div>
      ) : (
        <div className="flex justify-center">{toggle}</div>
      )}

      {unit === 'kg' ? (
        <RulerPicker
          label="Weight in kilograms"
          value={weightKg}
          min={30}
          max={220}
          step={0.1}
          majorEvery={10}
          midEvery={5}
          pxPerStep={10}
          unitLabel="kg"
          formatCallout={(v) => v.toFixed(1)}
          formatMajorTick={(v) => String(Math.round(v))}
          onChange={onChange}
        />
      ) : (
        <RulerPicker
          label="Weight in pounds"
          value={kgToLb(weightKg)}
          min={66}
          max={485}
          step={0.1}
          majorEvery={10}
          midEvery={5}
          pxPerStep={10}
          unitLabel="lb"
          formatCallout={(v) => v.toFixed(1)}
          formatMajorTick={(v) => String(Math.round(v))}
          onChange={(lb) => onChange(lbToKg(lb))}
        />
      )}
    </div>
  );
}

export function HeightRuler({
  heightCm,
  unit,
  onUnitChange,
  onChange,
  headerLabel,
}: {
  heightCm: number;
  unit: HeightUnit;
  onUnitChange: (unit: HeightUnit) => void;
  onChange: (nextHeightCm: number) => void;
  headerLabel?: string;
}) {
  const toggle = (
    <UnitToggle<HeightUnit>
      label="Height unit"
      options={[
        { value: 'cm', label: 'cm' },
        { value: 'ft', label: 'ft' },
      ]}
      value={unit}
      onChange={onUnitChange}
      size={headerLabel ? 'sm' : 'md'}
    />
  );

  return (
    <div className={cn('w-full', headerLabel ? 'space-y-3' : 'space-y-6')}>
      {headerLabel ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm leading-none font-medium">
            {headerLabel}
          </span>
          {toggle}
        </div>
      ) : (
        <div className="flex justify-center">{toggle}</div>
      )}

      {unit === 'cm' ? (
        <RulerPicker
          label="Height in centimeters"
          value={Math.round(heightCm)}
          min={100}
          max={230}
          step={1}
          majorEvery={10}
          midEvery={5}
          pxPerStep={12}
          unitLabel="cm"
          formatCallout={(v) => String(Math.round(v))}
          formatMajorTick={(v) => String(Math.round(v))}
          onChange={onChange}
        />
      ) : (
        <RulerPicker
          label="Height in feet and inches"
          value={cmToTotalInches(heightCm)}
          min={40}
          max={90}
          step={1}
          majorEvery={12}
          midEvery={6}
          pxPerStep={12}
          unitLabel="ft"
          formatCallout={(inches) => formatFeetInches(inches)}
          formatMajorTick={(inches) => String(Math.round(inches / 12))}
          onChange={(inches) => onChange(totalInchesToCm(inches))}
        />
      )}
    </div>
  );
}
