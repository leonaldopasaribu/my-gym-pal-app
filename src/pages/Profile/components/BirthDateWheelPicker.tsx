import { useEffect, useRef } from 'react';
import {
  daysInMonth,
  formatBirthDateIso,
  MONTH_NAMES,
  parseBirthDateParts,
} from '@/lib/body-metrics';
import { cn } from '@/lib/utils';

interface WheelColumnProps<T extends string | number> {
  label: string;
  options: readonly T[];
  value: T;
  formatOption?: (item: T) => string;
  onChange: (next: T) => void;
}

const ROW_HEIGHT = 42;
const OFFSETS = [-2, -1, 0, 1, 2] as const;

function WheelColumn<T extends string | number>({
  label,
  options,
  value,
  formatOption,
  onChange,
}: WheelColumnProps<T>) {
  const columnRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    startIndex: number;
    moved: boolean;
  } | null>(null);

  const selectedIndex = Math.max(0, options.indexOf(value));

  const selectIndex = (idx: number) => {
    const clamped = Math.min(options.length - 1, Math.max(0, idx));
    if (clamped !== selectedIndex) {
      onChange(options[clamped]);
    }
  };

  const latestRef = useRef({ options, selectedIndex, onChange });
  useEffect(() => {
    latestRef.current = { options, selectedIndex, onChange };
  });

  useEffect(() => {
    const el = columnRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      const {
        options: opts,
        selectedIndex: curIdx,
        onChange: emit,
      } = latestRef.current;
      const nextIdx = Math.min(
        opts.length - 1,
        Math.max(0, curIdx + (e.deltaY > 0 ? 1 : -1))
      );
      if (nextIdx !== curIdx) emit(opts[nextIdx]);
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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startIndex: selectedIndex,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dy) > 6) {
      drag.moved = true;
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
    const deltaRows = Math.round(-dy / ROW_HEIGHT);
    if (deltaRows !== 0) {
      selectIndex(drag.startIndex + deltaRows);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectIndex(selectedIndex + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectIndex(selectedIndex - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectIndex(options.length - 1);
    }
  };

  return (
    <div
      ref={columnRef}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className="border-foreground/75 bg-card focus-visible:ring-ring relative flex h-56 touch-none flex-col justify-center overflow-hidden overscroll-none rounded-2xl border outline-none select-none focus-visible:ring-2"
    >
      {/* Dotted center band */}
      <div
        aria-hidden="true"
        className="border-border/80 pointer-events-none absolute inset-x-2.5 top-1/2 h-10.5 -translate-y-1/2 border-y border-dotted"
      />
      {/* Left pointer triangle */}
      <span
        aria-hidden="true"
        className="border-l-foreground pointer-events-none absolute top-1/2 left-0 h-0 w-0 -translate-y-1/2 border-y-[5px] border-l-[6px] border-y-transparent"
      />

      {/* Top and bottom fade overlays */}
      <div
        aria-hidden="true"
        className="from-card pointer-events-none absolute inset-x-0 top-0 z-10 h-12 bg-linear-to-b to-transparent"
      />
      <div
        aria-hidden="true"
        className="from-card pointer-events-none absolute inset-x-0 bottom-0 z-10 h-12 bg-linear-to-t to-transparent"
      />

      <div className="flex flex-col">
        {OFFSETS.map((offset) => {
          const idx = selectedIndex + offset;
          const item = options[idx];
          const isActive = offset === 0;
          const isNear = Math.abs(offset) === 1;

          if (item === undefined) {
            return <div key={offset} className="h-10.5" aria-hidden="true" />;
          }

          const text = formatOption ? formatOption(item) : String(item);

          return (
            <button
              key={offset}
              type="button"
              role="option"
              aria-selected={isActive}
              tabIndex={-1}
              onClick={() => selectIndex(idx)}
              className={cn(
                'flex h-10.5 w-full cursor-pointer items-center justify-center px-2 transition-colors',
                isActive
                  ? 'font-display text-foreground text-base font-bold tabular-nums'
                  : isNear
                    ? 'text-muted-foreground text-sm font-medium tabular-nums'
                    : 'text-muted-foreground/45 text-xs tabular-nums'
              )}
            >
              <span className="truncate">{text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface BirthDateWheelPickerProps {
  value: string;
  onChange: (nextIso: string) => void;
}

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from(
  { length: CURRENT_YEAR - 12 - 1940 + 1 },
  (_, i) => 1940 + i
);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export function BirthDateWheelPicker({
  value,
  onChange,
}: BirthDateWheelPickerProps) {
  const { year, month, day } = parseBirthDateParts(value);
  const maxDay = daysInMonth(year, month);
  const days = Array.from({ length: maxDay }, (_, i) => i + 1);

  return (
    <div className="w-full space-y-2">
      <div className="grid grid-cols-[0.9fr_1.65fr_1.15fr] gap-2.5">
        <WheelColumn
          label="Birth day"
          options={days}
          value={day}
          onChange={(nextDay) =>
            onChange(formatBirthDateIso(year, month, nextDay))
          }
        />
        <WheelColumn
          label="Birth month"
          options={MONTHS}
          value={month}
          formatOption={(m) => MONTH_NAMES[m - 1]}
          onChange={(nextMonth) =>
            onChange(formatBirthDateIso(year, nextMonth, day))
          }
        />
        <WheelColumn
          label="Birth year"
          options={YEARS}
          value={year}
          onChange={(nextYear) =>
            onChange(formatBirthDateIso(nextYear, month, day))
          }
        />
      </div>
      <p className="text-muted-foreground text-center font-mono text-[10px] tracking-wider uppercase">
        Scroll or tap a column to adjust
      </p>
    </div>
  );
}
