'use client';

import { Check } from 'lucide-react';
import { useId } from 'react';
import { cn } from '@/lib/utils';

/**
 * Multi-select ("choose any"): checkbox rows styled like answer options. Selected = Rose fill + 2px Plum
 * border + check. An exclusive option ("None of these", "Prefer not to answer") clears the others.
 */
export function MultiSelect({
  question,
  hint = 'Choose any that apply.',
  options,
  value,
  onChange,
  columns = false,
}: {
  question: string;
  hint?: string;
  options: readonly { code: string; label: string; exclusive?: boolean }[];
  value: readonly string[];
  onChange: (next: string[]) => void;
  columns?: boolean;
}) {
  const id = useId();
  function toggle(code: string, exclusive: boolean) {
    const on = value.includes(code);
    if (on) return onChange(value.filter((c) => c !== code));
    if (exclusive) return onChange([code]);
    const excl = new Set(options.filter((o) => o.exclusive).map((o) => o.code));
    onChange([...value.filter((c) => !excl.has(c)), code]);
  }
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="flex flex-col gap-2">
        <span id={`${id}-q`} className="font-display text-question heading-weight tracking-[-0.01em] text-fg">
          {question}
        </span>
        <span className="text-label text-muted">{hint}</span>
      </legend>
      <div className={cn('grid gap-3', columns && 'sm:grid-cols-2')}>
        {options.map((o) => {
          const on = value.includes(o.code);
          return (
            <button
              key={o.code}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(o.code, Boolean(o.exclusive))}
              className={cn(
                'group flex min-h-14 w-full items-center gap-4 rounded-control border border-ctl bg-surface px-[19px] py-3 text-left text-base text-fg',
                'transition-[background-color,border-color,transform] duration-200 ease-out-soft hover:bg-tint active:scale-[0.99]',
                on && 'border-2 border-sel-border bg-sel px-[18px] font-semibold text-on-sel hover:bg-sel',
              )}
            >
              <span aria-hidden className={cn('grid size-6 shrink-0 place-items-center rounded-md border-[1.5px] border-ctl', on && 'border-sel-border bg-sel-border')}>
                {on && <Check className="size-4 animate-pop text-sel" strokeWidth={3} />}
              </span>
              <span className="flex-1">{o.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
