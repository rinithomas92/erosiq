import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { StatusChip } from '@/components/ui/status-chip';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { OpenDraftButton } from '@/components/assessment/open-draft-link';
import { Journal } from '@/components/art/line-art';
import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/connection/confirm-button';
import { Eyebrow } from '@/components/ui/eyebrow';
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
        <Journal size={120} />
        <Eyebrow className="mb-0">Step 3 of 5 · Only you see this</Eyebrow>
        <h1 className="font-display text-h1 heading-weight">Review and confirm</h1>
        <p className="max-w-[560px] text-[18px] leading-normal text-muted">Check your answers. Confirming locks them for this connection; {name} never sees them.</p>
      </div>

      {hasDraft && (
        <div role="status" className="flex flex-col items-start gap-3 rounded-panel border border-line bg-tint px-5 py-4 text-label">
          <p>You have unfinished changes to your assessment.</p>
          <div className="flex flex-wrap gap-3">
            <ConfirmButton sessionId={id} name={name} label={`Confirm with version ${version ?? 1}`} firstIncomplete={first ? { id: `sec-${first.key}`, title: first.title } : null} />
            <Button asChild variant="secondary">
              <Link href="/assessment">Finish my changes first</Link>
            </Button>
          </div>
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {sections.map((s) => (
          <li key={s.key} id={`sec-${s.key}`} className="scroll-mt-24 rounded-card border border-line bg-surface">
            <details className="group">
              <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3 [&::-webkit-details-marker]:hidden">
                <span className="flex-1 font-semibold">{s.title}</span>
                <span className="text-[14px] text-muted">
                  {s.rows.length} {s.rows.length === 1 ? 'answer' : 'answers'}
                </span>
                <StatusChip tone={incomplete(s) ? 'accent' : 'neutral'}>{incomplete(s) ? 'Some unanswered' : 'Complete'}</StatusChip>
                <ChevronDown aria-hidden className="size-5 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <dl className="divide-y divide-line border-t border-line px-5">
                {s.rows.map((r, i) => (
                  <div key={i} className="flex flex-col gap-0.5 py-2.5">
                    <dt className="text-[14px] text-muted">{r.q}</dt>
                    <dd className="text-[14px] font-semibold">{r.a}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex justify-end border-t border-line px-5 py-2">
                {s.assessment ? (
                  <OpenDraftButton href={s.editHref} hasDraft={hasDraft} variant="quiet" size="sm">
                    Edit<span className="sr-only"> {s.title}</span>
                  </OpenDraftButton>
                ) : (
                  <Link href={s.editHref} className="inline-flex min-h-10 items-center rounded-button px-4 text-[15px] font-semibold underline hover:bg-tint">
                    Edit<span className="sr-only"> {s.title}</span>
                  </Link>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>

      {!hasDraft && <ConfirmButton sessionId={id} name={name} label="Confirm and continue" firstIncomplete={first ? { id: `sec-${first.key}`, title: first.title } : null} />}
    </div>
  );
}
