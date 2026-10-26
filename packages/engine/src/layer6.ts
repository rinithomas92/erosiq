// Layer 6 (Math v5 "Layer 6.1–6.7"): turns the internal quantities of Layers 1–5 into every displayed score,
// likely range, band, label and point attribution. Pure and linear: every displayed score splits exactly into
// facet contributions. Port of `ErosIQ_layer6.py` (same rounding: Python's round-half-even).
import { display } from './output';
import { phi } from './uncertainty';
import { COMPONENTS, DIMS, type BoundaryRow, type Component, type Dim, type FacetRecord, type QualityGrade, type ScoringConfig, type Severity } from './types';

// ---------------------------------------------------------------- norms (versioned data, packages/content/norms)
export interface NormFamily {
  mu: number;
  sigma: number;
  /** Mean squared SE across reference pairs. */
  mse2: number;
}

export interface Norms {
  version: string;
  /** Inter-direction correlation for pair-level dimension spreads (placeholders only). */
  rhoDir: number;
  O: NormFamily;
  I: NormFamily;
  dims: Record<Component, NormFamily>;
  facetMean: Record<string, number>;
  facetMeanDefault: number;
  bandCutsI: [number, number];
  selectivity: { mean: number; sd: number };
  levTier: { mu: number; sd: number };
  display: {
    gateRp: number;
    z: number;
    fitStates: [number, number, number];
    levPercentiles: [number, number];
    pnStates: { met: number; partly: number; rho: number };
    aggMinFacets: number;
    aggLevels: [number, number];
    tentativeSE: number;
  };
}

export interface Family {
  mu: number;
  sigma: number;
  tau: number;
  R: number;
  /** Slope b = 20 sqrt(R) / sigma. */
  b: number;
}

/** mu, sigma, tau, R-bar and slope b for one reference family (v5 Layer 6.1). */
export function family(f: NormFamily): Family {
  const tau2 = Math.max(0, f.sigma ** 2 - f.mse2);
  const R = tau2 / f.sigma ** 2;
  return { mu: f.mu, sigma: f.sigma, tau: Math.sqrt(tau2), R, b: (20 * Math.sqrt(R)) / f.sigma };
}

// ---------------------------------------------------------------- output contract (v5 "Backend reference")
export type Grade = 'High' | 'Medium' | 'Low';
export type FitState = 'ALIGNED' | 'CLOSE' | 'DIFFERENT' | 'FAR' | 'STRENGTH' | 'TYPICAL' | 'LESS_DEVELOPED';
export type Mutuality = 'MUTUAL' | 'MINE' | 'MINE_NOTABLY' | 'THEIRS' | 'THEIRS_NOTABLY';
export type Quadrant = 'HIGH_HIGH' | 'HIGH_LOW' | 'LOW_HIGH' | 'LOW_LOW';
export type BalanceBand = 'BALANCED' | 'SOMEWHAT_UNEVEN' | 'NOTABLY_UNEVEN';
export type ConstraintRowState = 'CLEAR' | 'DISCUSS' | 'SOFT' | 'HARD';

export interface IndexScore {
  /** 1–99 integer, the ErosIQ Index. */
  score: number;
  /** Likely range (80%), rounded outward. */
  lo: number;
  hi: number;
  /** false → show the band only (precision gate R_p < 0.30). */
  numeric: boolean;
  /** Band (or two-band range) for this quantity; shown whenever the number is not. */
  band: string | null;
  capped?: boolean;
  /** Internal value, its SE, the unclipped index and R_p: audit only, never shown. */
  raw: number;
  se: number;
  unclipped: number;
  rp: number;
}

export interface DimensionScores {
  /** How well B fits what A is looking for in this area (null: not enough answers in that direction). */
  ab: IndexScore | null;
  ba: IndexScore | null;
  /** Shared score; absent for Partner Needs and when either direction is missing. */
  shared: IndexScore | null;
  band: string | null;
  grade: Grade | null;
  mutualityForA: Mutuality | null;
  /** S_ab − S_ba in index points. */
  gapPoints: number | null;
  considerationMarker: boolean;
  /** The weakest-link narrative flag on a repair facet (v4 LEV): never changes a score. */
  weakestLink: boolean;
}

