import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// Small shared pieces of the ErosShield screens. Tokens only: no hard-coded colours, no shadows (surface steps instead).

export const fieldClass =
  'h-12 w-full rounded-control border border-ctl bg-(--surface) px-4 text-base text-fg placeholder:text-muted focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--accent)_20%,transparent)]';

/** The step bar: four steps, the current one marked with text and aria-current (never colour alone). */
export function ShieldProgress({ current }: { current: 0 | 1 | 2 | 3 | 4 }) {
  const steps = ['Phone and email', 'Live selfie', 'Risk check', 'Done'];
  return (
    <nav aria-label="Verification progress">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-small">
        {steps.map((s, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'todo';
          return (
            <li key={s} aria-current={state === 'current' ? 'step' : undefined} className="flex items-center gap-2">
              <span
                className={cn(
                  'grid size-7 place-items-center rounded-full border-2 text-[13px] font-bold',
                  state === 'done' && 'border-(--selected-border) bg-(--selected-fill) text-(--selected-text)',
                  state === 'current' && 'border-fg text-fg',
                  state === 'todo' && 'border-line text-muted',
                )}
              >
                {state === 'done' ? <Check aria-hidden className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn('font-semibold', state === 'todo' ? 'text-muted' : 'text-fg')}>
                {s}
                {state === 'done' && <span className="sr-only"> (done)</span>}
              </span>
              {i < steps.length - 1 && <span aria-hidden className="mx-1 hidden h-px w-5 bg-line sm:block" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A card used by every ErosShield step. `key` it per step so the transition plays when the step changes. */
export function ShieldCard({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('sh-step flex flex-col gap-5 rounded-card border border-line bg-surface p-6 sm:p-8', className)}>{children}</section>;
}

/** An error that can be fixed: text plus an icon-free, high-contrast border; announced to screen readers. */
export function FormProblem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-panel border-2 border-(--error) bg-tint px-4 py-3 text-label font-semibold text-fg">
      <span className="text-(--error)">Fix this: </span>
      {children}
    </p>
  );
}
