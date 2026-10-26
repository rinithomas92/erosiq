// Couple report payloads: the Together part is the same for both people, the Just-for-you part has one shape
// for everyone, and neither carries the other person's private inputs (Prompt 1, Phase 1 tests).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { areaOrder, buildCouplePayload, buildPrivatePayload, type Person } from '../src/couple';
import { scoreV5 } from '../src/session';
import type { FacetAttribution, Norms, SessionScores } from '../src/layer6';
import { COMPONENTS, DIMS, type ScoringConfig } from '../src/types';
import { makeProfile } from './arbitrary';

const root = path.join(import.meta.dirname, '../../content');
const cfg = JSON.parse(readFileSync(path.join(root, 'scoring/v4.1.0.json'), 'utf8')) as ScoringConfig;
const norms = JSON.parse(readFileSync(path.join(root, 'norms/norms-sim-v1.json'), 'utf8')) as Norms;
const display = norms.display;
const names = { A: 'Alex', B: 'Jamie' };
const seeds = fc.tuple(fc.integer({ min: 1, max: 2 ** 31 - 1 }), fc.integer({ min: 1, max: 2 ** 31 - 1 }));
const NONE: Record<Person, boolean> = { A: false, B: false };

function scores(sa: number, sb: number): SessionScores | null {
  return scoreV5(makeProfile(sa, cfg), makeProfile(sb, cfg), cfg, norms).scores;
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Every object key in a structure (array elements are folded into one shape per array). */
function shape(x: unknown, out = new Set<string>(), prefix = ''): Set<string> {
  if (Array.isArray(x)) {
    for (const el of x) shape(el, out, `${prefix}[]`);
    return out;
  }
  if (x && typeof x === 'object') {
    for (const [k, v] of Object.entries(x)) {
      out.add(`${prefix}.${k}`);
      shape(v, out, `${prefix}.${k}`);
    }
  }
  return out;
}
const allKeys = (x: unknown) => [...shape(x)].map((p) => p.split('.').pop()!.replace('[]', ''));

// Keys that must never appear anywhere in the Together payload.
const DENY = [
  'weights', 'weight', 'priorityMap', 'priorities', 'quadrant', 'importance', 'partnerNeedsRows', 'rows', 'customMet', 'constraints',
  'severity', 'selectivityPercentile', 'percentile', 'omega', 'points', 'leverage', 'sBar', 'dimBase', 'waterfall', 'facets', 'safety',
  'notices', 'lessDeveloped', 'raw', 'se', 'unclipped', 'rp', 'viewer',
];

describe('Together payload', () => {
  it('is a function of the session only (no viewer) and carries no deny-listed key', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const s = scores(sa, sb);
        if (!s) return;
        const p = buildCouplePayload(s, names, display);
        const keys = new Set(allKeys(p));
        for (const k of DENY) expect(keys.has(k), `key ${k}`).toBe(false);
        expect(JSON.stringify(buildCouplePayload(clone(s), names, display))).toBe(JSON.stringify(p));
      }),
      { numRuns: 60 },
    );
  });

  it('puts the capped marker on both directions, never on one', () => {
    for (let i = 1; i < 60; i++) {
      const s = scores(i, i + 500);
      if (!s?.overall.capped) continue;
      const p = buildCouplePayload(s, names, display);
      expect(p.aToB.capped && p.bToA.capped && p.overall.capped && p.capped).toBe(true);
      return;
    }
  });

  it('orders areas by shared value, ties INT, PSY, AFF, CON, VAL, SPI, missing shared last', () => {
    const s = scores(11, 12)!;
    const t = clone(s);
    for (const d of DIMS) t.dimensions[d].shared = { ...(t.dimensions[d].shared ?? t.dimensions.INT.shared!), unclipped: 50 };
    expect(areaOrder(t)).toEqual(['INT', 'PSY', 'AFF', 'CON', 'VAL', 'SPI']);
    t.dimensions.CON.shared = { ...t.dimensions.CON.shared!, unclipped: 61 };
    t.dimensions.VAL.shared = { ...t.dimensions.VAL.shared!, unclipped: 61 };
    t.dimensions.INT.shared = null;
    expect(areaOrder(t)).toEqual(['CON', 'VAL', 'PSY', 'AFF', 'SPI', 'INT']);
    expect(buildCouplePayload(t, names, display).areas.map((a) => a.order)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('shows a fulfilment aggregate only with enough active facets, in both directions', () => {
    const s = clone(scores(21, 22)!);
    const fac = (i: number, who: string, s_: number): FacetAttribution => ({
      facet: `f${who}${i}`, dimension: 'AFF', operator: 'FUL-T', omega: 0.3, s: s_, sBar: 0.75, points: 1, leverage: 1, state: 'CLOSE', tentative: false, tag: 'your_side', se: 0.1,
    });
    s.perPerson.A.facets = [fac(1, 'a', 1), fac(2, 'a', 0.9)];
    s.perPerson.B.facets = [fac(1, 'b', 0.1), fac(2, 'b', 0.2), fac(3, 'b', 0.9)];
    const aff = buildCouplePayload(s, names, display).areas.find((a) => a.area === 'AFF')!;
    expect(aff.met.A).toBeNull();
    expect(aff.met.B).toBe('FEW');
  });
});

describe('Just for you payload', () => {
  it('has the same keys and shape for everyone, with or without boundaries or safety answers', () => {
    fc.assert(
      fc.property(seeds, fc.boolean(), ([sa, sb], safetyB) => {
        const s = scores(sa, sb);
        if (!s) return;
        const a = buildPrivatePayload(s, 'A', NONE);
        const b = buildPrivatePayload(s, 'B', { A: false, B: safetyB });
        const keysA = [...shape({ ...a, viewer: 0 })].filter((k) => !/\.(priorities|dimBase)\./.test(k)).sort();
        const keysB = [...shape({ ...b, viewer: 0 })].filter((k) => !/\.(priorities|dimBase)\./.test(k)).sort();
        // Arrays may be empty for one person; compare top-level keys and the always-present nested objects.
        expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
        expect(Object.keys(a.priorities).sort()).toEqual([...COMPONENTS].sort());
        expect(Object.keys(b.priorities).sort()).toEqual([...COMPONENTS].sort());
        for (const k of COMPONENTS) expect(Object.keys(a.priorities[k]).sort()).toEqual(Object.keys(b.priorities[k]).sort());
        expect(Object.keys(a.safety)).toEqual(Object.keys(b.safety));
        expect(keysA.length).toBeGreaterThan(0);
        expect(keysB.length).toBeGreaterThan(0);
      }),
      { numRuns: 40 },
    );
  });

  it('keeps the facet table adding up to the area score once level facets are folded into a subtotal', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const s = scores(sa, sb);
        if (!s) return;
        for (const [who, side] of [['A', 'ab'], ['B', 'ba']] as const) {
          const p = buildPrivatePayload(s, who, NONE);
          expect(p.facets.some((f) => f.operator === 'LEV')).toBe(false);
          for (const k of COMPONENTS) {
            const sc = s.dimensions[k][side];
            if (!sc || p.dimBase[k] === undefined) continue;
            const sum =
              p.dimBase[k]! + p.facets.filter((f) => f.dimension === k).reduce((t, f) => t + f.points, 0) + (p.partnerBrings.find((b) => b.dimension === k)?.points ?? 0);
            expect(Math.abs(sum - sc.unclipped)).toBeLessThan(0.01);
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it('shows the safety notice only to the person who answered', () => {
    const s = scores(31, 32)!;
    expect(buildPrivatePayload(s, 'A', { A: true, B: false }).safety.notices).toEqual(['NOTICE.SAFETY']);
    expect(buildPrivatePayload(s, 'B', { A: true, B: false }).safety.notices).toEqual([]);
    expect(JSON.stringify(buildCouplePayload(s, names, display))).not.toContain('SAFETY');
  });
});

describe('taint: private inputs of one person never reach the other', () => {
  // Unique sentinels in every private field of each person. Numbers are long enough that they cannot
  // occur by chance in a derived score; strings are unmistakable.
  const lev = (name: string, state: FacetAttribution['state']): FacetAttribution => ({
    facet: name, dimension: 'CON', operator: 'LEV', omega: 0.1, s: 0.5, sBar: 0.7, points: 0.1, leverage: 0.1, state, tentative: false, tag: 'your_side', se: 0.1,
  });
  function tainted() {
    const s = clone(scores(41, 42)!);
    for (const [who, tag, n] of [['A', 'A', 1], ['B', 'B', 2]] as const) {
      const p = s.perPerson[who];
      COMPONENTS.forEach((k, i) => {
        p.weights[k] = Number(`0.${n}2345678${i}9`);
        p.priorityMap[k] = 'HIGH_LOW';
      });
      p.partnerNeedsRows = [{ row: 1, importance: Number(`7.${n}1234567`), state: 'NOT_MET' }];
      p.customMet = { met: 3, total: Number(`91${n}7`) };
      p.constraints = [{ row: `__PRIV_${tag}_ROW__`, severity: 'VERY_IMPORTANT', state: 'HARD', dimension: 'VAL' }];
      p.selectivityPercentile = Number(`8${n}1`);
      p.facets = p.facets.map((f, i) => ({ ...f, omega: Number(`0.${n}7654321${i % 10}`), points: Number(`${n}3.4567891${i % 10}`), leverage: Number(`${n}4.7654321${i % 10}`) }));
      p.waterfall = { base: Number(`${n}1.2345678`), steps: [{ component: 'CON', points: Number(`${n}5.8765432`) }], total: 1 };
    }
    // A's less-developed trait is seen in B's direction, and the reverse.
    s.perPerson.B.facets.push(lev('__LEV_A_LESS__', 'LESS_DEVELOPED'), lev('__LEV_A_STRONG__', 'STRENGTH'));
    s.perPerson.A.facets.push(lev('__LEV_B_LESS__', 'LESS_DEVELOPED'), lev('__LEV_B_STRONG__', 'STRENGTH'));
    return s;
  }
  const sentinels = {
    A: ['__PRIV_A_ROW__', '0.12345678', '7.11234567', '9117', '8.1', '11.2345678', '15.8765432', '13.4567891', '14.7654321', '0.1765432'],
    B: ['__PRIV_B_ROW__', '0.22345678', '7.21234567', '9127', '21.2345678', '25.8765432', '23.4567891', '24.7654321', '0.2765432'],
  };

  it('keeps both people’s sentinels out of the Together payload', () => {
    const json = JSON.stringify(buildCouplePayload(tainted(), names, display));
    for (const t of [...sentinels.A, ...sentinels.B]) expect(json, t).not.toContain(t);
    expect(json).not.toContain('LESS_DEVELOPED');
    expect(json).not.toContain('__LEV_A_LESS__');
    expect(json).not.toContain('__LEV_B_LESS__');
  });

  it.each([['A', 'B'], ['B', 'A']] as const)('keeps %s’s sentinels out of %s’s Just-for-you payload', (owner, reader) => {
    const s = tainted();
    const json = JSON.stringify(buildPrivatePayload(s, reader, { A: true, B: true }));
    for (const t of sentinels[owner]) expect(json, t).not.toContain(t);
    expect(json).not.toContain(`__LEV_${owner}_LESS__`);
    // and the reader does get their own
    expect(json).toContain(`__PRIV_${reader}_ROW__`);
    expect(json).toContain(`__LEV_${reader}_LESS__`);
  });

  it('shows STRENGTH and TYPICAL level tiers to both, nothing else', () => {
    const p = buildCouplePayload(tainted(), names, display);
    const con = p.areas.find((a) => a.area === 'CON')!;
    expect(con.brings.A.map((x) => x.facet)).toContain('__LEV_A_STRONG__');
    expect(con.brings.B.map((x) => x.facet)).toContain('__LEV_B_STRONG__');
    expect([...con.brings.A, ...con.brings.B].every((x) => x.state === 'STRENGTH' || x.state === 'TYPICAL')).toBe(true);
  });
});
