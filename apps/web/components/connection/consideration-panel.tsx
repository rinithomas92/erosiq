import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Consideration panel (Branding: "Consideration panel"): Tint background, Plum border, triangle icon.
 * Never red, never a percentage, never colour alone. On the free map it says only that a consideration
 * exists — never what it is (PRD summary: Non-negotiables; Math v4 §4.3).
 */
export function ConsiderationPanel({
  title,
  children,
  footnote,
  className,
}: {
  title: string;
  children: ReactNode;
  footnote?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={cn('flex gap-4 rounded-card border-2 border-fg bg-tint p-6 text-fg', className)}
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-7 shrink-0" strokeWidth={1.8} />
      <div className="flex flex-col gap-2.5">
        <h3 className="font-display text-title font-medium">{title}</h3>
        <div className="text-base">{children}</div>
        {footnote && <p className="text-label text-muted">{footnote}</p>}
      </div>
    </section>
  );
}
