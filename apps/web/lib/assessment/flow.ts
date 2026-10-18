// The questionnaire flow as pure functions: which items each part asks, in what order, which branches are
// shown (D-048) and what must be answered before submit. Used by the server (validation, submit) and the
// client (navigation, progress), so both always agree.
import {
  isBranchShown,
  NEEDS_PAGE_ITEMS,
  PARTS,
  PENDING_ITEMS,
  PRIORITIES_PAGE_ITEMS,
  SESSION_ONLY_ITEMS,
  type Part,
  type PartSlug,
} from '@erosiq/content';
import { ITEMS } from '@erosiq/content/item-bank';
import type { ItemDef } from '@erosiq/content/item-types';

/** An answer as the editor holds it: an option code, a list of codes (multi-select) or free text. */
export type AnswerVal = string | readonly string[] | { text: string };
/** Keyed by item id, or `<item>.<row>` for matrix rows and confirmation parts. */
export type Answers = Readonly<Record<string, AnswerVal>>;

export interface FlowCtx {
  answers: Answers;
  intention: string | null;
  /** Live scoring config's `branches` (passed from the server). */
  branches: Readonly<Record<string, unknown>> | undefined;
}

const ALL = ITEMS as readonly ItemDef[];
export const ITEM_BY_ID: ReadonlyMap<string, ItemDef> = new Map(ALL.map((i) => [i.id, i]));
const PAGE_ITEMS = new Set<string>([...NEEDS_PAGE_ITEMS, ...PRIORITIES_PAGE_ITEMS]);
const EXCLUDED = new Set<string>([...SESSION_ONLY_ITEMS, ...PENDING_ITEMS]);

export function item(id: string): ItemDef {
  const it = ITEM_BY_ID.get(id);
  if (!it) throw new Error(`unknown item ${id}`);
  return it;
}

export function part(slug: string): Part | undefined {
  return PARTS.find((p) => p.slug === slug);
}

export const partIndex = (slug: PartSlug) => PARTS.findIndex((p) => p.slug === slug);

/** Every item answered in the reusable assessment (never Session-stage, 10.4/10.5, or items pending wording). */
export const ASSESSMENT_ITEMS: readonly ItemDef[] = ALL.filter((i) => i.stage !== 'Session' && !EXCLUDED.has(i.id));
export const ASSESSMENT_ITEM_IDS: ReadonlySet<string> = new Set(ASSESSMENT_ITEMS.map((i) => i.id));

/** One-per-screen items of a part, every candidate (shown or not), in order: each section's base items, then its Depth items. */
export function partQuestionItems(slug: PartSlug): readonly ItemDef[] {
  const p = part(slug)!;
  const out: ItemDef[] = [];
  for (const s of p.sections) {
    const inSection = ASSESSMENT_ITEMS.filter((i) => i.section === s && !PAGE_ITEMS.has(i.id));
    out.push(...inSection.filter((i) => i.stage !== 'Depth'), ...inSection.filter((i) => i.stage === 'Depth'));
  }
  return out;
}

/** Answers as plain option codes per item, for branch rules. */
function codes(answers: Answers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(answers)) if (typeof v === 'string') out[k] = v;
  return out;
}

export function isShown(it: ItemDef, ctx: FlowCtx): boolean {
  return isBranchShown(ctx.branches, it.id, codes(ctx.answers), ctx.intention);
}

/** The questions this person sees in a part right now. */
export function partQuestions(slug: PartSlug, ctx: FlowCtx): readonly ItemDef[] {
  return partQuestionItems(slug).filter((i) => isShown(i, ctx));
}

/** Depth items are optional (D-006) and so are items the item bank marks skippable. */
export const isOptional = (it: ItemDef) => it.skippable || it.stage === 'Depth';

export function rowKeys(it: ItemDef): readonly string[] {
  return it.rows?.map((r) => r.key) ?? [];
}

