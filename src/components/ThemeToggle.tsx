import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSyncExternalStore } from 'react';

interface ThemeToggleProps {
  /** Render variant — 'ghost' blends into the header, 'outline' is more visible in drawers */
  variant?: 'ghost' | 'outline';
  className?: string;
}

export function ThemeToggle({
  variant = 'ghost',
  className,
}: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  // Avoid hydration mismatch: render nothing until client-side hydrated
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <Button
        size="icon"
        variant={variant}
        className={className}
        disabled
        aria-label="Toggle theme"
      >
        <span className="h-4 w-4" />
      </Button>
    );
  }

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <Button
      size="icon"
      variant={variant}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className={className}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}
