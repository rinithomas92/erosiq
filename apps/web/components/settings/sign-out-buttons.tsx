'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';

/** Sign out here, or everywhere (architecture: "sign out everywhere is available in settings"). */
export function SignOutButtons() {
  const [busy, setBusy] = useState<'one' | 'all' | null>(null);
  const [failed, setFailed] = useState(false);
  async function out(all: boolean) {
    setBusy(all ? 'all' : 'one');
    setFailed(false);
    // Better Auth reports a refused request as { error }, not by throwing, so check both.
    const revoked = all ? await authClient.revokeSessions().catch((e: unknown) => ({ error: e })) : { error: null };
    const signed = await authClient.signOut().catch((e: unknown) => ({ error: e }));
    if (revoked.error || signed.error) {
      setBusy(null);
      setFailed(true);
      return;
    }
    // A full load on purpose, so no page cached by the client router still shows the signed-in view.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
    window.location.assign('/');
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => out(false)}>
        {busy === 'one' ? 'Signing out…' : 'Sign out'}
      </Button>
      <Button variant="quiet" size="sm" disabled={busy !== null} onClick={() => out(true)}>
        {busy === 'all' ? 'Signing out…' : 'Sign out everywhere'}
      </Button>
      {failed && (
        <p role="alert" className="text-label font-semibold text-err">
          That didn’t work. Try again.
        </p>
      )}
    </div>
  );
}
