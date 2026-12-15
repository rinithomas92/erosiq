import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// Two sizes only (UI brief G3): md = large, 52px, page-level actions; sm = medium, 48px on phones (the touch minimum), 40px from md up.
// Motion is transform only (press = scale 0.97); colour changes are instant.
// One primary per view, visible 3px focus ring (Branding: UX components "Buttons").
// `premium` (Burgundy) is allowed only on the Map upsell card and the Unlock page.
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-button border-2 font-semibold transition-transform duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'btn-primary bg-foil border-action text-on-action hover:opacity-92',
        secondary: 'border-ctl bg-transparent text-fg hover:bg-tint',
        premium: 'border-premium bg-premium text-on-action hover:opacity-92',
        quiet: 'border-transparent bg-transparent text-fg underline underline-offset-4 hover:bg-tint',
      },
      size: {
        md: 'min-h-[52px] px-7 text-[17px]',
        sm: 'min-h-12 px-[18px] text-[15px] md:min-h-10',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
