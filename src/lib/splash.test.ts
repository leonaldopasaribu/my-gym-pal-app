import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dismissAppSplash, resetSplashStateForTests } from './splash';

describe('dismissAppSplash', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSplashStateForTests();
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should add hiding class and remove splash element after transition timeout when called', () => {
    const splash = document.createElement('div');
    splash.id = 'app-splash';
    document.body.appendChild(splash);

    dismissAppSplash();

    expect(splash).toHaveClass('is-hiding');
    expect(document.getElementById('app-splash')).toBeInTheDocument();

    vi.advanceTimersByTime(450);
    expect(document.getElementById('app-splash')).not.toBeInTheDocument();
  });

  it('should remove splash immediately on transitionend when animation finishes early', () => {
    const splash = document.createElement('div');
    splash.id = 'app-splash';
    document.body.appendChild(splash);

    dismissAppSplash();
    splash.dispatchEvent(new Event('transitionend'));

    expect(document.getElementById('app-splash')).not.toBeInTheDocument();
  });

  it('should no-op safely when splash element does not exist', () => {
    expect(() => dismissAppSplash()).not.toThrow();
  });
});
