import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Every page's content sits on one frosted surface (the card at the theme's card opacity), so text is never placed
 * directly on the scene. The scene shows in the margins and behind the header; the pair lives in the right margin.
 */
export function PageFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="flex w-full flex-1 flex-col px-3 py-4 sm:px-8 sm:py-8">
      <div className={cn('mx-auto w-full max-w-[1040px] flex-1 overflow-hidden rounded-card border border-line/50 bg-(--surface) shadow-[0_24px_48px_rgba(0,0,0,0.08)]', className)}>{children}</div>
    </div>
  );
}
