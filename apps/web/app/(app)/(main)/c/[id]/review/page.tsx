import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { OpenDraftButton } from '@/components/assessment/open-draft-link';
import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/connection/confirm-button';
import { CoupleSofa } from '@/components/theme/couple-art';
import { getConnection } from '@/server/loaders/connections';
import { reviewSections } from '@/server/loaders/review';

export const metadata: Metadata = { title: 'Review and confirm' };
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

// Review and confirm: a summary of your own answers by section, with Edit on each. Confirming freezes the version
// you confirmed for this connection; later edits to your assessment never change it. Only you see this page.
export default async function ReviewPage({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const c = await getConnection(id);
  if (!c) notFound();
  if (c.status !== 'review') redirect(`/c/${id}`);
  const name = c.name ?? 'your partner';
  const { sections, hasDraft, version } = await reviewSections(c);
  const incomplete = (s: (typeof sections)[number]) => s.rows.some((r) => /not answered/i.test(r.a));
  const first = sections.find(incomplete);

  return (
    <div className="flex max-w-[760px] flex-col gap-6">
      <BackLink href={`/c/${id}`} className="mb-0">{`Back to You & ${name}`}</BackLink>
      <div className="flex flex-col gap-3">
        <CoupleSofa className="max-w-[180px]" />
        <p className="text-small font-bold ui-label">Step 3 of 5 · Only you see this</p>
        <h1 className="font-display text-h1 heading-weight">Review and confirm</h1>
        <p className="text-lead text-muted">
          Look over your answers. Use Edit on any section to change it. When you’re happy, confirm: version {version ?? '—'} of your assessment is then frozen for this
          connection, and later changes to your profile or assessment won’t affect it. {name} never sees these answers.
        </p>
      </div>

      {hasDraft && (
        <div role="status" className="flex flex-col items-start gap-3 rounded-panel border border-line bg-tint px-5 py-4 text-label">
          <p>You have unfinished changes to your assessment.</p>
          <div className="flex flex-wrap gap-3">
            <ConfirmButton sessionId={id} label={`Confirm with version ${version ?? 1}`} firstIncomplete={first ? { id: `sec-${first.key}`, title: first.title } : null} />
            <Button asChild variant="secondary">
              <Link href="/assessment">Finish my changes first</Link>
            </Button>
          </div>
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {sections.map((s) => (
          <li key={s.key} id={`sec-${s.key}`} className="scroll-mt-24 rounded-card border border-line bg-surface">
            <details>
              <summary className="flex min-h-14 cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span className="font-semibold">
                  {s.title} <span className="text-label font-normal text-muted">· {s.rows.length} {s.rows.length === 1 ? 'answer' : 'answers'}</span>
                </span>
                {incomplete(s) && <span className="rounded-full border border-line bg-tint px-2.5 py-0.5 text-small font-semibold">Some unanswered</span>}
              </summary>
              <dl className="divide-y divide-line border-t border-line px-5">
                {s.rows.map((r, i) => (
                  <div key={i} className="flex flex-col gap-1 py-3">
                    <dt className="text-label text-muted">{r.q}</dt>
                    <dd className="font-semibold">{r.a}</dd>
                  </div>
                ))}
              </dl>
            </details>
            <div className="flex justify-end border-t border-line px-5 py-2">
              {s.assessment ? (
                <OpenDraftButton href={s.editHref} hasDraft={hasDraft} variant="quiet" size="sm">
                  Edit<span className="sr-only"> {s.title}</span>
                </OpenDraftButton>
              ) : (
                <Link href={s.editHref} className="inline-flex min-h-11 items-center rounded-button px-4 text-label font-semibold underline hover:bg-tint">
                  Edit<span className="sr-only"> {s.title}</span>
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>

      {!hasDraft && <ConfirmButton sessionId={id} label="Confirm and continue" firstIncomplete={first ? { id: `sec-${first.key}`, title: first.title } : null} />}
    </div>
  );
}
