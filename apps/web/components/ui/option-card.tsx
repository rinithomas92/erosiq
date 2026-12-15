import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** A choosable card: selected = 2px accent border + ~10% accent fill (UI brief). Use inside a radio group. */
export function OptionCard({ selected, className, ...props }: ComponentProps<'button'> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'rounded-card border p-5 text-left transition-transform duration-150 ease-out active:scale-[0.99]',
        selected ? 'border-2 border-accent bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]' : 'border-line bg-surface hover:bg-tint',
        className,
      )}
      {...props}
    />
  );
}
