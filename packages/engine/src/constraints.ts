// Partner Needs rows and Layer 4 (Math v4: Partner Needs, "Non-negotiable constraint layer").
import { catFit, isNum, mean, psi, type Params } from './operators';
import { fd } from './uncertainty';
import type { Direction } from './facets';
import { BOUNDARY_ROWS, type BoundaryRow, type Consideration, type FacetRecord } from './types';

const PN_ROUTE: Record<number, string> = {
  1: 'openness', 2: 'aff_give', 4: 'honesty', 5: 'ambition', 6: 'finresp', 7: 'famorient', 8: 'curiosity',
  9: 'depth', 10: 'adventure', 11: 'nonattack', 12: 'responsive', 13: 'respect', 14: 'active',
};

/** 14.1 rows: FUL-M with threshold t(i), weight nu = i; "Not important" rows are inactive. Returns the sum of A's rated nu. */
export function pnRows(d: Direction): number {
  const { p, eb } = d;
  const o = p.o;
  let nuRated = 0;
  for (let r = 1; r <= 14; r++) {
    const i = d.aa[`14.1.${r}`];
    if (!isNum(i) || i <= 0) continue;
    nuRated += i;
    const t = p.thr(i);
    if (r === 3) {
      const oc = eb['opencomm'];
      const wd = eb['withdraw'];
      if (!oc || !wd) {
        d.add('PN', 'pn3', i, null, 0, 0, null, []);
        continue;
      }
      const f = (ov: number, wv: number) => psi(Math.max(0, t - 0.5 * (ov + 1 - wv)), 0, o.deltaM);
      d.add('PN', 'pn3', i, f(oc.x, wd.x), Math.min(oc.c, wd.c), fd(f, [oc.x, wd.x], [oc.se, wd.se]), Math.min(oc.rho, wd.rho), [...oc.items, ...wd.items]);
      continue;
    }
    const x = eb[PN_ROUTE[r]!];
    if (!x) {
      d.add('PN', `pn${r}`, i, null, 0, 0, null, []);
      continue;
    }
    const f = (xv: number) => psi(Math.max(0, t - xv), 0, o.deltaM);
    d.add('PN', `pn${r}`, i, f(x.x), x.c, fd(f, [x.x], [x.se]), x.rho, x.items);
  }
  return nuRated;
}

type PredState = 'CLEAR' | 'DISCUSS' | 'MISMATCH' | 'MISSING';
type Pred = [PredState, number | null, number];

/** Scalar confirmation (Math v4 §4.2): confirmed iff s + z*SE < cut; an interval straddling the cut is Discuss (D-030). */
function scalarState(p: Params, s: number, se: number): PredState {
  const c = p.cfg.constraints;
  if (s + c.scalarZ * se < c.scalarCut) return 'MISMATCH';
  if (s - c.scalarZ * se < c.scalarCut) return 'DISCUSS';
  return 'CLEAR';
}

function facetLookup(d: Direction, name: string): FacetRecord | null {
  for (const r of d.rows) if (r.facet === name && r.s !== null && r.c >= d.p.m.facetCoverageFloor) return r;
  return null;
}

/** Mean of independent fits; SE = sqrt(sum se^2)/n (D-031). */
function meanFit(rs: (FacetRecord | null)[]): [number | null, number | null] {
  const ok = rs.filter((r): r is FacetRecord => r !== null);
  if (!ok.length) return [null, null];
  let ss = 0;
  for (const r of ok) ss += r.se ** 2;
  return [mean(ok.map((r) => r.s as number)), Math.sqrt(ss) / ok.length];
}

