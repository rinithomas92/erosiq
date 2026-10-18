// D-040: when a hard conflict caps the pair band while the owning dimension's band stays higher, the
// result flags it (pair.capNote) so the report can show copy PAIR-CAP-01 next to the pair band.
import { describe, expect, it } from 'vitest';
import { LIVE_SCORING } from '../../content/src/scoring.ts';
import { CONSTRAINT_COPY, PAIR_CAP_COPY_ID } from '../../content/src/copy.ts';
// @ts-expect-error -- plain ESM script without types
import { BANNED } from '../../../tools/copy-lint/check.mjs';
import { score } from '../src/output';
import type { ParticipantProfile, ScoringConfig } from '../src/types';
import { makeProfile } from './arbitrary';

const cfg = LIVE_SCORING as ScoringConfig;
const SOME = cfg.output.bands[0];

/** A firm non-negotiable on smoking (row a → Values & Lifestyle) that the partner fails. */
function withHardConflict(a: ParticipantProfile, b: ParticipantProfile) {
  const a2 = structuredClone(a);
  for (const row of Object.keys(a2.boundaries) as (keyof typeof a2.boundaries)[]) a2.boundaries[row] = { severity: 'DOESNT_MATTER', confirmed: false };
  a2.boundaries.a = { severity: 'NON_NEGOTIABLE', confirmed: true };
  const b2 = structuredClone(b) as ParticipantProfile & { answers: Record<string, unknown> };
  b2.answers['12.1'] = 'regularly';
  return [a2, b2] as const;
}

/** First seed pair whose Values & Lifestyle band (after adding the conflict) satisfies `pred`. */
function findCase(pred: (valUpper: string) => boolean) {
  for (let s = 1; s < 2000; s++) {
    const [a, b] = withHardConflict(makeProfile(s, cfg), makeProfile(s + 7919, cfg));
    const r = score(a, b, cfg);
    const val = r.dimensions.VAL.band;
    if (r.pair && val && pred(val.upper)) return r;
  }
  throw new Error('no seed found');
}

describe('hard-conflict cap explanation (D-040)', () => {
  it('flags the owning dimension when its band is higher than the capped pair band', () => {
    const r = findCase((upper) => upper !== SOME);
    expect(r.pair!.capped).toBe(true);
    expect(r.pair!.band).toMatchObject({ lower: SOME, upper: SOME });
    expect(r.pair!.capNote).toEqual(['VAL']);
    expect(r.dimensions.VAL.band!.upper).not.toBe(SOME); // the dimension band is not changed by the cap
  });

  it('does not flag it when the owning dimension is already at the lowest band', () => {
    const r = findCase((upper) => upper === SOME);
    expect(r.pair!.capped).toBe(true);
    expect(r.pair!.capNote).toEqual([]);
  });

  it('never flags anything without a hard conflict', () => {
    for (let s = 1; s < 40; s++) {
      const a = makeProfile(s, cfg);
      for (const row of Object.keys(a.boundaries) as (keyof typeof a.boundaries)[]) a.boundaries[row] = { severity: 'DOESNT_MATTER', confirmed: false };
      const r = score(a, makeProfile(s + 1, cfg), cfg);
      if (!r.pair) continue;
      expect(r.pair.capped).toBe(false);
      expect(r.pair.capNote).toEqual([]);
      expect(r.pair.uncapped).toEqual({ lower: r.pair.band.lower, upper: r.pair.band.upper });
    }
  });

  it('has human-written copy that names the capped band and passes the banned-phrase lint', () => {
    const copy = CONSTRAINT_COPY[PAIR_CAP_COPY_ID]!;
    expect(copy.text).toContain(SOME);
    for (const line of [copy.title, copy.text]) {
      for (const { re } of BANNED as { re: RegExp }[]) expect(line).not.toMatch(re);
    }
    // Privacy: the copy never says who declared what.
    expect(copy.text).not.toMatch(/\b(you|they|your partner) (marked|declared|said)\b/i);
  });
});
