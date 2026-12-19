import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CASE_SOURCES, RISK_RULE_LABELS } from '@erosiq/content';
import { OnboardingHeader } from '@/components/onboarding/onboarding-header';
import { moderationPage } from '@/server/loaders/shield';

export const metadata: Metadata = { title: 'Safety review', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ all?: string }> };

const when = (d: Date) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);

// /admin/safety: the moderation queue (ErosShield Layer 6). Admin and reviewer roles only; every read is written to the audit log.
// It shows ids and rule reasons, never a name, a phone number, an email, a selfie or an answer. Who reported someone is never shown.
export default async function SafetyQueuePage({ searchParams }: Props) {
  const all = (await searchParams).all === '1';
  const q = await moderationPage(all);
  if (!q) notFound();
  return (
    <>
      <OnboardingHeader right={<Link href="/admin" className="text-label font-semibold underline">Admin home</Link>} />
      <main id="main" className="mx-auto flex max-w-app flex-col gap-6 px-4 py-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-h1 font-normal">Safety review</h1>
          <Link href={all ? '/admin/safety' : '/admin/safety?all=1'} className="text-label font-semibold underline">
            {all ? 'Show open cases only' : 'Show closed cases too'}
          </Link>
        </div>
        {q.rows.length === 0 ? (
          <p className="rounded-card border border-line bg-surface p-6 text-muted">Nothing needs a look right now.</p>
        ) : (
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[720px] text-left text-label">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="p-3">Person</th>
                  <th>From</th>
                  <th>Why</th>
                  <th>Status</th>
                  <th>Opened</th>
                  <th className="pr-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody>
                {q.rows.map((r) => (
                  <tr key={r.id} className="border-b border-line align-top last:border-0">
                    <td className="p-3 font-mono text-[13px]">{r.userId.slice(0, 8)}</td>
                    <td>{CASE_SOURCES[r.source] ?? r.source}</td>
                    <td>
                      <ul className="flex flex-col gap-0.5">
                        {r.reasonCodes.map((c) => (
                          <li key={c}>{RISK_RULE_LABELS[c] ?? c}</li>
                        ))}
                        {r.openReports > 0 && <li className="font-semibold">{r.openReports} open report{r.openReports === 1 ? '' : 's'}</li>}
                        {r.hasOpenAppeal && <li className="font-semibold">Appeal waiting</li>}
                      </ul>
                    </td>
                    <td className="font-semibold">{r.status.replace('_', ' ').toLowerCase()}</td>
                    <td className="tabular">{when(r.openedAt)}</td>
                    <td className="pr-3 text-right">
                      <Link href={`/admin/safety/${r.id}`} className="font-semibold underline">
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
