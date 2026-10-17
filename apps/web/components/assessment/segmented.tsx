'use client';

import { RadioGroup } from 'radix-ui';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Segmented single-choice control shared by Importance (five steps) and Boundaries (four levels).
 * One radio group per row; levels are words, never colours. Selected = Rose fill + 2px Plum border + check.
 * On phones the segments become a 2-column grid of pills so labels never truncate at 360px.
 */
export function Segmented({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly { code: string; label: string }[];
  value: string | undefined;
  onChange: (code: string) => void;
  className?: string;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value ?? ''}
      onValueChange={onChange}
      orientation="horizontal"
      className={cn(
        'grid w-full grid-cols-2 gap-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none sm:gap-0 sm:rounded-full sm:border sm:border-ctl sm:p-1',
        className,
      )}
    >
      {options.map((o) => (
        <RadioGroup.Item
          key={o.code}
          value={o.code}
          className={cn(
            'flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-ctl px-3 text-center text-small font-semibold leading-tight text-balance text-fg sm:min-h-11 sm:border-transparent sm:px-2',
            'transition-[background-color,border-color] duration-200 ease-out-soft hover:bg-tint',
            'data-[state=checked]:border-2 data-[state=checked]:border-sel-border data-[state=checked]:bg-sel data-[state=checked]:text-on-sel data-[state=checked]:hover:bg-sel',
          )}
        >
          <RadioGroup.Indicator className="animate-pop">
            <Check aria-hidden className="size-3.5" strokeWidth={3} />
          </RadioGroup.Indicator>
          <span>{o.label}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
