import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '@/lib/body-metrics';
import { ProfilePage } from './ProfilePage';

const mockSaveProfile = vi.fn();
let mockProfile: UserProfile | null = null;

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'athlete@example.com' },
  }),
}));

vi.mock('@/lib/gym-store', () => ({
  useUserProfile: () => ({
    profile: mockProfile,
    saveProfile: mockSaveProfile,
    isLoading: false,
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function renderProfile() {
  return render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>
  );
}

describe('ProfilePage', () => {
  beforeEach(() => {
    mockSaveProfile.mockReset().mockResolvedValue(undefined);
    mockProfile = null;
  });

  it('should display athlete hero bento metrics BMI encouragement and shortcuts on overview tab when profile exists', () => {
    mockProfile = {
      userId: 'user-1',
      gender: 'male',
      birthDate: '1998-06-15',
      heightCm: 175,
      weightKg: 70,
      previousWeightKg: 71.5,
      fitnessGoal: 'gain_muscles',
      weightUpdatedAt: '2026-12-08T00:00:00.000Z',
      onboardingCompletedAt: '2026-12-08T00:00:00.000Z',
      updatedAt: '2026-12-08T00:00:00.000Z',
    };

    renderProfile();

    expect(screen.getByText(/male · \d+ yrs/i)).toBeInTheDocument();
    expect(screen.getByText('Gain Muscles')).toBeInTheDocument();
    expect(screen.getByText('175')).toBeInTheDocument();
    expect(screen.getByText('70')).toBeInTheDocument();
    expect(screen.getByText('-1.5 kg')).toBeInTheDocument();
    expect(screen.getByText('Prev 71.5 kg')).toBeInTheDocument();
    expect(screen.getByText('22.9')).toBeInTheDocument();
    expect(screen.getByText('Normal')).toBeInTheDocument();
    expect(screen.getByText(/right in the sweet spot/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /personal records/i })
    ).toHaveAttribute('href', '/personal-records');
    expect(
      screen.getByRole('link', { name: /workout history/i })
    ).toHaveAttribute('href', '/workouts');
  });

  it('should switch to Update Stats tab and toggle imperial units on weight and height rulers when user interacts', () => {
    renderProfile();

    fireEvent.click(screen.getByRole('tab', { name: /update stats/i }));
    fireEvent.click(screen.getByRole('radio', { name: /^lb$/i }));
    fireEvent.click(screen.getByRole('radio', { name: /^ft$/i }));

    expect(screen.getByText('154.3')).toBeInTheDocument();
    expect(screen.getByText('5\'8"')).toBeInTheDocument();
  });

  it('should save updated gender goal height and weight from Update Stats tab and return to overview', async () => {
    renderProfile();

    fireEvent.click(screen.getByRole('tab', { name: /update stats/i }));
    fireEvent.click(screen.getByRole('radio', { name: /^female$/i }));
    fireEvent.click(screen.getByRole('radio', { name: /lose weight/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /increase weight in kilograms/i })
    );
    fireEvent.click(
      screen.getByRole('button', { name: /increase height in centimeters/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /save body stats/i }));

    await waitFor(() => {
      expect(mockSaveProfile).toHaveBeenCalledWith({
        gender: 'female',
        fitnessGoal: 'lose_weight',
        heightCm: 173,
        weightKg: 70.1,
      });
    });

    expect(screen.getByRole('tab', { name: /overview/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });
});
