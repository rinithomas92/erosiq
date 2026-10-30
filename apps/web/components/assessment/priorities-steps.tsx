'use client';

import Link from 'next/link';
import { CloudCheck, Clock, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { item, rowKeys, type Answers } from '@/lib/assessment/flow';
import { Scales } from '@/components/art/line-art';
import { AssessmentFrame } from './assessment-shell';
import { useEditor } from './editor-provider';
import { MatrixInput } from './item-input';
import { QuestionProgress } from './progress';

// Priorities as its own section (15.1 and 15.2): an intro, three short pages of two areas each, then the check
// page that submits. Same item, scale and weighting as before; only the layout and pacing change. Every answer
// autosaves through the editor, so leaving and coming back resumes at the first page with something unanswered.

const PER_PAGE = 2;
export const PRIORITY_PAGES = Math.ceil(rowKeys(item('15.1')).length / PER_PAGE);
/** Pages: 1..PRIORITY_PAGES for areas, then the check page (counted as the last step). */
const STEPS = PRIORITY_PAGES + 1;
const base = '/assessment/priorities';

/** The page of the section to resume at: the first area page with an unanswered row, else the check page. */
function resumeStep(answers: Answers): number | 'check' {
  const it = item('15.1');
  const rows = it.rows ?? [];
  for (let p = 0; p < PRIORITY_PAGES; p++) {
    if (rows.slice(p * PER_PAGE, (p + 1) * PER_PAGE).some((r) => typeof answers[`15.1.${r.key}`] !== 'string')) return p + 1;
  }
  return 'check';
}

/** "Last step: what matters most to you", with an estimate and where you are if you already started. */
export function PrioritiesIntro() {
  const { answers } = useEditor();
  const it = item('15.1');
  const started = (it.rows ?? []).some((r) => typeof answers[`15.1.${r.key}`] === 'string');
  const step = resumeStep(answers);
  return (
    <AssessmentFrame part="priorities">
      <div className="flex flex-col gap-4">
        <p className="ui-label">Part 8 of 8 · Last step</p>
        <h1 className="font-display text-h1 heading-weight">What matters most to you</h1>
        <p className="max-w-[600px] text-lead text-muted">
          Tell us how much each area should count in your results. Several can be equally important; this isn’t a ranking, and your choices stay private.
        </p>
        <ul className="flex flex-wrap gap-2 text-[14px]">
          {[
            [Clock, 'About 2 min'],
            [Layers, `${PRIORITY_PAGES} short pages`],
            [CloudCheck, 'Saved as you go'],
          ].map(([Icon, text]) => {
            const I = Icon as typeof Clock;
            return (
              <li key={text as string} className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5">
                <I aria-hidden className="size-4" />
                {text as string}
              </li>
            );
          })}
        </ul>
        <Scales title="Two hands placing hearts on a balance" size={240} draw className="self-center pt-4 lg:self-start" />
        <div className="flex flex-wrap gap-3 pt-2">
          <Button asChild variant="secondary" className="btn-back">
            <Link href="/assessment/needs/boundaries">Back</Link>
          </Button>
          <Button asChild>
            <Link href={`${base}/${started ? step : 1}`}>{started ? 'Continue' : 'Start'}</Link>
          </Button>
        </div>
      </div>
    </AssessmentFrame>
  );
}

/** One page of areas (two rows of 15.1) with its own progress. */
export function PrioritiesStep({ n }: { n: number }) {
  const { answers, set } = useEditor();
  const full = item('15.1');
  const rows = (full.rows ?? []).slice((n - 1) * PER_PAGE, n * PER_PAGE);
  const page = { ...full, rows };
  const done = rows.every((r) => typeof answers[`15.1.${r.key}`] === 'string');
  const next = n < PRIORITY_PAGES ? `${base}/${n + 1}` : `${base}/check`;
  return (
    <AssessmentFrame part="priorities">
      <QuestionProgress section="Priorities" current={n} total={STEPS} />
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-h2 heading-weight">How much should each area count?</h1>
        <p className="subline text-label text-muted">Choose one for each row. Several rows can have the same answer.</p>
      </div>
      <section aria-label={full.text} className="rounded-card border border-line bg-surface p-5 sm:p-7">
        <MatrixInput it={page} answers={answers} onSet={(k, v) => set(k, v)} heading={false} />
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button asChild variant="secondary" className="btn-back">
          <Link href={n === 1 ? base : `${base}/${n - 1}`}>Back</Link>
        </Button>
        {done ? (
          <Button asChild>
            <Link href={next}>Next</Link>
          </Button>
        ) : (
          <Button disabled aria-describedby="prio-need">
            Next
          </Button>
        )}
      </div>
      {!done && (
        <p id="prio-need" className="text-small text-muted">
          Answer both rows to continue.
        </p>
      )}
    </AssessmentFrame>
  );
}