export interface FacetAttribution {
  facet: string;
  dimension: Component;
  operator: string;
  omega: number;
  s: number;
  sBar: number;
  se: number;
  /** pi_f, index points. */
  points: number;
  /** L_f: the most this facet could add if fully aligned. */
  leverage: number;
  state: FitState;
  tentative: boolean;
  tag: 'shared' | 'your_side';
}

export interface Waterfall {
  base: number;
  steps: { component: Component; points: number }[];
  total: number;
}

export interface PartnerNeedsRow {
  row: number;
  importance: number;
  state: 'MET' | 'PARTLY' | 'NOT_MET' | 'NO_EVIDENCE';
}

export interface PersonScores {
  priorityMap: Partial<Record<Component, Quadrant>>;
  /** Own normalised priority weights (own report only). */
  weights: Partial<Record<Component, number>>;
  waterfall: Waterfall;
  /** Own direction only: every active facet, by dimension, sorted by |points|. */
  facets: FacetAttribution[];
  /** Starting point for a typical partner, per component of the own direction. */
  dimBase: Partial<Record<Component, number>>;
  partnerNeedsRows: PartnerNeedsRow[];
  customMet: { met: number; total: number };
  /** Null until a reference profile set exists (v5 6.4 needs M_X over R_v). */
  selectivityPercentile: number | null;
  constraints: { row: string; severity: Severity | 'CUSTOM'; state: ConstraintRowState; dimension: string }[];
  qualityGrade: QualityGrade;
  coverage: number;
}

export interface SessionScores {
  scoringVersion: string;
  normsVersion: string;
  questionnaireVersion: string;
  overall: IndexScore & { band: string; grade: Grade | null };
  aToB: IndexScore & { grade: Grade | null };
  bToA: IndexScore & { grade: Grade | null };
  balance: { band: BalanceBand; gapPoints: number; split: 'STANDARDS' | 'FIT' | 'BOTH' | null };
  dimensions: Record<Component, DimensionScores>;
  perPerson: Record<'A' | 'B', PersonScores>;
  signature: { anchors: Dim[]; growth: Dim | null };
  pairConstraintState: ConstraintRowState;
  /** Dimensions with any consideration, from either side (never which side). */
  considerationDims: string[];
}

// ---------------------------------------------------------------- facet metadata
const SHARED_OPS = new Set(['PAT', 'SIM-W', 'SIM-P', 'SIM-O', 'JAC', 'CAT-S']);
const OPS: Record<string, string> = {
  depth: 'FUL-NS', curiosity: 'FUL-NS', disagree: 'SIM-W', conv_modes: 'SIM-P', interests: 'JAC',
  support: 'CAT-NS', openness: 'LEV', responsive: 'LEV', opencomm: 'LEV', closeness: 'FUL-T', reassurance: 'FUL-NS',
  contact: 'FUL-T', tone: 'FUL-T', comm_mode: 'FUL-T', attachment: 'PAT',
  affection: 'DISC-A', int_freq: 'DISC-A', exclusivity: 'CAT-S', int_comm: 'LEV', pacing: 'SIM-W', friend_norms: 'SIM-W',
  pursue_withdraw: 'PAT', repair: 'LEV', nonattack: 'LEV', timing: 'FUL-T',
  children: 'CAT-S', values_profile: 'SIM-P', money_handling: 'LEV', living: 'CAT-S', cohabiting: 'CAT-S', career: 'CAT-S',
  roles: 'CAT-S', workfam: 'SIM-W', joint: 'SIM-W', autonomy: 'SIM-W', social: 'FUL-T', structure: 'FUL-T', fam_inv: 'FUL-C',
  timeline: 'SIM-O', money_arrangement: 'SIM-O', money_style: 'FUL-T', pets: 'CAT-S',
  religiosity: 'SIM-W', partner_practice: 'FUL-T', belief_identity: 'CAT-S', upbringing: 'CAT-S',
};

/** Operator family of a facet record (conflict needs, Partner Needs rows and routed 12.7 criteria are FUL-M). */
export function facetOperator(facet: string): string {
  if (facet in OPS) return OPS[facet]!;
  if (facet.startsWith('need_') || facet.startsWith('pn') || facet.startsWith('boundary_')) return 'FUL-M';
  return 'FUL-M';
}
export const isSharedOperator = (op: string) => SHARED_OPS.has(op);
const REPAIR_FACETS = new Set(['repair', 'nonattack']);

