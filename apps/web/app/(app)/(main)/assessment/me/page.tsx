import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { OpenDraftButton } from '@/components/assessment/open-draft-link';
import { getEditorState } from '@/server/loaders/assessment';

export const metadata: Metadata = { title: 'My assessment' };

const date = (d: Date | null) => (d ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d) : '—');

// 25 · My assessment  /assessment/me (wireframe 25): own perspective only; versions and where each was used.
// TODO(technical architecture §Build plan step 5; Milestone 5): "Used in" lists the connections each version was frozen into.
export default async function MyAssessmentPage() {
  const s = await getEditorState();
  const draft = Boolean(s.draft);

  if (s.status === 'NOT_STARTED' || (!s.current && !draft)) {
    return (
      <div className="flex max-w-[720px] flex-col items-start gap-4">
        <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Reusable for every connection</p>
        <h1 className="font-display text-h1 font-normal">My assessment</h1>
        <p className="text-lead text-muted">You haven’t started yet. It takes about [15–20] minutes and saves as you go.</p>
        <Button asChild>
          <Link href="/assessment">Start my assessment</Link>
        </Button>
      </div>
    );
  }

  const next = (s.current?.versionNo ?? 0) + 1;
  const parts = [
    { label: 'Six dimension sections', href: '/assessment/intellectual', action: 'Review answers' },
    { label: 'Partner needs & non-negotiables', href: '/assessment/needs/boundaries', action: 'Edit' },
    { label: 'Priorities', href: '/assessment/priorities', action: 'Edit' },
  ];

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Reusable for every connection</p>
          <h1 className="font-display text-h1 font-normal">My assessment</h1>
        </div>
        <OpenDraftButton href="/assessment" hasDraft={draft}>
          {draft ? 'Continue assessment' : 'Update assessment'}
        </OpenDraftButton>
      </div>
      <p className="text-label text-muted">Only you can see your answers. People you invite see only your shared results.</p>

      <div className="flex flex-wrap items-start gap-7">
        <section aria-labelledby="parts" className="min-w-0 flex-[999_1_520px] rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 id="parts" className="mb-1 font-display text-title font-medium">
            {s.current ? `Current version ${s.current.versionNo} · updated ${date(s.current.submittedAt)}` : `Version ${s.draft!.versionNo} · in progress`}
          </h2>
          <p className="mb-2 text-label text-muted">
            {draft && s.current
              ? `You’re editing version ${next}. Finish it to use it for new connections; version ${s.current.versionNo} stays in use until then.`
              : `Review or change any part. Saving creates version ${next} for future connections.`}
          </p>
          <ul>
            {parts.map((p) => (
              <li key={p.label} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 last:border-0">
                <span>{p.label}</span>
                <OpenDraftButton href={p.href} hasDraft={draft} variant="quiet" size="sm">
                  {p.action}
                  <span className="sr-only">: {p.label}</span>
                </OpenDraftButton>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="vh" className="flex min-w-0 flex-[1_1_360px] flex-col gap-3 rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 id="vh" className="font-display text-title font-medium">
            Version history
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-label">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Version
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Saved
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Used in
                  </th>
                </tr>
              </thead>
              <tbody>
                {s.versions.map((v) => (
                  <tr key={v.versionNo} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-4">
                      <b>v{v.versionNo}</b>
                      {v.status === 'IN_PROGRESS' ? ' · in progress' : v.versionNo === s.current?.versionNo ? ' · current' : ''}
                    </td>
                    <td className="py-2.5 pr-4 tabular">{v.status === 'SUBMITTED' ? date(v.submittedAt) : '—'}</td>
                    <td className="py-2.5 text-muted">Not used in a connection yet</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-small text-muted">Results stay tied to the version used when they were made. They never recalculate.</p>
        </section>
      </div>
    </div>
  );
}
