'use client';

import { Dialog } from 'radix-ui';
import { useRouter } from 'next/navigation';
import { OVERLAY, SHEET } from './invite-dialog';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { confirmMyAssessment } from '@/server/actions/sessions';

/** The one primary action on the review page: confirm, freeze this version for the connection, go back to it. */
export function ConfirmButton({ sessionId, name, label, firstIncomplete }: { sessionId: string; name: string; label: string; firstIncomplete: { id: string; title: string } | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);

  async function confirm() {
    setAsk(false);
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
      <Button onClick={() => setAsk(true)} disabled={busy}>
        {busy ? 'Confirming…' : label}
      </Button>
      <Dialog.Root open={ask} onOpenChange={setAsk}>
        <Dialog.Portal>
          <Dialog.Overlay className={OVERLAY} />
          <Dialog.Content className={SHEET}>
            <Dialog.Title className="font-display text-h2 font-normal">Lock your answers for You &amp; {name}?</Dialog.Title>
            <Dialog.Description className="text-muted">You can still update your assessment for future connections.</Dialog.Description>
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="secondary" onClick={() => setAsk(false)}>
                Not yet
              </Button>
              <Button onClick={confirm}>Lock my answers</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {error && (
        <p role="alert" className="text-label font-semibold text-err">
          {error}
        </p>
      )}
    </div>
  );
}
