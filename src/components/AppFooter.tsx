import { BrandLogo } from '@/components/BrandLogo';

// Computed once at module load so rendering stays pure.
const CURRENT_YEAR = new Date().getFullYear();

export default function AppFooter() {
  return (
    <footer className="relative mt-12 pt-6 pb-2 sm:mt-16">
      <div
        aria-hidden="true"
        className="via-border/80 absolute top-0 right-0 left-0 h-px bg-linear-to-r from-transparent to-transparent"
      />

      <div className="flex items-center justify-center gap-2.5">
        <span className="bg-foreground text-background grid h-6 w-6 shrink-0 place-items-center rounded-md shadow-xs">
          <BrandLogo className="h-4 w-4" />
        </span>
        <span className="font-display text-xs font-bold tracking-tight">
          My Gym Pal
        </span>
        <span
          aria-hidden="true"
          className="text-muted-foreground/50 font-mono text-[11px]"
        >
          ·
        </span>
        <span className="text-muted-foreground font-mono text-[11px]">
          © {CURRENT_YEAR}
        </span>
      </div>
    </footer>
  );
}
