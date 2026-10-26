// Ten fixtures for the couple report (Prompt 1 "Fixtures"). Each one is a full SessionScores built by the real
// Layer 6 from synthetic Layer 1–5 outputs, then run through the real payload builders. They feed unit tests,
// the number-consistency and taint checks, the dev preview page and the screenshots.
//
// Facet fits are chosen so that each area's score is exactly the weighted mean of its facets, which keeps the
// "base plus points equals the score" arithmetic whole in every fixture.
import 'server-only';
import { LIVE_SCORING, LIVE_NORMS } from '@erosiq/content/scoring';
import {
  buildCouplePayload,
  buildPrivatePayload,
  layer6,
  COMPONENTS,
  type Component,
  type CouplePayload,
  type DirectionInput,
  type FacetRecord,
  type Grade,
  type Norms,
  type PersonScores,
  type PrivatePayload,
  type SessionScores,
} from '@erosiq/engine';

type Dim = Exclude<Component, 'PN'>;

/** [facet, weight]: facets per area. The operator of each is fixed by the engine's facet table. */
const FACETS: Record<Component, [string, number][]> = {
  INT: [['depth', 1], ['curiosity', 1], ['disagree', 1], ['interests', 1], ['conv_modes', 0.6]],
  PSY: [['support', 1], ['openness', 1], ['responsive', 1], ['opencomm', 1], ['closeness', 1], ['reassurance', 0.8], ['contact', 0.6], ['attachment', 1]],
  AFF: [['affection', 1], ['int_freq', 1], ['exclusivity', 1], ['int_comm', 1], ['pacing', 0.8], ['friend_norms', 0.6]],
  CON: [['pursue_withdraw', 1], ['repair', 1], ['nonattack', 1], ['timing', 0.6], ['need_calm', 1], ['need_space', 0.6], ['need_understood', 1]],
  VAL: [['children', 1.4], ['values_profile', 1], ['money_handling', 1], ['living', 0.8], ['career', 0.8], ['workfam', 1], ['joint', 1], ['fam_inv', 0.8], ['timeline', 1], ['pets', 0.4], ['social', 0.6], ['structure', 0.6]],
  SPI: [['religiosity', 1], ['partner_practice', 1], ['belief_identity', 1]],
  PN: [['pn1', 1], ['pn2', 0.75], ['pn3', 1], ['pn4', 0.5], ['pn5', 0.75], ['pn6', 0.25]],
};
const JITTER = [0.07, -0.05, 0.1, -0.08, 0.03, -0.1, 0.06, -0.03, 0.09, -0.06, 0.04, -0.07];

