'use client';

import { useId } from 'react';
import { AnswerList, AnswerOption } from './answer-option';
import { useNumberKeys } from './use-number-keys';

export interface ScaleOption {
  code: string;
  label: string;
}

/**
 * Agreement scale (Branding: "Agreement scale"): five stacked rows, never a slider; the statement is
 * the group label. Options come from the generated item bank, never hand-written here.
 */
export function AgreementScale({
  statement,
  hint = 'How much do you agree? Choose one.',
  options,
  value,
  onChange,
  onContinue,
  hotkeys = true,
}: {
  statement: string;
  hint?: string;
  options: readonly ScaleOption[];
  value: string | undefined;
  onChange: (code: string) => void;
  onContinue?: () => void;
  hotkeys?: boolean;
}) {
  const id = useId();
  useNumberKeys({
    count: options.length,
    enabled: hotkeys,
    onSelect: (i) => {
      const o = options[i];
      if (o) onChange(o.code);
    },
    onEnter: onContinue,
  });
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id={`${id}-q`} className="font-display text-question heading-weight tracking-[-0.01em] text-fg">
          {statement}
        </h2>
        <p className="subline text-label text-muted">{hint}</p>
      </div>
      <AnswerList labelledBy={`${id}-q`} value={value} onValueChange={onChange}>
        {options.map((o, i) => (
          <AnswerOption key={o.code} value={o.code} hotkey={hotkeys ? i + 1 : undefined}>
            {o.label}
          </AnswerOption>
        ))}
      </AnswerList>
    </div>
  );
}
