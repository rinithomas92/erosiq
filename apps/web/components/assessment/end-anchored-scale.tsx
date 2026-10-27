'use client';

import { RadioGroup } from 'radix-ui';
import { Check } from 'lucide-react';
import { useId } from 'react';
import { cn } from '@/lib/utils';
import { AnswerOption } from './answer-option';
import { useNumberKeys } from './use-number-keys';

/**
 * End-anchored scale for items the item bank labels only at the ends (BP items 3.7, 3.8, D6, D7;
 * docs/decisions.md D-004). The anchors sit at both ends and the middle points are unlabelled dots: no
 * wording is invented. Each point's accessible name is "n of N" (plus the anchor at the ends).
 * Selected = Rose fill + 2px Plum border + check, like every answer. Special options (e.g. "No strong
 * preference") follow as ordinary answer rows in the same radio group.
 */
export function EndAnchoredScale({
  question,
  hint = 'Choose the point that fits you best.',
  anchors,
  points,
  extras = [],
  value,
  onChange,
  onContinue,
  hotkeys = true,
}: {
  question: string;
  hint?: string;
  anchors: readonly [string, string];
  /** Option codes in scale order (left anchor first). */
  points: readonly string[];
  extras?: readonly { code: string; label: string }[];
  value: string | undefined;
  onChange: (code: string) => void;
  onContinue?: () => void;
  hotkeys?: boolean;
}) {
  const id = useId();
  const n = points.length;
  useNumberKeys({
    count: n,
    enabled: hotkeys,
    onSelect: (i) => {
      const code = points[i];
      if (code) onChange(code);
    },
    onEnter: onContinue,
  });
  const name = (i: number) => `${i + 1} of ${n}${i === 0 ? `, ${anchors[0]}` : i === n - 1 ? `, ${anchors[1]}` : ''}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id={`${id}-q`} className="font-display text-question heading-weight tracking-[-0.01em] text-fg">
          {question}
        </h2>
        <p className="subline text-label text-muted">{hint}</p>
      </div>
      <RadioGroup.Root aria-labelledby={`${id}-q`} value={value ?? ''} onValueChange={onChange} className="flex flex-col gap-4" loop={false}>
        <div className="flex flex-col gap-3">
          <div aria-hidden className="flex items-end justify-between gap-6 text-label font-semibold text-fg">
            <span className="max-w-[45%]">{anchors[0]}</span>
            <span className="max-w-[45%] text-right">{anchors[1]}</span>
          </div>
          <div className="relative grid gap-2" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
            <span aria-hidden className="absolute top-1/2 right-7 left-7 h-px -translate-y-1/2 bg-ctl" />
            {points.map((code, i) => (
              <RadioGroup.Item
                key={code}
                value={code}
                aria-label={name(i)}
                className={cn(
                  'group relative flex min-h-14 items-center justify-center rounded-control transition-colors duration-200 ease-out-soft hover:bg-tint',
                )}
              >
                <span
                  aria-hidden
                  className="grid size-11 place-items-center rounded-full border border-ctl bg-surface transition-[background-color,border-color,transform] duration-200 ease-out-soft group-active:scale-95 group-data-[state=checked]:border-2 group-data-[state=checked]:border-sel-border group-data-[state=checked]:bg-sel"
                >
                  <RadioGroup.Indicator className="animate-pop">
                    <Check className="size-5 text-on-sel" strokeWidth={3} />
                  </RadioGroup.Indicator>
                </span>
                {hotkeys && (
                  <kbd aria-hidden className="absolute -bottom-1 hidden font-sans text-small text-muted md:block">
                    {i + 1}
                  </kbd>
                )}
              </RadioGroup.Item>
            ))}
          </div>
        </div>
        {extras.map((x) => (
          <AnswerOption key={x.code} value={x.code}>
            {x.label}
          </AnswerOption>
        ))}
      </RadioGroup.Root>
    </div>
  );
}
