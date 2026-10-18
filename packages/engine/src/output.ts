// Layer 5 (Math v4 §5): shared scores, band display, balance, confidence. Bands only; no number leaves here
// for display, and directional scores stay internal.
import { Params } from './operators';
import { phi } from './uncertainty';
import { measure } from './measurement';
import { directional } from './aggregate';
import { DIMS, type BandDisplay, type Dim, type EngineResult, type ParticipantProfile, type PairResult, type ScoringConfig, type SharedDimension } from './types';

const STATE_RANK = { CLEAR: 0, DISCUSS: 1, SOFT: 2, HARD: 3 } as const;
const GRADES = ['Low', 'Medium', 'High'] as const;

/** Display rule (Math v4 §5.4): one band if its probability ≥ 0.6, else the two most probable adjacent bands. */
export function display(cfg: ScoringConfig, value: number, se: number | null, cuts: readonly [number, number]): BandDisplay {
  const bands = cfg.output.bands;
  let probs: number[];
  if (se === null || se <= 0) {
    const k = cuts.filter((c) => value >= c).length;
    probs = bands.map((_, i) => (i === k ? 1 : 0));
  } else {
    const edges = [-Infinity, ...cuts, Infinity];
    const cdf = edges.map((e) => (e === -Infinity ? 0 : e === Infinity ? 1 : phi((e - value) / se)));
    probs = bands.map((_, i) => cdf[i + 1]! - cdf[i]!);
  }
  const argmax = (idx: number[]) => idx.reduce((best, i) => (probs[i]! > probs[best]! ? i : best), idx[0]!);
  const k = argmax(bands.map((_, i) => i));
  let lo = k;
  let hi = k;
  if (probs[k]! < cfg.output.displayProbability) {
    const j = argmax([k - 1, k + 1].filter((x) => x >= 0 && x < bands.length));
    lo = Math.min(k, j);
    hi = Math.max(k, j);
  }
  return { lower: bands[lo]!, upper: bands[hi]!, probabilities: probs };
}

function grade(cfg: ScoringConfig, C: number, SE: number): number {
  const cf = cfg.output.confidence;
  if (C >= cf.high.coverage && SE <= cf.high.se) return 2;
  if (C >= cf.medium.coverage && SE <= cf.medium.se) return 1;
  return 0;
}

/** Scores two normalised profiles. Pure: same inputs, same output, no I/O. */
export function score(a: ParticipantProfile, b: ParticipantProfile, cfg: ScoringConfig, opts: { kappa?: number } = {}): EngineResult {
  const p = new Params(cfg);
  const kappa = opts.kappa ?? cfg.uncertainty.kappa;
  const A = measure(p, a);
  const B = measure(p, b);
  const ab = directional(p, A, B, kappa);
  const ba = directional(p, B, A, kappa);
  const out = cfg.output;
  const qa = A.quality.grade;
  const qb = B.quality.grade;

  const dimensions = {} as Record<Dim, SharedDimension>;
  for (const dim of DIMS) {
    const x = ab.dims[dim];
    const y = ba.dims[dim];
    if (x.suppressed || y.suppressed) {
      dimensions[dim] = { D: null, SE: null, C: Math.min(x.C, y.C), band: null, confidence: null };
      continue;
    }
    const D = 0.5 * ((x.D as number) + (y.D as number));
    const SE = 0.5 * ((x.SE as number) + (y.SE as number));
    const C = Math.min(x.C, y.C);
    let g = grade(cfg, C, SE);
    const catN = x.cat + y.cat;
    const unsN = x.unsure + y.unsure;
    if (qa === 'Caution' || qb === 'Caution' || (catN > 0 && unsN / catN > out.unsureShareDrop)) g = Math.max(0, g - 1);
    if (qa === 'Poor' || qb === 'Poor') g = 0;
    dimensions[dim] = { D, SE, C, band: display(cfg, D, SE, out.dimensionCutPoints[dim]), confidence: GRADES[g]! };
  }

  const all = [...ab.considerations, ...ba.considerations];
  let pair: PairResult | null = null;
  if (ab.O !== null && ba.O !== null) {
    const I = 0.5 * (ab.O + ba.O);
    const seI = 0.5 * ((ab.seO as number) + (ba.seO as number));
    const delta = ab.O - ba.O;
    const seDelta = Math.hypot(ab.seO as number, ba.seO as number);
    let band = display(cfg, I, seI, out.pairCutPoints);
    const uncapped = { lower: band.lower, upper: band.upper };
    const hards = all.filter((c) => c.state === 'HARD');
    const capped = hards.length > 0;
    const capNote: string[] = [];
    if (capped) {
      band = { lower: out.bands[0], upper: out.bands[0], probabilities: band.probabilities };
      // D-040: explain the cap wherever the owning dimension's band (or, for a limit with no shared
      // dimension, the uncapped pair band) is higher than the capped band. Copy: PAIR-CAP-01.
      for (const c of hards) {
        const sd = (dimensions as Record<string, SharedDimension | undefined>)[c.dimension];
        const refBand = sd?.band ? sd.band.upper : uncapped.upper;
        if (out.bands.indexOf(refBand) > 0 && !capNote.includes(c.dimension)) capNote.push(c.dimension);
      }
      capNote.sort();
    }
    const bal = out.balance;
    const ad = Math.abs(delta);
    const balance = ad < bal.small || ad <= bal.z * seDelta ? 'Balanced' : ad >= bal.large ? 'Notably uneven' : 'Somewhat uneven';
    pair = { I, seI, delta, seDelta, band, uncapped, capped, capNote, balance };
  }
  const worst = Math.max(0, ...all.map((c) => STATE_RANK[c.state]));
  const constraintState = (Object.keys(STATE_RANK) as (keyof typeof STATE_RANK)[]).find((k) => STATE_RANK[k] === worst)!;

  return {
    scoringVersion: cfg.version,
    kappa,
    quality: { A: A.quality, B: B.quality },
    reviewBeforeReport: { A: qa === 'Poor', B: qb === 'Poor' },
    directions: { AB: ab, BA: ba },
    dimensions,
    pair,
    constraintState,
  };
}
