'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import { deleteAccount, setReminderPreference, setResearchConsent } from '@/server/actions/account';

/** The single 3-day reminder email (architecture: Notifications, "with an opt-out"). On by default. */
export function ReminderToggle({ initial }: { initial: boolean }) {
  return <Toggle label="Reminder email" initial={initial} save={(on) => setReminderPreference({ on })} />;
}

/** Research-use opt-in (architecture: DPDP "Research use of data needs a separate opt-in"). Off by default. */
export function ResearchToggle({ initial }: { initial: boolean }) {
  return <Toggle label="Research use" initial={initial} save={(granted) => setResearchConsent({ granted })} />;
}

// Both toggles would otherwise be named only "On"/"Off" for screen readers.
function Toggle({ label, initial, save }: { label: string; initial: boolean; save: (on: boolean) => Promise<{ ok: boolean }> }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={pending}
      onClick={() => {
        const v = !on;
        setOn(v);
        start(async () => {
          const r = await save(v);
          if (!r.ok) setOn(!v);
        });
      }}
      className={`relative h-6 w-10 shrink-0 rounded-full border disabled:opacity-60 ${on ? 'border-accent bg-accent' : 'border-ctl bg-tint'}`}
    >
      <span aria-hidden className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-(--surface) shadow transition-transform ${on ? 'translate-x-4' : ''}`} />
    </button>
  );
}

/** Delete account (DPDP; product decision OD-20): says plainly what goes, for whom, and asks for DELETE. */
export function DeleteAccount() {
  const id = useId();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open)
    return (
      <Button variant="quiet" size="sm" className="text-err" onClick={() => setOpen(true)}>
        Delete account
      </Button>
    );
  return (
    <div className="flex w-full max-w-[460px] flex-col gap-3 rounded-panel bg-tint p-4">
      <p className="text-label">
        This permanently deletes your profile, assessment answers, your questions, your ErosShield verification records and notifications. Every connection
        you’re in ends, and its shared map and reports are removed for the other person too — they’ll see only that the connection is no longer available.
        Payment records are kept for one year without your details, as the law requires. If a safety report was made about you, a minimal record (the
        category, the dates and a coded fingerprint of your phone and email, never the details themselves) is kept for a limited time so a safety review
        can recognise a return.
      </p>
      <label htmlFor={id} className="text-label font-semibold">
        Type DELETE to confirm
      </label>
      <input id={id} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" className="min-h-12 rounded-control border border-ctl bg-surface px-4 text-fg" />
      {error && (
        <p role="alert" className="text-label font-semibold text-err">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={pending || text !== 'DELETE'}
          onClick={() =>
            start(async () => {
              const r = await deleteAccount({ confirm: text });
              if (!r.ok) return setError('That didn’t work. Try again.');
              await authClient.signOut().catch(() => {});
              router.push('/');
              router.refresh();
            })
          }
        >
          Delete my account
        </Button>
        <Button variant="quiet" size="sm" onClick={() => setOpen(false)}>
          Keep my account
        </Button>
      </div>
    </div>
  );
}
