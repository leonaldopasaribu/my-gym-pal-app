import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LevelCard } from './LevelCard';

const mockUseWorkouts = vi.fn();

vi.mock('@/lib/gym-store', () => ({
  useWorkouts: () => mockUseWorkouts(),
}));

function makeWorkouts(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `w-${i}`,
    exerciseId: 'ex-1',
    date: '2026-12-01',
    sets: [{ id: 's-1', reps: 10, weight: 40 }],
    createdAt: 1700000000000 + i,
  }));
}

function mockMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('LevelCard', () => {
  beforeEach(() => {
    mockUseWorkouts.mockReset();
    Element.prototype.scrollTo = vi.fn();
  });

  it('should render rank badge button and accessible progressbar when workouts are loaded', () => {
    mockMatchMedia(false);
    mockUseWorkouts.mockReturnValue({
      workouts: makeWorkouts(35),
      isLoading: false,
    });

    render(<LevelCard />);

    expect(
      screen.getByRole('button', { name: 'Gymrat rank badge' })
    ).toBeInTheDocument();
    const progressBar = screen.getByRole('progressbar', {
      name: 'Progress toward Iron rank',
    });
    expect(progressBar).toHaveAttribute('aria-valuenow', '11');
    expect(screen.getByText('25 sessions to go')).toBeInTheDocument();
  });

  it('should show final session count immediately when user prefers reduced motion', () => {
    mockMatchMedia(true);
    mockUseWorkouts.mockReturnValue({
      workouts: makeWorkouts(65),
      isLoading: false,
    });

    render(<LevelCard />);

    expect(screen.getByRole('heading', { name: 'Iron' })).toBeInTheDocument();
    expect(screen.getByText('65')).toBeInTheDocument();
    expect(screen.getByText('35 sessions to go')).toBeInTheDocument();
  });
});
