import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AuthSlide {
  id: string;
  image: string;
  alt: string;
  eyebrow: string;
  headline: string;
  accentLine: string;
  description: string;
  statLabel: string;
  statValue: string;
  icon: LucideIcon;
}

const AUTH_SLIDES: AuthSlide[] = [
  {
    id: 'workout-log',
    image: '/images/auth/slide-barbell.jpg',
    alt: 'Loaded Olympic barbell with matte black plates resting in a dark squat rack',
    eyebrow: 'Progressive Overload',
    headline: 'The gym doesn’t wait.',
    accentLine: 'Neither should your log.',
    description:
      'Log every set, weight, and rep in seconds — built for mid-session speed with zero clutter.',
    statLabel: 'Bench Press',
    statValue: '4 × 8 · 100 kg',
    icon: Dumbbell,
  },
  {
    id: 'personal-records',
    image: '/images/auth/slide-grip.jpg',
    alt: 'Chalked hands gripping a knurled steel barbell before a heavy lift',
    eyebrow: 'Personal Records',
    headline: 'Every PR captured',
    accentLine: 'the moment you lock it out.',
    description:
      'Automatic 1RM estimates and PR milestones tracked across every lift you train.',
    statLabel: 'New PR',
    statValue: '+5 kg · Auto-detected',
    icon: Trophy,
  },
  {
    id: 'smart-progress',
    image: '/images/auth/slide-dumbbells.jpg',
    alt: 'Row of matte black dumbbells aligned on a rack under dramatic gym lighting',
    eyebrow: 'Muscle & AI Insights',
    headline: 'See your volume.',
    accentLine: 'Train with clarity.',
    description:
      'Visual muscle heatmaps, weekly trends, and an AI Coach tuned directly to your history.',
    statLabel: 'AI Coach',
    statValue: 'Volume Balanced',
    icon: Sparkles,
  },
];

const AUTOPLAY_INTERVAL_MS = 5500;
const SCROLL_SETTLE_FALLBACK_MS = 140;

interface AuthHeroSliderProps {
  className?: string;
}

