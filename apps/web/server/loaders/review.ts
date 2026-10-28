import 'server-only';
import { NEEDS_PAGE_ITEMS, PRIORITIES_PAGE_ITEMS } from '@erosiq/content';
import type { ItemDef } from '@erosiq/content/item-types';
import { item, PARTS, partQuestions, type Answers } from '@/lib/assessment/flow';
import type { ConnectionDetail } from './connections';
import { getEditorState } from './assessment';

// The caller's own answers, grouped by section, for "Review and confirm". Own data only; it is rendered for the
// person who gave the answers and is never part of any payload sent to their partner.

export interface ReviewRow {
  q: string;
  a: string;
}
export interface ReviewSection {
  key: string;
  title: string;
  /** Where "Edit" goes: the section in the reusable assessment, or the connection page for connection-only answers. */
  editHref: string;
  /** True for the reusable assessment (editing starts a new version); false for this connection's own questions. */
  assessment: boolean;
  rows: ReviewRow[];
}

const label = (o: { code: string; label?: string | null | undefined }) => o.label ?? o.code;

function answerText(it: ItemDef, answers: Answers): string {
  if (it.format === 'MX') {
    const rows = (it.rows ?? []).map((r) => {
      const v = answers[`${it.id}.${r.key}`];
      const opt = typeof v === 'string' ? it.options.find((o) => o.code === v) : undefined;
      return `${r.label}: ${opt ? label(opt) : 'not answered'}`;
    });
    return rows.join(' · ');
  }
  const v = answers[it.id];
  if (v === undefined) return 'Not answered';
  if (Array.isArray(v)) return v.map((c: string) => label(it.options.find((o) => o.code === c) ?? { code: c })).join(', ') || 'Not answered';
  if (typeof v === 'string') return label(it.options.find((o) => o.code === v) ?? { code: v });
  return (v as { text: string }).text.trim() || 'Not answered';
}

const extraItems = (slug: string): ItemDef[] =>
  slug === 'needs'
    ? NEEDS_PAGE_ITEMS.map((id) => item(id))
    : slug === 'priorities'
      ? PRIORITIES_PAGE_ITEMS.filter((id) => id === '15.1').map((id) => item(id))
      : [];

/** Sections of the reusable assessment, then the answers that belong to this connection only. */
export async function reviewSections(c: ConnectionDetail): Promise<{ sections: ReviewSection[]; hasDraft: boolean; version: number | null }> {
  const s = await getEditorState();
  const ctx = { answers: s.answers, intention: s.intention, branches: s.branches };
  const sections: ReviewSection[] = PARTS.map((p) => ({
    key: p.slug,
    title: p.title,
    editHref: `/assessment/${p.slug}`,
    assessment: true,
    rows: [...partQuestions(p.slug, ctx), ...extraItems(p.slug)].map((it) => ({ q: it.text, a: answerText(it, s.answers) })),
  }));
  const own = c.part?.questions ?? [];
  const rowOf = (q: (typeof own)[number]): ReviewRow => ({
    q: q.text,
    a: q.answerText ?? (q.answer ? (q.options.find((o) => o.code === q.answer)?.label ?? q.answer) : 'Not answered'),
  });
  const aboutThis = own.filter((q) => q.kind !== 'custom_question');
  const theirs = own.filter((q) => q.kind === 'custom_question');
  if (aboutThis.length) sections.push({ key: 'about', title: 'About this connection', editHref: `/c/${c.id}`, assessment: false, rows: aboutThis.map(rowOf) });
  if (theirs.length) sections.push({ key: 'theirs', title: `${c.name ?? 'Their'} questions for you`, editHref: `/c/${c.id}`, assessment: false, rows: theirs.map(rowOf) });
  return { sections, hasDraft: Boolean(s.draft), version: c.part?.assessmentVersion ?? null };
}
