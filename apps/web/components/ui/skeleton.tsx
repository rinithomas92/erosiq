import { cn } from '@/lib/utils';

/** Skeletons, not spinners (motion direction). Pulses only when motion is allowed. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('rounded-control bg-tint motion-safe:animate-pulse', className)} />;
}
