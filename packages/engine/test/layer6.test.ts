// Math v5 "Tests the build must pass": golden pair, identities, monotonicity, caps, privacy, safety and
// missing data. The golden case feeds the worked example's internal values straight into Layer 6, exactly as
// the reference module ErosIQ_layer6.py does in its self-test.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content/generated/item-bank.v2.1.ts';
import { analyseV5, scoreV5 } from '../src/session';
import { layer6, type DirectionInput, type Norms, type SessionScores } from '../src/layer6';
import { reportPayload, freeResult } from '../src/disclosure';
import type { ItemBank, ParticipantSnapshot, StoredResponse } from '../src/normalize';
import { COMPONENTS, DIMS, type AnswerValue, type Component, type FacetRecord, type ParticipantProfile, type ScoringConfig } from '../src/types';
import { makeProfile } from './arbitrary';

const root = path.join(import.meta.dirname, '../../content');
const cfg = JSON.parse(readFileSync(path.join(root, 'scoring/v4.1.0.json'), 'utf8')) as ScoringConfig;
const norms = JSON.parse(readFileSync(path.join(root, 'norms/norms-sim-v1.json'), 'utf8')) as Norms;
const seeds = fc.tuple(fc.integer({ min: 1, max: 2 ** 31 - 1 }), fc.integer({ min: 1, max: 2 ** 31 - 1 }));
const RUNS = { numRuns: 80 };
const ans = (p: ParticipantProfile) => p.answers as Record<string, AnswerValue>;

/** Pairs where both directional scores exist (almost all random pairs). */
function scored(sa: number, sb: number, tweak?: (a: ParticipantProfile, b: ParticipantProfile) => void) {
  const a = makeProfile(sa, cfg);
  const b = makeProfile(sb, cfg);
  tweak?.(a, b);
  return { a, b, r: scoreV5(a, b, cfg, norms) };
}

// ---------------------------------------------------------------- golden pair (v5 worked example)
const rec = (dim: Component, facet: string, w: number, s: number, se: number): FacetRecord => ({ dim, facet, w, c: 1, s, se, rho: 1, items: [], cat: 0, unsure: 0 });
function golden(): SessionScores {
  const W = { PSY: 0.188, CON: 0.188, INT: 0.134, AFF: 0.134, VAL: 0.134, PN: 0.134, SPI: 0.089 } as Record<Component, number>;
  const Dab = { INT: 0.923, PSY: 0.655, AFF: 0.943, CON: 0.88, VAL: 0.92, SPI: 0.713, PN: 0.749 } as Record<Component, number>;
  const Dba = { INT: 0.994, PSY: 0.795, AFF: 0.957, CON: 0.736, VAL: 0.898, SPI: 0.778, PN: 0.972 } as Record<Component, number>;
  const SE = { INT: 0.087, PSY: 0.051, AFF: 0.047, CON: 0.052, VAL: 0.023, SPI: 0.065, PN: 0.05 } as Record<Component, number>;
  const dims = (D: Record<Component, number>) => Object.fromEntries(COMPONENTS.map((k) => [k, { D: D[k], SE: SE[k], C: 1, suppressed: false }]));
  const wsum = COMPONENTS.reduce((s, k) => s + W[k], 0);
  const ab: DirectionInput = { O: COMPONENTS.reduce((s, k) => s + W[k] * Dab[k], 0) / wsum, seO: 0.03, dims: dims(Dab), W, rows: [] };
  const ba: DirectionInput = {
    O: 0.88,
    seO: 0.016,
    dims: dims(Dba),
    W,
    rows: [
      rec('CON', 'pursue_withdraw', 1, 0.899, 0.06),
      rec('CON', 'repair', 1, 0.715, 0.1),
      rec('CON', 'nonattack', 1, 0.658, 0.1),
      rec('CON', 'timing', 0.6, 0.9, 0.05),
      rec('CON', 'need_space', 0.6, 0, 0.1),
      rec('CON', 'need_other', 2.25, 0.86, 0.05),
    ],
  };
  const n: Norms = { ...norms, facetMean: { pursue_withdraw: 0.93, repair: 0.7, nonattack: 0.72, timing: 0.8, need_space: 0.7, need_other: 0.85 } };
  return layer6({
    ab,
    ba,
    cfg,
    norms: n,
    versions: { scoring: cfg.version, questionnaire: '2.1' },
    grades: { INT: 'Low', PSY: 'Medium', AFF: 'Medium', CON: 'Medium', VAL: 'High', SPI: 'Medium' },
    hard: { A: false, B: false },
    considerationDims: [],
    pairConstraintState: 'CLEAR',
  });
}

