import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OnboardingWizard } from './OnboardingWizard';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('OnboardingWizard', () => {
  it('should prompt for gender before advancing when user clicks Continue on step 1 without selecting', () => {
    render(
      <OnboardingWizard
        open={true}
        mode="auto"
        initialProfile={null}
        onSave={vi.fn()}
        onSkip={vi.fn()}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(
      screen.getByText(/select your gender to continue/i)
    ).toBeInTheDocument();
  });

  it('should complete all 5 steps save profile and show celebration screen when user finishes guided setup', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(
      <OnboardingWizard
        open={true}
        mode="auto"
        initialProfile={null}
        onSave={onSave}
        onSkip={vi.fn()}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByRole('radio', { name: /^male$/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText(/how old are you/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText(/how much do you weigh/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^lb$/i }));
    expect(screen.getByText('154.3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^kg$/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /increase weight in kilograms/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText(/what is your height/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^ft$/i }));
    expect(screen.getByText('5\'8"')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^cm$/i }));
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText(/choose your goal/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /gain muscles/i }));
    fireEvent.click(screen.getByRole('button', { name: /finish/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        gender: 'male',
        birthDate: '1998-06-15',
        heightCm: 172,
        weightKg: 70.1,
        fitnessGoal: 'gain_muscles',
        markOnboardingComplete: true,
      });
    });

    expect(screen.getByText(/congratulations/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /done/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('should call onSkip and onClose when user clicks Skip in auto mode', async () => {
    const onSkip = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(
      <OnboardingWizard
        open={true}
        mode="auto"
        initialProfile={null}
        onSave={vi.fn()}
        onSkip={onSkip}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /skip onboarding/i }));

    await waitFor(() => {
      expect(onSkip).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