/** One 12.7 row: A's declaration against B's evidence (Math v4 §4.2 predicates a–m). */
export function predicate(d: Direction, row: BoundaryRow): Pred {
  const { p, aa, ba } = d;
  const cons = p.cfg.constraints;
  const catState = (v: unknown, bad: string[]): Pred => {
    if (v == null || v === 'PNS') return ['MISSING', null, 0];
    return bad.includes(v as string) ? ['MISMATCH', 0, 0] : ['CLEAR', 1, 0];
  };
  switch (row) {
    case 'a':
      return catState(ba['12.1'], ['occasionally', 'regularly']);
    case 'b':
      return catState(ba['12.2'], ['occasionally', 'regularly']);
    case 'c': {
      const a = aa['12.3'];
      const b = ba['12.3'];
      if (!isNum(a) || !isNum(b)) return ['MISSING', null, 0];
      return Math.round(Math.abs(a - b) * 4) >= cons.alcoholMismatchSteps ? ['MISMATCH', 0, 0] : ['CLEAR', 1, 0];
    }
    case 'd': {
      const a = aa['9.2'];
      const b = ba['9.2'];
      if (a == null || b == null) return ['MISSING', null, 0];
      if (a === 'UNSURE' || b === 'UNSURE') return ['DISCUSS', 0.5, 0];
      const fit = catFit(p.cfg.matrices.children, a, b);
      if (fit === 0) {
        const bothDef = String(a).startsWith('definitely') && String(b).startsWith('definitely');
        return bothDef ? ['MISMATCH', 0, 0] : ['DISCUSS', 0.5, 0];
      }
      return fit === 0.5 ? ['DISCUSS', 0.5, 0] : ['CLEAR', 1, 0];
    }
    case 'e':
      return catState(ba['9.1'], ['yes-living-with-me', 'yes-not-living-with-me']);
    case 'f':
      return catState(ba['9.3'], ['yes']);
    case 'g': {
      // Timeline evidence (D-032), plus the intention matrix from scoring 4.1.0 (D-049): fit 0 = mismatch,
      // 0.5 = Discuss. With the wireframe options no pair has fit 0, so row g is Discuss-only.
      const a = aa['10.3'];
      const b = ba['10.3'];
      let t: 'CLEAR' | 'DISCUSS' | 'MISSING' = 'MISSING';
      if (isNum(a) && isNum(b)) t = Math.round(Math.abs(a - b) * 2) >= cons.timelineDiscussSteps ? 'DISCUSS' : 'CLEAR';
      else if ((a === 'WILD' || b === 'WILD') && a != null && b != null) t = 'CLEAR';
      const mx = p.cfg.matrices.intention;
      const fit = mx ? catFit(mx, d.A.raw.intention ?? undefined, d.B.raw.intention ?? undefined) : null;
      if (fit === 0) return ['MISMATCH', 0, 0];
      if (fit === 0.5 || t === 'DISCUSS') return ['DISCUSS', 0.5, 0];
      if (t === 'MISSING' && fit === null) return ['MISSING', null, 0];
      return ['CLEAR', 1, 0];
    }
    case 'h': {
      const a = aa['10.1'];
      const b = ba['10.1'];
      if (a == null || b == null || a === 'PNS' || b === 'PNS') return ['MISSING', null, 0];
      const set = new Set([a, b]);
      if (set.size === 2 && set.has('exclusive') && set.has('open-to-non-exclusivity')) return ['MISMATCH', 0, 0];
      if (set.has('UNSURE') || set.has('exclusive-open-to-talking-about-it-later')) return ['DISCUSS', 0.5, 0];
      return ['CLEAR', 1, 0];
    }
    case 'i': {
      if (aa['4.10'] === 'PNS' || ba['4.10'] === 'PNS') return ['MISSING', null, 0];
      const [s, se] = meanFit([facetLookup(d, 'affection'), facetLookup(d, 'int_freq')]);
      if (s === null) return ['MISSING', null, 0];
      return [scalarState(p, s, se!), s, se!];
    }
    case 'j': {
      const a = aa['11.7'];
      const b = ba['11.7'];
      if (a == null || b == null || a === 'PNS' || b === 'PNS') return ['MISSING', null, 0];
      if (a === 'other' || b === 'other') return ['DISCUSS', 0.5, 0];
      return a === b ? ['CLEAR', 1, 0] : ['MISMATCH', 0, 0];
    }
    case 'k': {
      const [s, se] = meanFit([facetLookup(d, 'religiosity'), facetLookup(d, 'partner_practice'), facetLookup(d, 'upbringing')]);
      if (s === null) return ['MISSING', null, 0];
      return [scalarState(p, s, se!), s, se!];
    }
    case 'l': {
      const pa = d.ea['privacy'];
      const pb = d.eb['privacy'];
      if (!pa || !pb) return ['MISSING', null, 0];
      const tau = p.tau(p.o.defaultImportance);
      const f = (av: number, bv: number) => psi(Math.abs(av - bv), tau, p.o.delta);
      const s = f(pa.x, pb.x);
      const se = fd(f, [pa.x, pb.x], [pa.se, pb.se]);
      return [scalarState(p, s, se), s, se];
    }
    case 'm': {
      const a = aa['9.10'];
      const b = ba['9.10'];
      if (a == null || b == null) return ['MISSING', null, 0];
      if (a === 'WILD' || b === 'WILD' || ba['9.11'] === 'possibly') return ['DISCUSS', 0.5, 0];
      return catFit(p.cfg.matrices.living, a, b) === 0 ? ['MISMATCH', 0, 0] : ['CLEAR', 1, 0];
    }
  }
}

/** Severity routing (Math v4 §4.1): Prefer → PN 0.5; Very important (or unconfirmed non-negotiable) → PN 1.0
 *  plus a soft consideration; confirmed non-negotiable → outside the score, evaluated only here. */
export function boundaries(d: Direction): Consideration[] {
  const ag = d.p.ag;
  const out: Consideration[] = [];
  for (const row of BOUNDARY_ROWS) {
    const decl = d.A.raw.boundaries?.[row];
    if (!decl || decl.severity === 'DOESNT_MATTER') continue;
    const [state, fit, se] = predicate(d, row);
    const dimension = d.p.cfg.constraints.rowDimensions[row];
    let label: 'CLEAR' | 'DISCUSS' | 'SOFT' | 'HARD';
    if (decl.severity === 'NON_NEGOTIABLE' && decl.confirmed) {
      label = state === 'MISMATCH' ? 'HARD' : state === 'DISCUSS' || state === 'MISSING' ? 'DISCUSS' : 'CLEAR';
    } else {
      const w = decl.severity === 'PREFER' ? ag.boundaryPreferWeight : ag.boundaryVeryImportantWeight;
      // Missing evidence leaves the criterion unscorable (lowers coverage), never a 0.5 (D-029).
      d.add('PN', `boundary_${row}`, w, state === 'MISSING' ? null : fit, 1, se, 1, ['12.7']);
      if (decl.severity === 'PREFER') continue;
      label = state === 'MISMATCH' ? 'SOFT' : state === 'DISCUSS' || state === 'MISSING' ? 'DISCUSS' : 'CLEAR';
    }
    if (label !== 'CLEAR') out.push({ source: 'boundary', row, dimension, state: label });
  }
  return out;
}
