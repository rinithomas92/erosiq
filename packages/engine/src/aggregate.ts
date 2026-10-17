// Layer 3 (Math v4 §3): facet → dimension scores, Partner Needs mixing, priority weights, guardrail,
// and the directional score O (internal only).
import { isNum, mean, rankWeights, type Params } from './operators';
import { Direction } from './facets';
import { boundaries, pnRows } from './constraints';
import { customScores } from './custom';
import type { Measured } from './measurement';
import { COMPONENTS, type Component, type DimensionScore, type DirectionResult, type FacetRecord } from './types';

export function dimensionScores(p: Params, rows: readonly FacetRecord[], kappa: number): Record<Component, DimensionScore> {
  const out = {} as Record<Component, DimensionScore>;
  const floor = p.m.facetCoverageFloor;
  for (const dim of COMPONENTS) {
    const fr = rows.filter((r) => r.dim === dim);
    let elig = 0;
    for (const r of fr) elig += r.w;
    const act = fr.filter((r) => r.s !== null && r.c >= floor && r.w > 0);
    let den = 0;
    for (const r of act) den += r.w * r.c;
    if (elig <= 0 || den <= 0) {
      out[dim] = { D: null, SE: null, C: 0, meanRho: null, suppressed: true, cat: 0, unsure: 0 };
      continue;
    }
    const C = den / elig;
    let num = 0;
    let ss = 0;
    let cat = 0;
    let unsure = 0;
    for (const r of act) num += r.w * r.c * (r.s as number);
    for (const r of act) ss += (r.w * r.c * r.se) ** 2;
    for (const r of act) cat += r.cat;
    for (const r of act) unsure += r.unsure;
    out[dim] = {
      D: num / den,
      SE: (kappa * Math.sqrt(ss)) / den,
      C,
      meanRho: mean(act.map((r) => r.rho as number)),
      suppressed: C < p.ag.dimensionCoverageFloor,
      cat,
      unsure,
    };
  }
  return out;
}

/** Guardrail (Math v4 §3.3): a component with coverage < 0.7 or mean reliability < 0.5 is capped at 1/7;
 *  the excess goes to the others in proportion to their weights (D-027). */
export function guardrail(p: Params, wn: Partial<Record<Component, number>>, dims: Record<Component, DimensionScore>) {
  const cap = 1 / COMPONENTS.length;
  const keys = Object.keys(wn) as Component[];
  const flagged = keys.filter((k) => dims[k].C < p.ag.guardrailCoverage || (dims[k].meanRho ?? 0) < p.ag.guardrailRho);
  const free = keys.filter((k) => !flagged.includes(k));
  if (!flagged.length || !free.length) return { weights: { ...wn }, flagged };
  const out = { ...wn };
  let excess = 0;
  for (const k of flagged) {
    if (out[k]! > cap) {
      excess += out[k]! - cap;
      out[k] = cap;
    }
  }
  let totFree = 0;
  for (const k of free) totFree += out[k]!;
  for (const k of free) out[k] = out[k]! + (excess * out[k]!) / totFree;
  return { weights: out, flagged };
}

export function directional(p: Params, A: Measured, B: Measured, kappa: number): DirectionResult {
  const d = new Direction(p, A, B).build();
  const nuRated = pnRows(d);
  const considerations = boundaries(d);
  const { scored: custom, considerations: cc } = customScores(d);
  considerations.push(...cc);
  const dims = dimensionScores(p, d.rows, kappa);

  // Partner Needs: 14.1 rows + 12.7 criteria, mixed with custom criteria at share pi (Math v4 §3.2).
  const floor = p.m.facetCoverageFloor;
  const actC = custom.filter((q) => q.s !== null && q.c >= floor);
  let pi = 0;
  if (actC.length) {
    let den = 0;
    for (const q of actC) den += q.nu * q.c;
    if (den > 0) {
      let num = 0;
      for (const q of actC) num += q.nu * q.c * (q.s as number);
      const cs = num / den;
      let nuC = 0;
      for (const q of custom) nuC += q.nu;
      pi = nuC + nuRated > 0 ? Math.min(p.cfg.custom.piCap, nuC / (nuC + nuRated)) : 0;
      const pn = dims.PN;
      if (pn.D === null) {
        const cov = nuC > 0 ? den / nuC : 0;
        dims.PN = { D: cs, SE: 0, C: cov, meanRho: 1, suppressed: cov < p.ag.dimensionCoverageFloor, cat: 0, unsure: 0 };
        pi = 1;
      } else {
        pn.D = (1 - pi) * pn.D + pi * cs;
        pn.SE = (1 - pi) * (pn.SE as number);
      }
    }
  }

  const ratings = A.raw.priorities ?? {};
  const r = COMPONENTS.map((k) => (isNum(ratings[k]) ? ratings[k]! : p.o.defaultImportance));
  const wAll = rankWeights(r, p.ag.lambda);
  const keys = COMPONENTS.filter((k) => !dims[k].suppressed);
  let tot = 0;
  for (const k of keys) tot += wAll[COMPONENTS.indexOf(k)]!;
  const wn: Partial<Record<Component, number>> = {};
  if (tot > 0) for (const k of keys) wn[k] = wAll[COMPONENTS.indexOf(k)]! / tot;
  const { weights, flagged } = guardrail(p, wn, dims);
  let O: number | null = null;
  let seO: number | null = null;
  if (keys.length) {
    O = 0;
    let ss = 0;
    for (const k of keys) O += weights[k]! * (dims[k].D as number);
    for (const k of keys) ss += (weights[k]! * (dims[k].SE as number)) ** 2;
    seO = Math.sqrt(ss);
  }
  let elig = 0;
  let act = 0;
  for (const row of d.rows) elig += row.w;
  for (const row of d.rows) if (row.s !== null && row.c >= floor) act += row.w * row.c;
  return {
    facets: d.rows,
    dims,
    weights,
    rawWeights: Object.fromEntries(COMPONENTS.map((k, i) => [k, wAll[i]!])) as Record<Component, number>,
    guardrailed: flagged,
    O,
    seO,
    pi,
    custom,
    considerations,
    coverage: elig ? act / elig : 0,
  };
}
