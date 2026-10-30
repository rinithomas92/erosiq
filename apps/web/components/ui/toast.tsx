'use client';

import { useEffect, useState } from 'react';

/** A short confirmation that dismisses itself (default 4 seconds). Polite live region; never blocks the page. */
export function Toast({ children, ms = 4000 }: { children: string; ms?: number }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setOpen(false), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      {open && <p className="pointer-events-auto rounded-full border border-line bg-surface px-5 py-3 text-label font-semibold shadow-lg">{children}</p>}
    </div>
  );
}
