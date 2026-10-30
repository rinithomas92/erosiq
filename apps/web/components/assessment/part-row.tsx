'use client';

import { PART_ICONS } from './part-screens';
import { OpenDraftButton } from './open-draft-link';
import type { PartSlug } from '@/lib/assessment/flow';

/** One part of the assessment as a 56px row: icon, name, status line and a single Edit action. */
export function PartRow({ slug, title, href, answers, complete, hasDraft }: { slug: PartSlug; title: string; href: string; answers: number; complete: boolean; hasDraft: boolean }) {
  const Icon = PART_ICONS[slug];
  return (
    <li className="flex min-h-14 items-center gap-3 border-b border-line/50 py-2 last:border-0">
      <Icon aria-hidden className="size-5 shrink-0 text-muted" strokeWidth={1.8} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base">{title}</span>
        <span className="text-[13px] text-muted">
          {complete ? 'Complete' : 'Not finished'} · {answers} {answers === 1 ? 'answer' : 'answers'}
        </span>
      </span>
      <OpenDraftButton href={href} hasDraft={hasDraft} variant="quiet" size="sm">
        Edit<span className="sr-only"> {title}</span>
      </OpenDraftButton>
    </li>
  );
}
