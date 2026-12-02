import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { AUTH_SLIDES } from '../auth-slides';

const AUTOPLAY_INTERVAL_MS = 5000;
const SCROLL_SETTLE_FALLBACK_MS = 140;

interface AuthHeroSliderProps {
  className?: string;
  paused?: boolean;
  onSlideChange?: (index: number) => void;
}

export function AuthHeroSlider({
  className,
  paused = false,
  onSlideChange,
}: AuthHeroSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pendingTargetRef = useRef<number | null>(null);
  const settledIndexRef = useRef<number>(0);
  const hasInteractedRef = useRef<boolean>(false);
  const rafIdRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [isHoverPaused, setIsHoverPaused] = useState(false);

  const updateActive = useCallback(
    (next: number) => {
      setActiveIndex((prev) => {
        if (prev === next) return prev;
        return next;
      });
      onSlideChange?.(next);
    },
    [onSlideChange]
  );

  const prefersReducedMotion = useCallback(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const getNearestSlideIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return 0;
    const rawIndex = Math.round(track.scrollLeft / track.clientWidth);
    return Math.max(0, Math.min(AUTH_SLIDES.length - 1, rawIndex));
  }, []);

  const scrollToSlide = useCallback(
    (
      targetIndex: number,
      options?: { userInitiated?: boolean; instant?: boolean }
    ) => {
      const track = trackRef.current;
      if (!track) return;

      const wrappedIndex =
        ((targetIndex % AUTH_SLIDES.length) + AUTH_SLIDES.length) %
        AUTH_SLIDES.length;

      if (options?.userInitiated) {
        hasInteractedRef.current = true;
      }

      pendingTargetRef.current = wrappedIndex;
      updateActive(wrappedIndex);

      const targetLeft = wrappedIndex * track.clientWidth;
      const shouldInstant = options?.instant || prefersReducedMotion();

      if (typeof track.scrollTo === 'function') {
        track.scrollTo({
          left: targetLeft,
          behavior: shouldInstant ? 'auto' : 'smooth',
        });
      } else {
        track.scrollLeft = targetLeft;
      }

      if (shouldInstant) {
        settledIndexRef.current = wrappedIndex;
        pendingTargetRef.current = null;
        if (options?.userInitiated) {
          const slide = AUTH_SLIDES[wrappedIndex];
          setAnnouncement(
            `Slide ${wrappedIndex + 1} of ${AUTH_SLIDES.length}: ${slide.tagline}`
          );
        }
      }
    },
    [prefersReducedMotion, updateActive]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        const base = pendingTargetRef.current ?? getNearestSlideIndex();
        scrollToSlide(base + 1, { userInitiated: true });
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const base = pendingTargetRef.current ?? getNearestSlideIndex();
        scrollToSlide(base - 1, { userInitiated: true });
      }
    },
    [getNearestSlideIndex, scrollToSlide]
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const handleSettle = () => {
      const nearest = getNearestSlideIndex();
      const pending = pendingTargetRef.current;

      if (pending !== null && nearest !== pending) {
        return;
      }

      pendingTargetRef.current = null;
      updateActive(nearest);

      if (nearest !== settledIndexRef.current) {
        settledIndexRef.current = nearest;
        if (hasInteractedRef.current) {
          const slide = AUTH_SLIDES[nearest];
          setAnnouncement(
            `Slide ${nearest + 1} of ${AUTH_SLIDES.length}: ${slide.tagline}`
          );
        }
      }
    };

    const supportsScrollEnd = 'onscrollend' in window;

    const handleScroll = () => {
      if (pendingTargetRef.current === null) {
        if (rafIdRef.current === null) {
          rafIdRef.current = window.requestAnimationFrame(() => {
            rafIdRef.current = null;
            const nearest = getNearestSlideIndex();
            updateActive(nearest);
          });
        }
      }

      if (!supportsScrollEnd) {
        if (settleTimerRef.current !== null) {
          window.clearTimeout(settleTimerRef.current);
        }
        settleTimerRef.current = window.setTimeout(() => {
          settleTimerRef.current = null;
          handleSettle();
        }, SCROLL_SETTLE_FALLBACK_MS);
      }
    };

    const markUserSwipe = () => {
      hasInteractedRef.current = true;
      pendingTargetRef.current = null;
    };

    track.addEventListener('scroll', handleScroll, { passive: true });
    track.addEventListener('pointerdown', markUserSwipe, { passive: true });
    track.addEventListener('wheel', markUserSwipe, { passive: true });

    if (supportsScrollEnd) {
      track.addEventListener('scrollend', handleSettle);
    }

    return () => {
      track.removeEventListener('scroll', handleScroll);
      track.removeEventListener('pointerdown', markUserSwipe);
      track.removeEventListener('wheel', markUserSwipe);
      if (supportsScrollEnd) {
        track.removeEventListener('scrollend', handleSettle);
      }
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, [getNearestSlideIndex, updateActive]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      const target = pendingTargetRef.current ?? settledIndexRef.current;
      track.scrollLeft = target * track.clientWidth;
    });

    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || isHoverPaused || prefersReducedMotion()) return;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const current = pendingTargetRef.current ?? settledIndexRef.current;
      scrollToSlide(current + 1, { userInitiated: false });
    }, AUTOPLAY_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [paused, isHoverPaused, prefersReducedMotion, scrollToSlide]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="My Gym Pal highlights"
      onMouseEnter={() => setIsHoverPaused(true)}
      onMouseLeave={() => setIsHoverPaused(false)}
      onFocusCapture={() => setIsHoverPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsHoverPaused(false);
        }
      }}
      onTouchStart={() => setIsHoverPaused(true)}
      onTouchEnd={() => setIsHoverPaused(false)}
      className={cn(
        'relative h-full w-full overflow-hidden bg-zinc-950 text-white select-none',
        className
      )}
    >
      {/* Top slim progress bars */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-linear-to-b from-black/55 to-transparent px-5 pt-4 pb-8 sm:px-8 sm:pt-6 lg:px-14 lg:pt-8">
        <nav
          aria-label="Choose a slide"
          className="pointer-events-auto flex max-w-[calc(100%-3rem)] items-center gap-1.5 sm:max-w-md"
        >
          {AUTH_SLIDES.map((slide, index) => {
            const isActive = activeIndex === index;
            const isPassed = index < activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => scrollToSlide(index, { userInitiated: true })}
                aria-label={`Go to slide ${index + 1}: ${slide.tagline}`}
                aria-current={isActive ? 'true' : undefined}
                className="group flex min-h-6 flex-1 touch-manipulation items-center py-2 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'block w-full rounded-full transition-all duration-300',
                    isActive
                      ? 'h-[3px] bg-white'
                      : isPassed
                        ? 'h-[2px] bg-white/65 group-hover:bg-white/90'
                        : 'h-[2px] bg-white/25 group-hover:bg-white/50'
                  )}
                />
              </button>
            );
          })}
        </nav>
      </div>

      {/* Full-bleed native scroll-snap horizontal track */}
      <div
        ref={trackRef}
        tabIndex={0}
        role="group"
        aria-label="Slides"
        onKeyDown={handleKeyDown}
        className="auth-carousel-track flex h-full w-full touch-manipulation snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none focus-visible:ring-inset [&::-webkit-scrollbar]:hidden"
      >
        {AUTH_SLIDES.map((slide, index) => (
          <div
            key={slide.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${AUTH_SLIDES.length}`}
            className="relative h-full w-full shrink-0 grow-0 basis-full snap-center overflow-hidden"
          >
            <picture className="block h-full w-full">
              <source
                media="(orientation: portrait)"
                srcSet={slide.mobileImage}
                width={768}
                height={1376}
              />
              <img
                src={slide.desktopImage}
                alt={slide.alt}
                width={1376}
                height={768}
                fetchPriority={index === 0 ? 'high' : 'low'}
                loading={index === 0 ? undefined : 'lazy'}
                decoding={index === 0 ? 'sync' : 'async'}
                className="h-full w-full object-cover object-center"
              />
            </picture>
          </div>
        ))}
      </div>

      {/* Smooth bottom gradient scrim for legible white + muted-grey copy and pill CTAs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[56%] bg-linear-to-t from-black/92 via-black/55 to-transparent"
      />

      {/* Visually hidden polite live region */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}
