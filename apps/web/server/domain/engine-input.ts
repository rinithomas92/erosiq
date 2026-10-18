import 'server-only';
import { ITEMS } from '@erosiq/content/item-bank';
import type { CustomQuestion, ItemBank, ItemBankEntry, ParticipantSnapshot, StoredResponse } from '@erosiq/engine';
import type { CustomQuestionRow, SessionAnswerRow, SnapshotRow } from '@/server/db/mutations/sessions';

// Frozen snapshots → the engine's ParticipantSnapshot (technical architecture - mvp.md, "Contract": two
// frozen snapshots + versioned config + item bank → EngineResult). Pure mapping, no I/O.

export const ITEM_BANK: ItemBank = new Map(ITEMS.map((i) => [i.id, i as unknown as ItemBankEntry]));

const SEVERITY_CODE = {
  DOESNT_MATTER: 'doesnt-matter-to-me',
  PREFER: 'prefer-this',
  VERY_IMPORTANT: 'very-important',
  NON_NEGOTIABLE: 'non-negotiable',
} as const;

export interface FrozenBoundary {
  rowKey: string;
  severity: keyof typeof SEVERITY_CODE;
  confirmation: 'FIRM' | 'REVIEW_FIRST' | null;
}

/** What a snapshot stores about one of this person's own custom questions (no wording). */
export interface FrozenQuestion {
  id: string;
  format: CustomQuestion['format'];
  importance: number;
  acceptable: unknown;
  isLimit: boolean;
  templateId: string | null;
}

export function freezeQuestion(q: CustomQuestionRow): FrozenQuestion {
  return { id: q.id, format: q.format, importance: q.importance, acceptable: q.acceptable, isLimit: q.isLimit, templateId: q.templateId };
}

function toEngineQuestion(q: FrozenQuestion): CustomQuestion {
  const base = { id: q.id, importance: q.importance, isLimit: q.isLimit, templateId: q.templateId, dimension: null };
  switch (q.format) {
    case 'yes_no':
      return { ...base, format: 'yes_no', acceptable: q.acceptable === 'no' ? 'no' : 'yes' };
    case 'single_choice':
      return { ...base, format: 'single_choice', acceptable: (q.acceptable ?? {}) as Record<string, 'ideal' | 'acceptable' | 'not'> };
    case 'scale':
      return { ...base, format: 'scale', acceptable: q.acceptable as { direction: 'at_least' | 'about' | 'at_most'; level: number } };
    default:
      return { ...base, format: 'free_text' };
  }
}

/** This person's answers to the other person's questions, as the engine expects them. */
export function customAnswerValues(rows: SessionAnswerRow[]): Record<string, number | string> {
  const out: Record<string, number | string> = {};
  for (const r of rows) {
    if (r.kind !== 'custom_question') continue;
    if (r.code === 'UNSURE') out[r.questionRef] = 'UNSURE';
    else if (typeof r.value === 'number' || typeof r.value === 'string') out[r.questionRef] = r.value;
  }
  return out;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export function toParticipantSnapshot(
  snap: SnapshotRow,
  responses: { itemId: string; rowKey: string; value: unknown; code: StoredResponse['code'] }[],
  answersToPartner: SessionAnswerRow[],
): ParticipantSnapshot {
  const stored: StoredResponse[] = responses
    .filter((r) => r.itemId !== '15.2')
    .map((r) => ({ itemId: r.itemId, rowKey: r.rowKey, value: (r.value ?? null) as StoredResponse['value'], code: r.code }));
  for (const [row, code] of Object.entries(snap.priorities as Record<string, string>)) stored.push({ itemId: '15.1', rowKey: row, value: code, code: null });
  const bounds = snap.boundaries as FrozenBoundary[];
  for (const b of bounds) stored.push({ itemId: '12.7', rowKey: b.rowKey, value: SEVERITY_CODE[b.severity], code: null });
  // 15.2: the confirmation stamped on the non-negotiable rows at submit (D-053).
  if (bounds.some((b) => b.severity === 'NON_NEGOTIABLE' && b.confirmation === 'FIRM')) {
    stored.push({ itemId: '15.2', rowKey: 'non-negotiables', value: 'treat-as-firm-boundaries', code: null });
  }
  return {
    responses: stored,
    customQuestions: (snap.customQuestions as FrozenQuestion[]).map(toEngineQuestion),
    customAnswers: customAnswerValues(answersToPartner),
    medianResponseMs: snap.medianResponseMs,
    intention: snap.intention,
  };
}
