'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SHIELD_STATUS as S } from '@erosiq/content';
import { sendAppeal } from '@/server/actions/shield';
import { Button } from '@/components/ui/button';
import { FormProblem, fieldClass } from './ui';

/** Appeal a Needs Review outcome. Only reviewers read it; it is stored encrypted. */
export function AppealForm({ sent }: { sent: boolean }) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (sent) return <p role="status" className="rounded-panel border border-line bg-tint px-4 py-3 font-semibold">{S.appealSent}</p>;

  return (
    <form
      className="flex flex-col gap-3"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setProblem(null);
        if (text.trim().length < 10) return setProblem(S.appealTooShort);
        setBusy(true);
        const r = await sendAppeal({ message: text });
        setBusy(false);
        if (r.ok || (!r.ok && r.reason === 'already')) return router.refresh();
        setProblem('That didn’t work. Please try again.');
      }}
    >
      <label htmlFor={id} className="text-[14px] font-semibold">
        {S.appealLabel}
      </label>
      <textarea id={id} className={`${fieldClass} h-32 resize-y py-3`} maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} aria-describedby={`${id}-h`} />
      <p id={`${id}-h`} className="text-small text-muted">
        {S.appealHelp}
      </p>
      {problem && <FormProblem>{problem}</FormProblem>}
      <div>
        <Button type="submit" variant="secondary" disabled={busy}>
          {busy ? 'Sending…' : S.appealSend}
        </Button>
      </div>
    </form>
  );
}
