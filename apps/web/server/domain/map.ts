import 'server-only';
import { bandRangeLabel, DIMENSIONS, NOT_ENOUGH_ANSWERS, type ConfidenceGrade, type DimensionKey, type PairBand } from '@erosiq/content';
import type { EngineResult } from '@erosiq/engine';

// The free Compatibility Map's stored form (results.dimension_bands): bands, confidence and whether a
// consideration exists per dimension. Derived only: no directional score, no owner, no 12.7 row, no
// number (CLAUDE.md "Non-negotiable product rules"; D-049: never which side raised a consideration).

export interface StoredMap {
  pair: { lower: PairBand; upper: PairBand; capped: boolean } | null;
  dimensions: Record<DimensionKey, { band: { lower: PairBand; upper: PairBand } | null; confidence: ConfidenceGrade | null }>;
  /** One entry per area with a consideration; `hard` when any of them is a confirmed non-negotiable conflict. */
  considerations: { dimension: string; hard: boolean }[];
  /** Assessment version number each participant's snapshot froze, keyed by participant id. */
  versions: Record<string, number>;
}

export function mapPayloadFromResult(r: EngineResult, versions: Record<string, number>) {
  const dimensions = Object.fromEntries(
    DIMENSIONS.map((d) => {
      const s = r.dimensions[d.key];
      return [d.key, { band: s.band ? { lower: s.band.lower as PairBand, upper: s.band.upper as PairBand } : null, confidence: s.confidence }];
    }),
  ) as StoredMap['dimensions'];
  const all = [...r.directions.AB.considerations, ...r.directions.BA.considerations];
  const byDim = new Map<string, boolean>();
  for (const c of all) byDim.set(c.dimension, (byDim.get(c.dimension) ?? false) || c.state === 'HARD');
  const order = [...DIMENSIONS.map((d) => d.key as string), 'PN'];
  const considerations = [...byDim.entries()].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([dimension, hard]) => ({ dimension, hard }));
  const pair = r.pair ? { lower: r.pair.band.lower as PairBand, upper: r.pair.band.upper as PairBand, capped: r.pair.capped } : null;
  const stored: StoredMap = { pair, dimensions, considerations, versions };
  return {
    stored,
    pairLabel: pair ? (pair.lower === pair.upper ? pair.lower : bandRangeLabel(pair.lower, pair.upper)) : NOT_ENOUGH_ANSWERS,
    balance: r.pair?.balance ?? null,
  };
}