// ---------------------------------------------------------------- helpers
/** Python 3 round(): half to even. Keeps integer scores identical to the reference implementation. */
export function roundHalfEven(x: number): number {
  const f = Math.floor(x);
  const d = x - f;
  if (Math.abs(d - 0.5) < 1e-12) return f % 2 === 0 ? f : f + 1;
  return Math.round(x);
}
const clip99 = (x: number) => Math.max(1, Math.min(99, x));
const index = (Q: number, fam: Family) => 50 + fam.b * (Q - fam.mu);

/** Layer 6.2: point score, likely range, R_p and the precision gate. */
export function scoreBlock(Q: number, se: number, fam: Family, n: Norms, tau = fam.tau): IndexScore {
  const S = index(Q, fam);
  const rp = tau > 0 ? tau ** 2 / (tau ** 2 + se ** 2) : 0;
  const h = n.display.z * fam.b * se * Math.sqrt(rp);
  return {
    score: roundHalfEven(clip99(S)),
    lo: Math.floor(clip99(S - h)),
    hi: Math.ceil(clip99(S + h)),
    numeric: rp >= n.display.gateRp,
    band: null,
    raw: Q,
    se,
    unclipped: S,
    rp,
  };
}

export function bandLabel(lower: string, upper: string): string {
  return lower === upper ? lower : `${lower.split(' ')[0]} to ${upper}`;
}

function band(cfg: Pick<ScoringConfig, 'output'>, value: number, se: number, cuts: readonly [number, number]): string {
  const b = display(cfg as ScoringConfig, value, se, cuts);
  return bandLabel(b.lower, b.upper);
}

function mutuality(dab: number, dba: number, seAb: number, seBa: number, n: Norms, bal: { small: number; large: number }): Mutuality {
  const delta = dab - dba;
  const se = Math.hypot(seAb, seBa);
  if (Math.abs(delta) < bal.small || Math.abs(delta) <= n.display.z * se) return 'MUTUAL';
  const side = delta > 0 ? 'MINE' : 'THEIRS';
  return Math.abs(delta) >= bal.large ? (`${side}_NOTABLY` as Mutuality) : side;
}

export function flipMutuality(m: Mutuality | null): Mutuality | null {
  if (!m || m === 'MUTUAL') return m;
  return (m.startsWith('MINE') ? m.replace('MINE', 'THEIRS') : m.replace('THEIRS', 'MINE')) as Mutuality;
}

const GRADE_ORDER: Grade[] = ['Low', 'Medium', 'High'];
/** Weighted median of grades (v4: headline confidence uses the viewer's weights). */
export function weightedMedianGrade(items: { grade: Grade; w: number }[]): Grade | null {
  const xs = items.filter((x) => x.w > 0).sort((a, b) => GRADE_ORDER.indexOf(a.grade) - GRADE_ORDER.indexOf(b.grade));
  const tot = xs.reduce((s, x) => s + x.w, 0);
  if (!xs.length || tot <= 0) return null;
  let acc = 0;
  for (const x of xs) {
    acc += x.w;
    if (acc >= tot / 2 - 1e-12) return x.grade;
  }
  return xs[xs.length - 1]!.grade;
}

// ---------------------------------------------------------------- inputs
export interface DirectionInput {
  O: number | null;
  seO: number | null;
  dims: Partial<Record<Component, { D: number | null; SE: number | null; C: number; suppressed: boolean }>>;
  /** Normalised (guardrailed) priority weights over the direction's non-suppressed components. */
  W: Partial<Record<Component, number>>;
  rows: readonly FacetRecord[];
}

export interface Layer6Input {
  ab: DirectionInput;
  ba: DirectionInput;
  cfg: Pick<ScoringConfig, 'output' | 'measurement'>;
  norms: Norms;
  versions: { scoring: string; questionnaire: string };
  /** v4 shared confidence grade per dimension. */
  grades: Partial<Record<Dim, Grade | null>>;
  hard: { A: boolean; B: boolean };
  considerationDims: string[];
  pairConstraintState: ConstraintRowState;
  /** Selectivity baselines M_A, M_B (null until a reference profile set exists). */
  selectivity?: { A: number | null; B: number | null };
  custom?: { A: { met: number; total: number }; B: { met: number; total: number } };
  constraints?: { A: PersonScores['constraints']; B: PersonScores['constraints'] };
  quality?: { A: QualityGrade; B: QualityGrade };
  coverage?: { A: number; B: number };
}

