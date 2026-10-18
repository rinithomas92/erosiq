'use client';

import { useRef } from 'react';
import { cn } from '@/lib/utils';

/** Six single-digit boxes (wireframe 02). Typing advances, Backspace steps back, a pasted code fills all. */
export function OtpInput({ value, onChange, invalid, disabled }: { value: string; onChange: (v: string) => void; invalid?: boolean; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  function setAt(i: number, d: string) {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').slice(0, 6));
  }

  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-2 text-label font-semibold">6-digit code</legend>
      <div className="flex gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            aria-label={`Digit ${i + 1}`}
            aria-invalid={invalid || undefined}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            value={d}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '');
              if (!v) return setAt(i, '');
              setAt(i, v.slice(-1));
              refs.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !digits[i]) refs.current[i - 1]?.focus();
            }}
            onPaste={(e) => {
              const v = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
              if (!v) return;
              e.preventDefault();
              onChange(v);
              refs.current[Math.min(v.length, 5)]?.focus();
            }}
            className={cn(
              'tabular size-12 rounded-control border bg-surface text-center text-h3 font-semibold text-fg sm:size-14',
              invalid ? 'border-2 border-err' : 'border-ctl',
            )}
          />
        ))}
      </div>
    </fieldset>
  );
}
