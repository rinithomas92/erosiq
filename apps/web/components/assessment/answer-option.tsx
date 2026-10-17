'use client';

import { RadioGroup } from 'radix-ui';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * One answer row (Branding: "Answer option"): the whole row is the target, at least 56px tall.
 * Selected always shows all three cues: Rose fill, 2px Plum border and a check icon.
 * Render inside `AnswerList` (a Radix radio group: arrow keys move, Space selects).
 */
export function AnswerOption({ value, children, hotkey }: { value: string; children: ReactNode; hotkey?: number | undefined }) {
  return (
    <RadioGroup.Item
      value={value}
      className={cn(
        'group flex min-h-14 w-full items-center gap-4 rounded-control border border-ctl bg-surface px-[19px] py-3 text-left text-base text-fg',
        'transition-[background-color,border-color,transform] duration-200 ease-out-soft hover:bg-tint active:scale-[0.99]',
        'data-[state=checked]:border-2 data-[state=checked]:border-sel-border data-[state=checked]:bg-sel data-[state=checked]:px-[18px] data-[state=checked]:font-semibold data-[state=checked]:text-on-sel data-[state=checked]:hover:bg-sel',
      )}
    >
      <span
        aria-hidden
        className="grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] border-ctl group-data-[state=checked]:border-sel-border group-data-[state=checked]:bg-sel-border"
      >
        <RadioGroup.Indicator className="animate-pop">
          <Check className="size-4 text-sel" strokeWidth={3} />
        </RadioGroup.Indicator>
      </span>
      <span className="flex-1">{children}</span>
      {hotkey !== undefined && (
        <kbd
          aria-hidden
          className="hidden rounded-md border border-line px-2 font-sans text-small font-semibold text-muted group-data-[state=checked]:border-sel-border group-data-[state=checked]:text-on-sel md:inline-block"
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
      className={cn('flex flex-col gap-3', className)}
      loop={false}
    >
      {children}
    </RadioGroup.Root>
  );
}