/** Fully answered: every matrix row, a non-empty multi-select or text, or one option. */
export function isAnswered(it: ItemDef, answers: Answers): boolean {
  if (it.format === 'MX') return rowKeys(it).every((r) => typeof answers[`${it.id}.${r}`] === 'string');
  const v = answers[it.id];
  if (it.format === 'MS') return Array.isArray(v) && v.length > 0;
  if (it.format === 'TXT') return typeof v === 'object' && !Array.isArray(v) && (v as { text: string }).text.trim().length > 0;
  return typeof v === 'string';
}

/** Any answer at all (for "answered" counts and resume position). */
export function isTouched(it: ItemDef, answers: Answers): boolean {
  if (it.format === 'MX') return rowKeys(it).some((r) => answers[`${it.id}.${r}`] !== undefined);
  return answers[it.id] !== undefined;
}

export const NON_NEGOTIABLE = 'non-negotiable';

export function hasNonNegotiable(answers: Answers): boolean {
  return rowKeys(item('12.7')).some((r) => answers[`12.7.${r}`] === NON_NEGOTIABLE);
}

export type Missing = { part: PartSlug; itemId: string; reason: 'unanswered' | 'confirm' | 'key-facts' };

/** What still blocks submit, in rail order. Empty = ready to submit. */
export function missingForSubmit(ctx: FlowCtx): Missing[] {
  const out: Missing[] = [];
  for (const p of PARTS) {
    for (const it of partQuestions(p.slug, ctx)) if (!isOptional(it) && !isAnswered(it, ctx.answers)) out.push({ part: p.slug, itemId: it.id, reason: 'unanswered' });
  }
  for (const id of ['14.1', '13.1', '15.1'] as const) {
    const it = item(id);
    if (!isOptional(it) && !isAnswered(it, ctx.answers)) out.push({ part: id === '15.1' ? 'priorities' : 'needs', itemId: id, reason: 'unanswered' });
  }
  const conf = ctx.answers['15.2.non-negotiables'];
  if (hasNonNegotiable(ctx.answers) && typeof conf !== 'string') out.push({ part: 'priorities', itemId: '15.2', reason: 'confirm' });
  if (ctx.answers['15.2.key-facts'] !== 'still-accurate') out.push({ part: 'priorities', itemId: '15.2', reason: 'key-facts' });
  return out;
}

/** Progress across the whole assessment: required items answered / required items shown. */
export function overallProgress(ctx: FlowCtx): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const p of PARTS) {
    for (const it of partQuestions(p.slug, ctx)) {
      total++;
      if (isTouched(it, ctx.answers)) done++;
    }
  }
  for (const id of ['14.1', '12.7', '13.1', '15.1']) {
    total++;
    if (isTouched(item(id), ctx.answers)) done++;
  }
  return { done, total };
}

/**
 * A part is complete when every required question in it is answered (and its page, for needs and
 * priorities). A part whose questions are all optional (Intimacy & Affection) counts once any is answered.
 */
export function isPartComplete(slug: PartSlug, ctx: FlowCtx): boolean {
  const m = missingForSubmit(ctx).filter((x) => x.part === slug);
  if (slug === 'priorities') return m.length === 0;
  const qs = partQuestions(slug, ctx);
  const required = qs.filter((i) => !isOptional(i));
  if (!required.length && !qs.some((i) => isTouched(i, ctx.answers))) return false;
  return m.length === 0 && required.every((i) => isAnswered(i, ctx.answers));
}

/** Where to resume a part: the first required unanswered question (1-based), else the first unseen one. */
export function resumeIndex(slug: PartSlug, ctx: FlowCtx): number {
  const qs = partQuestions(slug, ctx);
  const i = qs.findIndex((q) => !isOptional(q) && !isAnswered(q, ctx.answers));
  if (i >= 0) return i + 1;
  const j = qs.findIndex((q) => !isTouched(q, ctx.answers));
  return j >= 0 ? j + 1 : qs.length;
}

export { DIMENSION_PARTS, KEY_FACT_ITEMS, PARTS } from '@erosiq/content';
export type { Part, PartSlug };
