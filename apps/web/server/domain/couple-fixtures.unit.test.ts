import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

describe('couple report fixtures', () => {
  it('builds all ten, and the golden pair keeps its v5 numbers', async () => {
    const { FIXTURE_SPECS, fixture } = await import('./couple-fixtures');
    expect(FIXTURE_SPECS).toHaveLength(10);
    for (const s of FIXTURE_SPECS) expect(fixture(s.id), s.slug).toBeTruthy();
    const g = fixture(1)!.scores;
    expect([g.overall.score, g.overall.lo, g.overall.hi]).toEqual([68, 60, 76]);
    expect([g.aToB.score, g.aToB.lo, g.aToB.hi]).toEqual([57, 46, 68]);
    expect([g.bToA.score, g.bToA.lo, g.bToA.hi]).toEqual([79, 71, 86]);
    expect(g.dimensions.CON.ab!.score).toBeGreaterThan(60);
  });

  it('covers the cases it is named for', async () => {
    const { fixture } = await import('./couple-fixtures');
    expect(fixture(2)!.couple.capped).toBe(true);
    expect(fixture(3)!.couple.areas.some((a) => a.together && !a.together.numeric)).toBe(true);
    expect(fixture(3)!.couple.areas.some((a) => a.aToB === null)).toBe(true);
    expect(fixture(5)!.couple.balance.band).toBe('NOTABLY_UNEVEN');
    expect(fixture(7)!.privateA.partnerNeeds.rows.some((r) => r.state === 'NO_EVIDENCE')).toBe(true);
    expect(fixture(10)!.couple.names.B).toBe('आरव शर्मा');
  });

  it('keeps the arithmetic whole in every fixture', async () => {
    const { FIXTURE_SPECS, fixture } = await import('./couple-fixtures');
    for (const spec of FIXTURE_SPECS) {
      const fx = fixture(spec.id)!;
      const s = fx.scores;
      // Overall is the average of the two directions (unless a non-negotiable caps it).
      if (!fx.couple.capped && s.overall.numeric) expect(Math.abs(s.overall.score - (s.aToB.score + s.bToA.score) / 2), spec.slug).toBeLessThanOrEqual(1);
      for (const [who, head, p] of [['A', s.aToB, fx.privateA], ['B', s.bToA, fx.privateB]] as const) {
        const w = p.waterfall;
        // Dimension-level waterfall: base plus every step lands on the directional score.
        expect(Math.abs(w.base + w.steps.reduce((t, x) => t + x.points, 0) - w.total), spec.slug + who).toBeLessThan(1e-9);
        expect(Math.abs(w.total - head.unclipped), spec.slug + who).toBeLessThan(0.01);
        // Facet level: base + facet points + the combined level row equals each area score.
        for (const k of ['INT', 'PSY', 'AFF', 'CON', 'VAL', 'SPI', 'PN'] as const) {
          const sc = s.dimensions[k][who === 'A' ? 'ab' : 'ba'];
          if (!sc || p.dimBase[k] === undefined) continue;
          const sum = p.dimBase[k]! + p.facets.filter((f) => f.dimension === k).reduce((t, f) => t + f.points, 0) + (p.partnerBrings.find((b) => b.dimension === k)?.points ?? 0);
          expect(Math.abs(sum - sc.unclipped), spec.slug + who + k).toBeLessThan(0.01);
        }
      }
    }
  });
});
