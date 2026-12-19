'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Video } from 'lucide-react';
import { INTRO_COPY as I } from '@erosiq/content';
import { answerVideoIntro, requestVideoIntro } from '@/server/actions/shield';
import { Button } from '@/components/ui/button';
import { InsightNote } from '@/components/ui/insight-note';
import { FormProblem } from './ui';

// Layer 5: a privacy-protected video hello before meeting offline. Behind a feature flag (SHIELD_VIDEO_INTRO, off by default).
// This is only the request / accept / decline flow; the call itself goes through the VideoIntroProvider stub, so none starts.
// A refusal is a normal answer and is never counted against the person who gave it.

type Latest = { id: string; status: 'REQUESTED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'COMPLETED'; mine: boolean } | null;

export function VideoIntro({ sessionId, latest, showSafetyReminder }: { sessionId: string; latest: Latest; showSafetyReminder: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function ask() {
    setBusy(true);
    setProblem(null);
    const r = await requestVideoIntro({ sessionId });
    setBusy(false);
    if (r.ok) return router.refresh();
    setProblem(r.reason === 'not-verified' ? 'Both of you need to finish ErosShield first.' : r.reason === 'pending' ? 'There is already an offer waiting.' : 'That didn’t work. Please try again.');
  }

  async function answer(accept: boolean) {
    if (!latest) return;
    setBusy(true);
    const r = await answerVideoIntro({ introId: latest.id, accept });
    setBusy(false);
    if (r.ok) router.refresh();
  }

  return (
    <section aria-labelledby="vi" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
      <h2 id="vi" className="flex items-center gap-2 font-display text-title font-medium">
        <Video aria-hidden className="size-6" /> {I.title}
      </h2>
      <p className="text-muted">{I.lead}</p>
      {latest?.status === 'REQUESTED' && latest.mine && <p role="status">{I.pending}</p>}
      {latest?.status === 'REQUESTED' && !latest.mine && (
        <div className="flex flex-col gap-3">
          <p>{I.incoming}</p>
          <div className="flex flex-wrap gap-3">
            <Button size="sm" onClick={() => void answer(true)} disabled={busy}>
              {I.accept}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void answer(false)} disabled={busy}>
              {I.decline}
            </Button>
          </div>
        </div>
      )}
      {latest?.status === 'ACCEPTED' && <p role="status">{I.accepted}</p>}
      {latest?.status === 'DECLINED' && (
        <p role="status">
          {I.declined} {I.notProof}
        </p>
      )}
      {(!latest || latest.status === 'DECLINED' || latest.status === 'ACCEPTED' || latest.status === 'EXPIRED' || latest.status === 'COMPLETED') && (
        <div>
          <Button size="sm" variant="secondary" onClick={() => void ask()} disabled={busy}>
            {I.request}
          </Button>
        </div>
      )}
      {problem && <FormProblem>{problem}</FormProblem>}
      {showSafetyReminder && (
        <InsightNote>
          <p className="font-semibold">{I.reminderTitle}</p>
          <p>{I.reminderText}</p>
        </InsightNote>
      )}
    </section>
  );
}