export function AuthHeroSlider({ className }: AuthHeroSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pendingTargetRef = useRef<number | null>(null);
  const settledIndexRef = useRef<number>(0);
  const hasInteractedRef = useRef<boolean>(false);
  const rafIdRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [isPaused, setIsPaused] = useState(false);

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
      setActiveIndex(wrappedIndex);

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
            `Slide ${wrappedIndex + 1} of ${AUTH_SLIDES.length}: ${slide.eyebrow}`
          );
        }
      }
    },
    [prefersReducedMotion]
  );

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      const baseIndex = pendingTargetRef.current ?? getNearestSlideIndex();
      scrollToSlide(baseIndex + delta, { userInitiated: true });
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
      setActiveIndex(nearest);

      if (nearest !== settledIndexRef.current) {
        settledIndexRef.current = nearest;
        if (hasInteractedRef.current) {
          const slide = AUTH_SLIDES[nearest];
          setAnnouncement(
            `Slide ${nearest + 1} of ${AUTH_SLIDES.length}: ${slide.eyebrow}`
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
            setActiveIndex((prev) => (prev === nearest ? prev : nearest));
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
  }, [getNearestSlideIndex]);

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
    if (isPaused || prefersReducedMotion()) return;

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const current = pendingTargetRef.current ?? settledIndexRef.current;
      scrollToSlide(current + 1, { userInitiated: false });
    }, AUTOPLAY_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, scrollToSlide]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="My Gym Pal highlights"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
      className={cn(
        '@container relative flex w-full flex-col overflow-hidden bg-zinc-950 text-white select-none',
        className
      )}
    >
      {/* Top bar: Brand mark */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center p-4 @sm:p-6 @lg:p-8">
        <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 backdrop-blur-md">
          <div className="relative grid h-7 w-7 place-items-center rounded-xl border border-white/15 bg-white/10">
            <Dumbbell className="h-3.5 w-3.5 text-white" />
            <span className="absolute -top-0.5 -right-0.5 grid h-2.5 w-2.5 place-items-center rounded-full bg-white">
              <Flame className="h-1.5 w-1.5 text-zinc-950" strokeWidth={3} />
            </span>
          </div>
          <span className="font-display flex items-center gap-1 text-sm font-bold tracking-tight @sm:text-base">
            <span className="text-white">My</span>
            <span className="text-white/70">Gym</span>
            <span className="text-white">Pal</span>
          </span>
        </div>
      </div>

      {/* Previous & Next controls — placed before track in DOM order */}
      <div className="pointer-events-none absolute right-4 bottom-3.5 z-30 flex items-center gap-2 @md:inset-x-5 @md:top-1/2 @md:bottom-auto @md:-translate-y-1/2 @md:justify-between">
        <button
          type="button"
          onClick={() => handleStep(-1)}
          aria-label="Previous slide"
          className="pointer-events-auto grid h-8 w-8 touch-manipulation place-items-center rounded-full border border-white/20 bg-black/50 text-white/90 backdrop-blur-md transition-all hover:bg-black/75 hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black focus-visible:outline-none active:scale-95 @md:h-10 @md:w-10"
        >
          <ChevronLeft className="h-4 w-4 @md:h-5 @md:w-5" />
        </button>
        <button
          type="button"
          onClick={() => handleStep(1)}
          aria-label="Next slide"
          className="pointer-events-auto grid h-8 w-8 touch-manipulation place-items-center rounded-full border border-white/20 bg-black/50 text-white/90 backdrop-blur-md transition-all hover:bg-black/75 hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black focus-visible:outline-none active:scale-95 @md:h-10 @md:w-10"
        >
          <ChevronRight className="h-4 w-4 @md:h-5 @md:w-5" />
        </button>
      </div>

      {/* Native scroll-snap horizontal track */}
      <div
        ref={trackRef}
        tabIndex={0}
        role="group"
        aria-label="Slides"
        className="auth-carousel-track flex h-full w-full flex-1 touch-manipulation snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none focus-visible:ring-inset [&::-webkit-scrollbar]:hidden"
      >
        {AUTH_SLIDES.map((slide, index) => {
          const SlideIcon = slide.icon;
          const isActive = activeIndex === index;

          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${AUTH_SLIDES.length}`}
              className="relative h-full w-full shrink-0 grow-0 basis-full snap-center overflow-hidden"
            >
              <img
                src={slide.image}
                alt={slide.alt}
                width={1200}
                height={669}
                fetchPriority={index === 0 ? 'high' : 'low'}
                loading={index === 0 ? undefined : 'lazy'}
                decoding={index === 0 ? 'sync' : 'async'}
                className={cn(
                  'h-full w-full object-cover object-center transition-transform duration-700 ease-out motion-reduce:transition-none',
                  isActive ? 'scale-100' : 'scale-105'
                )}
              />

              {/* Multi-stop gradient scrim for guaranteed text legibility */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/95 via-black/45 to-black/25"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-radial-[at_50%_20%] from-transparent via-black/10 to-black/55"
              />

              {/* Slide text & floating stat pill */}
              <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col justify-end p-5 pb-14 @sm:p-7 @sm:pb-16 @lg:p-10 @lg:pb-20">
                <div className="mb-2.5 flex flex-wrap items-center gap-2 @sm:mb-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium tracking-[0.14em] text-white/90 uppercase backdrop-blur-md">
                    <SlideIcon className="h-3 w-3" />
                    {slide.eyebrow}
                  </span>
                  <span className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 font-mono text-[11px] text-white/80 backdrop-blur-md @sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    {slide.statLabel}: {slide.statValue}
                  </span>
                </div>

                <h2 className="font-display max-w-lg text-[clamp(1.375rem,1rem+1.6vw,2.5rem)] leading-[1.1] font-bold tracking-tight text-balance text-white">
                  {slide.headline}{' '}
                  <span className="text-white/70">{slide.accentLine}</span>
                </h2>

                <p className="mt-2 max-w-md text-xs leading-relaxed text-white/75 @sm:mt-3 @sm:text-sm">
                  {slide.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Visually hidden polite live region — empty on load, announces user slide changes */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Slide markers */}
      <nav
        aria-label="Choose a slide"
        className="absolute inset-x-0 bottom-4 z-20 flex items-center justify-between px-5 @sm:bottom-5 @sm:px-7 @lg:bottom-7 @lg:px-10"
      >
        <div className="flex items-center gap-1">
          {AUTH_SLIDES.map((slide, index) => {
            const isActive = activeIndex === index;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => scrollToSlide(index, { userInitiated: true })}
                aria-label={`Go to slide ${index + 1}: ${slide.eyebrow}`}
                aria-current={isActive ? 'true' : undefined}
                className="group flex min-h-6 min-w-6 touch-manipulation items-center justify-center rounded-full px-1 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'block h-1.5 rounded-full transition-all duration-300',
                    isActive
                      ? 'w-7 bg-white shadow-[0_0_12px_rgba(255,255,255,0.45)]'
                      : 'w-2 bg-white/40 group-hover:bg-white/70'
                  )}
                />
              </button>
            );
          })}
        </div>

        <span
          aria-hidden="true"
          className="hidden text-[11px] font-medium tracking-wider text-white/55 uppercase @md:inline"
        >
          Swipe or click
        </span>
      </nav>
    </section>
  );
}
