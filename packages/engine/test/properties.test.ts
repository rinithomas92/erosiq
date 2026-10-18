// Property tests (technical architecture - mvp.md, "Verification": fast-check). Each runs over
// randomly generated profile pairs.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { score } from '../src/output';
import { DIMS, type EngineResult, type ParticipantProfile, type ScoringConfig } from '../src/types';
import { makeProfile } from './arbitrary';

const cfg = JSON.parse(readFileSync(path.join(import.meta.dirname, '../../content/scoring/v4.1.0.json'), 'utf8')) as ScoringConfig;
const seeds = fc.tuple(fc.integer({ min: 1, max: 2 ** 31 - 1 }), fc.integer({ min: 1, max: 2 ** 31 - 1 }));
const RUNS = { numRuns: 150 };
const bandIndex = (b: string) => cfg.output.bands.indexOf(b);
const clone = <T,>(x: T): T => structuredClone(x);

function allScores(r: EngineResult): number[] {
  const xs: number[] = [];
  for (const d of [r.directions.AB, r.directions.BA]) {
    for (const f of d.facets) if (f.s !== null) xs.push(f.s);
    for (const k of Object.values(d.dims)) if (k.D !== null) xs.push(k.D);
    if (d.O !== null) xs.push(d.O);
  }
  for (const k of DIMS) if (r.dimensions[k].D !== null) xs.push(r.dimensions[k].D!);
  if (r.pair) xs.push(r.pair.I);
  return xs;
}

describe('engine properties', () => {
  it('every score lies in [0, 1] and every SE is non-negative', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const r = score(makeProfile(sa, cfg), makeProfile(sb, cfg), cfg);
        for (const x of allScores(r)) expect(x >= 0 && x <= 1).toBe(true);
        for (const f of r.directions.AB.facets) expect(f.se).toBeGreaterThanOrEqual(0);
        if (r.pair) expect(r.pair.band.probabilities.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
      }),
      RUNS,
    );
  });

  it('swapping A and B swaps the directional scores and leaves I unchanged', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const a = makeProfile(sa, cfg);
        const b = makeProfile(sb, cfg);
        const r1 = score(a, b, cfg);
        const r2 = score(b, a, cfg);
        expect(r2.directions.AB.O).toBe(r1.directions.BA.O);
        expect(r2.directions.BA.O).toBe(r1.directions.AB.O);
        expect(r2.pair?.I).toBe(r1.pair?.I);
        expect(r2.pair?.band).toEqual(r1.pair?.band);
        expect(r2.pair?.balance).toBe(r1.pair?.balance);
        for (const d of DIMS) expect(r2.dimensions[d]).toEqual(r1.dimensions[d]);
      }),
      RUNS,
    );
  });

  it('an unanswered facet is excluded, never scored as zero, and never raises confidence', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const a = makeProfile(sa, cfg);
        const b = makeProfile(sb, cfg);
        const before = score(a, b, cfg);
        const b2 = clone(b) as ParticipantProfile & { answers: Record<string, unknown> };
        for (const item of ['5.10', '5.11', 'D10']) delete b2.answers[item];
        const after = score(a, b2, cfg);
        const f = after.directions.AB.facets.find((x) => x.facet === 'nonattack')!;
        expect(f.s).toBeNull();
        expect(f.c).toBe(0);
        expect(after.directions.AB.dims.CON.C).toBeLessThanOrEqual(before.directions.AB.dims.CON.C);
        const rank = (g: string | null) => ['Low', 'Medium', 'High'].indexOf(g ?? 'Low');
        expect(rank(after.dimensions.CON.confidence)).toBeLessThanOrEqual(rank(before.dimensions.CON.confidence));
      }),
      RUNS,
    );
  });

  it('a hard conflict never raises a band, and caps the pair at the lowest band', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const a = makeProfile(sa, cfg);
        const b = makeProfile(sb, cfg);
        const before = score(a, b, cfg);
        const a2 = clone(a);
        a2.boundaries.a = { severity: 'NON_NEGOTIABLE', confirmed: true };
        const b2 = clone(b) as ParticipantProfile & { answers: Record<string, unknown> };
        b2.answers['12.1'] = 'regularly';
        const after = score(a2, b2, cfg);
        if (!before.pair || !after.pair) return;
        expect(after.constraintState).toBe('HARD');
        expect(after.pair.capped).toBe(true);
        expect(bandIndex(after.pair.band.upper)).toBeLessThanOrEqual(bandIndex(before.pair.band.upper));
        expect(after.pair.band.upper).toBe(cfg.output.bands[0]);
        // The owning dimension's band is not changed by the cap (Math v4 §4.3).
        expect(after.dimensions.VAL.band?.lower).toBe(score(a2, b, cfg).dimensions.VAL.band?.lower);
      }),
      RUNS,
    );
  });

  it('is pure: frozen inputs, identical output twice, and no raw answers in the result', () => {
    const deepFreeze = <T,>(o: T): T => {
      if (o && typeof o === 'object') {
        for (const v of Object.values(o)) deepFreeze(v);
        Object.freeze(o);
      }
      return o;
    };
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const a = deepFreeze(makeProfile(sa, cfg));
        const b = deepFreeze(makeProfile(sb, cfg));
        const r1 = score(a, b, cfg);
        const r2 = score(a, b, cfg);
        expect(r2).toEqual(r1);
        const json = JSON.stringify(r1);
        expect(json).not.toMatch(/"answers"|"customAnswers"|"priorities"|"boundaries"/);
      }),
      { numRuns: 60 },
    );
  });
});
