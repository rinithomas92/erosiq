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

import mapEn from '../copy/en/map.json' with { type: 'json' };
const { $comment: _m, ...map } = mapEn;
/** Compatibility Map and connection page copy (Branding wireframes 19–21). */
export const MAP_COPY = map;

/** Told to the answerer before they answer someone's own questions (architecture: "Aggregate only"). */
export const CUSTOM_ANSWERER_DISCLOSURE = '{name} will see only how many of their questions your answers met, never which answers you gave.';
