import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { CASE_SOURCES, RISK_RULE_LABELS } from '@erosiq/content';
import { CaseActions } from '@/components/admin/safety-controls';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { moderationCase } from '@/server/loaders/shield';

export const metadata: Metadata = { title: 'Safety case', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

const when = (d: Date) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
const label = (c: string) => RISK_RULE_LABELS[c] ?? c;

// One case: why the person was flagged (rule reasons with weights), which layers they have, what happened on each attempt,
// reports (category and note, never who reported), any appeal, and every earlier decision. Then the decision form.
export default async function SafetyCasePage({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const c = await moderationCase(id);
  if (!c) notFound();
  const closed = c.status === 'APPROVED' || c.status === 'RESTRICTED';
  return (
    <>
      <OnboardingHeader right={<Link href="/admin/safety" className="text-label font-semibold underline">All cases</Link>} />
      <main id="main" className="mx-auto flex max-w-[960px] flex-col gap-6 px-4 py-10 sm:px-8">
        <div className="flex flex-col gap-2">
          <p className="ui-label">{CASE_SOURCES[c.source] ?? c.source} · opened {when(c.openedAt)}</p>
          <h1 className="font-display text-h1 font-normal">
            Person <span className="font-mono text-[0.7em]">{c.userId.slice(0, 8)}</span>
          </h1>
          <p className="text-muted">
            Level: <b className="text-fg">{c.level?.replace('_', ' ').toLowerCase() ?? 'unknown'}</b> · case: <b className="text-fg">{c.status.replace('_', ' ').toLowerCase()}</b>
          </p>
        </div>

        <section aria-labelledby="why" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          <h2 id="why" className="font-display text-title font-medium">Why this case exists</h2>
          <ul className="list-disc pl-5">
            {c.reasons.map((r) => (
              <li key={r}>{label(r)}</li>
            ))}
          </ul>
          {c.risk.length > 0 && (
            <div className="flex flex-col gap-3">
              <h3 className="font-semibold">Fraud-screening results (rules, not a model)</h3>
              {c.risk.map((r) => (
                <div key={r.at.toISOString()} className="rounded-panel border border-line bg-tint p-3">
                  <p className="text-small text-muted">
                    {when(r.at)} · score <b className="tabular text-fg">{r.score}</b> · {r.flagged ? 'flagged for review' : 'not flagged'}
                  </p>
                  <ul className="list-disc pl-5">
                    {r.reasons.map((x) => (
                      <li key={x.code}>
                        {label(x.code)} <span className="tabular text-muted">(+{x.weight})</span>
                      </li>
                    ))}
                    {r.reasons.length === 0 && <li>No rule fired.</li>}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="layers" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          <h2 id="layers" className="font-display text-title font-medium">Verification on file</h2>
          <p>
            Phone {c.layers.phone ? 'confirmed' : 'not confirmed'} · Email {c.layers.email ? 'confirmed' : 'not confirmed'} · Live selfie {c.layers.live ? 'passed' : 'not passed'} · ID{' '}
            {c.layers.idOutcome ? c.layers.idOutcome.toLowerCase().replace('_', ' ') : 'not done'}
          </p>
          <details>
            <summary className="cursor-pointer font-semibold underline">Recent attempts ({c.attempts.length})</summary>
            <ul className="mt-2 list-disc pl-5 text-small">
              {c.attempts.map((a) => (
                <li key={`${a.layer}-${a.at.toISOString()}`}>
                  {when(a.at)}: {a.layer} {a.outcome}
                  {a.method ? ` (${a.method})` : ''}
                </li>
              ))}
            </ul>
          </details>
        </section>

        {c.reports.length > 0 && (
          <section aria-labelledby="reports" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
            <h2 id="reports" className="font-display text-title font-medium">Reports about this person</h2>
            <p className="text-small text-muted">Who reported is deliberately not shown anywhere.</p>
            <ul className="flex flex-col gap-3">
              {c.reports.map((r) => (
                <li key={r.at.toISOString()} className="rounded-panel border border-line bg-tint p-3">
                  <p className="font-semibold">
                    {label(r.category)} <span className="font-normal text-muted">· {when(r.at)} · {r.status.toLowerCase()}</span>
                  </p>
                  {r.note && <p className="mt-1 whitespace-pre-wrap">{r.note}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {c.appeals.length > 0 && (
          <section aria-labelledby="appeal" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
            <h2 id="appeal" className="font-display text-title font-medium">Appeal from the person</h2>
            {c.appeals.map((a) => (
              <blockquote key={a.at.toISOString()} className="border-l-4 border-line pl-4">
                <p className="whitespace-pre-wrap">{a.message}</p>
                <footer className="text-small text-muted">{when(a.at)}</footer>
              </blockquote>
            ))}
          </section>
        )}

        <section aria-labelledby="decide" className="flex flex-col gap-4 rounded-card border-2 border-fg bg-surface p-6">
          <h2 id="decide" className="font-display text-title font-medium">Your decision</h2>
          <CaseActions caseId={c.id} closed={closed} />
        </section>

        <section aria-labelledby="log" className="flex flex-col gap-3 rounded-card border border-line bg-surface p-6">
          <h2 id="log" className="font-display text-title font-medium">Audit log for this person</h2>
          <ol className="flex flex-col gap-2 text-small">
            {c.audit.map((a) => (
              <li key={a.id} className="border-b border-line pb-2 last:border-0">
                <span className="tabular text-muted">{when(a.at)}</span> · <b>{a.action.replace(/_/g, ' ')}</b> {a.actorIsMe ? '(you)' : ''}
                {a.reason && <span> — {a.reason}</span>}
              </li>
            ))}
          </ol>
        </section>
      </main>
    </>
  );
}
