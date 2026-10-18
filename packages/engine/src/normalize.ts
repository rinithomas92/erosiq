// Stored answers (option codes from the item bank) → the engine's normalised profile.
// Math v4 "Response normalisation": every structured answer maps to [0,1] before anything else.
import { COMPONENTS, type AnswerValue, type BoundaryRow, type Component, type CustomQuestion, type ParticipantProfile, type ScoringConfig, type Severity, type SpecialCode } from './types';

/** Items that must never reach any score, weight or constraint (Math v4 §4.4, "Never scored"). */
export const NEVER_SCORED = new Set(['5.13', '13.1', '16.1', '15.2', '17.1', '17.2', '17.3', '17.4', '17.5', '17.6', '17.7']);
export const SAFETY_ITEMS = ['5.13', '13.1'] as const;

/** The slice of a generated ItemDef the engine needs (structural, so the engine imports nothing). */
export interface ItemBankEntry {
  id: string;
  format: string;
  ordered: boolean;
  options: readonly { code: string; value: number | null; special: SpecialCode | null }[];
}
export type ItemBank = ReadonlyMap<string, ItemBankEntry>;

export interface StoredResponse {
  itemId: string;
  /** '' for single items; matrix row key otherwise. */
  rowKey: string;
  /** Option code, or a list of codes for multi-select. */
  value: string | readonly string[] | null;
  code: SpecialCode | null;
}

/** A participant's frozen session snapshot as the domain layer assembles it. */
export interface ParticipantSnapshot {
  responses: readonly StoredResponse[];
  customQuestions: readonly CustomQuestion[];
  customAnswers: Readonly<Record<string, number | string>>;
  medianResponseMs: number | null;
  /** The profile's relationship intention at snapshot time (branch rules and row g only). */
  intention?: string | null;
}

const SEVERITY: Record<string, Severity> = {
  'doesnt-matter-to-me': 'DOESNT_MATTER',
  'prefer-this': 'PREFER',
  'very-important': 'VERY_IMPORTANT',
  'non-negotiable': 'NON_NEGOTIABLE',
};

export function normalize(snap: ParticipantSnapshot, bank: ItemBank, cfg: ScoringConfig): ParticipantProfile {
  const reversed = new Set(cfg.orientation.reversed);
  const answers: Record<string, AnswerValue> = {};
  const priorities: Partial<Record<Component, number>> = {};
  const severities: Partial<Record<BoundaryRow, Severity>> = {};
  let firm = false;

  for (const r of snap.responses) {
    if (NEVER_SCORED.has(r.itemId)) {
      if (r.itemId === '15.2' && r.rowKey === 'non-negotiables') firm = r.value === 'treat-as-firm-boundaries';
      continue;
    }
    const item = bank.get(r.itemId);
    if (!item) continue;
    const key = r.rowKey ? `${r.itemId}.${r.rowKey}` : r.itemId;
    let v: AnswerValue;
    if (r.code) {
      v = r.code;
    } else if (Array.isArray(r.value)) {
      v = [...(r.value as readonly string[])];
    } else if (typeof r.value === 'string') {
      const opt = item.options.find((o) => o.code === r.value);
      if (!opt) continue;
      if (opt.special) v = opt.special;
      else if (item.ordered && opt.value !== null) v = reversed.has(r.itemId) ? 1 - opt.value : opt.value;
      else v = opt.code;
    } else {
      continue;
    }
    if (r.itemId === '15.1') {
      if (typeof v === 'number' && (COMPONENTS as readonly string[]).includes(r.rowKey)) priorities[r.rowKey as Component] = v;
      continue;
    }
    if (r.itemId === '12.7') {
      const sev = typeof r.value === 'string' ? SEVERITY[r.value] : undefined;
      if (sev) severities[r.rowKey as BoundaryRow] = sev;
      continue;
    }
    answers[key] = v;
  }

  const boundaries: ParticipantProfile['boundaries'] = {};
  for (const [row, severity] of Object.entries(severities) as [BoundaryRow, Severity][]) {
    // 15.2: unconfirmed non-negotiables are treated as Very important until confirmed (Math v4 §4.1).
    boundaries[row] = { severity, confirmed: severity === 'NON_NEGOTIABLE' && firm };
  }
  return {
    answers,
    priorities,
    boundaries,
    customQuestions: snap.customQuestions,
    customAnswers: snap.customAnswers,
    medianResponseMs: snap.medianResponseMs,
    intention: snap.intention ?? null,
  };
}
