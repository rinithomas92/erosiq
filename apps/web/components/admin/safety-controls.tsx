'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { reviewCase } from '@/server/actions/shield';
import { Button } from '@/components/ui/button';

// The reviewer's three actions. A written reason is required and goes into the append-only audit log with who and when.

const ACTIONS = [
  { id: 'approve', label: 'Approve', help: 'The person is fine. Clears the flag and lets them pass.' },
  { id: 'request_verification', label: 'Request more verification', help: 'Asks the person for a government ID check before they can pass.' },
  { id: 'restrict', label: 'Restrict', help: 'Pauses the account. Use only when something serious is confirmed.' },
] as const;

export function CaseActions({ caseId, closed }: { caseId: string; closed: boolean }) {
  const router = useRouter();
  const id = useId();
  const [action, setAction] = useState<(typeof ACTIONS)[number]['id']>('approve');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (closed) return <p className="text-muted">This case is closed. Every action taken is in the log below.</p>;

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg(null);
        if (reason.trim().length < 10) return setMsg('Write a reason of at least 10 characters. It goes in the audit log.');
        setBusy(true);
        const r = await reviewCase({ caseId, action, reason });
        setBusy(false);
        if (r.ok) {
          setReason('');
          return router.refresh();
        }
        setMsg(r.reason === 'own-case' ? 'You can’t act on your own account.' : r.reason === 'closed' ? 'This case was already resolved.' : 'That didn’t work.');
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[14px] font-semibold">Decision</legend>
        {ACTIONS.map((a) => (
          <label key={a.id} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-panel border border-line px-4 py-3 has-[:checked]:border-2 has-[:checked]:border-(--selected-border) has-[:checked]:bg-(--selected-fill) has-[:checked]:text-(--selected-text)">
            <input type="radio" name={`${id}-a`} className="mt-1 size-5 shrink-0 accent-(--accent)" checked={action === a.id} onChange={() => setAction(a.id)} />
            <span className="flex flex-col">
              <span className="font-semibold">{a.label}</span>
              <span className="text-small opacity-90">{a.help}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-r`} className="text-[14px] font-semibold">
          Reason (required, kept in the audit log)
        </label>
        <textarea id={`${id}-r`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className="h-24 w-full rounded-control border border-ctl bg-(--surface) px-4 py-3 text-base focus:outline-none focus:ring-[3px] focus:ring-[color-mix(in_srgb,var(--accent)_20%,transparent)]" />
      </div>
      {msg && (
        <p role="alert" className="rounded-panel border-2 border-(--error) bg-tint px-4 py-3 text-label font-semibold">
          {msg}
        </p>
      )}
      <div>
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Record decision'}
        </Button>
      </div>
    </form>
  );
}
