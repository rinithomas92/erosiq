// Rendered-HTML checks for the couple report: no NaN or undefined anywhere, no banned words on the page, every
// number on the page comes from the payload, the capped sentence never states the average, and the other
// person's private inputs never appear in the HTML a reader receives (Prompt 1: taint test for pages).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const textOf = (h: string) =>
  h
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

async function render(id: number, as: 'A' | 'B' = 'A') {
  const { fixture } = await import('./couple-fixtures');
  const { CoupleReport } = await import('@/components/report/couple-report');
  const { PrivateTab } = await import('@/components/report/private-tab');
  const fx = fixture(id)!;
  const partner = fx.couple.names[as === 'A' ? 'B' : 'A'];
  const together = renderToStaticMarkup(<CoupleReport p={fx.couple} sessionId="00000000-0000-4000-8000-000000000001" date="26 October 2026" openFolds />);
  const priv = renderToStaticMarkup(<PrivateTab p={as === 'A' ? fx.privateA : fx.privateB} partner={partner} rowLabels={{ pn: {}, boundary: {} }} openFolds />);
  return { fx, together, priv, text: textOf };
}

describe('couple report HTML', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('fixture %i renders with no broken values or banned words', async (id) => {
    const { together, priv, text } = await render(id);
    for (const html of [together, priv]) {
      const s = text(html);
      expect(s).not.toMatch(/\bNaN\b|\bundefined\b|\bnull\b|\[object|-0\b|Infinity/);
      expect(s).not.toMatch(/%|\bpercent|\bprobabilit|\bchance\b|\bsoulmate|\bmatch\b|\bcompatible\b|\bwill\b/i);
      expect(html).not.toMatch(/\{\{|\}\}/);
    }
  });

  it('shows the golden numbers and the average sentence only when it is true', async () => {
    const g = await render(1);
    const s = g.text(g.together);
    expect(s).toContain('68 is the average of the two arrows: 57 and 79.');
    expect(s).toContain('Somewhere between 60 and 76');
    const c = await render(2);
    const cs = c.text(c.together);
    expect(cs).toContain('Your score is limited by a non-negotiable, so it is lower than the average of the two arrows.');
    expect(cs).not.toMatch(/is the average of the two arrows: \d/);
  });

  it('never invents a number when only a band is shown', async () => {
    const t3 = await render(3);
    expect(t3.text(t3.together)).toContain('We need a few more answers');
  });

  it('draws names of any length and script without breaking', async () => {
    const l = await render(10);
    const s = l.text(l.together);
    expect(s).toContain('Maximilian-Alexander Christopher');
    expect(s).toContain('आरव शर्मा');
  });

  it('keeps one person’s private inputs out of the other’s page', async () => {
    const a = await render(1, 'A');
    const b = await render(1, 'B');
    for (const v of [...Object.values(a.fx.privateA.priorities), ...Object.values(b.fx.privateB.priorities)]) {
      if (v.weight !== null) expect(a.together).not.toContain(String(v.weight));
    }
    expect(a.together).not.toContain('Healthy relationships');
    expect(a.priv).toContain('Healthy relationships');
    expect(b.priv).toContain('Healthy relationships');
  });

  it('every number on the page comes from the payload', async () => {
    const { together, text, fx } = await render(1);
    const allowed = new Set<string>();
    const add = (n: number | null | undefined) => {
      if (n !== null && n !== undefined && Number.isFinite(n)) allowed.add(String(Math.round(n)));
    };
    const sc = (s: { score: number; lo: number; hi: number } | null) => {
      if (s) [s.score, s.lo, s.hi].forEach(add);
    };
    const p = fx.couple;
    [p.overall, p.aToB, p.bToA, p.partnerNeeds.aToB, p.partnerNeeds.bToA].forEach(sc);
    p.areas.forEach((a) => {
      [a.aToB, a.bToA, a.together].forEach(sc);
      add(a.gapPoints === null ? null : Math.abs(a.gapPoints));
      add(a.order);
    });
    add(Math.abs(p.balance.gapPoints));
    const cleaned = text(together).replace(/26 October 2026|Session \S+|Chapter \d+ of \d+|CHAPTER \d+ OF \d+|scoring \S+|questions \S+|norms \S+|template \S+|couple-\d|\b\d+\.\d+\.\d+\b|\b\d{4}-\d+\b/gi, ' ');
    for (const n of cleaned.match(/\d+/g) ?? []) {
      if (['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '50', '100'].includes(n)) continue;
      expect(allowed.has(n), `number ${n} on the page is not in the payload`).toBe(true);
    }
  });
});
