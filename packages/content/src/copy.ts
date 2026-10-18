// Human-written copy (technical architecture - mvp.md, "Reports"): data, keyed by ID and locale.
import constraintsEn from '../copy/en/constraints.json' with { type: 'json' };

export interface CopyBlock {
  where: string;
  title: string;
  text: string;
}

const { $comment: _c, ...constraints } = constraintsEn;
export const CONSTRAINT_COPY: Readonly<Record<string, CopyBlock>> = constraints;

/** Shown next to a hard-conflict-capped pair band (D-040). */
export const PAIR_CAP_COPY_ID = 'PAIR-CAP-01' as const;
