'use client';

import { ThemeIcon } from './icons';
import { useVibe } from './use-vibe';
import { cn } from '@/lib/utils';

const SLOTS = 10;

/**
 * The themed progress tracker: a row of ten icons that fill as questions are answered (hearts, paws, cups, shells,
 * balloons, stars), or in Velvet Rose a gold line with a diamond at the current position. Filled and empty differ
 * strongly in lightness (solid primary vs a faint outline), so colour is never the only cue.
 */
export function ProgressTracker({ current, total, label, valueText }: { current: number; total: number; label: string; valueText: string }) {
  const { config } = useVibe();
  const pct = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={current} aria-valuetext={valueText}>
      {config.progressStyle === 'line' ? (
        <div className="relative h-6" aria-hidden>
          <div className="absolute top-1/2 right-0 left-0 h-px bg-line" />
          <div className="absolute top-1/2 left-0 h-px bg-action transition-[width] duration-500 ease-out-soft" style={{ width: `${pct * 100}%` }} />
          <ThemeIcon
            name="diamond"
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 text-action transition-[left] duration-500 ease-out-soft"
            // The diamond rides the line; at 0% it sits on the start.
            style={{ left: `${pct * 100}%` }}
          />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-1" aria-hidden>
          {Array.from({ length: SLOTS }, (_, i) => {
            const fill = Math.min(1, Math.max(0, pct * SLOTS - i));
            return (
              <span key={i} className="relative block size-6 shrink-0 sm:size-7">
                <ThemeIcon name={config.progressIcon} filled={false} className={cn('absolute inset-0 size-full text-ctl')} />
                <span className="absolute inset-0 overflow-hidden transition-[width] duration-300 ease-out-soft" style={{ width: `${fill * 100}%` }}>
                  <ThemeIcon name={config.progressIcon} className="size-6 text-action sm:size-7" />
                </span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
