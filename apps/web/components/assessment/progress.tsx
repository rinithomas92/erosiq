import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Progress (Branding: "Progress"): Rose fill inside an outline, with "Question n of N" as value text. */
export function QuestionProgress({
  section,
  current,
  total,
  className,
}: {
  section: string;
  current: number;
  total: number;
  className?: string;
}) {
  const pct = total > 0 ? Math.min(100, Math.max(0, (current / total) * 100)) : 0;
  const text = `Question ${current} of ${total}`;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-baseline justify-between gap-4 text-label font-semibold">
        <span className="text-fg">{section}</span>
        <span className="tabular text-muted">{text}</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${section} progress`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-valuetext={text}
        className="h-2.5 w-full overflow-hidden rounded-full border border-ctl"
      >
        <div className="h-full rounded-full bg-prog transition-[width] duration-300 ease-out-soft" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Quiet autosave indicator. Polite live region so screen readers hear it without interruption. */
export function SavedIndicator({ state }: { state: 'saved' | 'saving' | 'error' | 'closed' }) {
  const text = { saved: 'Saved', saving: 'Saving…', error: 'Not saved yet. Retrying…', closed: 'This version is already submitted' }[state];
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 text-label text-muted">
      {state === 'saved' && <Check aria-hidden className="size-4" strokeWidth={2.2} />}
      {text}
    </span>
  );
}
