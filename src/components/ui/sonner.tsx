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
            'group toast left-0! right-0! mx-auto! flex w-fit! max-w-[min(340px,calc(100vw-2rem))]! items-center justify-center gap-3 rounded-full border border-white/12 bg-zinc-900/94 px-5 py-2.5 text-zinc-50 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.45),0_2px_8px_-2px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl dark:border-black/10 dark:bg-zinc-100/95 dark:text-zinc-950 dark:shadow-[0_16px_38px_-8px_rgba(0,0,0,0.82),0_2px_8px_-2px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.95)]',
          error:
            'border-red-500/40! bg-zinc-950/95! text-red-400! dark:border-red-600/35! dark:bg-zinc-100/95! dark:text-red-700!',
          content:
            'flex min-w-0 flex-col items-center gap-0.5 text-center group-has-[button]:items-start group-has-[button]:text-left',
          title: 'text-[13px] leading-snug font-semibold tracking-[-0.01em]',
          description:
            'text-[11px] leading-snug font-normal text-zinc-300 dark:text-zinc-600',
          actionButton:
            'ml-1 shrink-0 cursor-pointer rounded-full bg-white px-3 py-1 text-xs font-semibold text-zinc-950 transition-all hover:bg-zinc-200 active:scale-95 dark:bg-zinc-950 dark:text-zinc-50 dark:hover:bg-zinc-800',
          cancelButton:
            'shrink-0 cursor-pointer rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-zinc-100 transition-all hover:bg-white/25 active:scale-95 dark:bg-black/10 dark:text-zinc-900 dark:hover:bg-black/15',
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
