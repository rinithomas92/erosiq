// Layer 1 (Math v4 §1): quality gates, acquiescence correction, Kelley shrinkage, coverage.
import { hiddenItems } from './branches';
import { clip, isNum, mean, type Params } from './operators';
import type { Estimate, ParticipantProfile, Quality, ScoringConfig } from './types';

export interface Measured {
  raw: ParticipantProfile;
  ans: ParticipantProfile['answers'];
  acq: number;
  est: Record<string, Estimate | null>;
  quality: Quality;
  /** Branched items not shown to this person (D-048). */
  hidden: Set<string>;
}

/** ACQ = mean over facets keyed both ways of (mean raw + items + mean raw R items)/2 - 0.5. Agreement items only (D-023). */
export function acquiescence(cfg: ScoringConfig, ans: ParticipantProfile['answers']): number {
  const vals: number[] = [];
  for (const spec of Object.values(cfg.facets)) {
    const pos: number[] = [];
    const rev: number[] = [];
    for (const [i, k, kind] of spec.items) {
      const v = ans[i];
      if (kind !== 'A' || !isNum(v)) continue;
      (k === '+' ? pos : rev).push(v);
    }
    if (pos.length && rev.length) vals.push(0.5 * (mean(pos) + mean(rev)) - 0.5);
  }
  return vals.length ? mean(vals) : 0;
}

/** x~ = rho*xbar + (1-rho)*mu, SE = sigma_T*sqrt(1-rho); rho by Spearman-Brown on items answered, or 0.60 anchored. */
export function estimate(p: Params, ans: ParticipantProfile['answers'], name: string, acq: number): Estimate | null {
  const spec = p.cfg.facets[name]!;
  const xs: number[] = [];
  const used: string[] = [];
  for (const [item, key, kind] of spec.items) {
    let v = ans[item];
    if (!isNum(v)) continue;
    if (kind === 'A') v = clip(v - acq);
    xs.push(key === 'R' ? 1 - v : v);
    used.push(item);
  }
  const n = xs.length;
  if (n === 0) return null;
  const rb = p.m.rBar;
  const rho = spec.anchored ? p.m.rhoAnchored : (n * rb) / (1 + (n - 1) * rb);
  const mu = spec.prior === 'cap' ? p.m.muCapacity : p.m.muPreference;
  const nCore = spec.items.filter(([i]) => !i.startsWith('D')).length || 1;
  return { x: rho * mean(xs) + (1 - rho) * mu, se: p.m.sigmaT * Math.sqrt(1 - rho), c: Math.min(1, n / nCore), rho, items: used };
}

/** Quality grade (Math v4 §1.1): attention checks, acquiescence, long strings, fast responding. */
export function quality(p: Params, prof: ParticipantProfile, acq: number): Quality {
  const ans = prof.answers;
  let failures = 0;
  for (const [k, want] of Object.entries(p.cfg.attentionChecks)) {
    const v = ans[k];
    if (isNum(v) && Math.abs(v - want) > 1e-9) failures++;
  }
  let run = 0;
  let best = 0;
  let prev: number | null = null;
  for (const item of p.cfg.agreementOrder) {
    const v = ans[item];
    if (!isNum(v)) continue;
    run = prev !== null && Math.abs(v - prev) < 1e-12 ? run + 1 : 1;
    prev = v;
    best = Math.max(best, run);
  }
  const longString = best >= p.m.longStringRun;
  const med = prof.medianResponseMs;
  const fast = isNum(med) && med < p.m.fastMedianMs;
  const grade =
    failures >= 2 || (longString && fast) ? 'Poor' : failures === 1 || Math.abs(acq) > p.m.acqFlag || longString ? 'Caution' : 'Good';
  return { grade, acq, attentionFailures: failures, longestRun: best, longString, fast };
}

export function measure(p: Params, prof: ParticipantProfile): Measured {
  // D-048: an answer to a branch that is not shown (e.g. left over from before its trigger changed) is ignored.
  const hidden = hiddenItems(p.cfg, prof.answers, prof.intention);
  const ans = hidden.size ? Object.fromEntries(Object.entries(prof.answers).filter(([k]) => !hidden.has(k))) : prof.answers;
  const acq = acquiescence(p.cfg, ans);
  const est: Record<string, Estimate | null> = {};
  for (const k of Object.keys(p.cfg.facets)) est[k] = estimate(p, ans, k, acq);
  return { raw: prof, ans, acq, est, quality: quality(p, prof, acq), hidden };
}
