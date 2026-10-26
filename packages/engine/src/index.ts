// ErosIQ v4 Compatibility Engine — pure TypeScript, no I/O (technical architecture - mvp.md,
// "Compatibility engine"). Implements ErosIQ_Mathematical_Architecture_v4.md exactly and is verified
// against tools/reference-engine/erosiq_v4_oracle.py to 1e-9 (test/golden).
// Layer rule 1: this package imports nothing but its own relative modules (ESLint-enforced).
import { normalize, type ItemBank, type ParticipantSnapshot } from './normalize';
import { score } from './output';
import type { EngineResult, ScoringConfig } from './types';

export const ENGINE_NAME = 'erosiq-engine-v4' as const;

/** The architecture's contract: two frozen snapshots + versioned config + item bank → EngineResult. */
export function analyse(input: { a: ParticipantSnapshot; b: ParticipantSnapshot; config: ScoringConfig; itemBank: ItemBank }): EngineResult {
  const { a, b, config, itemBank } = input;
  return score(normalize(a, itemBank, config), normalize(b, itemBank, config), config);
}

export { score } from './output';
export { branchShown, hiddenItems } from './branches';
export { normalize, NEVER_SCORED, SAFETY_ITEMS } from './normalize';
export { acquiescence } from './measurement';
export type { ItemBank, ItemBankEntry, ParticipantSnapshot, StoredResponse } from './normalize';
export * from './types';

// Math v5: Layer 6 (ErosIQ Index, attribution) and the per-person disclosure filter.
export const ENGINE_V5_NAME = 'erosiq-engine-v5' as const;
export { analyseV5, scoreV5, type V5Result } from './session';
export * from './layer6';
export * from './disclosure';
export * from './couple';
