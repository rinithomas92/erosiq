// The couple report PDFs (Prompt 1, Phase 3 tests): made for every fixture with the same code the routes use,
// then read back with pdf.js. Checks page count, no blank pages, key numbers and names in the text, fonts
// embedded, charts and cards not cut across a page break, and the taint check on the extracted text.
// The files are saved under test-results/pdf/ so they can be opened.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { readPdf, type PdfFacts } from './pdf-extract';

vi.mock('server-only', () => ({}));

const OUT = path.join(process.cwd(), 'test-results', 'pdf');
const cache = new Map<string, Promise<{ bytes: Uint8Array; facts: PdfFacts }>>();

async function make(id: number, kind: 'couple' | 'private', as: 'A' | 'B' = 'A') {
  const key = `${id}-${kind}-${as}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      (async () => {
        const { fixture } = await import('@/server/domain/couple-fixtures');
        const { coupleReportPdf, privateReportPdf } = await import('./render');
        const fx = fixture(id)!;
        const sessionId = `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`;
        const out = kind === 'couple' ? await coupleReportPdf(fx.couple, sessionId, new Date('2026-10-26T10:00:00Z')) : await privateReportPdf(as === 'A' ? fx.privateA : fx.privateB, fx.couple, sessionId);
        mkdirSync(OUT, { recursive: true });
        writeFileSync(path.join(OUT, `fixture-${String(id).padStart(2, '0')}-${kind}${kind === 'private' ? `-${as}` : ''}.pdf`), out.bytes);
        return { bytes: out.bytes, facts: await readPdf(out.bytes) };
      })(),
    );
  }
  return cache.get(key)!;
}

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const T = 120_000;

describe('couple PDF (Together)', () => {
  it.each(ALL)('fixture %i: sensible length, no blank page, fonts embedded', async (id) => {
    const { facts } = await make(id, 'couple');
    expect(facts.pages.length, 'pages').toBeGreaterThanOrEqual(10);
    expect(facts.pages.length, 'pages').toBeLessThanOrEqual(24);
    facts.pages.forEach((p, i) => expect(p.length, `page ${i + 1} is blank`).toBeGreaterThan(40));
    expect(facts.fonts.embedded).toBeGreaterThan(0);
    expect(facts.fonts.unembeddedStandard, 'unembedded standard fonts').toEqual([]);
    const all = facts.pages.join(' ');
    expect(all).not.toMatch(/\bNaN\b|\bundefined\b|\bnull\b|\[object|%|\bpercent|\bmatch\b|\bwill\b/i);
  }, T);

  it('golden pair: names, numbers, footer, last page notice', async () => {
    const { facts } = await make(1, 'couple');
    const all = facts.pages.join(' ');
    for (const s of ['Alex & Jamie', 'Your Story Together', '68', '57', '79', 'Somewhere between 60 and 76', '68 is the average of the two arrows: 57 and 79.', 'Written for Alex & Jamie', 'Session 00000000', 'Contents']) {
      expect(all, s).toContain(s);
    }
    expect(facts.pages[facts.pages.length - 1]).toContain('describes how two sets of answers line up');
    expect(facts.pages.every((p) => /Page \d+ of \d+/.test(p))).toBe(true);
    // Every fold is open: the numbers are printed.
    expect(all).toContain('Show the numbers');
    expect(all).toContain('46–68');
    expect(facts.meta.title).toBe('ErosIQ-Alex-and-Jamie-00000000');
  }, T);

  it('capped pair never prints the average sentence', async () => {
    const { facts } = await make(2, 'couple');
    const all = facts.pages.join(' ');
    expect(all).toContain('limited by a non-negotiable');
    expect(all).not.toMatch(/is the average of the two arrows: \d/);
    expect(all).not.toMatch(/between (\d+) and \1\b/);
  }, T);

  it('long and Devanagari names are drawn with a font that has the glyphs', async () => {
    const { facts } = await make(10, 'couple');
    const all = facts.pages.join(' ');
    expect(all).toContain('आरव');
    expect(facts.fonts.names.some((n) => /NotoSansDevanagari/i.test(n))).toBe(true);
    expect(facts.meta.title).toMatch(/^ErosIQ-Maximilian-Alexander-Chr-and-आरव-/);
  }, T);

  it('keeps each chart and card on one page', async () => {
    for (const id of [1, 3, 10]) {
      const { facts } = await make(id, 'couple');
      const pageOf = (s: string) => facts.pages.map((p, i) => (p.includes(s) ? i : -1)).filter((i) => i >= 0);
      // Gauge: tick label and "out of 100" together.
      const g = pageOf('50 = typical couple');
      expect(g.length, 'gauge page').toBeGreaterThan(0);
      expect(pageOf('out of 100')).toContain(g[0]);
      // Flower: all six petal labels on the same page.
      const flower = ['Ideas', 'Emotions', 'Affection', 'Conflict', 'Values', 'Spirit'].map((s) => new Set(pageOf(s)));
      expect([...flower[0]!].some((pg) => flower.every((set) => set.has(pg))), `flower split (fixture ${id})`).toBe(true);
      // Each area card starts ("# n") and ends ("Together: ...") on the same page.
      facts.pages.forEach((p, i) => {
        const starts = (p.match(/# ?\d/g) ?? []).length;
        const ends = (p.match(/Together: [^.]*\./g) ?? []).length;
        expect(Math.abs(starts - ends), `an area card is cut on page ${i + 1} (fixture ${id})`).toBeLessThanOrEqual(0);
      });
    }
  }, T);

  it('keeps the other person’s private inputs out of the file', async () => {
    const { fixture } = await import('@/server/domain/couple-fixtures');
    const fx = fixture(1)!;
    const { facts } = await make(1, 'couple');
    const all = facts.pages.join(' ');
    for (const v of [...Object.values(fx.privateA.priorities), ...Object.values(fx.privateB.priorities)]) if (v.weight !== null) expect(all).not.toContain(String(v.weight));
    expect(all).not.toContain('Healthy relationships');
    expect(all).not.toContain('Your priorities');
  }, T);
});

describe('private PDF (Just for you)', () => {
  it.each([1, 3, 7, 10])('fixture %i: opens with the reader’s own pages and no blank page', async (id) => {
    const { facts } = await make(id, 'private', 'A');
    expect(facts.pages.length).toBeGreaterThanOrEqual(2);
    expect(facts.pages.length).toBeLessThanOrEqual(8);
    facts.pages.forEach((p, i) => expect(p.length, `page ${i + 1} is blank`).toBeGreaterThan(40));
    const all = facts.pages.join(' ');
    for (const s of ['Just for you', 'Your priorities', 'Your must-haves', 'Your boundaries', 'How specific your preferences are', 'Healthy relationships', 'Private pages for']) expect(all, s).toContain(s);
    expect(all).not.toMatch(/\bNaN\b|\bundefined\b|\bnull\b|%|\bpercent|\bwill\b/i);
    expect(facts.fonts.unembeddedStandard).toEqual([]);
  }, T);

  it('shows the same pages for both people and never the partner’s private rows', async () => {
    const a = await make(1, 'private', 'A');
    const b = await make(1, 'private', 'B');
    for (const f of [a.facts, b.facts]) expect(f.pages.length).toBeGreaterThanOrEqual(2);
    expect(a.facts.pages[0]).toContain('Private pages for Alex');
    expect(b.facts.pages[0]).toContain('Private pages for Jamie');
    const { fixture } = await import('@/server/domain/couple-fixtures');
    const fx = fixture(1)!;
    // A's weights appear only in A's own file (as priority codes, never as numbers) and B's are absent from A's.
    const textA = a.facts.pages.join(' ');
    for (const v of Object.values(fx.privateB.priorities)) if (v.weight !== null) expect(textA).not.toContain(String(v.weight));
  }, T);
});
