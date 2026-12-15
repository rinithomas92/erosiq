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
          <div className="absolute top-1/2 right-0 left-0 h-px origin-left bg-action transition-transform duration-500 ease-out-soft" style={{ transform: `scaleX(${pct})` }} />
          {/* The diamond rides the line (transform only); at 0% it sits on the start. */}
          <div className="absolute inset-0 transition-transform duration-500 ease-out-soft" style={{ transform: `translateX(${pct * 100}%)` }}>
            <ThemeIcon name="diamond" className="absolute top-1/2 left-0 size-3.5 -translate-x-1/2 -translate-y-1/2 text-action" />
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-1" aria-hidden>
          {Array.from({ length: SLOTS }, (_, i) => {
            // Answered: filled in the accent colour. Current: filled, 20% larger. Unanswered: outline at 40%.
            const done = Math.floor(((current - 1) / Math.max(total, 1)) * SLOTS);
            const answered = i < done || current > total;
            const isCurrent = !answered && i === done;
            return (
              <span key={i} className={cn('relative block size-[22px] shrink-0 transition-transform duration-200 ease-out', isCurrent && 'scale-[1.2]')}>
                <ThemeIcon
                  name={config.progressIcon}
                  filled={answered || isCurrent}
                  className={cn('absolute inset-0 size-full', answered || isCurrent ? 'text-accent' : 'text-ctl opacity-40')}
                />
                {isCurrent && (
                  <>
                    <span className="steam absolute -top-2 left-[6px] h-2 w-px rounded bg-accent/60" />
                    <span className="steam absolute -top-2 left-[13px] h-2 w-px rounded bg-accent/60 [animation-delay:-0.8s]" />
                  </>
                )}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
