'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { isPartComplete, PARTS, partIndex, type PartSlug } from '@/lib/assessment/flow';
import { cn } from '@/lib/utils';
import { useOptionalEditor } from './editor-provider';
import { SavedIndicator } from './progress';
import { useQuestionPosition } from './question-progress-store';

/** Assessment bar under the site header (wireframes 08–15; D-092): autosave state and Save & exit. */
export function AssessmentHeader({ exitLabel = 'Save & exit' }: { exitLabel?: string }) {
  const editor = useOptionalEditor();
  const router = useRouter();
  const pos = useQuestionPosition();
  async function exit() {
    if (editor) await editor.flush();
    router.push('/home');
  }
  return (
    <div data-subheader className="sticky top-[calc(var(--header-h)+var(--sat))] z-20 border-b border-line bg-surface">
      <div className="mx-auto flex h-12 max-w-app lg:h-14 items-center justify-between gap-4 px-4 sm:px-8">
        <p className="ui-label hidden lg:block">Your assessment</p>
        {/* Phones: "Question n of N" lives here, with a slim progress line along the bar's bottom edge. */}
        <p className="tabular text-label font-semibold text-fg lg:hidden">{pos ? `Question ${pos.current} of ${pos.total}` : 'Your assessment'}</p>
        <div className="flex items-center gap-5">
          {editor && <SavedIndicator state={editor.status} />}
          <button type="button" onClick={exit} className="min-h-12 rounded-full px-2 font-semibold transition-transform duration-150 ease-out underline underline-offset-4 active:scale-[0.97] hover:bg-tint">
            {exitLabel}
          </button>
        </div>
      </div>
      {pos && (
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden bg-line lg:hidden">
          <div className="h-full origin-left bg-accent transition-transform duration-300 ease-out-soft" style={{ transform: `scaleX(${Math.min(1, pos.current / pos.total)})` }} />
        </div>
      )}
    </div>
  );
}

/** Progress rail (wireframe 09): the 8 parts; done parts show a check. On phones it collapses to one line. */
export function ProgressRail({ current }: { current: PartSlug }) {
  const editor = useOptionalEditor();
  const ci = partIndex(current);
  return (
    <>
      <p className="text-label font-semibold text-muted lg:hidden">
        Part {ci + 1} of {PARTS.length} · <span className="text-fg">{PARTS[ci]!.title}</span>
      </p>
      <nav aria-label="Assessment progress" className="hidden w-[260px] shrink-0 flex-col gap-0.5 lg:flex">
        <p className="ui-label px-3">Assessment</p>
        <p className="px-3 pt-2 text-[14px] text-muted">
          {PARTS.filter((p) => (editor ? isPartComplete(p.slug, editor.ctx) : false)).length} of {PARTS.length} parts done
        </p>
        <div aria-hidden className="mx-3 mt-2 mb-3 h-1 overflow-hidden rounded-sm bg-[color-mix(in_srgb,var(--accent)_15%,transparent)]">
          <div className="h-full rounded-sm bg-accent" style={{ width: `${(PARTS.filter((p) => (editor ? isPartComplete(p.slug, editor.ctx) : false)).length / PARTS.length) * 100}%` }} />
        </div>
        <ol className="flex flex-col gap-0.5">
          {PARTS.map((p, i) => {
            const done = editor ? isPartComplete(p.slug, editor.ctx) : false;
            const on = p.slug === current;
            const body = (
              <>
                <span
                  aria-hidden
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full',
                    done ? 'bg-accent text-on-action' : on ? 'border-2 border-accent' : 'border-[1.5px] border-line',
                  )}
                >
                  {done ? <Check className="size-3.5" strokeWidth={3} /> : on ? <span className="size-2 rounded-full bg-accent" /> : <span className="sr-only">{i + 1}</span>}
                </span>
                <span>{p.title}</span>
                {on && !done && <span className="sr-only">(current)</span>}
                {done && <span className="sr-only">(complete)</span>}
              </>
            );
            const cls = cn('flex items-center gap-2.5 rounded-control px-3 py-2.5 text-label', on ? 'bg-tint font-bold text-fg' : done ? 'text-fg' : 'text-muted');
            return (
              <li key={p.slug}>
                {done || on ? (
                  <Link href={`/assessment/${p.slug}`} aria-current={on ? 'step' : undefined} className={cn(cls, 'hover:bg-tint')}>
                    {body}
                  </Link>
                ) : (
                  <span className={cls}>{body}</span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}

/** Rail + main column layout used by every in-assessment page. */
export function AssessmentFrame({ part, children, wide = false }: { part: PartSlug; children: ReactNode; wide?: boolean }) {
  return (
    <div className="mx-auto flex max-w-app flex-col gap-6 px-4 py-8 sm:px-8 lg:flex-row lg:items-start lg:gap-12 lg:py-12">
      <ProgressRail current={part} />
      <main id="main" className={cn('flex min-w-0 flex-1 flex-col gap-6', wide ? 'max-w-[760px]' : 'max-w-question')}>
        {children}
      </main>
    </div>
  );
}