describe('Layer 6 golden pair (v5 worked example)', () => {
  const g = golden();
  it('headline scores and ranges', () => {
    expect([g.overall.score, g.overall.lo, g.overall.hi]).toEqual([68, 60, 76]);
    expect([g.aToB.score, g.aToB.lo, g.aToB.hi]).toEqual([57, 46, 68]);
    expect([g.bToA.score, g.bToA.lo, g.bToA.hi]).toEqual([79, 71, 86]);
    expect(g.overall.band).toBe('Strong alignment');
    expect(g.overall.grade).toBe('Medium');
  });
  it('Conflict 74 for A→B and 45 for B→A, from a baseline of 58', () => {
    expect(g.dimensions.CON.ab!.score).toBe(74);
    expect(g.dimensions.CON.ba!.score).toBe(45);
    expect(g.dimensions.CON.mutualityForA).toBe('MINE_NOTABLY');
    const base = g.perPerson.B.dimBase.CON!;
    expect(base).toBeCloseTo(57.9, 1);
    const space = g.perPerson.B.facets.find((f) => f.facet === 'need_space')!;
    expect(space.points).toBeCloseTo(-12.8, 1);
    expect(space.state).toBe('FAR');
    const total = base + g.perPerson.B.facets.filter((f) => f.dimension === 'CON').reduce((s, f) => s + f.points, 0);
    expect(Math.abs(total - g.dimensions.CON.ba!.unclipped)).toBeLessThan(0.01); // the doc's D rounds its inputs
    expect(total).toBeCloseTo(45.3, 1);
  });
  it('balance, gate, waterfall, priority map and signature', () => {
    expect(g.balance).toMatchObject({ band: 'SOMEWHAT_UNEVEN', gapPoints: -22 });
    expect(g.dimensions.INT.shared!.numeric).toBe(false);
    expect(g.dimensions.PSY.ab!.numeric).toBe(false);
    expect([g.dimensions.AFF.shared!.score, g.dimensions.VAL.shared!.score, g.dimensions.SPI.shared!.score]).toEqual([67, 77, 56]);
    expect(g.dimensions.PN.ab!.score).toBe(42);
    expect(g.dimensions.PN.ba!.score).toBe(78);
    expect(g.perPerson.A.waterfall.base).toBeCloseTo(42.7, 1);
    expect(g.perPerson.A.waterfall.total).toBeCloseTo(g.aToB.unclipped, 9);
    expect(g.perPerson.A.priorityMap).toMatchObject({ CON: 'HIGH_HIGH', PSY: 'HIGH_LOW', VAL: 'LOW_HIGH', PN: 'LOW_LOW' });
    expect(g.signature).toEqual({ anchors: ['VAL', 'AFF'], growth: null });
  });
});

