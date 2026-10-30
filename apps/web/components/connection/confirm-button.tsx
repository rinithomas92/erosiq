'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { confirmMyAssessment } from '@/server/actions/sessions';

/** The one primary action on the review page: confirm, freeze this version for the connection, go back to it. */
export function ConfirmButton({ sessionId, label, firstIncomplete }: { sessionId: string; label: string; firstIncomplete: { id: string; title: string } | null }) {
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
    if (r.reason === 'incomplete') {
      // Never a silent no: say which section is unfinished and take them to it.
      setError(`${firstIncomplete ? `${firstIncomplete.title} isn’t finished.` : 'A few required answers are still missing.'} Use Edit on it to add them, then confirm.`);
      const el = firstIncomplete ? document.getElementById(firstIncomplete.id) : null;
      el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      el?.querySelector('details')?.setAttribute('open', '');
      return;
    }
    setError('This connection can’t take a confirmation right now. Go back and check where it stands.');
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={confirm} disabled={busy}>
        {busy ? 'Confirming…' : label}
      </Button>
      {error && (
        <p role="alert" className="text-label font-semibold text-err">
          {error}
        </p>
      )}
    </div>
  );
}
