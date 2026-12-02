export interface AuthSlide {
  id: string;
  mobileImage: string;
  desktopImage: string;
  alt: string;
  tagline: string;
}

export const AUTH_SLIDES: AuthSlide[] = [
  {
    id: 'workout-log',
    mobileImage: '/images/auth/mobile-1.jpg',
    desktopImage: '/images/auth/desktop-1.jpg',
    alt: 'Athlete preparing to deadlift a heavy Olympic barbell under dramatic gym light',
    tagline: 'Love it or hate it, we’ll lift with you.',
  },
  {
    id: 'personal-records',
    mobileImage: '/images/auth/mobile-2.jpg',
    desktopImage: '/images/auth/desktop-2.jpg',
    alt: 'Focused athlete performing heavy matte black dumbbell rows in a moody strength gym',
    tagline: 'Every set, every plate, every PR — logged.',
  },
  {
    id: 'smart-progress',
    mobileImage: '/images/auth/mobile-3.jpg',
    desktopImage: '/images/auth/desktop-3.jpg',
    alt: 'Dark modern weight room bathed in warm shafts of light with racks and dumbbells',
    tagline: 'Built for the gym floor. Zero spreadsheets.',
  },
];
