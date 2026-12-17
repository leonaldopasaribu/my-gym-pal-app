import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'font-display ring-offset-background focus-visible:ring-ring inline-flex cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold tracking-[-0.01em] whitespace-nowrap select-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'press-spring border-primary/90 bg-primary text-primary-foreground hover:bg-primary/90 border shadow-[0_2px_10px_-3px_hsl(var(--primary)/0.4),inset_0_1px_0_hsl(0_0%_100%/0.2)] hover:shadow-[0_6px_18px_-6px_hsl(var(--primary)/0.5)] dark:shadow-[0_2px_12px_-4px_hsl(0_0%_100%/0.25),inset_0_1px_0_hsl(0_0%_100%/0.6)]',
        destructive:
          'press-spring border-destructive/90 bg-destructive text-destructive-foreground hover:bg-destructive/90 border shadow-[0_2px_10px_-3px_hsl(var(--destructive)/0.4),inset_0_1px_0_hsl(0_0%_100%/0.2)] hover:shadow-[0_6px_18px_-6px_hsl(var(--destructive)/0.5)]',
        outline:
          'press-spring border-border/85 bg-card/90 text-foreground hover:border-foreground/30 hover:bg-secondary/80 hover:text-foreground border shadow-[0_1px_2px_hsl(0_0%_0%/0.04)]',
        secondary:
          'press-spring border-border/50 bg-secondary/90 text-secondary-foreground hover:border-border hover:bg-secondary border',
        ghost:
          'press-spring text-foreground/80 hover:bg-secondary/80 hover:text-foreground',
        link: 'text-primary transition-colors duration-200 ease-out underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-9 px-4 text-xs',
        lg: 'h-12 px-7 text-[15px]',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
