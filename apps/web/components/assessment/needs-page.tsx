'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { StickyActions } from '@/components/ui/sticky-actions';
import { item, partQuestions } from '@/lib/assessment/flow';
import { AssessmentFrame } from './assessment-shell';
import { useEditor } from './editor-provider';
import { MatrixInput } from './item-input';
import { MultiSelect } from './multi-select';
import { BoundaryLevels } from './rated-row';
import { CustomQuestionsCard } from './custom-questions';

function Card({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5 sm:p-7">
      <h2 id={id} className="font-display text-title font-medium">
        {title}
      </h2>
      {intro && <div className="text-label text-muted">{intro}</div>}
      {children}
    </section>
  );
}

/**
 * 14 · Needs & non-negotiables (wireframe 14, merged into one page; D-005): 14.1 qualities, 12.7
 * boundaries, 13.1 and 16.1, then the person's own questions for the people they invite.
 */
export function NeedsPage({ customQuestions }: { customQuestions: Parameters<typeof CustomQuestionsCard>[0]['initial'] }) {
  const { answers, set, ctx } = useEditor();
  const q141 = item('14.1');
  const q127 = item('12.7');
  const q131 = item('13.1');
  const q161 = item('16.1');
  const lastQ = partQuestions('needs', ctx).length;
  const sevOpts = q127.options.map((o) => ({ code: o.code, label: o.label ?? o.code }));
  const text = answers['16.1'];
  const v131 = answers['13.1'];

  return (
    <AssessmentFrame part="needs" wide>
      <div className="flex flex-col gap-2">
        <p className="hidden text-small font-bold ui-label lg:block">Part 7 of 8</p>
        <h1 className="font-display text-h1 font-normal">What you want — and what you won’t accept</h1>
        <p className="text-muted">
          Wants shape your results. Non-negotiables are checked separately and are never averaged away by high scores elsewhere. Only you see these answers; the
          other person only ever sees that a consideration exists.
        </p>
      </div>

      <Card id="qualities" title="Qualities you value in a partner" intro={q141.text}>
        <MatrixInput it={q141} answers={answers} onSet={(k, v) => set(k, v)} heading={false} />
      </Card>

      <Card id="boundaries" title="Boundaries & non-negotiables" intro={<>{q127.text} Only “Non-negotiable” is treated as a hard boundary.</>}>
        <div>
          {q127.rows?.map((r) => {
            const key = `12.7.${r.key}`;
            const v = answers[key];
            return <BoundaryLevels key={key} rowLabel={r.label} options={sevOpts} value={typeof v === 'string' ? v : undefined} onChange={(c) => set(key, c)} />;
          })}
        </div>
      </Card>

      <Card id="unacceptable" title="What you would not accept" intro="Optional. Never scored and never shown to the other person.">
        <MultiSelect
          question={q131.text}
          hint="Select all that apply."
          options={q131.options.map((o) => ({ code: o.code, label: o.label ?? o.code, exclusive: o.exclusive }))}
          value={Array.isArray(v131) ? (v131 as readonly string[]) : []}
          onChange={(next) => set('13.1', next.length ? next : null)}
          columns
        />
      </Card>

      <Card id="own" title="Anything we didn’t ask about? (optional)">
        <label className="flex flex-col gap-2 font-semibold">
          {q161.text}
          <textarea
            value={typeof text === 'object' && !Array.isArray(text) ? (text as { text: string }).text : ''}
            onChange={(e) => set('16.1', e.target.value ? { text: e.target.value } : null)}
            maxLength={2000}
            rows={4}
            className="min-h-24 rounded-control border border-ctl bg-surface px-4 py-3 font-normal text-fg"
            aria-describedby="own-hint"
          />
          <span id="own-hint" className="text-small font-normal text-muted">
            Private. Never scored, and never shown or quoted to the other person.
          </span>
        </label>
      </Card>

      <CustomQuestionsCard initial={customQuestions} />

      <StickyActions>
        <div className="flex items-center justify-between gap-3">
          <Button asChild variant="secondary">
            <Link href={lastQ ? `/assessment/needs/${lastQ}` : '/assessment/needs'}>Back</Link>
          </Button>
          <Button asChild className="flex-1 md:flex-none">
            <Link href="/assessment/priorities">Save and continue</Link>
          </Button>
        </div>
      </StickyActions>
    </AssessmentFrame>
  );
}
