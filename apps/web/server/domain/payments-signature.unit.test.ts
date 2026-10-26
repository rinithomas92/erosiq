import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/server/db/system', () => ({ withSystem: vi.fn() }));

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
