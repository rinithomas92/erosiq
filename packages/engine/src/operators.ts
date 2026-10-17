// Layer 2 building blocks (Math v4 §2.1): the piecewise-linear kernel and its parameters.
import type { CatMatrix, ScoringConfig, AnswerValue } from './types';

export const isNum = (v: unknown): v is number => typeof v === 'number';
export const clip = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);

export function mean(xs: readonly number[]): number {
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

/** psi(d; tau, delta): full credit within tau, linear fall over delta, then zero. Same branch order as the reference. */
export function psi(d: number, t: number, dl: number): number {
  if (d <= t) return 1;
  if (d >= t + dl) return 0;
  return 1 - (d - t) / dl;
}

export class Params {
  constructor(readonly cfg: ScoringConfig) {}
  get o() {
    return this.cfg.operators;
  }
  get m() {
    return this.cfg.measurement;
  }
  get ag() {
    return this.cfg.aggregation;
  }
  /** tau(i) = 0.375 - 0.25 i */
  tau(i: number) {
    return this.o.tauMax - this.o.tauSlope * i;
  }
  /** t(i) = 0.35 + 0.40 i */
  thr(i: number) {
    return this.o.thrBase + this.o.thrSlope * i;
  }
  /** m(i) = 0.5 + i */
  mod(i: number) {
    return this.ag.modulatorBase + i;
  }
}

/** CAT-S lookup: WILD fits anything; UNSURE is the negotiable column; null = not scorable. */
export function catFit(mx: CatMatrix, a: AnswerValue | undefined, b: AnswerValue | undefined): number | null {
  if (a == null || b == null || a === 'PNS' || b === 'PNS') return null;
  if (a === 'WILD' || b === 'WILD') return 1;
  if ((a === 'UNSURE' || b === 'UNSURE') && !mx.codes.includes('UNSURE')) return 0.5;
  if (typeof a !== 'string' || typeof b !== 'string') return null;
  const i = mx.codes.indexOf(a);
  const j = mx.codes.indexOf(b);
  if (i < 0 || j < 0) return null;
  return mx.m[i]![j]!;
}

/** DISC-A: psi on the signed gap with separate spans below and above (Math v4 §2.3). */
export function discA(p: Params, w: number, e: number, tau: number): number {
  if (e < w) return psi(w - e, tau, p.o.discDeltaMinus);
  return psi(e - w, tau, p.o.discDeltaPlus);
}

/** Rank-sum priority weights with tied ranks, blended with equal weights by lambda (Math v4 §3.3).
 *  Port of the reference engine's rank_weights, including its stable-sort tie handling. */
export function rankWeights(ratings: readonly number[], lam: number): number[] {
  const n = ratings.length;
  const order = [...Array(n).keys()].sort((x, y) => -ratings[x]! - -ratings[y]!);
  const ranks = new Array<number>(n).fill(0);
  let pos = 0;
  while (pos < n) {
    let j = pos;
    while (j + 1 < n && ratings[order[j + 1]!] === ratings[order[pos]!]) j++;
    const avg = (pos + 1 + j + 1) / 2;
    for (let q = pos; q <= j; q++) ranks[order[q]!] = avg;
    pos = j + 1;
  }
  let tot = 0;
  for (let r = 1; r <= n; r++) tot += n + 1 - r;
  return ranks.map((r) => (1 - lam) / n + (lam * (n + 1 - r)) / tot);
}
