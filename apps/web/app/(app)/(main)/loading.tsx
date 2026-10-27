import { Skeleton } from '@/components/ui/skeleton';

// Shown at once while a signed-in page reads its data, so a click never feels dead (docs/perf).
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex max-w-[640px] flex-col gap-5">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-12 w-3/4" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
