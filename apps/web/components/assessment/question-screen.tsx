'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { StickyActions } from '@/components/ui/sticky-actions';
import { isAnswered, isOptional, part, partQuestions, type PartSlug } from '@/lib/assessment/flow';
import { AssessmentFrame } from './assessment-shell';
import { useEditor } from './editor-provider';
import { ItemInput } from './item-input';
import { QuestionProgress } from './progress';
import { setQuestionPosition } from './question-progress-store';

/** After a part's last question: its "Section complete" page, or the merged Needs page. */
export const afterLastQuestion = (slug: PartSlug) => (slug === 'needs' ? `/assessment/needs/boundaries` : `/assessment/${slug}/done`);

/**
 * 10–11 · Questions  /assessment/:section/:q (Branding wireframes 10–11): one question per screen,
 * "Question n of N", autosave, Back / Next. Optional questions (Depth or skippable) can be skipped.
 */
export function QuestionScreen({ slug, q }: { slug: PartSlug; q: number }) {
  const { ctx, answers, set } = useEditor();
  const router = useRouter();
  const qs = partQuestions(slug, ctx);
  const total = qs.length;
  const index = Math.min(Math.max(q, 1), Math.max(total, 1));
  const it = qs[index - 1];
  const shownAt = useRef(0);

  useEffect(() => {
    shownAt.current = Date.now();
    if (total && q !== index) router.replace(`/assessment/${slug}/${index}`);
  }, [q, index, total, slug, router]);

  // The slim top bar on phones shows "Question n of N" from here.
  useEffect(() => {
    if (total) setQuestionPosition({ current: index, total });
    return () => setQuestionPosition(null);
  }, [index, total]);

  if (!it) return null;
  const optional = isOptional(it);
  const answered = isAnswered(it, answers);
  const canNext = answered || optional;
  const next = () => router.push(index < total ? `/assessment/${slug}/${index + 1}` : afterLastQuestion(slug));
  const back = () => router.push(index > 1 ? `/assessment/${slug}/${index - 1}` : `/assessment/${slug}`);
  const onSet = (key: string, v: Parameters<typeof set>[1]) => set(key, v, Date.now() - shownAt.current);
  const title = part(slug)!.title;

  return (
    <AssessmentFrame part={slug}>
      <h1 className="sr-only">
        {title}, question {index} of {total}
      </h1>
      <QuestionProgress section={title} current={index} total={total} />
      {optional && <p className="ui-label">Optional</p>}
      <div key={it.id} className="animate-fade-in">
        <ItemInput it={it} answers={answers} onSet={onSet} onContinue={canNext ? next : undefined} />
      </div>
      <StickyActions>
        <div className="flex items-center justify-between gap-3">
          <Button variant="secondary" className="btn-back" onClick={back}>
            Back
          </Button>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-3 md:flex-none">
            {optional && !answered && (
              <button type="button" onClick={next} className="min-h-12 rounded-full px-2 text-[15px] text-muted underline underline-offset-4 hover:text-fg">
                Skip this one
              </button>
            )}
            <Button onClick={next} disabled={!canNext} aria-describedby={canNext ? undefined : `${it.id}-need`} className="flex-1 md:flex-none">
              Next
            </Button>
          </div>
        </div>
      </StickyActions>
      {it.format !== 'MX' && <p className="hidden text-[14px] text-muted md:block">Tip: press 1–5 to answer, Enter for next.</p>}
      {!canNext && (
        <p id={`${it.id}-need`} className="text-small text-muted">
          {it.format === 'MX' ? 'Answer every row to continue.' : 'Choose an answer to continue.'}
        </p>
      )}
    </AssessmentFrame>
  );
}
