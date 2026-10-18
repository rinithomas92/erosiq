'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { isPartComplete, PARTS, partIndex, type PartSlug } from '@/lib/assessment/flow';
import { cn } from '@/lib/utils';
import { useOptionalEditor } from './editor-provider';
import { SavedIndicator } from './progress';

/** Focused assessment header (wireframes 08–15): logo, autosave state, Save & exit. */
export function AssessmentHeader({ exitLabel = 'Save & exit' }: { exitLabel?: string }) {
  const editor = useOptionalEditor();
  const router = useRouter();
  async function exit() {
    if (editor) await editor.flush();
    router.push('/home');
  }
  return (
    <header className="border-b border-line bg-page">
      <div className="mx-auto flex h-[72px] max-w-app items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/home" aria-label="ErosIQ home" className="rounded-md">
          <Logo height={40} priority />
        </Link>
        <div className="flex items-center gap-5">
          {editor && <SavedIndicator state={editor.status} />}
          <button type="button" onClick={exit} className="min-h-11 rounded-full px-2 font-semibold underline underline-offset-4 hover:bg-tint">
            {exitLabel}
          </button>
        </div>
      </div>
    </header>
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
        <p className="px-3 pb-2 text-small font-bold tracking-[0.08em] text-muted uppercase">Assessment</p>
        <ol className="flex flex-col gap-0.5">
          {PARTS.map((p, i) => {
            const done = editor ? isPartComplete(p.slug, editor.ctx) : false;
            const on = p.slug === current;
            const body = (
              <>
                <span
                  aria-hidden
                  className={cn(
                    'grid size-[26px] shrink-0 place-items-center rounded-full border-[1.5px] border-current text-small font-bold',
                    done && 'border-mark bg-mark text-page',
                  )}
                >
                  {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span>{p.title}</span>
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
