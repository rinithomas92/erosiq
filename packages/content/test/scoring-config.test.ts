// The scoring config must agree with the item bank. Parity tests can't catch a config typo because
// both engines read the same file, so this checks the config against the source-of-truth CSV.
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../generated/item-bank.v2.1.ts';
import { LIVE_SCORING as cfg, SCORING_V4_0_0, SCORING_V4_0_1, SCORING_V4_1_0 } from '../src/scoring.ts';
import { INTENTION_OPTIONS } from '../src/profile.ts';
import type { ItemDef } from '../src/item-types.ts';

const byId = new Map<string, ItemDef>(ITEMS.map((i) => [i.id, i as ItemDef]));
const item = (id: string) => {
  const it = byId.get(id);
  if (!it) throw new Error(`config refers to unknown item ${id}`);
  return it;
};

describe('scoring config (live: 4.1.0)', () => {
  it('validates against its schema and is stamped for questionnaire 2.1', () => {
    expect(cfg.version).toBe('4.1.0');
    expect(cfg.questionnaireVersion).toBe('2.1');
  });

  it('keeps every launch value from the Math v4 parameter register', () => {
    expect(cfg.measurement).toMatchObject({ rBar: 0.35, rhoAnchored: 0.6, sigmaT: 0.18, muPreference: 0.5, muCapacity: 0.65, acqFlag: 0.2 });
    expect(cfg.operators).toMatchObject({ tauMax: 0.375, tauSlope: 0.25, thrBase: 0.35, thrSlope: 0.4, delta: 0.5, deltaM: 0.4 });
    expect(cfg.aggregation).toMatchObject({ lambda: 0.5, guardrailCoverage: 0.7, guardrailRho: 0.5, baseWeights: { core: 1, sec: 0.6, low: 0.3 } });
    expect(cfg.custom).toMatchObject({ rhoC: 0.5, piCap: 0.4 });
    expect(cfg.uncertainty.kappa).toBe(1.25);
    // D-033: oracle-calibrated random-pair p25/p75 (4.0.0 used the doc's 0.786/0.829).
    expect(cfg.output.pairCutPoints).toEqual([0.768, 0.815]);
    expect(cfg.output.displayProbability).toBe(0.6);
    expect(cfg.output.balance).toEqual({ small: 0.05, large: 0.09, z: 1.28 });
    expect(cfg.constraints).toMatchObject({ scalarZ: 1.28, scalarCut: 0.35 });
    expect(cfg.output.bands).toEqual(['Some alignment', 'Moderate alignment', 'Strong alignment']);
  });

  it('lists facet items with the item bank’s keying and format', () => {
    for (const [name, spec] of Object.entries(cfg.facets)) {
      for (const [id, key, kind] of spec.items) {
        const it = item(id);
        expect(kind, `${name} ${id} kind`).toBe(it.format === 'A' ? 'A' : 'S');
        if (it.format === 'A') expect(key, `${name} ${id} keying`).toBe(it.keying);
        else expect(it.ordered, `${name} ${id} must be an ordered item`).toBe(true);
      }
    }
  });

  it('never routes a safety, free-text or section 17 item into a facet', () => {
    const banned = ['5.13', '13.1', '16.1', '15.2', '17.1', '17.2', '17.3', '17.4', '17.5', '17.6', '17.7'];
    const used = Object.values(cfg.facets).flatMap((f) => f.items.map(([id]) => id));
    for (const id of banned) expect(used).not.toContain(id);
  });

  it('uses only real option codes in every matrix', () => {
    const { support, intention, ...cats } = cfg.matrices;
    for (const [name, m] of Object.entries(cats)) {
      const codes = item(m.item).options.map((o) => o.special ?? o.code);
      for (const c of m.codes) expect(codes, `${name}: ${c}`).toContain(c);
    }
    expect(item(support.rowItem).options.map((o) => o.code)).toEqual(support.rows);
    expect(item(support.colItem).options.map((o) => o.code)).toEqual(support.cols);
    // D-049: the intention matrix is over the profile's wireframe-03 options and is symmetric.
    expect(intention!.codes).toEqual(INTENTION_OPTIONS.map((o) => o.code));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) expect(intention!.m[i]![j]).toBe(intention!.m[j]![i]);
    // Option (a), approved 18 Oct 2026: no pair of wireframe options is a confirmed mismatch.
    expect(intention!.m.flat()).not.toContain(0);
  });

  it('lists the agreement items in item-bank order for the long-string check', () => {
    const expected = ITEMS.filter((i) => i.format === 'A' && i.stage !== 'Session').map((i) => i.id);
    expect(cfg.agreementOrder).toEqual(expected);
  });

  it('reverses only ordered items whose first option is the facet’s low pole', () => {
    for (const id of cfg.orientation.reversed) expect(item(id).ordered, id).toBe(true);
    expect(item('4.6').options[0]!.label).toMatch(/^Frequently/);
    expect(item('9.4').options[0]!.label).toMatch(/^Very involved/);
  });

  it('points attention checks at the item bank’s attention rows and expected answers', () => {
    expect(item('6.1').rows?.find((r) => r.key === 'attention')?.attentionCheckExpects).toBe('Moderately');
    expect(item('14.1').rows?.find((r) => r.key === 'attention')?.attentionCheckExpects).toBe('Important');
    expect(cfg.attentionChecks).toEqual({ '6.1.attention': 0.5, '14.1.attention': 0.5 });
  });

  it('gives every Branched item a rule: scored ones in the config, 10.4/10.5 in the session (D-048)', () => {
    const rules = Object.fromEntries(Object.entries(cfg.branches ?? {}).filter(([k]) => !k.startsWith('$')));
    const branched = ITEMS.filter((i) => i.stage === 'Branched').map((i) => i.id);
    expect(Object.keys(rules).sort()).toEqual(branched.filter((id) => !['10.4', '10.5'].includes(id)).sort());
    expect(rules['9.11']).toEqual({ always: true });
    expect(rules['10.3']).toEqual({ always: true });
  });

  it('writes branch conditions with real option codes (special codes for ordered items)', () => {
    const leaves: { item?: string; profile?: string; in: string[] }[] = [];
    const walk = (c: unknown) => {
      const o = c as Record<string, unknown>;
      if (Array.isArray(o.all)) o.all.forEach(walk);
      else if (Array.isArray(o.any)) o.any.forEach(walk);
      else leaves.push(o as (typeof leaves)[number]);
    };
    for (const [k, r] of Object.entries(cfg.branches ?? {})) {
      if (k.startsWith('$') || typeof r === 'string') continue;
      if ('showWhen' in r) walk(r.showWhen);
      if ('hideWhen' in r) walk(r.hideWhen);
    }
    expect(leaves.length).toBeGreaterThan(0);
    for (const leaf of leaves) {
      if (leaf.profile) {
        for (const c of leaf.in) expect(INTENTION_OPTIONS.map((o) => o.code) as string[], c).toContain(c);
        continue;
      }
      const it = item(leaf.item!);
      const ok = it.options.filter((o) => !it.ordered || o.special).map((o) => o.special ?? o.code);
      for (const c of leaf.in) expect(ok, `${leaf.item}: ${c}`).toContain(c);
    }
  });

  it('4.1.0 differs from 4.0.1 only in its version, branch rules and the intention matrix (D-048, D-049)', () => {
    const strip = (c: Record<string, unknown>) => {
      const { version: _v, $comment: _c, branches: _b, ...rest } = c;
      return { ...rest, matrices: { ...(rest.matrices as Record<string, unknown>), intention: null } };
    };
    expect(SCORING_V4_0_1.branches).toBeUndefined();
    expect(strip(SCORING_V4_1_0)).toEqual(strip(SCORING_V4_0_1));
  });

  it('4.0.1 differs from the superseded 4.0.0 only in its version and pair cut-points (D-033)', () => {
    const strip = (c: Record<string, unknown>) => {
      const { version: _v, $comment: _c, ...rest } = c;
      const output = { ...(rest.output as Record<string, unknown>) };
      delete output.pairCutPoints;
      delete output.$dimensionCutPointsSource;
      delete output.$pairCutPointsSource;
      return { ...rest, output };
    };
    expect(SCORING_V4_0_0.output.pairCutPoints).toEqual([0.786, 0.829]);
    expect(strip(SCORING_V4_0_1)).toEqual(strip(SCORING_V4_0_0));
  });
});
