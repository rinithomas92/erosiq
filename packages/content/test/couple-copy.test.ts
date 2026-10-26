// Copy lint for the couple report (Prompt 1 "Copy lint test"): banned words, sentence length, leftover markers,
// slot syntax, and that every key referenced from code exists. A gap fails the build; it never renders blank.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { COUPLE_COPY, slotsOf, t } from '../src/couple-copy';

const BANNED: [RegExp, string][] = [
  [/%/, 'percent sign'],
  [/\bpercent(age)?\b/i, 'percent'],
  [/\bprobabilit/i, 'probability'],
  [/\bchances?\b/i, 'chance'],
  [/\bwill\b/i, '"will" (reads as a prediction)'],
  [/\bmatch(es|ed|ing)?\b/i, 'match'],
  [/\bsoul\s?-?mates?\b/i, 'soulmate'],
  [/likely to last/i, 'likely to last'],
  [/\bcompatible\b/i, 'compatible as a verdict'],
  [/\bpredict(s|ed|ion|ions)?\b/i, 'predict'],
  [/\bperfect\b/i, 'perfect'],
];
// "predict" appears only in the non-prediction notices, where it is negated.
const NEGATED = /\b(not|cannot|can’t|isn’t|is not)\b[^.]*\b(forecast|predict\w*|tell you)\b/i;

const MAX_WORDS = 24;
const words = (s: string) => s.replace(/\{\w+\}/g, 'x').split(/\s+/).filter(Boolean).length;

describe('couple copy library', () => {
  const entries = Object.entries(COUPLE_COPY);

  it('has no banned words', () => {
    for (const [k, v] of entries) {
      for (const [re, why] of BANNED) {
        if (re.test(v) && !(why === 'predict' && NEGATED.test(v))) throw new Error(`${k}: banned ${why}: "${v}"`);
      }
    }
  });

  it('keeps sentences short', () => {
    for (const [k, v] of entries) {
      if (k === 'SAFETY.NOTE') continue; // placeholder, rewritten by the owner
      for (const sentence of v.split(/(?<=[.!?])\s+/)) expect(words(sentence), `${k}: ${sentence}`).toBeLessThanOrEqual(MAX_WORDS);
    }
  });

  it('has no leftover markers or malformed slots', () => {
    for (const [k, v] of entries) {
      expect(v, k).not.toMatch(/\{\{|\}\}|\[\[|\]\]|TODO|TBD|undefined|NaN/);
      const open = (v.match(/\{/g) ?? []).length;
      const close = (v.match(/\}/g) ?? []).length;
      expect(open, k).toBe(close);
      for (const m of v.matchAll(/\{([^}]*)\}/g)) expect(m[1], k).toMatch(/^[A-Za-z]\w*$/);
      expect(v.trim(), k).toBe(v);
      expect(v, k).not.toBe('');
    }
  });

  it('fills every slot, and throws on a missing key or slot instead of rendering blank', () => {
    for (const [k] of entries) {
      const vars = Object.fromEntries(slotsOf(k).map((s) => [s, 'Alex']));
      expect(t(k, vars)).not.toMatch(/[{}]/);
      for (const s of slotsOf(k)) {
        const rest = { ...vars };
        delete rest[s];
        expect(() => t(k, rest)).toThrow(/not filled/);
      }
    }
    expect(() => t('NO.SUCH.KEY')).toThrow(/missing key/);
    expect(() => t('BIG.RANGE', { lo: Number.NaN, hi: 3 })).toThrow();
  });

  it('has a mirror for every directional line', () => {
    expect(COUPLE_COPY['BIG.ARROW.AB']).toBeTruthy();
    expect(COUPLE_COPY['BIG.ARROW.BA']).toBeTruthy();
    expect(COUPLE_COPY['PN.AB']).toBeTruthy();
    expect(COUPLE_COPY['PN.BA']).toBeTruthy();
    expect(COUPLE_COPY['FLOWER.HALF.AB']).toBeTruthy();
    expect(COUPLE_COPY['FLOWER.HALF.BA']).toBeTruthy();
    // Same line either direction: x and y are filled by the caller for whichever side the line is about.
    for (const k of ['AGG.MOST.NAMED', 'AGG.SOME.NAMED', 'AGG.FEW.NAMED', 'LEV.STRENGTH.NAMED', 'LEV.TYPICAL.NAMED', 'MUTUAL.LEANS.LINE']) {
      expect(slotsOf(k)).toContain('x');
    }
  });

  it('never states the average identity for a capped score', () => {
    expect(COUPLE_COPY['BIG.AVERAGE.CAPPED']).toMatch(/limited by a non-negotiable/);
    expect(COUPLE_COPY['BIG.AVERAGE.CAPPED']).toMatch(/lower than the average/);
    expect(COUPLE_COPY['BIG.AVERAGE.CAPPED']).not.toMatch(/is the average of/);
  });

  it('has the illustration alt text for every area and state', () => {
    for (const a of ['INT', 'PSY', 'AFF', 'CON', 'VAL', 'SPI', 'PN']) {
      for (const s of ['IN_SYNC', 'CLOSE', 'DIFFERENT', 'FAR', 'NOT_ENOUGH']) expect(COUPLE_COPY[`ILLUS.${a}.${s}.ALT`], `${a}.${s}`).toBeTruthy();
    }
  });

  it('carries no helpline names or numbers in the safety note (owner supplies verified ones)', () => {
    expect(COUPLE_COPY['SAFETY.NOTE']).toMatch(/needs review/i);
    expect(COUPLE_COPY['SAFETY.NOTE']).not.toMatch(/\d{3,}/);
  });
});

// Every literal t('KEY') in report code must exist.
const ROOT = path.join(import.meta.dirname, '../../../apps/web');
function* walk(dir: string): Generator<string> {
  let names: string[] = [];
  try {
    names = readdirSync(dir);
  } catch {
    return;
  }
  for (const n of names) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\./.test(n)) yield p;
  }
}
describe('copy keys referenced from code', () => {
  it('all exist', () => {
    const missing: string[] = [];
    for (const dir of ['components/report', 'lib/report', 'server/pdf', 'app/(app)/(main)/c']) {
      for (const f of walk(path.join(ROOT, dir))) {
        const src = readFileSync(f, 'utf8');
        for (const m of src.matchAll(/\bt\(\s*'([A-Za-z0-9_.]+)'/g)) if (!(m[1]! in COUPLE_COPY)) missing.push(`${path.relative(ROOT, f)}: ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