// ---------------------------------------------------------------- attribution (Layer 6.6)
function fitState(s: number, op: string, n: Norms): FitState {
  if (op === 'LEV') {
    const pct = 100 * phi((s - n.levTier.mu) / n.levTier.sd);
    const [hi, lo] = n.display.levPercentiles;
    return pct >= hi ? 'STRENGTH' : pct >= lo ? 'TYPICAL' : 'LESS_DEVELOPED';
  }
  const [a, c, d] = n.display.fitStates;
  return s >= a ? 'ALIGNED' : s >= c ? 'CLOSE' : s >= d ? 'DIFFERENT' : 'FAR';
}

function activeRows(dir: DirectionInput, k: Component, floor: number): FacetRecord[] {
  return dir.rows.filter((r) => r.dim === k && r.s !== null && r.c >= floor && r.w > 0);
}

function attribution(dir: DirectionInput, n: Norms, floor: number) {
  const facets: FacetAttribution[] = [];
  const dimBase: Partial<Record<Component, number>> = {};
  for (const k of COMPONENTS) {
    const dd = dir.dims[k];
    if (!dd || dd.suppressed || dd.D === null) continue;
    const rows = activeRows(dir, k, floor);
    const den = rows.reduce((s, r) => s + r.w * r.c, 0);
    if (den <= 0) continue;
    const fam = family(n.dims[k]);
    let mix = 0;
    const out: FacetAttribution[] = [];
    for (const r of rows) {
      const omega = (r.w * r.c) / den;
      const sBar = n.facetMean[r.facet] ?? n.facetMeanDefault;
      const s = r.s as number;
      const op = facetOperator(r.facet);
      mix += omega * sBar;
      out.push({
        facet: r.facet,
        dimension: k,
        operator: op,
        omega,
        s,
        sBar,
        se: r.se,
        points: fam.b * omega * (s - sBar),
        leverage: fam.b * omega * (1 - s),
        state: fitState(s, op, n),
        tentative: r.se > n.display.tentativeSE,
        tag: isSharedOperator(op) ? 'shared' : 'your_side',
      });
    }
    dimBase[k] = 50 + fam.b * (mix - fam.mu);
    facets.push(...out.sort((a, b) => Math.abs(b.points) - Math.abs(a.points)));
  }
  // Directional waterfall over every active component: O = sum_k W_k D_k, so the steps sum exactly.
  const famO = family(n.O);
  const active = COMPONENTS.filter((k) => dir.W[k] !== undefined && dir.dims[k]?.D != null && !dir.dims[k]!.suppressed);
  const wsum = active.reduce((s, k) => s + dir.W[k]!, 0) || 1;
  const base = 50 + famO.b * (active.reduce((s, k) => s + (dir.W[k]! / wsum) * n.dims[k].mu, 0) - famO.mu);
  const steps = active.map((k) => ({ component: k, points: famO.b * (dir.W[k]! / wsum) * ((dir.dims[k]!.D as number) - n.dims[k].mu) }));
  const waterfall: Waterfall = { base, steps, total: base + steps.reduce((s, x) => s + x.points, 0) };
  return { facets, dimBase, waterfall };
}

function partnerNeeds(dir: DirectionInput, n: Norms, floor: number): PartnerNeedsRow[] {
  const out: PartnerNeedsRow[] = [];
  for (const r of dir.rows) {
    const m = /^pn(\d+)$/.exec(r.facet);
    if (r.dim !== 'PN' || !m || r.w <= 0) continue;
    const st = n.display.pnStates;
    let state: PartnerNeedsRow['state'];
    if (r.s === null || r.c < floor || (r.rho ?? 0) < st.rho) state = 'NO_EVIDENCE';
    else state = r.s >= st.met ? 'MET' : r.s >= st.partly ? 'PARTLY' : 'NOT_MET';
    out.push({ row: Number(m[1]), importance: r.w, state });
  }
  return out.sort((a, b) => b.importance - a.importance || a.row - b.row);
}

