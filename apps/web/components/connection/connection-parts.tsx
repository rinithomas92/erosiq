'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, useTransition } from 'react';
import { Check } from 'lucide-react';
import { CUSTOM_ANSWERER_DISCLOSURE, MAP_COPY } from '@erosiq/content';
import { AnswerList, AnswerOption } from '@/components/assessment/answer-option';
import { Segmented } from '@/components/assessment/segmented';
import { Button } from '@/components/ui/button';
import { visibleInterval } from '@/lib/visible-interval';
import { cn } from '@/lib/utils';
import { answerRequest, cancelConnection, getInviteLink, retryAnalysis, saveSessionAnswers } from '@/server/actions/sessions';
import type { ConnectionDetail } from '@/server/loaders/connections';
import { MomentPage, PairBanner, ThemeMoment } from '@/components/theme/theme-slots';
import { InviteDialog } from './invite-dialog';

const card = 'flex flex-col gap-3 rounded-card border border-line bg-surface p-6 sm:p-7';

/** Steps of a connection (wireframe 19): what happened and what's next, never how far the partner is. */
export function Timeline({ steps }: { steps: { label: string; note: string; state: 'done' | 'now' | 'next' }[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((s) => (
        <li key={s.label} className="flex items-start gap-4 py-3">
          <span
            aria-hidden
            className={cn(
              'grid size-[30px] shrink-0 place-items-center rounded-full border-2 border-ctl text-muted',
              s.state === 'done' && 'border-action bg-action text-on-action',
              s.state === 'now' && 'border-[3px] border-action text-fg',
            )}
          >
            {s.state === 'done' && <Check className="size-4" strokeWidth={3} />}
          </span>
          <div>
            <b>{s.label}</b>
            <span className="sr-only"> ({s.state === 'done' ? 'done' : s.state === 'now' ? 'current step' : 'later'})</span>
            <br />
            <span className="text-label text-muted">{s.note}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function CancelConnection({ sessionId, label = 'Cancel this connection' }: { sessionId: string; label?: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  if (!confirm)
    return (
      <Button variant="quiet" size="sm" className="self-start" onClick={() => setConfirm(true)}>
        {label}
      </Button>
    );
  return (
    <div className="flex flex-col gap-2 rounded-panel bg-tint p-4">
      <p className="text-label">This ends the connection for both of you. Nothing either of you answered is shared.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await cancelConnection({ sessionId });
              router.refresh();
            })
          }
        >
          Yes, cancel it
        </Button>
        <Button variant="quiet" size="sm" onClick={() => setConfirm(false)}>
          Keep it
        </Button>
      </div>
    </div>
  );
}

/** The inviter's link again ("Copy link again", wireframe 19). The token is fetched only on request. */
export function InviteLinkCard({ sessionId }: { sessionId: string }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    void getInviteLink({ sessionId }).then((r) => setUrl(r.ok ? r.url : null));
  }, [sessionId]);
  return (
    <div className={card}>
      <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Invitation link</p>
      {url === undefined ? (
        <p className="text-label text-muted">Loading…</p>
      ) : url ? (
        <>
          <p className="truncate font-mono text-label" title={url}>
            {url}
          </p>
          <InviteDialog inviteUrl={url} trigger={<Button variant="secondary">Share link again</Button>} />
        </>
      ) : (
        <p className="text-label text-muted">This link can’t be used any more. Cancel this connection and send a fresh invitation from Invite someone.</p>
      )}
    </div>
  );
}

export function RequestCard({ sessionId, name }: { sessionId: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (accept: boolean) =>
    start(async () => {
      await answerRequest({ sessionId, accept });
      router.refresh();
    });
  return (
    <section className={card} aria-labelledby="req">
      <h2 id="req" className="font-display text-h2 font-normal">
        {name} wants to compare compatibility with you
      </h2>
      <p className="text-muted">
        You each answer privately; then you both see the same Compatibility Map. {name} never sees your answers. If you decline, {name} sees only that it was
        declined.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => go(true)} disabled={pending}>
          Accept
        </Button>
        <Button variant="secondary" onClick={() => go(false)} disabled={pending}>
          Decline
        </Button>
      </div>
    </section>
  );
}

/** Analyzing (wireframe 20): real steps only. The gate usually finishes inside the request, so this refreshes itself. */
export function Analyzing({ name, failed, sessionId }: { name: string; failed: boolean; sessionId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => {
    if (failed) return;
    return visibleInterval(() => router.refresh(), 3000);
  }, [failed, router]);
  const a = MAP_COPY.analyzing;
  return (
    <section aria-live="polite" className="flex max-w-[640px] flex-col gap-5">
      <MomentPage />
      <PairBanner />
      {!failed && <ThemeMoment name="calculating" className="self-start" />}
      <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">You &amp; {name}</p>
      <h1 className="font-display text-h1 font-normal">{a.title}</h1>
      {failed ? (
        <>
          <p className="text-lead text-muted">{a.failed}</p>
          <Button
            className="self-start"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await retryAnalysis({ sessionId });
                router.refresh();
              })
            }
          >
            Try again now
          </Button>
        </>
      ) : (
        <>
          <p className="text-lead text-muted">{a.text}</p>
          <ul>
            {a.steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 py-2">
                <span aria-hidden className={cn('grid size-[26px] place-items-center rounded-full border-2 border-ctl', i < 2 && 'border-action bg-action text-on-action')}>
                  {i < 2 && <Check className="size-3.5" strokeWidth={3} />}
                </span>
                {i === 2 ? <b>{s}</b> : s}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

type Q = NonNullable<ConnectionDetail['part']>['questions'][number];

function QuestionField({ q, value, text, onValue, onText }: { q: Q; value: string | null; text: string; onValue: (v: string) => void; onText: (t: string) => void }) {
  const id = useId();
  if (q.format === 'free_text')
    return (
      <label className="flex flex-col gap-2 font-semibold">
        {q.text}
        <textarea value={text} maxLength={1000} rows={3} onChange={(e) => onText(e.target.value)} className="rounded-control border border-ctl bg-surface px-4 py-3 font-normal text-fg" />
        <span className="text-small font-normal text-muted">Optional. Never scored.</span>
      </label>
    );
  if (q.kind === 'custom_question' && q.format === 'scale')
    return (
      <div className="flex flex-col gap-2">
        <p className="font-semibold">{q.text}</p>
        <div className="flex justify-between text-small text-muted">
          <span>1 · {q.scale?.low}</span>
          <span>5 · {q.scale?.high}</span>
        </div>
        <Segmented label={q.text} options={q.options} value={value ?? undefined} onChange={onValue} />
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      <p id={`${id}-q`} className="font-semibold">
        {q.text}
        {!q.required && <span className="font-normal text-muted"> (optional)</span>}
      </p>
      <AnswerList labelledBy={`${id}-q`} value={value ?? undefined} onValueChange={onValue}>
        {q.options.map((o) => (
          <AnswerOption key={o.code} value={o.code}>
            {o.label}
          </AnswerOption>
        ))}
      </AnswerList>
    </div>
  );
}

/** The caller's part for one connection: their assessment, section 17 (private), and the other person's questions. */
export function YourPart({ detail, name }: { detail: ConnectionDetail; name: string }) {
  const router = useRouter();
  const part = detail.part!;
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(part.questions.filter((q) => q.answer).map((q) => [`${q.kind}:${q.ref}`, q.answer!])));
  const [texts, setTexts] = useState<Record<string, string>>(() => Object.fromEntries(part.questions.filter((q) => q.answerText).map((q) => [`${q.kind}:${q.ref}`, q.answerText!])));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const own = part.questions.filter((q) => q.kind !== 'custom_question');
  const theirs = part.questions.filter((q) => q.kind === 'custom_question');
  const missing = part.questions.filter((q) => q.required && !values[`${q.kind}:${q.ref}`]).length;
  const savedAll = part.questions.every((q) => !q.required || q.answer);

  function save() {
    setMsg(null);
    const answers = part.questions
      .map((q) => {
        const k = `${q.kind}:${q.ref}`;
        return { ref: q.ref, kind: q.kind, value: values[k] ?? null, text: texts[k] ?? null };
      })
      .filter((a) => a.value !== null || a.text);
    if (!answers.length) return;
    start(async () => {
      const r = await saveSessionAnswers({ sessionId: detail.id, answers });
      if (!r.ok) setMsg(r.reason === 'closed' ? 'This connection can’t take answers any more.' : 'That didn’t save. Try again.');
      else setMsg(r.resultsReady ? null : 'Saved.');
      router.refresh();
    });
  }

  const field = (q: Q) => {
    const k = `${q.kind}:${q.ref}`;
    return (
      <QuestionField
        key={k}
        q={q}
        value={values[k] ?? null}
        text={texts[k] ?? ''}
        onValue={(v) => setValues((s) => ({ ...s, [k]: v }))}
        onText={(t) => setTexts((s) => ({ ...s, [k]: t }))}
      />
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <section className={card} aria-labelledby="mine">
        <h2 id="mine" className="font-display text-title font-medium">
          Your assessment
        </h2>
        {part.assessment === 'submitted' ? (
          <>
            <p>
              Version {part.assessmentVersion} will be used for this connection. Your answers and priorities are frozen into it when you’ve both finished, so later
              changes won’t alter this result.
            </p>
            <Link href="/assessment/me" className="self-start font-semibold underline">
              Review or update first
            </Link>
          </>
        ) : (
          <>
            <p>{part.assessment === 'in-progress' ? 'Finish your assessment so your map can be made.' : 'Your map needs your assessment. It takes about [15–20] minutes and saves as you go.'}</p>
            <Button asChild className="self-start">
              <Link href="/assessment">{part.assessment === 'in-progress' ? 'Continue my assessment' : 'Start my assessment'}</Link>
            </Button>
          </>
        )}
      </section>

      <section className={card} aria-labelledby="ctx">
        <h2 id="ctx" className="font-display text-title font-medium">
          About this connection
        </h2>
        <p className="text-label text-muted">Only you see these answers. They’re never shown to {name} and never scored.</p>
        <div className="flex flex-col gap-6">{own.map(field)}</div>
      </section>

      {theirs.length > 0 && (
        <section className={card} aria-labelledby="theirs">
          <h2 id="theirs" className="font-display text-title font-medium">
            {name}’s questions for you
          </h2>
          <p className="text-label text-muted">{CUSTOM_ANSWERER_DISCLOSURE.replace('{name}', name)}</p>
          <div className="flex flex-col gap-6">{theirs.map(field)}</div>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button variant={part.assessment === 'submitted' ? 'primary' : 'secondary'} onClick={save} disabled={pending}>
          {pending ? 'Saving…' : 'Save my answers'}
        </Button>
        <span role="status" className="text-label text-muted">
          {msg ?? (missing ? `${missing} still to answer` : savedAll ? 'All answered' : '')}
        </span>
      </div>
    </div>
  );
}
