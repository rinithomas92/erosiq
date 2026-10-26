'use client';

import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { startAssessment } from '@/server/actions/assessment';

/** Opens (or reuses) the caller's draft, then goes to `href`. Editing a submitted assessment starts a new version. */
export function OpenDraftButton({
  href,
  children,
  variant = 'primary',
  size,
  hasDraft,
}: {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'quiet';
  size?: 'sm' | 'md';
  hasDraft: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant={variant}
      size={size}
      disabled={busy}
      onClick={async () => {
        if (!hasDraft) {
          setBusy(true);
          const r = await startAssessment();
          if (!r.ok) return router.push('/sign-in');
        }
        router.push(href);
        router.refresh();
      }}
    >
      {children}
    </Button>
  );
}
