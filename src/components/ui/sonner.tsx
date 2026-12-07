import { useTheme } from 'next-themes';
import { Toaster as Sonner, toast } from 'sonner';

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      offset={{ top: '1rem' }}
      mobileOffset={{
        top: 'max(0.75rem, env(safe-area-inset-top))',
        left: '1rem',
        right: '1rem',
      }}
      icons={{
        success: null,
        error: null,
        warning: null,
        info: null,
        loading: null,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'group toast left-0! right-0! mx-auto! flex w-fit! max-w-[min(340px,calc(100vw-2rem))]! items-center justify-center gap-3 rounded-full border border-black/8 bg-white/88 px-5 py-2.5 text-zinc-950 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.18),0_2px_6px_-1px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl dark:border-white/12 dark:bg-zinc-900/90 dark:text-zinc-50 dark:shadow-[0_16px_38px_-8px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.1)]',
          error:
            'border-destructive/30! bg-white/92! text-destructive! dark:border-destructive/45! dark:bg-zinc-950/92! dark:text-red-400!',
          content:
            'flex min-w-0 flex-col items-center gap-0.5 text-center group-has-[button]:items-start group-has-[button]:text-left',
          title: 'text-[13px] leading-snug font-semibold tracking-[-0.01em]',
          description:
            'text-muted-foreground text-[11px] leading-snug font-normal',
          actionButton:
            'bg-primary text-primary-foreground hover:bg-primary/90 ml-1 shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-all active:scale-95',
          cancelButton:
            'bg-secondary text-secondary-foreground hover:bg-secondary/80 shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-all active:scale-95',
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
