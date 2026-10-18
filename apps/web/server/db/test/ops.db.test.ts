// Scheduled jobs and admin checks against the real database.
import { createHmac, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { asSystem, asUser, cleanup, closePools, hasDb, makeUser, run } from './helpers';
import { completeAssessment, pairWithResult } from './flow';

vi.mock('server-only', () => ({}));
process.env.FIELD_ENCRYPTION_KEY_V1 ??= randomBytes(32).toString('base64');

describe.skipIf(!hasDb)('jobs and admin', () => {
  beforeAll(() => {
    process.env.PAYMENTS_ENABLED = 'true';
    delete process.env.RAZORPAY_KEY_ID;
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_ops_test';
  });
  afterAll(async () => {
    process.env.PAYMENTS_ENABLED = 'false';
    await cleanup();
    await closePools();
  });

  it('reminds once, 3 days after joining, only whoever is unfinished, and never someone who opted out', async () => {
    const d = await import('@/server/domain/sessions');
    const [a, b, c, e] = await Promise.all([makeUser('rem-a'), makeUser('rem-b'), makeUser('rem-c'), makeUser('rem-e')]);
    await completeAssessment(a, 1);
    const inv = await d.createInvite(a.id, null);
    if (!inv.ok) throw new Error('invite');
    await d.acceptInvite(b.id, inv.url.split('/i/')[1]!);
    await asSystem(`update sessions set joined_at = now() - interval '4 days' where id = $1`, [inv.sessionId]);
    // Someone else's fresh connection, and an opted-out person: neither is reminded.
    const fresh = await d.createInvite(c.id, null);
    if (!fresh.ok) throw new Error('invite');
    await d.acceptInvite(e.id, fresh.url.split('/i/')[1]!);
    await asUser(b.id, `update profiles set reminder_emails = true where user_id = $1`, [b.id]);
    await asUser(a.id, `update profiles set reminder_emails = false where user_id = $1`, [a.id]);

    await d.runReminders();
    await d.runReminders();
    const n = await asSystem<{ user_id: string }>(`select user_id from notifications where kind = 'reminder' and session_id in ($1, $2)`, [inv.sessionId, fresh.sessionId]);
    expect(n.rows.map((r) => r.user_id)).toEqual([b.id]);
  });

  it('a payment that arrives after its order expired still unlocks', async () => {
    const p = await import('@/server/domain/payments');
    const { a, sessionId } = await pairWithResult('late');
    const o = await p.createPaymentOrder(a.id, sessionId);
    if (o.state !== 'order') throw new Error('order');
    await asSystem(`update payment_orders set created_at = now() - interval '2 days' where razorpay_order_id = $1`, [o.orderId]);
    expect(await p.reconcilePayments()).toMatchObject({ expired: 1 });
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_late', order_id: o.orderId, amount: 29900 } } } });
    const sig = createHmac('sha256', 'whsec_ops_test').update(body).digest('hex');
    expect(await p.handleRazorpayWebhook(body, sig, `${run}-late`)).toBe('unlocked');
  });

  it('only admins can approve scoring versions or regenerate reports, and only known versions', async () => {
    const s = await import('@/server/domain/scoring');
    const ops = await import('@/server/domain/ops');
    const u = await makeUser('not-admin');
    expect(await s.approveVersion(u.id, '4.1.0')).toEqual({ ok: false, reason: 'forbidden' });
    expect(await ops.adminRegenerate(u.id, '00000000-0000-4000-8000-000000000000')).toEqual({ ok: false, reason: 'forbidden' });
    expect(await ops.adminView(u.id)).toBeNull();
    const admin = await makeUser('admin');
    await asSystem(`update "user" set role = 'admin' where id = $1`, [admin.id]).catch(async () => {
      // erosiq_system may not update "user": use the auth role, which owns those rows.
      const { asAuth } = await import('./helpers');
      await asAuth(`update "user" set role = 'admin' where id = $1`, [admin.id]);
    });
    expect(await s.approveVersion(admin.id, '9.9.9')).toEqual({ ok: false, reason: 'unknown' });
    // The live version is already past draft, so approving it again changes nothing.
    expect(await s.approveVersion(admin.id, '4.1.0')).toEqual({ ok: false, reason: 'wrong-state' });
    const view = await ops.adminView(admin.id);
    expect(view?.quality.assessments).toBeGreaterThanOrEqual(0);
    expect(view?.funnel.metrics[0]?.id).toBe('pair-cap-01-rate');
  });
});
