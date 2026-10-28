'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { confirmMyAssessment } from '@/server/actions/sessions';

/** The one primary action on the review page: confirm, freeze this version for the connection, go back to it. */
export function ConfirmButton({ sessionId, disabled }: { sessionId: string; disabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    const r = await confirmMyAssessment({ sessionId });
    if (r.ok || r.reason === 'already') {
      router.push(`/c/${sessionId}`);
      router.refresh();
      return;
    }
    setBusy(false);
    setError(
      r.reason === 'incomplete'
        ? 'A few required answers are still missing. Use Edit on a section to finish them, then confirm.'
        : 'This connection can’t take a confirmation right now. Go back and check where it stands.',
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={confirm} disabled={disabled || busy}>
        {busy ? 'Confirming…' : 'Confirm and continue'}
      </Button>
      {error && (
        <p role="alert" className="text-label font-semibold text-err">
          {error}
        </p>
      )}
    </div>
  );
}
