import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AuthHeroSlider } from './AuthHeroSlider';

describe('AuthHeroSlider', () => {
  it('should render all slides with first slide active when mounted', () => {
    render(<AuthHeroSlider />);

    const carousel = screen.getByRole('region', {
      name: /my gym pal highlights/i,
    });
    const firstMarker = screen.getByRole('button', {
      name: /go to slide 1/i,
    });
    const secondMarker = screen.getByRole('button', {
      name: /go to slide 2/i,
    });
    const slides = screen.getAllByRole('group', { name: /of 3/i });

    expect(carousel).toBeInTheDocument();
    expect(slides).toHaveLength(3);
    expect(firstMarker).toHaveAttribute('aria-current', 'true');
    expect(secondMarker).not.toHaveAttribute('aria-current');
  });

  it('should advance to next slide and loop back to first when clicking next button', () => {
    render(<AuthHeroSlider />);
    const nextButton = screen.getByRole('button', { name: /next slide/i });

    fireEvent.click(nextButton);
    const secondMarker = screen.getByRole('button', {
      name: /go to slide 2/i,
    });

    expect(secondMarker).toHaveAttribute('aria-current', 'true');

    fireEvent.click(nextButton);
    fireEvent.click(nextButton);
    const firstMarker = screen.getByRole('button', {
      name: /go to slide 1/i,
    });

    expect(firstMarker).toHaveAttribute('aria-current', 'true');
  });

  it('should loop to last slide when clicking previous button on first slide', () => {
    render(<AuthHeroSlider />);
    const prevButton = screen.getByRole('button', { name: /previous slide/i });

    fireEvent.click(prevButton);

    const thirdMarker = screen.getByRole('button', {
      name: /go to slide 3/i,
    });
    expect(thirdMarker).toHaveAttribute('aria-current', 'true');
  });

  it('should jump directly to selected slide when clicking a slide marker button', () => {
    render(<AuthHeroSlider />);
    const thirdMarker = screen.getByRole('button', {
      name: /go to slide 3/i,
    });

    fireEvent.click(thirdMarker);

    expect(thirdMarker).toHaveAttribute('aria-current', 'true');
    expect(
      screen.getByRole('button', { name: /go to slide 1/i })
    ).not.toHaveAttribute('aria-current');
  });
});
