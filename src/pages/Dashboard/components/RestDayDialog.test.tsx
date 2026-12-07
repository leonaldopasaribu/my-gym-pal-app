import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RestDay } from '@/lib/gym-store';
import { RestDayDialog } from './RestDayDialog';

describe('RestDayDialog', () => {
  it('should default to today and save date with trimmed note when submitting', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    render(
      <RestDayDialog
        open={true}
        onOpenChange={onOpenChange}
        today="2026-12-07"
        restDays={[]}
        workoutDates={new Set()}
        onSave={onSave}
        onRemove={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/note/i), {
      target: { value: '  Active recovery  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /log rest day/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('2026-12-07', 'Active recovery', {
        isUpdate: false,
        isFuture: false,
      });
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should switch to future date and schedule rest day when clicking Tomorrow preset', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <RestDayDialog
        open={true}
        onOpenChange={vi.fn()}
        today="2026-12-07"
        restDays={[]}
        workoutDates={new Set()}
        onSave={onSave}
        onRemove={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^tomorrow$/i }));
    fireEvent.click(screen.getByRole('button', { name: /schedule rest day/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith('2026-12-08', undefined, {
        isUpdate: false,
        isFuture: true,
      });
    });
  });

  it('should preload note and call onRemove when selecting an existing rest day', async () => {
    const onRemove = vi.fn().mockResolvedValue(undefined);
    const restDays: RestDay[] = [
      { id: 'r1', date: '2026-12-06', note: 'Sore legs', createdAt: 1 },
    ];
    render(
      <RestDayDialog
        open={true}
        onOpenChange={vi.fn()}
        today="2026-12-07"
        restDays={restDays}
        workoutDates={new Set()}
        onSave={vi.fn()}
        onRemove={onRemove}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^yesterday$/i }));

    expect(screen.getByLabelText(/note/i)).toHaveValue('Sore legs');
    expect(
      screen.getByRole('button', { name: /update rest day/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /remove/i }));

    await waitFor(() => {
      expect(onRemove).toHaveBeenCalledWith('2026-12-06');
    });
  });

  it('should show workout logged notice when selected date has a workout', () => {
    render(
      <RestDayDialog
        open={true}
        onOpenChange={vi.fn()}
        today="2026-12-07"
        restDays={[]}
        workoutDates={new Set(['2026-12-07'])}
        onSave={vi.fn()}
        onRemove={vi.fn()}
      />
    );

    expect(
      screen.getByText(/a workout is already logged on this date/i)
    ).toBeInTheDocument();
  });
});