// ---------------------------------------------------------------- identities
describe('Layer 6 identities', () => {
  it('pair = mean of directions; shared = mean of its directions; base + points = score', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const { r } = scored(sa, sb);
        const s = r.scores;
        if (!s) return;
        expect(Math.abs(s.overall.unclipped - 0.5 * (s.aToB.unclipped + s.bToA.unclipped))).toBeLessThan(0.5);
        for (const d of DIMS) {
          const x = s.dimensions[d];
          if (x.shared && x.ab && x.ba) expect(x.shared.unclipped).toBeCloseTo(0.5 * (x.ab.unclipped + x.ba.unclipped), 9);
        }
        for (const [who, head, side] of [['A', s.aToB, 'ab'], ['B', s.bToA, 'ba']] as const) {
          const p = s.perPerson[who];
          expect(Math.abs(p.waterfall.total - head.unclipped)).toBeLessThan(0.01);
          for (const k of COMPONENTS) {
            const sc = s.dimensions[k][side];
            if (!sc || p.dimBase[k] === undefined) continue;
            const sum = p.dimBase[k]! + p.facets.filter((f) => f.dimension === k).reduce((t, f) => t + f.points, 0);
            expect(Math.abs(sum - sc.unclipped)).toBeLessThan(0.01);
          }
        }
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------- monotonicity
function rebuild(dir: DirectionInput, floor: number): DirectionInput {
  const dims = { ...dir.dims };
  for (const k of COMPONENTS) {
    const d = dims[k];
    if (!d || d.suppressed || d.D === null) continue;
    const act = dir.rows.filter((r) => r.dim === k && r.s !== null && r.c >= floor && r.w > 0);
    const den = act.reduce((s, r) => s + r.w * r.c, 0);
    dims[k] = { ...d, D: act.reduce((s, r) => s + r.w * r.c * (r.s as number), 0) / den };
  }
  const O = COMPONENTS.reduce((s, k) => s + (dir.W[k] ?? 0) * (dims[k]?.D ?? 0), 0);
  return { ...dir, dims, O };
}

describe('Layer 6 monotonicity', () => {
  it('raising any facet fit never lowers its dimension or directional score', () => {
    fc.assert(
      fc.property(seeds, fc.nat(), ([sa, sb], pick) => {
        const { r } = scored(sa, sb);
        if (!r.scores) return;
        const floor = cfg.measurement.facetCoverageFloor;
        const d0 = r.std.directions.AB;
        const base: DirectionInput = { O: d0.O, seO: d0.seO, W: d0.weights, rows: d0.facets.filter((f) => f.dim !== 'PN'), dims: {} };
        for (const k of COMPONENTS) if (k !== 'PN') base.dims[k] = { D: d0.dims[k].D, SE: d0.dims[k].SE, C: d0.dims[k].C, suppressed: d0.dims[k].suppressed };
        const live = base.rows.filter((f) => f.s !== null && f.c >= floor && f.w > 0 && (f.s as number) < 1 && !base.dims[f.dim]!.suppressed);
        if (!live.length) return;
        const target = live[pick % live.length]!;
        const up = { ...base, rows: base.rows.map((f) => (f === target ? { ...f, s: Math.min(1, (f.s as number) + 0.2) } : f)) };
        const ba = r.std.directions.BA;
        const baIn: DirectionInput = { O: ba.O, seO: ba.seO, W: ba.weights, rows: ba.facets, dims: Object.fromEntries(COMPONENTS.map((k) => [k, { D: ba.dims[k].D, SE: ba.dims[k].SE, C: ba.dims[k].C, suppressed: ba.dims[k].suppressed }])) };
        const common = { ba: baIn, cfg, norms, versions: { scoring: '', questionnaire: '' }, grades: {}, hard: { A: false, B: false }, considerationDims: [], pairConstraintState: 'CLEAR' as const };
        const lo = layer6({ ...common, ab: rebuild(base, floor) });
        const hi = layer6({ ...common, ab: rebuild(up, floor) });
        expect(hi.dimensions[target.dim].ab!.unclipped).toBeGreaterThanOrEqual(lo.dimensions[target.dim].ab!.unclipped - 1e-9);
        expect(hi.aToB.unclipped).toBeGreaterThanOrEqual(lo.aToB.unclipped - 1e-9);
      }),
      RUNS,
    );
  });
});

// ---------------------------------------------------------------- caps
describe('Layer 6 caps', () => {
  it('a hard conflict caps the pair and the declarer’s direction at S(c25) − 1 and forces Some alignment', () => {
    let checked = 0;
    for (let seed = 1; seed < 400 && checked < 5; seed++) {
      const { r } = scored(seed, seed + 7919, (a, b) => {
        a.boundaries.e = { severity: 'NON_NEGOTIABLE', confirmed: true };
        ans(b)['9.1'] = 'yes-living-with-me';
      });
      if (!r.scores || !r.engine.directions.AB.considerations.some((c) => c.state === 'HARD')) continue;
      checked++;
      const s = r.scores;
      expect(s.overall.capped).toBe(true);
      expect(s.overall.score).toBeLessThanOrEqual(40);
      expect(s.overall.band).toBe('Some alignment');
      expect(s.aToB.capped).toBe(true);
      expect(s.aToB.score).toBeLessThanOrEqual(40);
      if (!r.engine.directions.BA.considerations.some((c) => c.state === 'HARD')) expect(s.bToA.capped).toBeFalsy();
      expect(s.pairConstraintState).toBe('HARD');
    }
    expect(checked).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------- privacy
const ALLOWED_TOP = new Set([
  'viewer', 'versions', 'overall', 'mine', 'theirs', 'balance', 'areas', 'priorityMap', 'weights', 'waterfall', 'facets', 'dimBase',
  'partnerNeedsRows', 'customMet', 'selectivityPercentile', 'constraints', 'qualityGrade', 'coverage', 'theirSide',
  'partnerConsiderationDims', 'signature', 'capped',
]);
const FORBIDDEN_KEYS = new Set(['perPerson', 'raw', 'se', 'rp', 'unclipped', 'W', 'rows', 'targets', 'importance_partner', 'answers', 'priorities', 'boundaries', 'customQuestions', 'customAnswers', 'aToB', 'bToA']);
function keys(x: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(x)) for (const v of x) keys(v, out);
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) {
    out.add(k);
    keys(v, out);
  }
  return out;
}

describe('Layer 6.8 disclosure', () => {
  it('payload keys are allowlisted and carry no partner demand-side or audit fields', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const { r } = scored(sa, sb);
        if (!r.scores) return;
        for (const v of ['A', 'B'] as const) {
          const p = reportPayload(r.scores, v, norms.display);
          for (const k of Object.keys(p)) expect(ALLOWED_TOP.has(k)).toBe(true);
          for (const k of keys(p)) expect(FORBIDDEN_KEYS.has(k), k).toBe(false);
          expect(p.partnerNeedsRows).toEqual(r.scores.perPerson[v].partnerNeedsRows);
          expect(p.constraints).toEqual(r.scores.perPerson[v].constraints);
          // The partner's fulfilment facets never appear individually.
          for (const side of Object.values(p.theirSide)) for (const f of side!.shared) expect(['PAT', 'SIM-W', 'SIM-P', 'SIM-O', 'JAC', 'CAT-S']).toContain(r.scores.perPerson[v === 'A' ? 'B' : 'A'].facets.find((x) => x.facet === f.facet)!.operator);
        }
        const free = freeResult(r.scores);
        expect(Object.keys(free).sort()).toEqual(['anchors', 'considerationDims', 'hasConsideration', 'normsVersion', 'overall']);
      }),
      RUNS,
    );
  });

  it('the partner’s priorities, Partner Needs ratings and boundaries never change the reader’s own sections', () => {
    fc.assert(
      fc.property(seeds, fc.integer({ min: 1, max: 2 ** 31 - 1 }), ([sa, sb], sc) => {
        const base = scored(sa, sb);
        const other = makeProfile(sc, cfg);
        const varied = scored(sa, sb, (_a, b) => {
          b.priorities = other.priorities;
          for (let r = 1; r <= 14; r++) ans(b)[`14.1.${r}`] = other.answers[`14.1.${r}`]!;
          b.boundaries = other.boundaries;
        });
        if (!base.r.scores || !varied.r.scores) return;
        const p0 = reportPayload(base.r.scores, 'A', norms.display);
        const p1 = reportPayload(varied.r.scores, 'A', norms.display);
        for (const k of ['weights', 'priorityMap', 'waterfall', 'facets', 'dimBase', 'partnerNeedsRows', 'constraints', 'customMet'] as const) expect(p1[k]).toEqual(p0[k]);
        expect(p1.mine).toEqual(p0.mine);
      }),
      { numRuns: 40 },
    );
  });
});

// ---------------------------------------------------------------- safety + missing data (through the snapshot path)
const bank: ItemBank = new Map(ITEMS.map((i) => [i.id, i]));
const resp = (itemId: string, value: string | string[] | null, rowKey = ''): StoredResponse => ({ itemId, rowKey, value, code: null });
function fullSnapshot(pick: (id: string) => number): ParticipantSnapshot {
  const out: StoredResponse[] = [];
  for (const it of ITEMS) {
    if (it.format === 'TXT' || it.format === 'CONF') continue;
    const opts = it.options.filter((o) => o.special === null);
    const choose = opts[pick(it.id) % opts.length]!.code;
    if (it.rows) for (const row of it.rows) out.push(resp(it.id, choose, row.key));
    else if (it.format === 'MS') out.push(resp(it.id, opts.slice(0, 3).map((o) => o.code)));
    else out.push(resp(it.id, choose));
  }
  return { responses: out, customQuestions: [], customAnswers: {}, medianResponseMs: 4000 };
}
const hash = (id: string, salt: number) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0) + salt) % 9973, salt);

