import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The one eyebrow style (UI brief G4): 13px, uppercase, 0.12em tracking, semibold, muted accent; 8px above what it labels. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('ui-label mb-2', className)}>{children}</p>;
}
