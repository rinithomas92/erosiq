'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { billView, sendNudge, takeHalfBack, type BillView, type NudgeResult } from '@/server/domain/bills';
import { createPaymentOrder as create, payMockOrder, simulateTestPayment as simulate } from '@/server/domain/payments';
import { generateReports } from '@/server/domain/report';

// createPaymentOrder(sessionId, share) (technical architecture - mvp.md, API surface; docs/plans/couple-report-v2.md,
// Phase 4). The browser's checkout success callback only refreshes the page; a verified webhook alone changes
// a bill (Payments step 3). Every result below is safe to send to either participant: it carries amounts and
// states, never another person's answers or anything about who a payment came from beyond "me" and "partner".

const id = z.uuid();
const share = z.enum(['HALF', 'FULL', 'REST']);

export type CreatePaymentOrderResult =
  | { ok: true; state: 'unlocked' }
  | { ok: true; state: 'order'; mode: 'razorpay' | 'test-stub' | 'mock'; orderId: string; share: 'HALF' | 'FULL' | 'REST'; amountPaise: number; currency: string; keyId: string | null }
  | { ok: false; reason: 'signed-out' | 'invalid' | 'not-ready' | 'not-allowed' | 'failed' };

export async function createPaymentOrder(input: { sessionId: string; share?: 'HALF' | 'FULL' | 'REST' }): Promise<CreatePaymentOrderResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  const p = z.object({ sessionId: id, share: share.optional() }).safeParse(input);
  if (!p.success) return { ok: false, reason: 'invalid' };
  try {
    const r = await create(user.id, p.data.sessionId, p.data.share ?? 'FULL');
    if (r.state === 'not-ready' || r.state === 'not-allowed') return { ok: false, reason: r.state };
    return r.state === 'unlocked' ? { ok: true, state: 'unlocked' } : { ok: true, ...r };
  } catch (e) {
    console.error('createPaymentOrder failed', { name: (e as Error).name });
    return { ok: false, reason: 'failed' };
  }
}

export type BillStatusResult = { ok: true; bill: BillView } | { ok: false };

/** The bill as this person sees it. Polled while a payment is confirming; the server is the source of truth. */
export async function getBillStatus(input: { sessionId: string }): Promise<BillStatusResult> {
  const user = await getCurrentUser();
  const p = id.safeParse(input.sessionId);
  if (!user || !p.success) return { ok: false };
  const bill = await billView(user.id, p.data);
  if (!bill) return { ok: false };
  if (bill.state === 'PAID' && bill.reportState !== 'READY') {
    await generateReports(p.data);
    const again = await billView(user.id, p.data);
    return again ? { ok: true, bill: again } : { ok: false };
  }
  return { ok: true, bill };
}

export type NudgeActionResult = { ok: true; result: NudgeResult } | { ok: false };

export async function nudgePartner(input: { sessionId: string }): Promise<NudgeActionResult> {
  const user = await getCurrentUser();
  const p = id.safeParse(input.sessionId);
  if (!user || !p.success) return { ok: false };
  return { ok: true, result: await sendNudge(user.id, p.data) };
}

export type HalfBackResult = { ok: boolean };

/** "Get my half back" (offered from day 7 after a half is paid). */
export async function getHalfBack(input: { sessionId: string }): Promise<HalfBackResult> {
  const user = await getCurrentUser();
  const p = id.safeParse(input.sessionId);
  if (!user || !p.success) return { ok: false };
  return { ok: (await takeHalfBack(user.id, p.data)) === 'refunded' };
}

export type TestPaymentResult = { ok: boolean };

/** Local test mode only (D-067): sends a signed test webhook through the real handler. */
export async function payWithTestMode(input: { orderId: string }): Promise<TestPaymentResult> {
  const user = await getCurrentUser();
  const p = z.string().regex(/^order_test_[0-9a-f]{20}$/).safeParse(input.orderId);
  if (!user || !p.success) return { ok: false };
  const r = await simulate(user.id, p.data);
  return { ok: r === 'unlocked' || r === 'half-paid' };
}

export type MockPayResult = { ok: boolean; outcome: 'paid' | 'half' | 'refunded' | 'failed' | 'delayed' | 'abandoned' | 'rejected' };

/** PAYMENTS_MODE=mock only (D-091): the practice checkout. Settles through the real webhook handler. */
export async function payWithMock(input: { orderId: string; outcome?: 'success' | 'fail' | 'delay' | 'duplicate' | 'abandon' }): Promise<MockPayResult> {
  const user = await getCurrentUser();
  const p = z.object({ orderId: z.string().regex(/^order_mock_[0-9a-f]{20}$/), outcome: z.enum(['success', 'fail', 'delay', 'duplicate', 'abandon']).optional() }).strict().safeParse(input);
  if (!user || !p.success) return { ok: false, outcome: 'rejected' };
  const r = await payMockOrder(user.id, p.data.orderId, p.data.outcome ?? 'success');
  if (r === 'not-allowed') return { ok: false, outcome: 'rejected' };
  if (r === 'delayed' || r === 'abandoned') return { ok: true, outcome: r };
  if (r === 'failed') return { ok: false, outcome: 'failed' };
  if (r === 'already-paid-refunded') return { ok: true, outcome: 'refunded' };
  return { ok: r === 'unlocked' || r === 'half-paid' || r === 'duplicate-event', outcome: r === 'half-paid' ? 'half' : 'paid' };
}
