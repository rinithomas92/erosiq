'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import { createPaymentOrder as create, payMockOrder, simulateTestPayment as simulate, unlockState } from '@/server/domain/payments';
import { generateReports } from '@/server/domain/report';

// createPaymentOrder(sessionId) (technical architecture - mvp.md, API surface). The browser's checkout
// success callback only refreshes the page; the webhook alone unlocks (Payments step 3).

const id = z.uuid();

export type CreatePaymentOrderResult =
  | { ok: true; state: 'unlocked' }
  | { ok: true; state: 'order'; mode: 'razorpay' | 'test-stub' | 'mock'; orderId: string; amountPaise: number; currency: string; keyId: string | null }
  | { ok: false; reason: 'signed-out' | 'invalid' | 'not-ready' | 'failed' };

export async function createPaymentOrder(input: { sessionId: string }): Promise<CreatePaymentOrderResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  const p = id.safeParse(input.sessionId);
  if (!p.success) return { ok: false, reason: 'invalid' };
  try {
    const r = await create(user.id, p.data);
    if (r.state === 'not-ready') return { ok: false, reason: 'not-ready' };
    return r.state === 'unlocked' ? { ok: true, state: 'unlocked' } : { ok: true, ...r };
  } catch (e) {
    console.error('createPaymentOrder failed', { name: (e as Error).name });
    return { ok: false, reason: 'failed' };
  }
}

export type UnlockStatusResult = { ok: true; unlocked: boolean; reportState: string } | { ok: false };

/** Polled by the payment result screen while the webhook is confirming. Retries a failed report build. */
export async function getUnlockStatus(input: { sessionId: string }): Promise<UnlockStatusResult> {
  const user = await getCurrentUser();
  const p = id.safeParse(input.sessionId);
  if (!user || !p.success) return { ok: false };
  const s = await unlockState(user.id, p.data);
  if (!s) return { ok: false };
  if (s.unlocked && s.reportState !== 'READY') await generateReports(p.data);
  const again = s.unlocked && s.reportState !== 'READY' ? await unlockState(user.id, p.data) : s;
  return { ok: true, unlocked: again!.unlocked, reportState: again!.reportState };
}

export type TestPaymentResult = { ok: boolean };

/** Local test mode only (D-067): sends a signed test webhook through the real handler. */
export async function payWithTestMode(input: { orderId: string }): Promise<TestPaymentResult> {
  const user = await getCurrentUser();
  const p = z.string().regex(/^order_test_[0-9a-f]{20}$/).safeParse(input.orderId);
  if (!user || !p.success) return { ok: false };
  const r = await simulate(user.id, p.data);
  return { ok: r === 'unlocked' };
}

export type MockPayResult = { ok: boolean };

/** PAYMENTS_MODE=mock only (D-091): the fake checkout's "Pay (test)" button. Settles through the same path
 *  as a verified webhook. */
export async function payWithMock(input: { orderId: string }): Promise<MockPayResult> {
  const user = await getCurrentUser();
  const p = z.object({ orderId: z.string().regex(/^order_mock_[0-9a-f]{20}$/) }).strict().safeParse(input);
  if (!user || !p.success) return { ok: false };
  const r = await payMockOrder(user.id, p.data.orderId);
  return { ok: r === 'unlocked' || r === 'already-paid-refunded' };
}
