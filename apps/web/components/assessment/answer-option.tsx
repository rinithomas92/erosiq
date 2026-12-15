'use client';

import { RadioGroup } from 'radix-ui';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * One answer row (Branding: "Answer option"): the whole row is the target, at least 56px tall.
 * Selected always shows all three cues: fill, 2px border and the theme's marker on the right (wax-seal heart,
 * paw, cup, shell, balloon, star; a gold diamond in Velvet Rose).
 * Render inside `AnswerList` (a Radix radio group: arrow keys move, Space selects).
 */
export function AnswerOption({ value, children, hotkey }: { value: string; children: ReactNode; hotkey?: number | undefined }) {
  return (
    <RadioGroup.Item
      value={value}
      className={cn(
        'group flex min-h-14 w-full items-center gap-4 rounded-control border border-ctl bg-surface px-[19px] py-3 text-left text-base text-fg',
        'transition-transform duration-150 ease-out hover:bg-tint active:scale-[0.98]',
        'data-[state=checked]:border-2 data-[state=checked]:border-accent data-[state=checked]:bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] data-[state=checked]:px-[18px] data-[state=checked]:font-semibold data-[state=checked]:hover:bg-[color-mix(in_srgb,var(--accent)_14%,transparent)]',
      )}
    >
      <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] border-ctl group-data-[state=checked]:border-2 group-data-[state=checked]:border-accent">
        <RadioGroup.Indicator className="animate-pop">
          <span className="block size-3 rounded-full bg-accent" />
        </RadioGroup.Indicator>
      </span>
      <span className="flex-1">{children}</span>
      {/* Selected = fill + 2px border + this check, always all three. */}
      <span aria-hidden className="hidden size-6 shrink-0 place-items-center rounded-full bg-accent text-on-action group-data-[state=checked]:grid">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      {hotkey !== undefined && (
        <kbd
          aria-hidden
          className="hidden rounded-md border border-line px-2 font-sans text-[12px] font-semibold text-muted group-data-[state=checked]:border-accent md:inline-block"
        >
          {hotkey}
        </kbd>
      )}
    </RadioGroup.Item>
  );
}

/** Stacked list of answer options, never a slider. The statement or question labels the group. */
export function AnswerList({
  labelledBy,
  value,
  onValueChange,
  children,
  className,
}: {
  labelledBy: string;
  value: string | undefined;
  onValueChange: (v: string) => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <RadioGroup.Root
      aria-labelledby={labelledBy}
      value={value ?? ''}
      onValueChange={onValueChange}
      className={cn('flex flex-col gap-2.5', className)}
      loop={false}
    >
      {children}
    </RadioGroup.Root>
  );
}
