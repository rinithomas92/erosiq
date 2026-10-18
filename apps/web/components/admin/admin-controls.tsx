'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { approveScoringVersion, makeScoringVersionLive, regenerateReport } from '@/server/actions/admin';

export function ScoringVersionActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (f: typeof approveScoringVersion) =>
    start(async () => {
      const r = await f({ id });
      setMsg(r.ok ? 'Done' : `Not done: ${r.reason}`);
      router.refresh();
    });
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {status === 'draft' && (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(approveScoringVersion)}>
          Approve {id}
        </Button>
      )}
      {status === 'approved' && (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(makeScoringVersionLive)}>
          Make {id} live
        </Button>
      )}
      {msg && (
        <span role="status" className="text-small text-muted">
          {msg}
        </span>
      )}
    </span>
  );
}

export function RegenerateReport() {
  const id = useId();
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await regenerateReport({ sessionId: value.trim() });
          setMsg(r.ok ? 'Both reports rebuilt.' : `Not done: ${r.reason}`);
        });
      }}
    >
      <label htmlFor={id} className="flex flex-col gap-1 text-label font-semibold">
        Connection (session) ID
        <input id={id} value={value} onChange={(e) => setValue(e.target.value)} className="min-h-11 w-[340px] max-w-full rounded-control border border-ctl bg-surface px-3 font-mono text-small" />
      </label>
      <Button type="submit" size="sm" variant="secondary" disabled={pending || value.trim().length < 36}>
        Regenerate reports
      </Button>
      {msg && (
        <span role="status" className="text-small text-muted">
          {msg}
        </span>
      )}
    </form>
  );
}
