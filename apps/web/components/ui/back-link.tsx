import Link from 'next/link';
import { cn } from '@/lib/utils';

/** "← Back to <place>" (UI brief 9.5): 15px, muted, underline on hover only. Pass the place without the arrow. */
export function BackLink({ href, children, className }: { href: string; children: string; className?: string }) {
  return (
    <Link href={href} className={cn('mb-6 inline-flex self-start text-[15px] text-muted hover:text-fg hover:underline', className)}>
      <span aria-hidden>←&nbsp;</span>
      {children}
    </Link>
  );
}
