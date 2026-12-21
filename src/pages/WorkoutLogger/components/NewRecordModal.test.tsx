import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { NewWeightRecord } from '@/lib/gym-store';
import { NewRecordModal } from './NewRecordModal';

describe('NewRecordModal', () => {
  it('should open dialog and display previous and new record values when record is provided', () => {
    const record: NewWeightRecord = {
      exerciseName: 'Bench Press',
      muscleGroup: 'Chest',
      previousWeight: 10,
      newWeight: 20,
      improvement: 10,
      bestReps: 8,
    };

    render(<NewRecordModal record={record} onClose={vi.fn()} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /congrats! new record/i })
    ).toBeInTheDocument();
    expect(screen.getByText('10kg')).toBeInTheDocument();
    expect(screen.getByText('20kg')).toBeInTheDocument();
    expect(screen.getByText('+10kg')).toBeInTheDocument();
    expect(screen.getByText(/top set: 8 × 20kg/i)).toBeInTheDocument();
  });

  it('should not render dialog when record is null', () => {
    render(<NewRecordModal record={null} onClose={vi.fn()} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should invoke onClose when clicking Keep Going button', () => {
    const onClose = vi.fn();
    const record: NewWeightRecord = {
      exerciseName: 'Bench Press',
      muscleGroup: 'Chest',
      previousWeight: 10,
      newWeight: 20,
      improvement: 10,
      bestReps: 8,
    };
    render(<NewRecordModal record={record} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /keep going/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('should invoke onClose when clicking Close button', () => {
    const onClose = vi.fn();
    const record: NewWeightRecord = {
      exerciseName: 'Bench Press',
      muscleGroup: 'Chest',
      previousWeight: 10,
      newWeight: 20,
      improvement: 10,
      bestReps: 8,
    };
    render(<NewRecordModal record={record} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: /close/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('should render trophy replay button and preserve final weight when clicking replay', () => {
    const record: NewWeightRecord = {
      exerciseName: 'Bench Press',
      muscleGroup: 'Chest',
      previousWeight: 10,
      newWeight: 22.5,
      improvement: 12.5,
      bestReps: 6,
    };
    render(<NewRecordModal record={record} onClose={vi.fn()} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: /replay personal record celebration/i,
      })
    );

    expect(screen.getByText('22.5kg')).toBeInTheDocument();
  });
});
