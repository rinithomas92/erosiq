'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { isAnswered, isOptional, part, partQuestions, type PartSlug } from '@/lib/assessment/flow';
import { AssessmentFrame } from './assessment-shell';
import { useEditor } from './editor-provider';
import { ItemInput } from './item-input';
import { QuestionProgress } from './progress';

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
      {optional && <p className="text-small font-bold tracking-[0.08em] text-muted uppercase">Optional</p>}
      <div key={it.id} className="animate-fade-in">
        <ItemInput it={it} answers={answers} onSet={onSet} onContinue={canNext ? next : undefined} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button variant="secondary" onClick={back}>
          Back
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          {optional && !answered && (
            <Button variant="quiet" onClick={next}>
              Skip
            </Button>
          )}
          <Button onClick={next} disabled={!canNext} aria-describedby={canNext ? undefined : `${it.id}-need`}>
            Next
          </Button>
        </div>
      </div>
      {!canNext && (
        <p id={`${it.id}-need`} className="text-small text-muted">
          {it.format === 'MX' ? 'Answer every row to continue.' : 'Choose an answer to continue.'}
        </p>
      )}
    </AssessmentFrame>
  );
}
