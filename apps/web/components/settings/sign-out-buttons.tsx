'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';

/** Sign out here, or everywhere (architecture: "sign out everywhere is available in settings"). */
export function SignOutButtons() {
  const router = useRouter();
  const [busy, setBusy] = useState<'one' | 'all' | null>(null);
  async function out(all: boolean) {
    setBusy(all ? 'all' : 'one');
    if (all) await authClient.revokeSessions().catch(() => {});
    await authClient.signOut().catch(() => {});
    router.push('/');
    router.refresh();
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => out(false)}>
        {busy === 'one' ? 'Signing out…' : 'Sign out'}
      </Button>
      <Button variant="quiet" size="sm" disabled={busy !== null} onClick={() => out(true)}>
        {busy === 'all' ? 'Signing out…' : 'Sign out everywhere'}
      </Button>
    </div>
  );
}
