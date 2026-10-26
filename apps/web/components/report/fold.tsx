import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * The "Dig in" layer of a chapter: closed on screen, open in the PDF. A native details element, so it works
 * without script and is keyboard and screen-reader friendly. `open` forces it open (the PDF).
 */
export function Fold({ summary, children, open, className }: { summary: string; children: ReactNode; open?: boolean; className?: string }) {
  return (
    <details open={open} className={cn('group rounded-panel border border-line bg-surface', className)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-panel px-4 py-3 text-label font-semibold [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" className="shrink-0 transition-transform group-open:rotate-180">
          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="flex flex-col gap-4 border-t border-line px-4 py-4">{children}</div>
    </details>
  );
}
