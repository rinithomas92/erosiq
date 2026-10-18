// D-048: a branched item that is not shown (trigger false) makes its facet ineligible for the pair, so it
// costs no coverage; a branch that was shown but skipped is still missing. D-049: row g is Discuss-only.
import { describe, expect, it } from 'vitest';
import { LIVE_SCORING, SCORING_V4_0_1 } from '../../content/src/scoring.ts';
import { hiddenItems } from '../src/branches';
import { score } from '../src/output';
import type { ParticipantProfile, ScoringConfig } from '../src/types';
import { makeProfile } from './arbitrary';

const cfg = LIVE_SCORING as ScoringConfig;
const old = SCORING_V4_0_1 as ScoringConfig;

type Mutable = ParticipantProfile & { answers: Record<string, unknown> };
const clone = (p: ParticipantProfile) => structuredClone(p) as Mutable;

describe('branch rules (scoring 4.1.0)', () => {
  it('always asks 9.11 and 10.3', () => {
    expect(hiddenItems(cfg, {}, null)).toEqual(new Set(['11.10']));
  });

  it('shows 11.10 only when 9.1 or 9.2 says the person has or may want children', () => {
    expect(hiddenItems(cfg, { '9.1': 'no', '9.2': 'definitely-no' }, null).has('11.10')).toBe(true);
    expect(hiddenItems(cfg, { '9.1': 'PNS', '9.2': 'probably-no' }, null).has('11.10')).toBe(true);
    expect(hiddenItems(cfg, { '9.1': 'yes-not-living-with-me', '9.2': 'definitely-no' }, null).has('11.10')).toBe(false);
    expect(hiddenItems(cfg, { '9.1': 'no', '9.2': 'UNSURE' }, null).has('11.10')).toBe(false);
  });

  it('hides 10.6 only for "No fixed timeline" and "Exploring something new" together', () => {
    expect(hiddenItems(cfg, { '10.3': 'WILD' }, 'exploring').has('10.6')).toBe(true);
    expect(hiddenItems(cfg, { '10.3': 'WILD' }, 'long-term').has('10.6')).toBe(false);
    expect(hiddenItems(cfg, { '10.3': 0.5 }, 'exploring').has('10.6')).toBe(false);
    expect(hiddenItems(cfg, {}, 'exploring').has('10.6')).toBe(false);
  });

  it('4.0.x configs have no branch rules, so stamped results reproduce', () => {
    expect(hiddenItems(old, {}, null).size).toBe(0);
  });
});

describe('not shown vs skipped', () => {
  const base = (s: number) => {
    const a = clone(makeProfile(s, cfg));
    const b = clone(makeProfile(s + 101, cfg));
    for (const p of [a, b]) {
      p.answers['9.1'] = 'no';
      p.intention = 'long-term';
      delete p.answers['11.10'];
    }
    return [a, b] as const;
  };

  it('a branch not shown leaves Spiritual coverage untouched; a skipped one lowers it', () => {
    let checked = 0;
    for (let s = 1; s < 60 && checked < 10; s++) {
      const [a, b] = base(s);
      a.answers['9.2'] = b.answers['9.2'] = 'definitely-no';
      const notShown = score(a, b, cfg);
      a.answers['9.2'] = b.answers['9.2'] = 'probably-yes';
      const skipped = score(a, b, cfg);
      const ab = (r: typeof notShown) => r.directions.AB.facets.filter((f) => f.facet === 'upbringing');
      expect(ab(notShown)).toHaveLength(0); // ineligible: no record at all
      expect(ab(skipped)).toHaveLength(1);
      expect(ab(skipped)[0]!.s).toBeNull(); // eligible but missing
      if (notShown.directions.AB.dims.SPI.D !== null && skipped.directions.AB.dims.SPI.D !== null) {
        expect(notShown.directions.AB.dims.SPI.C).toBeGreaterThan(skipped.directions.AB.dims.SPI.C);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('ignores a stale answer to a branch that is no longer shown', () => {
    const [a, b] = base(3);
    a.answers['9.2'] = b.answers['9.2'] = 'definitely-no';
    const without = score(a, b, cfg);
    a.answers['11.10'] = b.answers['11.10'] = 'without-religion';
    expect(score(a, b, cfg)).toEqual(without);
  });
});

describe('row g (D-049)', () => {
  it('raises Discuss for an intention fit of 0.5 and never a hard conflict', () => {
    const [a, b] = [clone(makeProfile(11, cfg)), clone(makeProfile(12, cfg))];
    for (const p of [a, b]) {
      for (const row of Object.keys(p.boundaries) as (keyof typeof p.boundaries)[]) p.boundaries[row] = { severity: 'DOESNT_MATTER', confirmed: false };
      p.answers['10.3'] = 0.5;
      p.customQuestions = [];
    }
    a.boundaries.g = { severity: 'NON_NEGOTIABLE', confirmed: true };
    const codes = ['long-term', 'exploring', 'together-want-clarity', 'not-sure'];
    for (const x of codes) {
      for (const y of codes) {
        a.intention = x;
        b.intention = y;
        const g = score(a, b, cfg).directions.AB.considerations.filter((c) => c.row === 'g');
        const half = cfg.matrices.intention!.m[codes.indexOf(x)]![codes.indexOf(y)] === 0.5;
        expect(g.map((c) => c.state), `${x} × ${y}`).toEqual(half ? ['DISCUSS'] : []);
      }
    }
  });
});

describe('the questionnaire evaluates branches exactly like the engine', () => {
  it('agrees on every combination of the trigger answers', async () => {
    const { isBranchShown } = await import('../../content/src/branches.ts');
    const { branchShown } = await import('../src/branches');
    const v91 = [undefined, 'no', 'yes-living-with-me', 'yes-not-living-with-me', 'PNS'];
    const v92 = [undefined, 'definitely-yes', 'probably-yes', 'UNSURE', 'probably-no', 'definitely-no'];
    const v103 = [undefined, 0, 0.5, 1, 'WILD'];
    const intents = [null, 'long-term', 'exploring', 'together-want-clarity', 'not-sure'];
    let n = 0;
    for (const a of v91)
      for (const b of v92)
        for (const t of v103)
          for (const i of intents) {
            const ans: Record<string, string | number> = {};
            if (a !== undefined) ans['9.1'] = a;
            if (b !== undefined) ans['9.2'] = b;
            if (t !== undefined) ans['10.3'] = t;
            for (const [item, rule] of Object.entries(cfg.branches ?? {})) {
              if (item.startsWith('$') || typeof rule === 'string') continue;
              expect(isBranchShown(cfg.branches, item, ans, i), `${item} ${JSON.stringify(ans)} ${i}`).toBe(branchShown(rule, ans, i));
              n++;
            }
          }
    expect(n).toBeGreaterThan(1000);
  });
});
