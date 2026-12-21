import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LevelCard } from './LevelCard';

const mockUseWorkoutCount = vi.fn();

vi.mock('@/lib/gym-store', () => ({
  useWorkoutCount: () => mockUseWorkoutCount(),
}));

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
    mockUseWorkoutCount.mockReset();
    Element.prototype.scrollTo = vi.fn();
  });

  it('should render rank badge button and accessible progressbar when workout count is loaded', () => {
    mockMatchMedia(false);
    mockUseWorkoutCount.mockReturnValue({
      totalSessions: 35,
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
    mockUseWorkoutCount.mockReturnValue({
      totalSessions: 65,
      isLoading: false,
    });

    render(<LevelCard />);

    expect(screen.getByRole('heading', { name: 'Iron' })).toBeInTheDocument();
    expect(screen.getByText('65')).toBeInTheDocument();
    expect(screen.getByText('35 sessions to go')).toBeInTheDocument();
  });

  it('should display total sessions beyond 1000 with Olympian rank when user surpasses 1000 sessions', () => {
    mockMatchMedia(true);
    mockUseWorkoutCount.mockReturnValue({
      totalSessions: 1245,
      isLoading: false,
    });

    render(<LevelCard />);

    expect(
      screen.getByRole('heading', { name: 'Olympian' })
    ).toBeInTheDocument();
    expect(screen.getByText('1245')).toBeInTheDocument();
    expect(screen.getByText('MAX')).toBeInTheDocument();
    expect(screen.getByText('Max Rank Achieved')).toBeInTheDocument();
  });
});
