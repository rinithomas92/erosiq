import { Check } from 'lucide-react';
import { ProgressTracker } from '@/components/theme/progress-tracker';
import { cn } from '@/lib/utils';

/** Progress: the theme's tracker (hearts, paws, cups, …) with the section name and "Question n of N" as text. */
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
  const text = `Question ${current} of ${total}`;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-baseline justify-between gap-4 text-label font-semibold">
        <span className="ui-label">{section}</span>
        <span className="tabular hidden text-muted lg:inline">{text}</span>
      </div>
      <ProgressTracker label={`${section} progress`} current={current} total={total} valueText={text} />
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
