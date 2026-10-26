// The session bill against the real database (docs/plans/couple-report-v2.md, Phase 4): split and cover paths,
// payments landing in the same instant, duplicate deliveries, nudge limits, the day-7 and day-30 sweep, and the
// refund when an account is deleted. Money only moves through signed webhooks into the real handler.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asSystem, asUser, cleanup, closePools, hasDb, run } from './helpers';
import { pairWithResult } from './flow';

vi.mock('server-only', () => ({}));
process.env.FIELD_ENCRYPTION_KEY_V1 ??= randomBytes(32).toString('base64');

const PRICE = 29900;
let seq = 0;
const evt = () => `${run}-evt-${++seq}`;

describe.skipIf(!hasDb)('session bill', () => {
  beforeAll(() => {
    delete process.env.PAYMENTS_MODE;
    process.env.PAYMENTS_ENABLED = 'true';
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_bills_test';
    delete process.env.REPORT_PRICE_PAISE;
  });
  afterAll(async () => {
    process.env.PAYMENTS_ENABLED = 'false';
    delete process.env.REPORT_PRICE_PAISE;
    await cleanup();
    await closePools();
  });

  const lib = async () => ({
    pay: await import('@/server/domain/payments'),
    bills: await import('@/server/domain/bills'),
    prov: await import('@/server/domain/payment-provider'),
    refunds: await import('@/server/domain/refunds'),
  });

  /** A signed payment.captured webhook for an order, delivered to the real handler. */
  async function capture(orderId: string, amount: number, eventId = evt(), payId = `pay_${randomBytes(6).toString('hex')}`) {
    const { pay, prov } = await lib();
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: payId, order_id: orderId, amount } } } });
    return pay.handleRazorpayWebhook(body, prov.signBody(body, 'whsec_bills_test'), eventId);
  }

  async function order(userId: string, sessionId: string, share: 'HALF' | 'FULL' | 'REST') {
    const { pay } = await lib();
    const o = await pay.createPaymentOrder(userId, sessionId, share);
    if (o.state !== 'order') throw new Error(`expected an order, got ${o.state}`);
    return o;
  }

  /** The invariants that must hold after any mix of payments. */
  async function expectSound(sessionId: string) {
    const bill = (await asSystem<{ paid_paise: number; price_paise: number; status: string }>(`select paid_paise, price_paise, status from session_bills where session_id = $1`, [sessionId])).rows[0]!;
    const ent = await asSystem(`select 1 from payment_entitlements where session_id = $1`, [sessionId]);
    const standing = await asSystem<{ n: number }>(`select coalesce(sum(amount_paise),0)::int as n from payment_orders where session_id = $1 and status = 'paid'`, [sessionId]);
    const excess = await asSystem<{ n: number }>(`select coalesce(sum(r.amount_paise),0)::int as n from refunds r join payment_orders o on o.id = r.order_id where o.session_id = $1 and r.reason = 'EXCESS'`, [sessionId]);
    expect(bill.paid_paise).toBeLessThanOrEqual(bill.price_paise);
    expect(ent.rowCount).toBeLessThanOrEqual(1);
    expect(ent.rowCount === 1).toBe(bill.status === 'PAID');
    // What stands on paid orders, less the excess refunded off the payment that crossed the line, is what the bill holds.
    expect(standing.rows[0]!.n - excess.rows[0]!.n).toBe(bill.paid_paise);
    // No refund is left undone (the mock provider answers at once).
    expect((await asSystem(`select 1 from refunds r join payment_orders o on o.id = r.order_id where o.session_id = $1 and r.status = 'PENDING'`, [sessionId])).rowCount).toBe(0);
    return bill;
  }

  const refundsOf = async (sessionId: string) =>
    (await asSystem<{ reason: string; amount_paise: number }>(`select r.reason, r.amount_paise from refunds r join payment_orders o on o.id = r.order_id where o.session_id = $1 order by r.reason, r.amount_paise`, [sessionId])).rows;

  it('split: one half is in, the report waits; the second half opens it for both', async () => {
    const { bills } = await lib();
    const { a, b, sessionId } = await pairWithResult('split');
    const first = await order(a.id, sessionId, 'HALF');
    expect(first.amountPaise).toBe(14950);
    expect(await capture(first.orderId, 14950)).toBe('half-paid');

    let va = (await bills.billView(a.id, sessionId))!;
    let vb = (await bills.billView(b.id, sessionId))!;
    expect([va.state, vb.state]).toEqual(['I_PAID_HALF', 'PARTNER_PAID_HALF']);
    expect(va.rest).toBe(14950);
    expect(vb.myHalf).toBe(14950);
    expect((await asSystem(`select 1 from payment_entitlements where session_id = $1`, [sessionId])).rowCount).toBe(0);
    // The partner is told once, automatically.
    const note = await asUser<{ kind: string }>(b.id, `select kind from notifications where user_id = $1`, [b.id]);
    expect(note.rows.filter((n) => n.kind === 'partner_paid_half')).toHaveLength(1);

    const second = await order(b.id, sessionId, 'HALF');
    expect(second.amountPaise).toBe(14950);
    expect(await capture(second.orderId, 14950)).toBe('unlocked');
    va = (await bills.billView(a.id, sessionId))!;
    vb = (await bills.billView(b.id, sessionId))!;
    expect([va.state, va.coveredBy, vb.coveredBy]).toEqual(['PAID', 'split', 'split']);
    const bill = await expectSound(sessionId);
    expect(bill).toMatchObject({ paid_paise: PRICE, status: 'PAID' });
    expect(await refundsOf(sessionId)).toEqual([]);
    // The couple report exists once, and each person has their own private report.
    expect((await asSystem(`select 1 from couple_reports where session_id = $1`, [sessionId])).rowCount).toBe(1);
    expect((await asSystem(`select 1 from private_reports where session_id = $1`, [sessionId])).rowCount).toBe(2);
  }, 120_000);

  it('cover: one person pays everything and it opens for both', async () => {
    const { bills } = await lib();
    const { a, b, sessionId } = await pairWithResult('cover');
    const o = await order(a.id, sessionId, 'FULL');
    expect(o.amountPaise).toBe(PRICE);
    expect(await capture(o.orderId, PRICE)).toBe('unlocked');
    expect((await bills.billView(a.id, sessionId))!.coveredBy).toBe('me');
    expect((await bills.billView(b.id, sessionId))!.coveredBy).toBe('partner');
    await expectSound(sessionId);
  }, 120_000);

  it('the server refuses a share the bill does not allow', async () => {
    const { pay } = await lib();
    const { a, b, sessionId } = await pairWithResult('shares');
    expect((await pay.createPaymentOrder(a.id, sessionId, 'REST')).state).toBe('not-allowed'); // nothing paid yet
    const o = await order(a.id, sessionId, 'HALF');
    await capture(o.orderId, 14950);
    expect((await pay.createPaymentOrder(a.id, sessionId, 'HALF')).state).toBe('not-allowed'); // one half each
    expect((await pay.createPaymentOrder(a.id, sessionId, 'FULL')).state).toBe('not-allowed'); // not after a half
    expect((await pay.createPaymentOrder(b.id, sessionId, 'FULL')).state).toBe('not-allowed');
    expect((await pay.createPaymentOrder(b.id, sessionId, 'REST')).state).toBe('not-allowed'); // only by the one who paid
    const rest = await pay.createPaymentOrder(a.id, sessionId, 'REST');
    expect(rest).toMatchObject({ state: 'order', share: 'REST', amountPaise: 14950 });
    // Someone else's session is not found at all.
    const stranger = await pairWithResult('shares-other');
    expect((await pay.createPaymentOrder(stranger.a.id, sessionId, 'HALF')).state).toBe('not-ready');
  }, 120_000);

  it('"pay the rest for my partner" completes the bill', async () => {
    const { a, sessionId } = await pairWithResult('rest');
    const h = await order(a.id, sessionId, 'HALF');
    await capture(h.orderId, 14950);
    const r = await order(a.id, sessionId, 'REST');
    expect(await capture(r.orderId, 14950)).toBe('unlocked');
    expect(await expectSound(sessionId)).toMatchObject({ paid_paise: PRICE, status: 'PAID' });
  }, 120_000);

  describe('two payments in the same instant', () => {
    it('FULL + FULL: one entitlement, the second is refunded whole', async () => {
      const { a, b, sessionId } = await pairWithResult('race-ff');
      const [oa, ob] = await Promise.all([order(a.id, sessionId, 'FULL'), order(b.id, sessionId, 'FULL')]);
      const out = await Promise.all([capture(oa.orderId, PRICE), capture(ob.orderId, PRICE)]);
      expect([...out].sort()).toEqual(['already-paid-refunded', 'unlocked']);
      const bill = await expectSound(sessionId);
      expect(bill).toMatchObject({ paid_paise: PRICE, status: 'PAID' });
      expect(await refundsOf(sessionId)).toEqual([{ reason: 'DUPLICATE', amount_paise: PRICE }]);
    }, 120_000);

    it('HALF + FULL: the bill ends paid exactly once, with the excess or the whole payment refunded', async () => {
      const { a, b, sessionId } = await pairWithResult('race-hf');
      const [oa, ob] = await Promise.all([order(a.id, sessionId, 'HALF'), order(b.id, sessionId, 'FULL')]);
      const out = await Promise.all([capture(oa.orderId, 14950), capture(ob.orderId, PRICE)]);
      const bill = await expectSound(sessionId);
      expect(bill).toMatchObject({ paid_paise: PRICE, status: 'PAID' });
      const r = await refundsOf(sessionId);
      // Either the FULL went first (the half is refunded whole) or the half went first (the FULL is refunded for the excess).
      expect([[{ reason: 'DUPLICATE', amount_paise: 14950 }], [{ reason: 'EXCESS', amount_paise: 14950 }]]).toContainEqual(r);
      expect(out).toContain('unlocked');
    }, 120_000);

    it('HALF + HALF from different people: both stand and the bill is paid', async () => {
      const { a, b, sessionId } = await pairWithResult('race-hh');
      const [oa, ob] = await Promise.all([order(a.id, sessionId, 'HALF'), order(b.id, sessionId, 'HALF')]);
      const out = await Promise.all([capture(oa.orderId, 14950), capture(ob.orderId, 14950)]);
      expect([...out].sort()).toEqual(['half-paid', 'unlocked']);
      expect(await expectSound(sessionId)).toMatchObject({ paid_paise: PRICE, status: 'PAID' });
      expect(await refundsOf(sessionId)).toEqual([]);
    }, 120_000);

    it('HALF + HALF from the same person: the second goes back whole and the bill stays half paid', async () => {
      const { a, sessionId } = await pairWithResult('race-same');
      const { pay } = await lib();
      const o1 = await order(a.id, sessionId, 'HALF');
      await order(a.id, sessionId, 'FULL'); // retires o1 (it can still be paid late)
      const o3 = await order(a.id, sessionId, 'HALF'); // a fresh HALF
      expect(o3.orderId).not.toBe(o1.orderId);
      const out = await Promise.all([capture(o1.orderId, 14950), capture(o3.orderId, 14950)]);
      expect([...out].sort()).toEqual(['already-paid-refunded', 'half-paid']);
      const bill = await expectSound(sessionId);
      expect(bill).toMatchObject({ paid_paise: 14950, status: 'HALF_PAID' });
      expect(await refundsOf(sessionId)).toEqual([{ reason: 'DUPLICATE', amount_paise: 14950 }]);
      void pay;
    }, 120_000);
  });

  it('a duplicate delivery changes nothing', async () => {
    const { a, sessionId } = await pairWithResult('dup');
    const o = await order(a.id, sessionId, 'HALF');
    expect(await capture(o.orderId, 14950, `${run}-dup-1`, 'pay_dup')).toBe('half-paid');
    expect(await capture(o.orderId, 14950, `${run}-dup-1`, 'pay_dup')).toBe('duplicate-event'); // same event id
    await capture(o.orderId, 14950, evt(), 'pay_dup'); // same payment, new event id: still nothing changes
    const bill = await expectSound(sessionId);
    expect(bill).toMatchObject({ paid_paise: 14950, status: 'HALF_PAID' });
    expect((await asSystem(`select 1 from nudges where session_id = $1 and kind = 'AUTO'`, [sessionId])).rowCount).toBe(1);
  }, 120_000);

  it('a failed payment leaves the bill as it was', async () => {
    const { pay, prov } = await lib();
    const { a, sessionId } = await pairWithResult('failed');
    const o = await order(a.id, sessionId, 'HALF');
    const body = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: 'pay_x', order_id: o.orderId } } } });
    expect(await pay.handleRazorpayWebhook(body, prov.signBody(body, 'whsec_bills_test'), evt())).toBe('failed');
    const st = await asSystem<{ status: string }>(`select status from payment_orders where razorpay_order_id = $1`, [o.orderId]);
    expect(st.rows[0]!.status).toBe('failed');
    expect(await expectSound(sessionId)).toMatchObject({ paid_paise: 0, status: 'UNPAID' });
    // And they can try again with a new order.
    expect((await order(a.id, sessionId, 'HALF')).orderId).not.toBe(o.orderId);
  }, 120_000);

  it('a bad signature is refused and changes nothing', async () => {
    const { pay } = await lib();
    const { a, sessionId } = await pairWithResult('badsig');
    const o = await order(a.id, sessionId, 'FULL');
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_f', order_id: o.orderId, amount: PRICE } } } });
    expect(await pay.handleRazorpayWebhook(body, 'forged', evt())).toBe('bad-signature');
    expect((await asSystem(`select 1 from payment_entitlements where session_id = $1`, [sessionId])).rowCount).toBe(0);
  }, 120_000);

  it('nudges: once per 24 hours, twice per bill, only by the person who paid', async () => {
    const { bills } = await lib();
    const { a, b, sessionId } = await pairWithResult('nudge');
    const t0 = new Date();
    expect(await bills.sendNudge(a.id, sessionId, t0)).toBe('not-allowed'); // nothing paid yet
    const o = await order(a.id, sessionId, 'HALF');
    await capture(o.orderId, 14950);
    expect(await bills.sendNudge(b.id, sessionId, t0)).toBe('not-allowed'); // b has not paid
    expect(await bills.sendNudge(a.id, sessionId, t0)).toBe('sent');
    expect(await bills.sendNudge(a.id, sessionId, new Date(t0.getTime() + 3_600_000))).toBe('too-soon');
    expect(await bills.sendNudge(a.id, sessionId, new Date(t0.getTime() + 25 * 3_600_000))).toBe('sent');
    expect(await bills.sendNudge(a.id, sessionId, new Date(t0.getTime() + 60 * 3_600_000))).toBe('limit');
    expect((await asUser<{ kind: string }>(b.id, `select kind from notifications where user_id = $1`, [b.id])).rows.filter((n) => n.kind === 'nudge')).toHaveLength(2);
  }, 120_000);

  it('the daily job: nothing before day 7, one offer on day 7, a refund and a fresh bill on day 30; running it again is harmless', async () => {
    const { bills, refunds } = await lib();
    const { a, b, sessionId } = await pairWithResult('sweep');
    const o = await order(a.id, sessionId, 'HALF');
    await capture(o.orderId, 14950);
    const first = (await asSystem<{ first_paid_at: Date }>(`select first_paid_at from session_bills where session_id = $1`, [sessionId])).rows[0]!.first_paid_at;
    const day = (n: number) => new Date(first.getTime() + n * 86_400_000);

    // The sweep looks at every half-paid bill (other tests leave some), so this session is checked by its own row.
    const mine = async () => (await asSystem<{ offer_sent_at: Date | null; status: string }>(`select offer_sent_at, status from session_bills where session_id = $1`, [sessionId])).rows[0]!;
    expect((await bills.sweepBills(day(6))).refunded).toBe(0);
    expect((await mine()).offer_sent_at).toBeNull();
    expect((await bills.sweepBills(day(7))).offered).toBeGreaterThanOrEqual(1);
    expect((await mine()).offer_sent_at).not.toBeNull();
    expect((await bills.sweepBills(day(7))).offered).toBe(0); // idempotent: everyone has been offered already
    expect((await asUser<{ kind: string }>(a.id, `select kind from notifications where user_id = $1`, [a.id])).rows.filter((n) => n.kind === 'half_offer')).toHaveLength(1);
    expect((await bills.billView(a.id, sessionId))!.canTakeHalfBack).toBe(true);
    expect((await bills.billView(b.id, sessionId))!.canTakeHalfBack).toBe(false);

    expect((await bills.sweepBills(day(30))).refunded).toBeGreaterThanOrEqual(1);
    expect((await mine()).status).toBe('UNPAID');
    expect(await bills.sweepBills(day(31))).toMatchObject({ offered: 0, refunded: 0 }); // nothing left to do
    const bill = await expectSound(sessionId);
    expect(bill).toMatchObject({ paid_paise: 0, status: 'UNPAID' });
    expect(await refundsOf(sessionId)).toEqual([{ reason: 'ABANDONED_HALF', amount_paise: 14950 }]);
    expect((await refunds.flushRefunds()).waiting).toBe(0);
    // The bill starts again: b can now pay a half or cover it.
    expect((await bills.billView(b.id, sessionId))!.state).toBe('CHOOSE');
  }, 120_000);

  it('"get my half back" after the offer refunds at once', async () => {
    const { bills } = await lib();
    const { a, sessionId } = await pairWithResult('halfback');
    const o = await order(a.id, sessionId, 'HALF');
    await capture(o.orderId, 14950);
    expect(await bills.takeHalfBack(a.id, sessionId)).toBe('not-allowed'); // not offered yet
    const first = (await asSystem<{ first_paid_at: Date }>(`select first_paid_at from session_bills where session_id = $1`, [sessionId])).rows[0]!.first_paid_at;
    await bills.sweepBills(new Date(first.getTime() + 8 * 86_400_000));
    expect(await bills.takeHalfBack(a.id, sessionId)).toBe('refunded');
    expect(await expectSound(sessionId)).toMatchObject({ paid_paise: 0, status: 'UNPAID' });
    expect(await refundsOf(sessionId)).toEqual([{ reason: 'ABANDONED_HALF', amount_paise: 14950 }]);
  }, 120_000);

  it('an account deleted before the bill is paid: the half goes back in the same request', async () => {
    const { deleteAccount } = await import('@/server/domain/account');
    const { a, b, sessionId } = await pairWithResult('delete-half');
    const o = await order(b.id, sessionId, 'HALF');
    await capture(o.orderId, 14950);
    await deleteAccount(a.id);
    const r = await asSystem<{ reason: string; amount_paise: number; status: string }>(
      `select r.reason, r.amount_paise, r.status from refunds r join payment_orders po on po.id = r.order_id where po.razorpay_order_id = $1`,
      [o.orderId],
    );
    expect(r.rows).toEqual([{ reason: 'SESSION_CANCELLED', amount_paise: 14950, status: 'DONE' }]);
    expect((await asSystem(`select 1 from sessions where id = $1`, [sessionId])).rowCount).toBe(0);
    expect((await asUser<{ kind: string }>(b.id, `select kind from notifications where user_id = $1`, [b.id])).rows.map((n) => n.kind)).toContain('half_refunded');
  }, 120_000);

  it('the person who paid deletes their own account: no error, the half goes back, the record stays without names', async () => {
    const { deleteAccount } = await import('@/server/domain/account');
    const { a, sessionId } = await pairWithResult('delete-payer');
    const o = await order(a.id, sessionId, 'HALF');
    await capture(o.orderId, 14950);
    await deleteAccount(a.id);
    const r = await asSystem<{ reason: string; status: string; payer_id: string | null; session_id: string | null }>(
      `select r.reason, r.status, r.payer_id, r.session_id from refunds r join payment_orders po on po.id = r.order_id where po.razorpay_order_id = $1`,
      [o.orderId],
    );
    expect(r.rows).toEqual([{ reason: 'SESSION_CANCELLED', status: 'DONE', payer_id: null, session_id: null }]);
    const po = await asSystem<{ payer_id: string | null; session_id: string | null; status: string }>(`select payer_id, session_id, status from payment_orders where razorpay_order_id = $1`, [o.orderId]);
    expect(po.rows).toEqual([{ payer_id: null, session_id: null, status: 'refunded' }]);
  }, 120_000);

  it('an odd price rounds the first half up and the second pays what remains', async () => {
    process.env.REPORT_PRICE_PAISE = '29901';
    try {
      const { a, b, sessionId } = await pairWithResult('odd');
      const o1 = await order(a.id, sessionId, 'HALF');
      expect(o1.amountPaise).toBe(14951);
      await capture(o1.orderId, 14951);
      const o2 = await order(b.id, sessionId, 'HALF');
      expect(o2.amountPaise).toBe(14950);
      expect(await capture(o2.orderId, 14950)).toBe('unlocked');
      expect(await expectSound(sessionId)).toMatchObject({ paid_paise: 29901, price_paise: 29901, status: 'PAID' });
    } finally {
      delete process.env.REPORT_PRICE_PAISE;
    }
  }, 120_000);

  it('price 0 skips the choice and opens the report', async () => {
    process.env.REPORT_PRICE_PAISE = '0';
    try {
      const { pay } = await lib();
      const { a, sessionId } = await pairWithResult('free');
      expect(await pay.createPaymentOrder(a.id, sessionId, 'HALF')).toEqual({ state: 'unlocked' });
    } finally {
      delete process.env.REPORT_PRICE_PAISE;
    }
  }, 120_000);
});