// ---------------------------------------------------------------- the layer
export function layer6(inp: Layer6Input): SessionScores {
  const { ab, ba, norms: n, cfg } = inp;
  const floor = cfg.measurement.facetCoverageFloor;
  const bal = cfg.output.balance;
  const famO = family(n.O);
  const famI = family(n.I);
  if (ab.O === null || ba.O === null || ab.seO === null || ba.seO === null) throw new Error('layer6: both directional scores are required');

  // ---- headline (6.3–6.4), from O_std
  const sAb = scoreBlock(ab.O, ab.seO, famO, n);
  const sBa = scoreBlock(ba.O, ba.seO, famO, n);
  const I = 0.5 * (ab.O + ba.O);
  const seI = 0.5 * (ab.seO + ba.seO);
  const sPair = scoreBlock(I, seI, famO, n, famI.tau);
  sPair.unclipped = 0.5 * (sAb.unclipped + sBa.unclipped);
  sPair.score = roundHalfEven(clip99(sPair.unclipped));
  sPair.numeric = sPair.numeric || (sAb.numeric && sBa.numeric);
  let pairBand = band(cfg, I, seI, n.bandCutsI);
  const cap = roundHalfEven(index(n.bandCutsI[0], famO)) - 1;
  const capBlock = (blk: IndexScore) => {
    blk.capped = true;
    blk.score = Math.min(blk.score, cap);
    blk.hi = Math.min(blk.hi, cap);
    blk.lo = Math.min(blk.lo, blk.hi);
  };
  if (inp.hard.A) capBlock(sAb);
  if (inp.hard.B) capBlock(sBa);
  if (inp.hard.A || inp.hard.B) {
    capBlock(sPair);
    pairBand = cfg.output.bands[0];
  }
  sAb.band = band(cfg, ab.O, ab.seO, n.bandCutsI);
  sBa.band = band(cfg, ba.O, ba.seO, n.bandCutsI);
  if (inp.hard.A) sAb.band = cfg.output.bands[0];
  if (inp.hard.B) sBa.band = cfg.output.bands[0];
  sPair.band = pairBand;

  const delta = ab.O - ba.O;
  const seDelta = Math.hypot(ab.seO, ba.seO);
  const ad = Math.abs(delta);
  const balanceBand: BalanceBand = ad < bal.small || ad <= bal.z * seDelta ? 'BALANCED' : ad >= bal.large ? 'NOTABLY_UNEVEN' : 'SOMEWHAT_UNEVEN';
  const M = inp.selectivity ?? { A: null, B: null };
  let split: SessionScores['balance']['split'] = null;
  if (M.A !== null && M.B !== null) {
    const standards = M.A - M.B;
    const fit = ab.O - M.A - (ba.O - M.B);
    split = Math.abs(standards) > 2 * Math.abs(fit) ? 'STANDARDS' : Math.abs(fit) > 2 * Math.abs(standards) ? 'FIT' : 'BOTH';
  }
  const sel = (m: number | null) => (m === null ? null : roundHalfEven(100 * phi((n.selectivity.mean - m) / n.selectivity.sd)));

  // ---- dimensions (6.5)
  const dimensions = {} as Record<Component, DimensionScores>;
  for (const d of COMPONENTS) {
    const fam = family(n.dims[d]);
    const x = ab.dims[d];
    const y = ba.dims[d];
    const okX = x && !x.suppressed && x.D !== null && x.SE !== null;
    const okY = y && !y.suppressed && y.D !== null && y.SE !== null;
    const isDim = d !== 'PN';
    const cuts = isDim ? cfg.output.dimensionCutPoints[d as Dim] : null;
    const a = okX ? scoreBlock(x.D as number, x.SE as number, fam, n) : null;
    const b = okY ? scoreBlock(y.D as number, y.SE as number, fam, n) : null;
    if (a && cuts) a.band = band(cfg, a.raw, a.se, cuts);
    if (b && cuts) b.band = band(cfg, b.raw, b.se, cuts);
    let shared: IndexScore | null = null;
    if (isDim && a && b) {
      const tauPair = Math.sqrt(Math.max(0, n.dims[d].sigma ** 2 * ((1 + n.rhoDir) / 2) - n.dims[d].mse2));
      shared = scoreBlock(0.5 * (a.raw + b.raw), 0.5 * (a.se + b.se), fam, n, tauPair);
      shared.unclipped = 0.5 * (a.unclipped + b.unclipped);
      shared.score = roundHalfEven(clip99(shared.unclipped));
      shared.numeric = shared.numeric || (a.numeric && b.numeric);
      shared.band = band(cfg, shared.raw, shared.se, cuts!);
    }
    const grade = isDim ? (inp.grades[d as Dim] ?? null) : null;
    const weakestLink = [ab, ba].some((dir) =>
      dir.rows.some((r) => r.dim === d && REPAIR_FACETS.has(r.facet) && r.s !== null && r.c >= floor && r.s < 0.4),
    );
    dimensions[d] = {
      ab: a,
      ba: b,
      shared,
      band: shared?.band ?? null,
      grade,
      mutualityForA: a && b ? mutuality(a.raw, b.raw, a.se, b.se, n, bal) : null,
      gapPoints: a && b ? roundHalfEven(a.unclipped - b.unclipped) : null,
      considerationMarker: inp.considerationDims.includes(d),
      weakestLink,
    };
  }

  // ---- headline grades: weighted median of active dimension grades (viewer weights; overall = mean of both)
  const gradeItems = (W: Partial<Record<Component, number>>) =>
    DIMS.filter((d) => dimensions[d].grade && W[d] !== undefined).map((d) => ({ grade: dimensions[d].grade as Grade, w: W[d]! }));
  const meanW: Partial<Record<Component, number>> = {};
  for (const d of DIMS) if (ab.W[d] !== undefined || ba.W[d] !== undefined) meanW[d] = 0.5 * ((ab.W[d] ?? 0) + (ba.W[d] ?? 0));

  // ---- per person: priority map, attribution, Partner Needs
  const person = (who: 'A' | 'B', dir: DirectionInput, side: 'ab' | 'ba'): PersonScores => {
    const tw = COMPONENTS.reduce((s, k) => s + (dir.W[k] ?? 0), 0) || 1;
    const priorityMap: Partial<Record<Component, Quadrant>> = {};
    const weights: Partial<Record<Component, number>> = {};
    for (const k of COMPONENTS) {
      const sc = dimensions[k][side];
      if (dir.W[k] === undefined || !sc) continue;
      weights[k] = dir.W[k]! / tw;
      priorityMap[k] = `${weights[k]! > 1 / 7 ? 'HIGH' : 'LOW'}_${sc.unclipped >= 50 ? 'HIGH' : 'LOW'}` as Quadrant;
    }
    const at = attribution(dir, n, floor);
    return {
      priorityMap,
      weights,
      waterfall: at.waterfall,
      facets: at.facets,
      dimBase: at.dimBase,
      partnerNeedsRows: partnerNeeds(dir, n, floor),
      customMet: inp.custom?.[who] ?? { met: 0, total: 0 },
      selectivityPercentile: sel(M[who]),
      constraints: inp.constraints?.[who] ?? [],
      qualityGrade: inp.quality?.[who] ?? 'Good',
      coverage: inp.coverage?.[who] ?? 1,
    };
  };

  // ---- signature (6.7): shared scores that pass the gate with Medium or High confidence
  const eligible = DIMS.filter((d) => dimensions[d].shared?.numeric && (dimensions[d].grade === 'Medium' || dimensions[d].grade === 'High'))
    .map((d) => [d, dimensions[d].shared!.unclipped] as const)
    .sort((p, q) => q[1] - p[1]);
  const last = eligible[eligible.length - 1];
  const signature = {
    anchors: eligible.length >= 2 ? eligible.slice(0, 2).map(([d]) => d) : [],
    growth: eligible.length > 2 && last && last[1] < 50 ? last[0] : null,
  };

  return {
    scoringVersion: inp.versions.scoring,
    normsVersion: n.version,
    questionnaireVersion: inp.versions.questionnaire,
    overall: { ...sPair, band: pairBand, grade: weightedMedianGrade(gradeItems(meanW)) },
    aToB: { ...sAb, grade: weightedMedianGrade(gradeItems(ab.W)) },
    bToA: { ...sBa, grade: weightedMedianGrade(gradeItems(ba.W)) },
    balance: { band: balanceBand, gapPoints: roundHalfEven(famO.b * delta), split },
    dimensions,
    perPerson: { A: person('A', ab, 'ab'), B: person('B', ba, 'ba') },
    signature,
    pairConstraintState: inp.pairConstraintState,
    considerationDims: [...new Set(inp.considerationDims)],
  };
}

export type DeclaredBoundaries = Partial<Record<BoundaryRow, { severity: Severity; confirmed: boolean }>>;
