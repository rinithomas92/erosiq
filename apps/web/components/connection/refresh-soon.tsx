'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { visibleInterval } from '@/lib/visible-interval';

/** Re-reads the page from the server every few seconds while something is being made (the page stops rendering this once it is done). */
export function RefreshSoon({ everyMs = 3000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    return visibleInterval(() => router.refresh(), everyMs);
  }, [router, everyMs]);
  return null;
}
