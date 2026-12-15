'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CircleCheck, Clock, Info, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StickyActions } from '@/components/ui/sticky-actions';
import { startAssessment } from '@/server/actions/assessment';
import { isPartComplete, PARTS } from '@/lib/assessment/flow';
import { useOptionalEditor } from './editor-provider';

/** 08 · Assessment intro (wireframe 08). "Begin" opens the draft; with a draft it resumes where they left off. */
export function AssessmentIntro({ hasDraft }: { hasDraft: boolean }) {
  const editor = useOptionalEditor();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const resume = editor ? (PARTS.find((p) => !isPartComplete(p.slug, editor.ctx)) ?? PARTS[PARTS.length - 1]!) : PARTS[0]!;

  async function begin() {
    if (hasDraft) return router.push(`/assessment/${resume.slug}`);
    setBusy(true);
    const r = await startAssessment();
    if (!r.ok) return router.push('/sign-in');
    router.push(`/assessment/${PARTS[0]!.slug}`);
    router.refresh();
  }

  return (
    <main id="main" className="mx-auto flex max-w-[1080px] flex-wrap items-start gap-10 px-4 py-10 sm:px-8 sm:py-16">
      <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-5">
        <p className="text-small font-bold ui-label">Your compatibility assessment</p>
        <h1 className="animate-fade-up font-display text-h1 font-normal sm:text-display">Answer as you are, not as you think you should be.</h1>
        <p className="text-lead text-muted">
          There are no right answers. You’ll describe who you are, what you want, and what you won’t accept. It becomes your reusable profile for every connection.
        </p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 font-semibold">
          <li className="flex items-center gap-2">
            <Clock aria-hidden className="size-5" strokeWidth={1.8} />
            About [15–20] min
          </li>
          <li className="flex items-center gap-2">
            <CircleCheck aria-hidden className="size-5" strokeWidth={1.8} />
            Saves after every answer
          </li>
          <li className="flex items-center gap-2">
            <Shield aria-hidden className="size-5" strokeWidth={1.8} />
            Never shown word-for-word
          </li>
        </ul>
        <p className="text-label text-muted">Your answers are private. The people you invite see only your shared results, never what you answered.</p>
        <div className="flex gap-3 rounded-panel border border-line bg-tint px-5 py-4 text-fg">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
          <span>One section is more personal (Intimacy &amp; Affection). We’ll tell you before it starts.</span>
        </div>
        <StickyActions>
          <Button onClick={begin} disabled={busy} className="w-full md:w-auto">
            {hasDraft ? 'Continue where you left off' : busy ? 'Starting…' : 'Begin'}
          </Button>
        </StickyActions>
      </div>
      <section aria-labelledby="parts" className="min-w-0 flex-[1_1_340px] rounded-card border border-line bg-surface p-6 sm:p-8">
        <h2 id="parts" className="mb-2 text-lg font-semibold">
          {PARTS.length} parts
        </h2>
        <ol>
          {PARTS.map((p, i) => (
            <li key={p.slug} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border-[1.5px] border-fg text-small font-bold">
                {i + 1}
              </span>
              {p.title}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