export interface FixtureSpec {
  id: number;
  slug: string;
  title: string;
  names: { A: string; B: string };
  /** Directional area scores, as internal D values (0 to 1). */
  Dab: Record<Component, number>;
  Dba: Record<Component, number>;
  SE: Partial<Record<Component, number>>;
  /** Standard error of each directional overall score (default 0.022). */
  seO?: { ab: number; ba: number };
  /** Areas with too few answers: no score in either direction. */
  suppressed?: Component[];
  weightsA?: Partial<Record<Component, number>>;
  weightsB?: Partial<Record<Component, number>>;
  hard?: { A: boolean; B: boolean };
  grades?: Partial<Record<Dim, Grade>>;
  /** Override the fit of named facets (both directions). */
  facetFit?: Record<string, number>;
  /** Drop facets entirely (not active). */
  drop?: string[];
  /** Partner Needs rows whose evidence is too weak to judge. */
  weakPn?: string[];
  selectivity?: boolean;
  constraints?: { A: PersonScores['constraints']; B: PersonScores['constraints'] };
  custom?: { A: { met: number; total: number }; B: { met: number; total: number } };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function rowsFor(spec: FixtureSpec, target: Record<Component, number>, side: 'ab' | 'ba'): FacetRecord[] {
  const out: FacetRecord[] = [];
  for (const k of COMPONENTS) {
    if (spec.suppressed?.includes(k)) continue;
    const list = FACETS[k].filter(([f]) => !spec.drop?.includes(f));
    if (!list.length) continue;
    const D = target[k];
    const amp = Math.min(0.12, D, 1 - D);
    const raw = list.map(([f], i) => {
      if (spec.facetFit && f in spec.facetFit) return spec.facetFit[f]!;
      const base = D;
      return clamp01(base + JITTER[(i + (side === 'ab' ? 0 : 5)) % JITTER.length]! * (amp / 0.1));
    });
    // Shift the free facets so the weighted mean is exactly D (keeps the arithmetic whole).
    const fixed = (f: string, i: number) => Boolean(spec.facetFit && f in spec.facetFit) || raw[i] === 0 || raw[i] === 1;
    const den = list.reduce((s, [, w]) => s + w, 0);
    const mean = list.reduce((s, [, w], i) => s + w * raw[i]!, 0) / den;
    const free = list.map(([f, w], i) => (fixed(f, i) ? 0 : w));
    const fw = free.reduce((s, x) => s + x, 0);
    const shift = fw > 0 ? ((D - mean) * den) / fw : 0;
    list.forEach(([f, w], i) => {
      let s = raw[i]!;
      if (!fixed(f, i)) s = clamp01(s + shift);
      out.push({ dim: k, facet: f, w, c: 1, s, se: spec.SE[k] ?? 0.06, rho: k === 'PN' && spec.weakPn?.includes(f) ? 0.3 : 1, items: [], cat: 0, unsure: 0 });
    });
  }
  return out;
}

/** Re-derives each area's D as the weighted mean of its facets so every fixture adds up exactly. */
function directionOf(spec: FixtureSpec, side: 'ab' | 'ba'): DirectionInput {
  const target = side === 'ab' ? spec.Dab : spec.Dba;
  const rows = rowsFor(spec, target, side);
  const W0 = (side === 'ab' ? spec.weightsA : spec.weightsB) ?? {};
  const dims: DirectionInput['dims'] = {};
  const W: DirectionInput['W'] = {};
  let num = 0;
  let den = 0;
  for (const k of COMPONENTS) {
    const rs = rows.filter((r) => r.dim === k);
    if (spec.suppressed?.includes(k) || !rs.length) {
      dims[k] = { D: null, SE: null, C: 0, suppressed: true };
      continue;
    }
    const d = rs.reduce((s, r) => s + r.w * r.c, 0);
    const D = rs.reduce((s, r) => s + r.w * r.c * (r.s as number), 0) / d;
    dims[k] = { D, SE: spec.SE[k] ?? 0.05, C: 1, suppressed: false };
    const w = W0[k] ?? 1;
    W[k] = w;
    num += w * D;
    den += w;
  }
  return { O: num / den, seO: spec.seO?.[side] ?? 0.022, dims, W, rows };
}

const GRADES: Record<Dim, Grade> = { INT: 'Medium', PSY: 'Medium', AFF: 'Medium', CON: 'Medium', VAL: 'High', SPI: 'Medium' };

export interface Fixture {
  spec: FixtureSpec;
  scores: SessionScores;
  couple: CouplePayload;
  privateA: PrivatePayload;
  privateB: PrivatePayload;
}

export function buildFixture(spec: FixtureSpec): Fixture {
  const norms = LIVE_NORMS as unknown as Norms;
  const hard = spec.hard ?? { A: false, B: false };
  const scores = layer6({
    ab: directionOf(spec, 'ab'),
    ba: directionOf(spec, 'ba'),
    cfg: LIVE_SCORING as never,
    norms,
    versions: { scoring: '4.1.0', questionnaire: '2.1' },
    grades: { ...GRADES, ...(spec.grades ?? {}) },
    hard,
    considerationDims: hard.A || hard.B ? ['VAL'] : spec.constraints ? ['SPI'] : [],
    pairConstraintState: hard.A || hard.B ? 'HARD' : 'CLEAR',
    selectivity: spec.selectivity ? { A: 0.79, B: 0.84 } : { A: null, B: null },
    custom: spec.custom ?? { A: { met: 2, total: 3 }, B: { met: 1, total: 2 } },
    constraints: spec.constraints ?? { A: [], B: [] },
    quality: { A: 'Good', B: 'Good' },
    coverage: { A: 0.94, B: 0.9 },
  });
  const display = norms.display;
  return { spec, scores, couple: buildCouplePayload(scores, spec.names, display), privateA: buildPrivatePayload(scores, 'A'), privateB: buildPrivatePayload(scores, 'B') };
}

const flat = (v: number): Record<Component, number> => ({ INT: v, PSY: v, AFF: v, CON: v, VAL: v, SPI: v, PN: v });
const SE_OK = { INT: 0.05, PSY: 0.045, AFF: 0.045, CON: 0.05, VAL: 0.03, SPI: 0.06, PN: 0.05 };
const A = 'Alex';
const B = 'Jamie';

// The v5 worked example (Alex and Jamie): 68 overall, Alex→Jamie 57, Jamie→Alex 79, Conflict 74 and 45.
const GOLD_AB: Record<Component, number> = { INT: 0.923, PSY: 0.655, AFF: 0.943, CON: 0.88, VAL: 0.92, SPI: 0.713, PN: 0.749 };
const GOLD_BA: Record<Component, number> = { INT: 0.994, PSY: 0.795, AFF: 0.957, CON: 0.736, VAL: 0.898, SPI: 0.778, PN: 0.972 };
const GOLD_W = { PSY: 0.188, CON: 0.188, INT: 0.134, AFF: 0.134, VAL: 0.134, PN: 0.134, SPI: 0.089 };
/** Jamie's own priority weights in the worked example (they differ from Alex's), solved so Jamie→Alex lands on O = 0.880. */
const GOLD_W_B = { INT: 0.4498, PSY: 0.4952, AFF: 0.43, CON: 0.4609, VAL: 0.4002, SPI: 0.2296, PN: 0.4379 };
const SE_GOLD = { INT: 0.087, PSY: 0.051, AFF: 0.047, CON: 0.052, VAL: 0.023, SPI: 0.065, PN: 0.05 };

const BOUNDARIES: PersonScores['constraints'] = [
  { row: 'c', severity: 'VERY_IMPORTANT', state: 'CLEAR', dimension: 'VAL' },
  { row: 'h', severity: 'PREFER', state: 'DISCUSS', dimension: 'AFF' },
  { row: 'j', severity: 'VERY_IMPORTANT', state: 'SOFT', dimension: 'SPI' },
];

export const FIXTURE_SPECS: FixtureSpec[] = [
  { id: 1, slug: 'golden', title: 'Golden pair', names: { A, B }, Dab: GOLD_AB, Dba: GOLD_BA, SE: SE_GOLD, weightsA: GOLD_W, weightsB: GOLD_W_B, selectivity: true, constraints: { A: BOUNDARIES, B: [] }, facetFit: { pursue_withdraw: 0.899 }, seO: { ab: 0.03, ba: 0.016 } },
  { id: 2, slug: 'hard-conflict', title: 'Hard conflict', names: { A, B }, Dab: { ...GOLD_AB, VAL: 0.62 }, Dba: { ...GOLD_BA, VAL: 0.9 }, SE: SE_GOLD, hard: { A: true, B: false }, weightsA: GOLD_W, weightsB: GOLD_W_B, constraints: { A: [{ row: 'd', severity: 'VERY_IMPORTANT', state: 'HARD', dimension: 'VAL' }], B: [] } },
  { id: 3, slug: 'thin', title: 'Thin answers', names: { A, B }, Dab: GOLD_AB, Dba: GOLD_BA, SE: { ...SE_GOLD, INT: 0.2, PSY: 0.19, SPI: 0.22 }, suppressed: ['AFF'], grades: { INT: 'Low', PSY: 'Low', SPI: 'Low' } },
  { id: 4, slug: 'aligned', title: 'Highly aligned', names: { A, B }, Dab: flat(0.965), Dba: flat(0.97), SE: SE_OK, selectivity: true },
  { id: 5, slug: 'uneven', title: 'Notably uneven', names: { A, B }, Dab: { INT: 0.95, PSY: 0.93, AFF: 0.96, CON: 0.9, VAL: 0.94, SPI: 0.9, PN: 0.93 }, Dba: { INT: 0.8, PSY: 0.7, AFF: 0.72, CON: 0.68, VAL: 0.76, SPI: 0.66, PN: 0.7 }, SE: SE_OK, selectivity: true },
  { id: 6, slug: 'no-patterns', title: 'No shared patterns fired', names: { A, B }, Dab: flat(0.9), Dba: flat(0.9), SE: SE_OK, facetFit: { pursue_withdraw: 1, attachment: 1 } },
  { id: 7, slug: 'partner-needs', title: 'Partner Needs with no evidence', names: { A, B }, Dab: GOLD_AB, Dba: GOLD_BA, SE: SE_GOLD, weakPn: ['pn2', 'pn4', 'pn6'] },
  { id: 8, slug: 'safety', title: 'Safety items answered', names: { A, B }, Dab: GOLD_AB, Dba: GOLD_BA, SE: SE_GOLD, selectivity: true },
  { id: 9, slug: 'same-gender', title: 'Same-gender pair', names: { A: 'Priya', B: 'Anjali' }, Dab: { ...GOLD_AB, PSY: 0.8 }, Dba: GOLD_BA, SE: SE_GOLD },
  { id: 10, slug: 'long-names', title: 'Long and Devanagari names', names: { A: 'Maximilian-Alexander Christopher', B: 'आरव शर्मा' }, Dab: GOLD_AB, Dba: GOLD_BA, SE: SE_GOLD },
];

const cache = new Map<number, Fixture>();
export function fixture(id: number): Fixture | null {
  const spec = FIXTURE_SPECS.find((s) => s.id === id);
  if (!spec) return null;
  if (!cache.has(id)) cache.set(id, buildFixture(spec));
  return cache.get(id)!;
}
