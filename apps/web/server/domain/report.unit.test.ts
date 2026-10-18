import { describe, expect, it, vi } from 'vitest';
import { REPORT_COPY } from '@erosiq/content';
import { LIVE_SCORING } from '@erosiq/content/scoring';

vi.mock('server-only', () => ({}));
vi.mock('@/server/db/system', () => ({ withSystem: vi.fn() }));

const base = async () => {
  const { score } = await import('../../../../packages/engine/src/output');
  const { makeProfile } = await import('../../../../packages/engine/test/arbitrary');
  const { mapPayloadFromResult } = await import('./map');
  const cfg = LIVE_SCORING as never;
  const result = score(makeProfile(5, cfg), makeProfile(9, cfg), cfg);
  return { result, map: mapPayloadFromResult(result, { a: 1, b: 1 }).stored };
};

describe('report selection (rules over derived values only)', () => {
  it('covers every PRD section and only uses copy that exists', async () => {
    const { selectReport } = await import('./report');
    const { result, map } = await base();
    const entries = selectReport({ map, result, direction: 'AB', priorities: { INT: 'essential', PSY: 'low' }, flags: [], partner: 'Jamie' });
    expect(new Set(entries.map((e) => e.section))).toEqual(new Set(['summary', 'perspective', 'dimensions', 'align', 'worth', 'boundaries', 'combined']));
    for (const e of entries) expect(REPORT_COPY[e.id], e.id).toBeDefined();
    expect(entries.filter((e) => e.section === 'dimensions' && e.dimension).map((e) => e.dimension)).toEqual(expect.arrayContaining(['INT', 'PSY', 'AFF', 'VAL', 'CON', 'SPI']));
  });

  it('fills slots only with words and counts, never scores', async () => {
    const { selectReport } = await import('./report');
    const { result, map } = await base();
    const entries = selectReport({ map, result, direction: 'BA', priorities: {}, flags: [{ state: 'HARD', dimension: 'VAL', copyId: 'BND-a-HARD' }], partner: 'Jamie' });
    for (const e of entries) for (const v of Object.values(e.vars ?? {})) if (typeof v === 'number') expect(Number.isInteger(v)).toBe(true);
    const hard = entries.find((e) => e.id === 'BND-HARD');
    expect(hard?.vars?.row).toMatch(/smoke/);
  });

  it('shows the cap explanation when a hard conflict caps the pair band', async () => {
    const { selectReport } = await import('./report');
    const { result, map } = await base();
    const capped = { ...map, pair: { lower: 'Some alignment' as const, upper: 'Some alignment' as const, capped: true } };
    expect(selectReport({ map: capped, result, direction: 'AB', priorities: {}, flags: [], partner: 'J' })[0]!.id).toBe('SUM-CAP');
  });
});

describe('webhook signatures', () => {
  it('accepts only the HMAC of the exact body with the webhook secret', async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_local';
    const { createHmac } = await import('node:crypto');
    const { verifySignature } = await import('./payments');
    const body = '{"event":"payment.captured"}';
    const sig = createHmac('sha256', 'whsec_test_local').update(body).digest('hex');
    expect(verifySignature(body, sig)).toBe(true);
    expect(verifySignature(`${body} `, sig)).toBe(false);
    expect(verifySignature(body, sig.replace(/.$/, '0'))).toBe(false);
    expect(verifySignature(body, null)).toBe(false);
  });
});
