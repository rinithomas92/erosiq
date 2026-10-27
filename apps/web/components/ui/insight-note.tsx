import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Sage "insight note" for supportive notes only (Branding: palette). Ink text on Sage passes AA. */
export function InsightNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex gap-3 rounded-panel border border-line bg-tint px-5 py-4 text-label text-fg', className)}>
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
      <div>{children}</div>
    </div>
  );
}
