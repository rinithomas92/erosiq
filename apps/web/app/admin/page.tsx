import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { adminPage } from '@/server/loaders/admin';
import { RegenerateReport, ScoringVersionActions } from '@/components/admin/admin-controls';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 1000) / 10}%` : '—');

// /admin (technical architecture - mvp.md, "Admin area"): funnel metrics from `events`, beta metrics,
// scoring versions and recent audit entries. Roles admin and reviewer only; every read is audit-logged.
// There is deliberately no screen that shows a user's answers. Internal numbers here are operational
// metrics, never a person's result.
export default async function AdminPage() {
  const v = await adminPage();
  if (!v) notFound();
  const { funnel } = v;
  return (
    <>
      <OnboardingHeader right={<span className="text-label text-muted">Admin · {v.role}</span>} />
      <main id="main" className="mx-auto flex max-w-app flex-col gap-8 px-4 py-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-h1 font-normal">Admin</h1>
          <Link href="/admin/safety" className="font-semibold underline">
            Safety review (ErosShield)
          </Link>
        </div>

        <section aria-labelledby="beta" className="flex flex-col gap-3">
          <h2 id="beta" className="font-display text-title font-medium">
            Beta metrics (last 30 days)
          </h2>
          <table className="w-full text-left text-label">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2">Metric</th>
                <th>Rate</th>
                <th>Count</th>
                <th>Simulated reference</th>
              </tr>
            </thead>
            <tbody>
              {funnel.metrics.map((m) => (
                <tr key={m.id} className="border-b border-line">
                  <td className="py-2">{m.label}</td>
                  <td className="tabular">{pct(m.numerator, m.denominator)}</td>
                  <td className="tabular">
                    {m.numerator} of {m.denominator}
                  </td>
                  <td className="tabular">{pct(m.simulated, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="funnel" className="flex flex-col gap-3">
          <h2 id="funnel" className="font-display text-title font-medium">
            Funnel events (last 30 days)
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Object.values(funnel.events).map((e) => (
              <li key={e} className="flex justify-between rounded-control border border-line bg-surface px-4 py-3">
                <span className="font-mono text-small">{e}</span>
                <b className="tabular">{funnel.counts[e] ?? 0}</b>
              </li>
            ))}
          </ul>
          <h3 className="pt-2 font-semibold">Connections by state</h3>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(funnel.states).map(([k, n]) => (
              <li key={k} className="flex justify-between rounded-control border border-line bg-surface px-4 py-3">
                <span className="font-mono text-small">{k}</span>
                <b className="tabular">{n}</b>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="versions" className="flex flex-col gap-3">
          <h2 id="versions" className="font-display text-title font-medium">
            Scoring versions
          </h2>
          <ul className="flex flex-col gap-1 text-label">
            {v.versions.map((s) => (
              <li key={s.id}>
                <b>{s.id}</b> · {s.status} · <span className="font-mono text-small">{s.sha.slice(0, 12)}</span>{' '}
                {v.role === 'admin' && <ScoringVersionActions id={s.id} status={s.status} />}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="quality" className="flex flex-col gap-3">
          <h2 id="quality" className="font-display text-title font-medium">
            Data quality (last {v.quality.days} days)
          </h2>
          <ul className="grid gap-2 text-label sm:grid-cols-2 lg:grid-cols-3">
            <li>Assessments submitted: <b className="tabular">{v.quality.assessments}</b></li>
            <li>Attention checks failed: <b className="tabular">{v.quality.attentionFailurePercent ?? '—'}%</b></li>
            <li>Unsure answers: <b className="tabular">{v.quality.unsurePercent ?? '—'}%</b></li>
            <li>
              Acquiescence p10 / median / p90:{' '}
              <b className="tabular">
                {v.quality.acquiescence.p10 ?? '—'} / {v.quality.acquiescence.median ?? '—'} / {v.quality.acquiescence.p90 ?? '—'}
              </b>
            </li>
            <li>Flagged for acquiescence: <b className="tabular">{v.quality.acquiescence.flaggedPercent ?? '—'}%</b></li>
            <li>Median response time: <b className="tabular">{v.quality.medianResponseMs ? `${Math.round(v.quality.medianResponseMs / 100) / 10}s` : '—'}</b></li>
          </ul>
        </section>

        {v.role === 'admin' && (
          <section aria-labelledby="regen" className="flex flex-col gap-3">
            <h2 id="regen" className="font-display text-title font-medium">
              Regenerate a report
            </h2>
            <p className="text-label text-muted">Rebuilds both people’s reports from the frozen result with the current copy version. Nothing is re-scored.</p>
            <RegenerateReport />
          </section>
        )}

        <section aria-labelledby="audit" className="flex flex-col gap-3">
          <h2 id="audit" className="font-display text-title font-medium">
            Recent audit entries
          </h2>
          <ul className="flex flex-col gap-1 font-mono text-small">
            {v.audit.map((a, i) => (
              <li key={i}>
                {a.at.toISOString()} · {a.action}
                {a.targetType ? ` · ${a.targetType}` : ''}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
