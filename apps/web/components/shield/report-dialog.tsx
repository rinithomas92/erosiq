'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { Flag, X } from 'lucide-react';
import { REPORT_COPY as R } from '@erosiq/content';
import { blockPerson, reportPerson } from '@/server/actions/shield';
import { OVERLAY, SHEET } from '@/components/connection/invite-dialog';
import { Button } from '@/components/ui/button';
import { FormProblem, fieldClass } from './ui';

// Layer 6, user side: report impersonation, coercion, harassment or suspicious behaviour, and block. The other person is
// never told who reported or blocked them, and nothing happens automatically: a reviewer looks.

type Category = keyof typeof R.categories;
const CATEGORIES = Object.keys(R.categories) as Category[];

export function ReportDialog({ sessionId, alreadyBlocked }: { sessionId: string; alreadyBlocked: boolean }) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'reported' | 'blocked' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function report() {
    if (!category) return setProblem('Choose what happened first.');
    setBusy(true);
    setProblem(null);
    const r = await reportPerson({ sessionId, category, ...(note.trim() ? { note: note.trim() } : {}) });
    setBusy(false);
    if (r.ok) return setDone('reported');
    setProblem(r.reason === 'rate-limited' ? R.rateLimited : 'That didn’t work. Please try again.');
  }

  async function block() {
    setBusy(true);
    setProblem(null);
    const r = await blockPerson({ sessionId });
    setBusy(false);
    if (r.ok) {
      setDone('blocked');
      return router.refresh();
    }
    setProblem('That didn’t work. Please try again.');
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) setDone(null); }}>
      <Dialog.Trigger asChild>
        <Button variant="secondary" size="sm">
          <Flag aria-hidden /> {R.button}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={OVERLAY} />
        <Dialog.Content className={SHEET} aria-describedby={`${id}-d`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <Dialog.Title className="font-display text-h2 font-normal">{R.title}</Dialog.Title>
              <Dialog.Description id={`${id}-d`} className="text-muted">
                {done === 'reported' ? R.sent : done === 'blocked' ? R.blocked : R.lead}
              </Dialog.Description>
            </div>
            <Dialog.Close className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-tint" aria-label="Close">
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>

          {done === null && (
            <>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-[14px] font-semibold">What is it about?</legend>
                {CATEGORIES.map((c) => (
                  <label key={c} className="flex min-h-14 cursor-pointer items-start gap-3 rounded-panel border border-line px-4 py-3 has-[:checked]:border-2 has-[:checked]:border-(--selected-border) has-[:checked]:bg-(--selected-fill) has-[:checked]:text-(--selected-text)">
                    <input type="radio" name={`${id}-cat`} className="mt-1 size-5 shrink-0 accent-(--accent)" checked={category === c} onChange={() => setCategory(c)} />
                    <span className="flex flex-col">
                      <span className="font-semibold">{R.categories[c].title}</span>
                      <span className="text-small opacity-90">{R.categories[c].text}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="flex flex-col gap-2">
                <label htmlFor={`${id}-n`} className="text-[14px] font-semibold">
                  {R.noteLabel}
                </label>
                <textarea id={`${id}-n`} className={`${fieldClass} h-24 resize-y py-3`} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
              {problem && <FormProblem>{problem}</FormProblem>}
              <div>
                <Button onClick={() => void report()} disabled={busy}>
                  {busy ? 'Sending…' : R.send}
                </Button>
              </div>
              <p className="text-small text-muted">{R.urgent}</p>
            </>
          )}

          {done !== 'blocked' && !alreadyBlocked && (
            <div className="flex flex-col gap-3 border-t border-line pt-5">
              <h3 className="font-display text-title font-medium">{R.blockTitle}</h3>
              <p className="text-muted">{R.blockText}</p>
              {problem && done !== null && <FormProblem>{problem}</FormProblem>}
              <div>
                <Button variant="secondary" size="sm" onClick={() => void block()} disabled={busy}>
                  {R.blockButton}
                </Button>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
