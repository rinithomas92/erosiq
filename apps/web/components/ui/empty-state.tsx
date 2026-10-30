import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Illustration + one line + one button, centred. The illustration is passed in (Phase 4 line art). */
export function EmptyState({ art, title, children, action, className }: { art?: ReactNode; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mx-auto flex max-w-[480px] flex-col items-center gap-4 text-center', className)}>
      {art}
      <h2 className="font-display text-h2 font-normal">{title}</h2>
      {children && <p className="text-muted">{children}</p>}
      {action}
    </div>
  );
}
