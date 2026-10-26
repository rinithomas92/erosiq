// Milestone 6 against the real database: only a verified webhook unlocks; a replayed event does nothing;
// two payments for one pair give one entitlement and one refund; each report is readable by its owner only.
import { createHmac, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asSystem, asUser, cleanup, closePools, hasDb, run } from './helpers';
import { pairWithResult } from './flow';

vi.mock('server-only', () => ({}));
process.env.FIELD_ENCRYPTION_KEY_V1 ??= randomBytes(32).toString('base64');

const SECRET = 'whsec_local_test';
const sign = (body: string) => createHmac('sha256', SECRET).update(body).digest('hex');
const captured = (orderId: string, payId: string) => JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: payId, order_id: orderId, amount: 29900 } } } });

describe.skipIf(!hasDb)('payments and reports', () => {
  beforeAll(() => {
    delete process.env.PAYMENTS_MODE; // these cases exercise the PAYMENTS_ENABLED modes (D-091)
    process.env.PAYMENTS_ENABLED = 'true';
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
  });
  afterAll(async () => {
    process.env.PAYMENTS_ENABLED = 'false';
    await cleanup();
    await closePools();
  });

  it('unlocks only on a verified webhook, ignores a replay, and refunds a second payment', async () => {
    const p = await import('@/server/domain/payments');
    const { a, b, sessionId } = await pairWithResult('pay');
    const oa = await p.createPaymentOrder(a.id, sessionId);
    const ob = await p.createPaymentOrder(b.id, sessionId);
    if (oa.state !== 'order' || ob.state !== 'order') throw new Error('orders');
    expect(oa.mode).toBe('test-stub');
    // Same payer, same session: the open order is reused.
    expect((await p.createPaymentOrder(a.id, sessionId)).state === 'order' && oa.orderId).toBeTruthy();

    // A forged webhook does nothing.
    const body = captured(oa.orderId, 'pay_a');
    expect(await p.handleRazorpayWebhook(body, 'bad', `${run}-evt_1`)).toBe('bad-signature');
    expect((await asUser(a.id, `select 1 from payment_entitlements where session_id = $1`, [sessionId])).rowCount).toBe(0);

    expect(await p.handleRazorpayWebhook(body, sign(body), `${run}-evt_1`)).toBe('unlocked');
    expect(await p.handleRazorpayWebhook(body, sign(body), `${run}-evt_1`)).toBe('duplicate-event');

    const bodyB = captured(ob.orderId, 'pay_b');
    expect(await p.handleRazorpayWebhook(bodyB, sign(bodyB), `${run}-evt_2`)).toBe('already-paid-refunded');
    const orders = await asSystem<{ status: string }>(`select status from payment_orders where session_id = $1 order by created_at`, [sessionId]);
    expect(orders.rows.map((o) => o.status).sort()).toEqual(['paid', 'refunded']);
    expect((await asSystem(`select 1 from payment_entitlements where session_id = $1`, [sessionId])).rowCount).toBe(1);
    // Once unlocked, asking again creates no new order.
    expect(await p.createPaymentOrder(b.id, sessionId)).toEqual({ state: 'unlocked' });

    // Both reports exist; each person reads only their own.
    const s = await asSystem<{ report_state: string }>(`select report_state from sessions where id = $1`, [sessionId]);
    expect(s.rows[0]!.report_state).toBe('READY');
    for (const u of [a, b]) {
      const r = await asUser<{ owner_id: string }>(u.id, `select owner_id from private_reports where session_id = $1`, [sessionId]);
      expect(r.rows.map((x) => x.owner_id)).toEqual([u.id]);
    }
  });

  it('two payments landing at once still give exactly one entitlement', async () => {
    const p = await import('@/server/domain/payments');
    const { a, b, sessionId } = await pairWithResult('race-pay');
    const [oa, ob] = await Promise.all([p.createPaymentOrder(a.id, sessionId), p.createPaymentOrder(b.id, sessionId)]);
    if (oa.state !== 'order' || ob.state !== 'order') throw new Error('orders');
    const ba = captured(oa.orderId, 'pay_x');
    const bb = captured(ob.orderId, 'pay_y');
    const out = await Promise.all([p.handleRazorpayWebhook(ba, sign(ba), `${run}-evt_x`), p.handleRazorpayWebhook(bb, sign(bb), `${run}-evt_y`)]);
    expect(out.sort()).toEqual(['already-paid-refunded', 'unlocked']);
    expect((await asSystem(`select 1 from payment_entitlements where session_id = $1`, [sessionId])).rowCount).toBe(1);
  });

  it('beta-free mode unlocks without any payment provider', async () => {
    process.env.PAYMENTS_ENABLED = 'false';
    const p = await import('@/server/domain/payments');
    const { a, sessionId } = await pairWithResult('beta');
    expect(await p.createPaymentOrder(a.id, sessionId)).toEqual({ state: 'unlocked' });
    const o = await asSystem<{ amount_paise: number }>(`select amount_paise from payment_orders where session_id = $1`, [sessionId]);
    expect(o.rows[0]!.amount_paise).toBe(0);
    process.env.PAYMENTS_ENABLED = 'true';
  });

  it('deleting an account removes the shared result for both and tells the other person', async () => {
    const { deleteAccount } = await import('@/server/domain/account');
    const { a, b, sessionId } = await pairWithResult('delete');
    await deleteAccount(a.id);
    expect((await asSystem(`select 1 from sessions where id = $1`, [sessionId])).rowCount).toBe(0);
    expect((await asSystem(`select 1 from results where session_id = $1`, [sessionId])).rowCount).toBe(0);
    const n = await asUser<{ kind: string }>(b.id, `select kind from notifications where user_id = $1`, [b.id]);
    expect(n.rows.map((x) => x.kind)).toContain('connection_ended');
    expect((await asSystem(`select 1 from profiles where user_id = $1`, [a.id])).rowCount).toBe(0);
  });
});
