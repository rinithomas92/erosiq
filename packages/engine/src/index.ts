// ErosIQ v4 Compatibility Engine — pure TypeScript, no I/O (architecture: "Compatibility engine").
// Layer rule 1: this package imports nothing but its own relative modules (ESLint-enforced).
//
// TODO(technical architecture - mvp.md §Build plan step 2; ErosIQ_Mathematical_Architecture_v4.md):
// port Layers 1–5 and uncertainty propagation exactly, verified against tools/reference-engine golden
// vectors to 1e-9. Milestone 2. Until then nothing may call analyse().

export const ENGINE_NAME = 'erosiq-engine-v4' as const;

export function analyse(): never {
  throw new Error('Engine not implemented yet (Milestone 2).');
}
