import { useMemo, useState } from 'react';
import { CalendarDays, Moon, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loading } from '@/components/ui/loading';
import type { RestDay } from '@/lib/gym-store';
import { cn, Utils } from '@/lib/utils';

export interface RestDayDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  today: string;
  restDays: RestDay[];
  workoutDates: Set<string>;
  onSave: (
    dateIso: string,
    note?: string,
    options?: { isUpdate: boolean; isFuture: boolean }
  ) => Promise<void>;
  onRemove: (dateIso: string) => Promise<void>;
}

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const d = Utils.isoToDate(baseIso);
  d.setDate(d.getDate() + deltaDays);
  return Utils.dateToISO(d);
}

export function RestDayDialog({
  open,
  onOpenChange,
  today,
  restDays,
  workoutDates,
  onSave,
  onRemove,
}: RestDayDialogProps) {
  const [isBusy, setIsBusy] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (isBusy) return;
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="surface border-border/60 flex max-h-[90dvh] w-[calc(100%-2rem)] flex-col gap-4 overflow-hidden rounded-2xl p-5 sm:w-full sm:max-w-md sm:p-6">
        {open && (
          <RestDayDialogBody
            today={today}
            restDays={restDays}
            workoutDates={workoutDates}
            onBusyChange={setIsBusy}
            onClose={() => onOpenChange(false)}
            onSave={onSave}
            onRemove={onRemove}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function RestDayDialogBody({
  today,
  restDays,
  workoutDates,
  onBusyChange,
  onClose,
  onSave,
  onRemove,
}: {
  today: string;
  restDays: RestDay[];
  workoutDates: Set<string>;
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
  onSave: RestDayDialogProps['onSave'];
  onRemove: RestDayDialogProps['onRemove'];
}) {
  const restDayMap = useMemo(
    () => new Map(restDays.map((r) => [r.date, r])),
    [restDays]
  );

  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [month, setMonth] = useState<Date>(() => Utils.isoToDate(today));
  const [note, setNote] = useState<string>(
    () => restDayMap.get(today)?.note ?? ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const isBusy = isSaving || isRemoving;
  const existingRestDay = restDayMap.get(selectedDate);
  const isFuture = selectedDate > today;
  const hasWorkout = workoutDates.has(selectedDate);

  const presets = useMemo(
    () => [
      { label: 'Yesterday', iso: shiftIsoDate(today, -1) },
      { label: 'Today', iso: today },
      { label: 'Tomorrow', iso: shiftIsoDate(today, 1) },
    ],
    [today]
  );

  const restModifierDates = useMemo(
    () => restDays.map((r) => Utils.isoToDate(r.date)),
    [restDays]
  );

  const workoutModifierDates = useMemo(
    () => Array.from(workoutDates).map((d) => Utils.isoToDate(d)),
    [workoutDates]
  );

  const selectDate = (nextIso: string) => {
    setSelectedDate(nextIso);
    setMonth(Utils.isoToDate(nextIso));
    setNote(restDayMap.get(nextIso)?.note ?? '');
  };

  const handleSave = async () => {
    if (isBusy) return;
    setIsSaving(true);
    onBusyChange(true);
    try {
      await onSave(selectedDate, note.trim() || undefined, {
        isUpdate: Boolean(existingRestDay),
        isFuture,
      });
      onClose();
    } finally {
      setIsSaving(false);
      onBusyChange(false);
    }
  };

  const handleRemove = async () => {
    if (isBusy || !existingRestDay) return;
    setIsRemoving(true);
    onBusyChange(true);
    try {
      await onRemove(selectedDate);
      onClose();
    } finally {
      setIsRemoving(false);
      onBusyChange(false);
    }
  };

  const submitLabel = existingRestDay
    ? 'Update rest day'
    : isFuture
      ? 'Schedule rest day'
      : 'Log rest day';

  return (
    <>
      <DialogHeader className="pr-6 text-left">
        <DialogTitle className="font-display flex items-center gap-2 text-lg font-bold tracking-tight">
          <Moon className="text-primary h-4 w-4" />
          Rest Day
        </DialogTitle>
        <DialogDescription className="text-muted-foreground text-xs sm:text-sm">
          Pick any date to log or schedule a rest day.
        </DialogDescription>
      </DialogHeader>

      <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-1">
        {/* Quick date presets */}
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => {
            const active = selectedDate === preset.iso;
            return (
              <button
                key={preset.label}
                type="button"
                disabled={isBusy}
                onClick={() => selectDate(preset.iso)}
                className={cn(
                  'cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all active:scale-95 disabled:pointer-events-none disabled:opacity-50',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border/70 bg-secondary/40 text-foreground hover:border-foreground/30'
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Calendar */}
        <div className="border-border/60 bg-secondary/30 flex flex-col items-center rounded-2xl border p-2.5">
          <Calendar
            mode="single"
            selected={Utils.isoToDate(selectedDate)}
            month={month}
            onMonthChange={setMonth}
            onSelect={(d) => {
              if (d) selectDate(Utils.dateToISO(d));
            }}
            modifiers={{
              restDay: restModifierDates,
              workoutDay: workoutModifierDates,
            }}
            modifiersClassNames={{
              restDay:
                'relative after:pointer-events-none after:absolute after:bottom-0.5 after:left-1/2 after:z-20 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-muted-foreground',
              workoutDay:
                'relative after:pointer-events-none after:absolute after:bottom-0.5 after:left-1/2 after:z-20 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-primary',
            }}
            className="bg-transparent p-1 [--cell-size:--spacing(8)]"
          />

          <div className="border-border/40 text-muted-foreground mt-1 flex w-full items-center justify-center gap-4 border-t pt-2 font-mono text-[10px] tracking-wider uppercase">
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-muted-foreground h-1.5 w-1.5 rounded-full" />
              Rest day
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-primary h-1.5 w-1.5 rounded-full" />
              Workout
            </span>
          </div>
        </div>

        {/* Selected date summary */}
        <div className="border-border/60 bg-secondary/30 space-y-1.5 rounded-xl border px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <CalendarDays className="text-primary h-3.5 w-3.5 shrink-0" />
              {Utils.formatDateID(selectedDate)}
            </span>
            {existingRestDay && (
              <Badge
                variant="secondary"
                className="font-mono text-[10px] tracking-wider uppercase"
              >
                {isFuture ? 'Scheduled' : 'Rest day'}
              </Badge>
            )}
          </div>
          {hasWorkout && (
            <p className="text-muted-foreground text-xs">
              A workout is already logged on this date.
            </p>
          )}
        </div>

        {/* Optional note */}
        <div className="space-y-1.5">
          <Label htmlFor="rest-day-note" className="text-xs">
            Note{' '}
            <span className="text-muted-foreground font-normal">
              (optional)
            </span>
          </Label>
          <Input
            id="rest-day-note"
            placeholder="e.g. recovery, sore legs, deload..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={120}
            disabled={isBusy}
          />
        </div>
      </div>

      <DialogFooter className="gap-2 pt-1 sm:gap-2">
        {existingRestDay ? (
          <Button
            type="button"
            variant="outline"
            onClick={handleRemove}
            disabled={isBusy}
            className="text-destructive hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive gap-1.5"
          >
            {isRemoving ? (
              <Loading
                size="sm"
                label="Removing..."
                className="flex-row gap-2"
              />
            ) : (
              <>
                <Trash2 className="h-4 w-4" />
                Remove
              </>
            )}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            Cancel
          </Button>
        )}
        <Button
          type="button"
          onClick={handleSave}
          disabled={isBusy}
          className="gap-1.5"
        >
          {isSaving ? (
            <Loading size="sm" label="Saving..." className="flex-row gap-2" />
          ) : (
            <>
              <Plus className="h-4 w-4" />
              {submitLabel}
            </>
          )}
        </Button>
      </DialogFooter>
    </>
  );
}
