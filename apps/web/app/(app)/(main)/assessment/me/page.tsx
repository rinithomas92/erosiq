import type { Metadata } from 'next';
import Link from 'next/link';
import { Journal } from '@/components/art/line-art';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';
import { StatusChip } from '@/components/ui/status-chip';
import { PartRow } from '@/components/assessment/part-row';
import { isPartComplete, PARTS, partQuestions } from '@/lib/assessment/flow';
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
        <Eyebrow>Reusable for every connection</Eyebrow>
        <h1 className="font-display text-h1 font-normal">My assessment</h1>
        <p className="text-lead text-muted">You haven’t started yet. It takes about [15–20] minutes and saves as you go.</p>
        <Button asChild>
          <Link href="/assessment">Start my assessment</Link>
        </Button>
      </div>
    );
  }

  const next = (s.current?.versionNo ?? 0) + 1;
  const ctx = { answers: s.answers, intention: s.intention, branches: s.branches };
  const parts = PARTS.map((p) => ({
    slug: p.slug,
    title: p.title,
    href: p.slug === 'needs' ? '/assessment/needs/boundaries' : `/assessment/${p.slug}`,
    answers: partQuestions(p.slug, ctx).length,
    complete: isPartComplete(p.slug, ctx),
  }));

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-5">
          <Journal size={96} className="hidden shrink-0 sm:block" />
          <div>
            <Eyebrow>Reusable for every connection</Eyebrow>
            <h1 className="font-display text-h1 font-normal">My assessment</h1>
            <p className="mt-3 text-base text-muted">Only you can see your answers. People you invite see only your shared results.</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <OpenDraftButton href="/assessment" hasDraft={draft} variant="secondary">
            {draft ? 'Continue assessment' : 'Review all answers'}
          </OpenDraftButton>
          {!draft && <p className="text-[13px] text-muted">Saving creates version {next}. Results you already have won’t change.</p>}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-stretch gap-7">
        <section aria-labelledby="parts" className="min-w-0 flex-[999_1_520px] rounded-card border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="parts" className="font-display text-[22px] font-medium">
              {s.current ? `Version ${s.current.versionNo}` : `Version ${s.draft!.versionNo}`}
            </h2>
            <StatusChip tone="accent">{s.current ? 'Current' : 'In progress'}</StatusChip>
          </div>
          {s.current && <p className="mb-2 text-[14px] text-muted">Updated {date(s.current.submittedAt)}</p>}
          <p className="mb-2 text-label text-muted">
            {draft && s.current
              ? `You’re editing version ${next}. Finish it to use it for new connections; version ${s.current.versionNo} stays in use until then.`
              : `Review or change any part. Saving creates version ${next} for future connections.`}
          </p>
          <ul>
            {parts.map((p) => (
              <PartRow key={p.slug} {...p} hasDraft={draft} />
            ))}
          </ul>
        </section>

        <section aria-labelledby="vh" className="flex min-w-0 flex-[1_1_360px] flex-col gap-3 rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 id="vh" className="font-display text-title font-medium">
            Version history
          </h2>
          <ol className="flex flex-col">
            {s.versions.map((v, i) => (
              <li key={v.versionNo} className="relative flex gap-4 pb-5 last:pb-0">
                <span aria-hidden className="relative mt-2 flex w-2 shrink-0 justify-center">
                  <span className="size-2 rounded-full bg-accent" />
                  {i < s.versions.length - 1 && <span className="absolute top-3 -bottom-7 w-px bg-line" />}
                </span>
                <div className="flex flex-col gap-0.5">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    Version {v.versionNo}
                    {v.status === 'IN_PROGRESS' ? <StatusChip>In progress</StatusChip> : v.versionNo === s.current?.versionNo ? <StatusChip tone="accent">Current</StatusChip> : null}
                  </p>
                  <p className="text-[14px] text-muted">{v.status === 'SUBMITTED' ? `Saved ${date(v.submittedAt)} · Not used yet` : 'Not saved yet'}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="text-small text-muted">Results stay tied to the version used when they were made. They never recalculate.</p>
        </section>
      </div>
    </div>
  );
}
