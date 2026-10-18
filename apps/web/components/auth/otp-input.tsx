'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

const pad = (v: string) => v.padEnd(6, ' ').slice(0, 6);

/**
 * Six single-digit boxes (wireframe 02). Typing advances, Backspace steps back, and a pasted or autofilled
 * code fills from the box it lands in. The value keeps each box's place (an empty box is a space), so it is a
 * complete code only when it matches /^\d{6}$/.
 */
export function OtpInput({ value, onChange, invalid, disabled }: { value: string; onChange: (v: string) => void; invalid?: boolean; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  // The latest boxes, updated synchronously, so fast typing never works from a stale render.
  const current = useRef(pad(value));
  useEffect(() => {
    current.current = pad(value);
  }, [value]);
  const digits = Array.from({ length: 6 }, (_, i) => (value[i] ?? '').trim());

  function write(i: number, chars: string) {
    const next = current.current.split('');
    for (let k = 0; k < chars.length && i + k < 6; k++) next[i + k] = chars[k]!;
    current.current = next.join('');
    onChange(current.current);
    refs.current[Math.min(i + chars.length, 5)]?.focus();
  }

  function clear(i: number) {
    const next = current.current.split('');
    next[i] = ' ';
    current.current = next.join('');
    onChange(current.current);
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
            // No maxLength: a phone's one-time-code autofill puts the whole code into the first box.
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            value={d}
            onChange={(e) => {
              let v = e.target.value.replace(/\D/g, '');
              if (!v) return clear(i);
              // Typing over a filled box gives two characters: keep the new one.
              const old = current.current[i]!.trim();
              if (old && v.length === 2) v = v.startsWith(old) ? v.slice(1) : v.slice(0, 1);
              write(i, v.slice(0, 6 - i));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !digits[i]) refs.current[i - 1]?.focus();
            }}
            onPaste={(e) => {
              const v = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
              if (!v) return;
              e.preventDefault();
              current.current = pad('');
              write(0, v);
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