describe('Layer 6 safety and missing data', () => {
  it('changing safety items 5.13 or 13.1 changes no score', () => {
    for (const salt of [1, 2, 3]) {
      const a = fullSnapshot((id) => hash(id, salt));
      const b = fullSnapshot((id) => hash(id, salt + 10));
      const base = analyseV5({ a, b, config: cfg, itemBank: bank, norms }).scores;
      const altered = {
        ...b,
        responses: b.responses.map((r) => {
          if (r.itemId !== '5.13' && r.itemId !== '13.1') return r;
          const opts = ITEMS.find((i) => i.id === r.itemId)!.options.filter((o) => o.special === null);
          return { ...r, value: opts[opts.length - 1]!.code };
        }),
      };
      expect(analyseV5({ a, b: altered, config: cfg, itemBank: bank, norms }).scores).toEqual(base);
    }
  });

  it('a missing facet leaves the denominator instead of scoring zero', () => {
    fc.assert(
      fc.property(seeds, ([sa, sb]) => {
        const removed = scored(sa, sb, (_a, b) => {
          for (const k of ['5.7', '5.8', '5.9', 'D9']) delete ans(b)[k];
        });
        if (!removed.r.scores) return;
        const row = removed.r.std.directions.AB.facets.find((f) => f.facet === 'repair');
        expect(row?.s ?? null).toBeNull();
        expect(removed.r.scores.perPerson.A.facets.some((f) => f.facet === 'repair')).toBe(false);
        // Scoring the missing facet as zero instead would never give a higher Conflict score.
        const dir = removed.r.std.directions.AB;
        const con = removed.r.scores.dimensions.CON.ab;
        if (!con || dir.dims.CON.suppressed) return;
        const floor = cfg.measurement.facetCoverageFloor;
        const act = dir.facets.filter((f) => f.dim === 'CON' && f.s !== null && f.c >= floor && f.w > 0);
        const den = act.reduce((s, f) => s + f.w * f.c, 0);
        const num = act.reduce((s, f) => s + f.w * f.c * (f.s as number), 0);
        const asZero = num / (den + row!.w);
        expect(con.raw).toBeGreaterThanOrEqual(asZero - 1e-12);
      }),
      RUNS,
    );
  });
});
