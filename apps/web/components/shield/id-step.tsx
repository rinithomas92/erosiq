'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { IdCard } from 'lucide-react';
import { SHIELD_STEPS as T } from '@erosiq/content';
import { askForIdBadge, checkId, giveIdConsent, type CheckIdResult } from '@/server/actions/shield';
import { Button } from '@/components/ui/button';
import { FormProblem, ShieldCard } from './ui';

// Layer 3: optional, or asked for when a rule or a reviewer needs a closer look. The check itself is done by an
// IdVerificationProvider (a mock adapter for now); ErosIQ never receives, stores or logs an image of an ID or a face.

const OUTCOMES = ['VERIFIED', 'UNREADABLE', 'INCONCLUSIVE', 'MISMATCH', 'DOB_MISMATCH', 'UNDER_18'] as const;
type Sim = (typeof OUTCOMES)[number];
const OUTCOME_LABEL: Record<Sim, string> = {
  VERIFIED: 'Verified',
  UNREADABLE: 'ID unreadable',
  INCONCLUSIVE: 'Inconclusive',
  MISMATCH: 'Selfie does not match the ID',
  DOB_MISMATCH: 'Date of birth differs from my profile',
  UNDER_18: 'Confirmed under 18',
};

export function IdStep({ consented, required, devTools }: { consented: boolean; required: boolean; devTools: boolean }) {
  const router = useRouter();
  const [agree, setAgree] = useState(consented);
  const [busy, setBusy] = useState(false);
  const [sim, setSim] = useState<Sim>('VERIFIED');
  const [message, setMessage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  async function run() {
    setBusy(true);
    setProblem(null);
    setMessage(null);
    if (!consented) {
      await giveIdConsent();
      if (!required) await askForIdBadge();
    }
    const r: CheckIdResult = await checkId(devTools ? { simulate: sim } : {});
    setBusy(false);
    if (r.ok) {
      if (r.outcome === 'VERIFIED') {
        setMessage(T.idVerified);
        return router.push('/shield/status');
      }
      setMessage(r.outcome === 'UNREADABLE' ? T.idUnreadable : r.outcome === 'INCONCLUSIVE' ? T.idInconclusive : r.outcome === 'MISMATCH' ? T.idMismatch : T.idDob);
      return router.refresh();
    }
    if (r.reason === 'under_18') return setBlocked(true);
    setProblem(r.reason === 'rate-limited' ? 'That is too many tries for today. Please come back tomorrow, or send an appeal.' : 'That didn’t work. Please try again.');
  }

  if (blocked) {
    return (
      <ShieldCard>
        <h2 className="font-display text-title font-medium">{T.under18Title}</h2>
        <p>{T.under18Text}</p>
      </ShieldCard>
    );
  }

  return (
    <ShieldCard>
      <h2 className="font-display text-title font-medium">{T.idTitle}</h2>
      <p className="text-muted">{T.idLead}</p>
      <ul className="flex list-disc flex-col gap-2 pl-5">
        {T.idConsentPoints.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      <label className="flex min-h-12 items-start gap-3 rounded-panel border border-line px-4 py-3">
        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-(--accent)" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>{T.idConsentCheck}</span>
      </label>
      {devTools && (
        <div className="flex flex-col gap-2 rounded-panel border border-dashed border-line px-4 py-3">
          <label htmlFor="id-sim" className="text-[14px] font-semibold">
            {T.idDevNote}
          </label>
          <select id="id-sim" value={sim} onChange={(e) => setSim(e.target.value as Sim)} className="h-12 rounded-control border border-ctl bg-(--surface) px-3 text-base">
            {OUTCOMES.map((o) => (
              <option key={o} value={o}>
                {OUTCOME_LABEL[o]}
              </option>
            ))}
          </select>
        </div>
      )}
      {message && <p role="status" className="rounded-panel border border-line bg-tint px-4 py-3 font-semibold">{message}</p>}
      {problem && <FormProblem>{problem}</FormProblem>}
      <div>
        <Button onClick={() => void run()} disabled={!agree || busy}>
          <IdCard aria-hidden /> {busy ? 'Checking…' : T.idStart}
        </Button>
      </div>
    </ShieldCard>
  );
}
