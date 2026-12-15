import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * The main action of a step. On phones it sticks to the bottom of the screen above the home indicator, so the
 * primary button is always in thumb reach; from md up it is an ordinary row. Keep one primary button inside.
 */
export function StickyActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      data-sticky-actions
      className={cn(
        'sticky bottom-0 z-20 -mx-4 mt-auto border-t border-line bg-surface px-4 pt-3 pb-[calc(0.75rem+var(--sab))] sm:-mx-8 sm:px-8 md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:pt-2 md:pb-0',
        className,
      )}
    >
      {children}
    </div>
  );
}
