'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { StickyActions } from '@/components/ui/sticky-actions';
import { submitAssessment } from '@/server/actions/assessment';
import { hasNonNegotiable, item, KEY_FACT_ITEMS, NON_NEGOTIABLE, PARTS, partQuestions, type FlowCtx, type Missing, type PartSlug } from '@/lib/assessment/flow';
import { AssessmentFrame } from './assessment-shell';
import { useEditor } from './editor-provider';
import { PRIORITY_PAGES } from './priorities-steps';
import { QuestionProgress } from './progress';
import { Segmented } from './segmented';

/** Where a question lives in the flow, for "Change" and "Still to answer" links. */
function questionHref(itemId: string, ctx: FlowCtx): string {
  if (['14.1', '12.7', '13.1', '16.1'].includes(itemId)) return '/assessment/needs/boundaries';
  for (const p of PARTS) {
    const i = partQuestions(p.slug as PartSlug, ctx).findIndex((q) => q.id === itemId);
    if (i >= 0) return `/assessment/${p.slug}/${i + 1}`;
  }
  return '/assessment/priorities';
}

function answerLabel(itemId: string, ctx: FlowCtx): string {
  const v = ctx.answers[itemId];
  if (typeof v !== 'string') return 'Not answered';
  return item(itemId).options.find((o) => o.code === v)?.label ?? v;
}

/**
 * The last page of the Priorities section (15.2): confirm non-negotiables and key facts, then submit. The area
 * ratings (15.1) are on the pages before it (priorities-steps.tsx).
 */
export function PrioritiesPage() {
  const { answers, set, ctx, flush } = useEditor();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<Missing[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q152 = item('15.2');
  const q127 = item('12.7');
  const nnPart = q152.parts!.find((p) => p.key === 'non-negotiables')!;
  const kfPart = q152.parts!.find((p) => p.key === 'key-facts')!;
  const nn = q127.rows!.filter((r) => answers[`12.7.${r.key}`] === NON_NEGOTIABLE);
  const kf = answers['15.2.key-facts'];
  const conf = answers['15.2.non-negotiables'];

  async function finish() {
    setBusy(true);
    setError(null);
    const saved = await flush();
    if (!saved) {
      setBusy(false);
      setError('Your latest answers haven’t saved yet. Check your connection and try again.');
      return;
    }
    const r = await submitAssessment();
    if (r.ok) {
      router.push('/assessment/complete');
      router.refresh();
      return;
    }
    setBusy(false);
    if (r.reason === 'incomplete') setMissing(r.missing);
    else setError('This assessment can’t be submitted right now. Reload the page and try again.');
  }

  return (
    <AssessmentFrame part="priorities" wide>
      <QuestionProgress section="Priorities" current={PRIORITY_PAGES + 1} total={PRIORITY_PAGES + 1} />
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-h1 heading-weight">One last check</h1>
        <p className="text-muted">Confirm these and you’re done. Your choices are private and shape how your results are weighted.</p>
      </div>

      <section aria-labelledby="review" className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5 sm:p-7">
        <h2 id="review" className="font-display text-title font-medium">
          {q152.text}
        </h2>
        {hasNonNegotiable(answers) && (
          <div className="flex flex-col gap-3">
            <h3 className="font-semibold">{nnPart.label}</h3>
            <ul className="flex list-disc flex-col gap-1 pl-6">
              {nn.map((r) => (
                <li key={r.key}>{r.label}</li>
              ))}
            </ul>
            <p className="text-label text-muted">
              Firm boundaries are checked on their own and can limit your shared result if they aren’t met. If you choose to review them first, they count as very
              important until you confirm them.
            </p>
            <Segmented
              label={nnPart.label}
              options={nnPart.options.map((o) => ({ code: o.code, label: o.label ?? o.code }))}
              value={typeof conf === 'string' ? conf : undefined}
              onChange={(c) => set('15.2.non-negotiables', c)}
            />
          </div>
        )}
        <div className="flex flex-col gap-3">
          <h3 className="font-semibold">{kfPart.label}</h3>
          <dl className="divide-y divide-line">
            {KEY_FACT_ITEMS.map((id) => (
              <div key={id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                <dt className="max-w-[60%] text-label text-muted">{item(id).text}</dt>
                <dd className="flex items-baseline gap-3 font-semibold">
                  {answerLabel(id, ctx)}
                  {kf === 'change' && (
                    <Link href={questionHref(id, ctx)} className="text-label font-semibold underline">
                      Change<span className="sr-only">: {item(id).text}</span>
                    </Link>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <Segmented
            label={kfPart.label}
            options={kfPart.options.map((o) => ({ code: o.code, label: o.label ?? o.code }))}
            value={typeof kf === 'string' ? kf : undefined}
            onChange={(c) => set('15.2.key-facts', c)}
          />
          {kf === 'change' && <p className="text-label text-muted">Update what’s changed, then come back here and choose “Still accurate”.</p>}
        </div>
      </section>

      {missing && missing.length > 0 && (
        <section aria-labelledby="todo" role="alert" className="flex flex-col gap-2 rounded-card border-2 border-err bg-surface p-5">
          <h2 id="todo" className="font-semibold">
            A few things are still needed
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-6">
            {missing.slice(0, 12).map((m, i) => (
              <li key={`${m.itemId}-${m.reason}-${i}`}>
                <Link href={m.reason === 'unanswered' ? questionHref(m.itemId, ctx) : '#review'} className="underline">
                  {m.reason === 'confirm'
                    ? 'Confirm your non-negotiables'
                    : m.reason === 'key-facts'
                      ? 'Confirm your key facts are still accurate'
                      : `${PARTS.find((p) => p.slug === m.part)!.title}: ${item(m.itemId).text}`}
                </Link>
              </li>
            ))}
          </ul>
          {missing.length > 12 && <p className="text-label text-muted">and {missing.length - 12} more.</p>}
        </section>
      )}
      {error && (
        <p role="alert" className="text-label font-semibold text-err">
          {error}
        </p>
      )}

      <StickyActions>
        <div className="flex items-center justify-between gap-3">
          <Button asChild variant="secondary" className="btn-back">
            <Link href={`/assessment/priorities/${PRIORITY_PAGES}`}>Back</Link>
          </Button>
          <Button onClick={finish} disabled={busy} className="flex-1 md:flex-none">
            {busy ? 'Finishing…' : 'Finish assessment'}
          </Button>
        </div>
      </StickyActions>
    </AssessmentFrame>
  );
}
