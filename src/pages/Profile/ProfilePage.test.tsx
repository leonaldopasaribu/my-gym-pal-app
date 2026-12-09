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

  it('should display gender age goal height weight BMI and weight delta when profile measurements exist', () => {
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

    expect(screen.getByRole('radio', { name: /^male$/i })).toBeChecked();
    expect(screen.getByRole('radio', { name: /gain muscles/i })).toBeChecked();
    expect(screen.getAllByText('175').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('70').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('70.0')).toBeInTheDocument();
    expect(screen.getByText('22.9')).toBeInTheDocument();
    expect(screen.getByText('Normal')).toBeInTheDocument();
    expect(screen.getByText(/right in the sweet spot/i)).toBeInTheDocument();
    expect(screen.getByText('-1.5 kg vs prev')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /personal records/i })
    ).toHaveAttribute('href', '/personal-records');
  });

  it('should toggle imperial units on weight and height rulers when user switches lb and ft', () => {
    renderProfile();

    fireEvent.click(screen.getByRole('radio', { name: /^lb$/i }));
    fireEvent.click(screen.getByRole('radio', { name: /^ft$/i }));

    expect(screen.getByText('154.3')).toBeInTheDocument();
    expect(screen.getByText('5\'8"')).toBeInTheDocument();
  });

  it('should save updated gender goal height and weight from ruler controls when submitting form', async () => {
    renderProfile();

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
  });
});
