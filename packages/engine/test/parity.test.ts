// Engine parity (technical architecture - mvp.md, "Verification against the Python reference"):
// facet fits, dimension scores and the index must match the oracle to 1e-9; bands and states exactly.
// Vectors: tools/reference-engine/golden.py → test/golden/vectors.json.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { score } from '../src/output';
import { erfc, phi } from '../src/uncertainty';
import type { ParticipantProfile, ScoringConfig } from '../src/types';

const here = import.meta.dirname;
const cfg = JSON.parse(readFileSync(path.join(here, '../../content/scoring/v4.0.0.json'), 'utf8')) as ScoringConfig;
const golden = JSON.parse(readFileSync(path.join(here, 'golden/vectors.json'), 'utf8')) as {
  scoringVersion: string;
  vectors: { name: string; a: ParticipantProfile; b: ParticipantProfile; expected: unknown }[];
  phi: [number, number, number][];
};

const TOL = 1e-9;

/** Deep compare: numbers within TOL, everything else exact. `items` audit lists exist only on the TS side. */
function diff(actual: unknown, expected: unknown, at: string, out: string[]) {
  if (out.length > 20) return;
  if (typeof expected === 'number' && typeof actual === 'number') {
    if (!(Math.abs(actual - expected) <= TOL)) out.push(`${at}: ${actual} vs ${expected} (Δ ${actual - expected})`);
    return;
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) {
      out.push(`${at}: length ${Array.isArray(actual) ? actual.length : typeof actual} vs ${expected.length}`);
      return;
    }
    expected.forEach((e, i) => diff(actual[i], e, `${at}[${i}]`, out));
    return;
  }
  if (expected && typeof expected === 'object') {
    if (!actual || typeof actual !== 'object') {
      out.push(`${at}: ${JSON.stringify(actual)} vs object`);
      return;
    }
    const a = actual as Record<string, unknown>;
    const e = expected as Record<string, unknown>;
    const keys = new Set([...Object.keys(e), ...Object.keys(a).filter((k) => k !== 'items')]);
    for (const k of keys) {
      if (!(k in e)) out.push(`${at}.${k}: unexpected key`);
      else if (!(k in a)) out.push(`${at}.${k}: missing`);
      else diff(a[k], e[k], `${at}.${k}`, out);
    }
    return;
  }
  if (actual !== expected) out.push(`${at}: ${JSON.stringify(actual)} vs ${JSON.stringify(expected)}`);
}

describe('golden vectors from the Python oracle', () => {
  it('cover the same scoring version', () => {
    expect(golden.scoringVersion).toBe(cfg.version);
    expect(golden.vectors.length).toBeGreaterThanOrEqual(200);
  });

  it.each(golden.vectors.map((v) => [v.name, v] as const))('%s matches to 1e-9', (_name, v) => {
    const problems: string[] = [];
    diff(JSON.parse(JSON.stringify(score(v.a, v.b, cfg))), v.expected, 'result', problems);
    expect(problems).toEqual([]);
  });
});

describe('normal CDF port (JavaScript has no erf)', () => {
  it.each(golden.phi)('phi(%s) matches the oracle and math.erfc', (z, oraclePhi, pyErfc) => {
    expect(Math.abs(phi(z) - oraclePhi)).toBeLessThan(1e-15);
    expect(Math.abs(phi(z) - pyErfc)).toBeLessThan(1e-15);
  });
  it('erfc is symmetric and bounded', () => {
    for (const x of [-6, -1, 0, 1, 2.999, 3, 3.001, 7]) {
      expect(erfc(x) + erfc(-x)).toBeCloseTo(2, 14);
      expect(erfc(x)).toBeGreaterThanOrEqual(0);
    }
  });
});
