import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { REPORT_CURRENCY, REPORT_PRICE_PAISE } from '@erosiq/content';
import { withSystem } from '@/server/db/system';
import {
  entitlementOf,
  insertEntitlement,
  insertOrder,
  markWebhookProcessed,
  openOrderFor,
  orderByRazorpayId,
  recordWebhook,
  setOrderStatus,
} from '@/server/db/mutations/payments';
import { getSession } from '@/server/db/mutations/sessions';
import { expireOrder, staleOrders } from '@/server/db/mutations/ops';
import { notify } from './notify';
import { generateReports } from './report';

// Payments (technical architecture - mvp.md, "Payments"): the purchase belongs to the session; either
// person pays once and both reports unlock. Only a signature-verified webhook unlocks anything — the
// browser callback just refreshes. Three modes (D-067):
//   beta-free  PAYMENTS_ENABLED is not "true": closed beta, reports are free (architecture: Build plan 8).
//   razorpay   keys present: Razorpay Orders, Checkout and Refunds APIs.
//   test-stub  enabled but no keys, never on Vercel: local orders, and a signed test webhook in place of
//              Checkout, so the whole webhook path runs locally and in end-to-end tests.
//   mock       PAYMENTS_MODE=mock (D-091): a fake checkout page with a "Pay (test)" button. The order and the
//              entitlement go through the same settle() as a verified webhook; nothing is charged. Refused
//              on a Vercel production deployment.
// PAYMENTS_MODE (mock | razorpay | free) picks the mode explicitly; without it PAYMENTS_ENABLED decides as before.
// The seam for real Razorpay is the PaymentProvider below: createOrder() plus the webhook into settle().

export type PaymentsMode = 'beta-free' | 'razorpay' | 'test-stub' | 'mock';

/** Where a real provider plugs in: create an order for the session; confirmation arrives via settle(). */
export interface PaymentProvider {
  readonly mode: 'razorpay' | 'test-stub' | 'mock';
  createOrder(input: { sessionId: string; payerId: string; amountPaise: number; currency: string }): Promise<{ orderId: string }>;
}

const PROVIDERS: Record<PaymentProvider['mode'], PaymentProvider> = {
  razorpay: {
    mode: 'razorpay',
    // TODO(Razorpay go-live): Orders API in live mode, Checkout on the client, webhook into settle().
    createOrder: async ({ sessionId, payerId, amountPaise, currency }) =>
      razorpay<{ id: string }>('/orders', { amount: amountPaise, currency, receipt: sessionId.slice(0, 40), notes: { session_id: sessionId, payer_id: payerId } }).then((o) => ({ orderId: o.id })),
  },
  'test-stub': { mode: 'test-stub', createOrder: async () => ({ orderId: `order_test_${randomBytes(10).toString('hex')}` }) },
  mock: { mode: 'mock', createOrder: async () => ({ orderId: `order_mock_${randomBytes(10).toString('hex')}` }) },
};

export function paymentsMode(): PaymentsMode {
  const explicit = process.env.PAYMENTS_MODE?.trim();
  if (explicit === 'mock') {
    if (process.env.VERCEL_ENV === 'production') throw new Error('PAYMENTS_MODE=mock is not allowed on a production deployment');
    return 'mock';
  }
  if (explicit === 'free') return 'beta-free';
  if (explicit === 'razorpay') {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) throw new Error('PAYMENTS_MODE=razorpay needs Razorpay keys');
    return 'razorpay';
  }
  if (process.env.PAYMENTS_ENABLED !== 'true') return 'beta-free';
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) return 'razorpay';
  if (process.env.VERCEL_ENV) throw new Error('PAYMENTS_ENABLED needs Razorpay keys on Vercel');
  return 'test-stub';
}

const isUnique = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string } };
  return (err.code ?? err.cause?.code) === '23505';
};

async function razorpay<T>(path: string, body: unknown): Promise<T> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: 'POST',
    headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Razorpay ${path} failed with ${r.status}`);
  return (await r.json()) as T;
}

export type OrderOutcome =
  | { state: 'unlocked' }
  | { state: 'not-ready' }
  | { state: 'order'; mode: 'razorpay' | 'test-stub' | 'mock'; orderId: string; amountPaise: number; currency: string; keyId: string | null };

/** createPaymentOrder(sessionId): returns the unlocked state if the pair has already paid; never a second order. */
export async function createPaymentOrder(userId: string, sessionId: string): Promise<OrderOutcome> {
  const mode = paymentsMode();
  const out = await withSystem({ action: 'payment.order', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx): Promise<OrderOutcome> => {
    const s = await getSession(tx, sessionId);
    if (!s || (s.participantAId !== userId && s.participantBId !== userId)) return { state: 'not-ready' };
    if (s.state !== 'RESULTS_READY') return { state: 'not-ready' };
    if (await entitlementOf(tx, sessionId)) return { state: 'unlocked' };
    if (mode === 'beta-free') {
      // Closed beta: an internal zero-amount order stands in for payment (D-067).
      const o = await insertOrder(tx, { razorpayOrderId: `beta_${randomBytes(12).toString('hex')}`, sessionId, payerId: userId, amountPaise: 0, status: 'paid' });
      await insertEntitlement(tx, sessionId, o.id);
      return { state: 'unlocked' };
    }
    const existing = await openOrderFor(tx, sessionId, userId);
    if (existing) return { state: 'order', mode, orderId: existing.razorpayOrderId, amountPaise: existing.amountPaise, currency: existing.currency, keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? null };
    const { orderId } = await PROVIDERS[mode].createOrder({ sessionId, payerId: userId, amountPaise: REPORT_PRICE_PAISE, currency: REPORT_CURRENCY });
    await insertOrder(tx, { razorpayOrderId: orderId, sessionId, payerId: userId, amountPaise: REPORT_PRICE_PAISE });
    return { state: 'order', mode, orderId, amountPaise: REPORT_PRICE_PAISE, currency: REPORT_CURRENCY, keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? null };
  });
  if (out.state === 'unlocked') await generateReports(sessionId);
  return out;
}

export function verifySignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const want = Buffer.from(createHmac('sha256', secret).update(rawBody).digest('hex'));
  const got = Buffer.from(signature);
  return got.length === want.length && timingSafeEqual(got, want);
}

type WebhookPayload = { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number } }; order?: { entity?: { id?: string } } } };

export type WebhookOutcome = 'bad-signature' | 'duplicate-event' | 'ignored' | 'unlocked' | 'already-paid-refunded';

/**
 * POST /api/webhooks/razorpay: verify → record the event id (a repeat stops here) → in one transaction mark
 * the order paid and insert the entitlement. A second payment for a pair that already unlocked hits the
 * unique session constraint and is refunded automatically.
 */
export async function handleRazorpayWebhook(rawBody: string, signature: string | null, eventIdHeader: string | null): Promise<WebhookOutcome> {
  if (!verifySignature(rawBody, signature)) return 'bad-signature';
  const body = JSON.parse(rawBody) as WebhookPayload;
  const pay = body.payload?.payment?.entity;
  return settle({
    eventId: eventIdHeader ?? createHash('sha256').update(rawBody).digest('hex'),
    event: body.event ?? '',
    sha: createHash('sha256').update(rawBody).digest('hex'),
    orderId: pay?.order_id ?? body.payload?.order?.entity?.id,
    paymentId: pay?.id,
  });
}

/**
 * The single place a payment becomes an entitlement: from a verified webhook, or from reconciliation after
 * asking Razorpay directly. Records the event id first, so the same event is never applied twice.
 */
async function settle(e: { eventId: string; event: string; sha: string; orderId: string | undefined; paymentId: string | undefined }): Promise<WebhookOutcome> {
  const { eventId, event, sha, orderId, paymentId } = e;
  let sessionToReport: string | null = null;
  let refund: { orderId: string; paymentId: string; amount: number; payerId: string | null } | null = null;
  const outcome = await withSystem<WebhookOutcome>({ action: 'payment.webhook', targetType: 'order', targetId: orderId ?? undefined }, async (tx): Promise<WebhookOutcome> => {
    if (!(await recordWebhook(tx, eventId, event, sha))) return 'duplicate-event';
    if ((event !== 'order.paid' && event !== 'payment.captured') || !orderId) {
      await markWebhookProcessed(tx, eventId);
      return 'ignored';
    }
    const order = await orderByRazorpayId(tx, orderId, true);
    if (!order || !order.sessionId) return 'ignored';
    if (order.status !== 'created' && order.status !== 'expired') {
      await markWebhookProcessed(tx, eventId);
      return order.status === 'paid' ? 'unlocked' : 'ignored';
    }
    // A payment that lands after the nightly job expired its order still counts.
    await setOrderStatus(tx, order.id, ['created', 'expired'], 'paid', paymentId);
    try {
      await tx.transaction((sp) => insertEntitlement(sp, order.sessionId!, order.id));
      sessionToReport = order.sessionId;
      await markWebhookProcessed(tx, eventId);
      return 'unlocked';
    } catch (err) {
      if (!isUnique(err)) throw err;
      await setOrderStatus(tx, order.id, ['paid'], 'duplicate');
      refund = { orderId: order.id, paymentId: paymentId ?? '', amount: order.amountPaise, payerId: order.payerId };
      await markWebhookProcessed(tx, eventId);
      return 'already-paid-refunded';
    }
  });
  if (refund) await refundDuplicate(refund);
  if (sessionToReport) await generateReports(sessionToReport);
  return outcome;
}

async function razorpayGet<T>(path: string): Promise<T> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetch(`https://api.razorpay.com/v1${path}`, { headers: { authorization: `Basic ${auth}` } });
  if (!r.ok) throw new Error(`Razorpay ${path} failed with ${r.status}`);
  return (await r.json()) as T;
}

/**
 * Nightly reconciliation (architecture: Payments "Webhook delayed"; Operations "reconcile-payments"): for
 * each order still open after 15 minutes, ask Razorpay; a captured payment completes through settle(), the
 * same path as the webhook. Orders still unpaid after a day expire. Without live keys only the expiry runs.
 */
export async function reconcilePayments(now = new Date()): Promise<{ checked: number; completed: number; expired: number }> {
  const open = await withSystem({ action: 'cron.reconcile_payments', targetType: 'job' }, (tx) => staleOrders(tx, new Date(now.getTime() - 15 * 60_000)));
  let completed = 0;
  let expired = 0;
  for (const o of open) {
    if (paymentsMode() === 'razorpay' && !o.razorpayOrderId.startsWith('beta_')) {
      const r = await razorpayGet<{ items: { id: string; status: string }[] }>(`/orders/${o.razorpayOrderId}/payments`).catch(() => ({ items: [] }));
      const captured = r.items.find((p) => p.status === 'captured');
      if (captured) {
        const out = await settle({ eventId: `reconcile:${captured.id}`, event: 'payment.captured', sha: 'reconciled', orderId: o.razorpayOrderId, paymentId: captured.id });
        if (out === 'unlocked' || out === 'already-paid-refunded') completed++;
        continue;
      }
    }
    if (now.getTime() - o.createdAt.getTime() > 24 * 3_600_000) {
      await withSystem({ action: 'payment.order_expired', targetType: 'order', targetId: o.id }, (tx) => expireOrder(tx, o.id));
      expired++;
    }
  }
  return { checked: open.length, completed, expired };
}

/** Duplicate payment → automatic refund (architecture: Payments step 5), with an audit entry. */
async function refundDuplicate(r: { orderId: string; paymentId: string; amount: number; payerId: string | null }) {
  if (paymentsMode() === 'razorpay' && r.paymentId) await razorpay(`/payments/${r.paymentId}/refund`, { amount: r.amount });
  await withSystem({ action: 'payment.refund_duplicate', targetType: 'order', targetId: r.orderId }, (tx) => setOrderStatus(tx, r.orderId, ['duplicate'], 'refunded'));
  if (r.payerId) await notify(r.payerId, 'payment_refunded');
}

/**
 * test-stub only: what Razorpay would send after a successful test payment, signed with the local webhook
 * secret and fed through the real handler. Refuses to run anywhere else.
 */
export async function simulateTestPayment(userId: string, orderId: string): Promise<WebhookOutcome | 'not-allowed'> {
  if (paymentsMode() !== 'test-stub' || process.env.VERCEL_ENV || !orderId.startsWith('order_test_')) return 'not-allowed';
  const own = await withSystem({ action: 'payment.test_simulated', actorId: userId, targetType: 'order', targetId: orderId }, (tx) => orderByRazorpayId(tx, orderId));
  if (!own || own.payerId !== userId) return 'not-allowed';
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: `pay_test_${randomBytes(8).toString('hex')}`, order_id: orderId, amount: own.amountPaise } } } });
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return 'not-allowed';
  return handleRazorpayWebhook(body, createHmac('sha256', secret).update(body).digest('hex'), `evt_test_${randomBytes(8).toString('hex')}`);
}

/**
 * mock mode only: the fake checkout's "Pay (test)" button. Settles the payer's own open mock order through
 * the same path as a verified webhook, so the entitlement, report generation and emails all run for real.
 */
export async function payMockOrder(userId: string, orderId: string): Promise<WebhookOutcome | 'not-allowed'> {
  if (paymentsMode() !== 'mock' || !orderId.startsWith('order_mock_')) return 'not-allowed';
  const own = await withSystem({ action: 'payment.mock_paid', actorId: userId, targetType: 'order', targetId: orderId }, (tx) => orderByRazorpayId(tx, orderId));
  if (!own || own.payerId !== userId) return 'not-allowed';
  return settle({ eventId: `mock:${orderId}`, event: 'payment.captured', sha: 'mock', orderId, paymentId: `pay_mock_${randomBytes(8).toString('hex')}` });
}

/** A mock order the caller may see on the fake checkout page: amount and session, never anyone else's. */
export async function mockOrderFor(userId: string, orderId: string): Promise<{ sessionId: string; amountPaise: number; currency: string; status: string } | null> {
  if (paymentsMode() !== 'mock' || !orderId.startsWith('order_mock_')) return null;
  return withSystem({ action: 'payment.mock_read', actorId: userId, targetType: 'order', targetId: orderId }, async (tx) => {
    const o = await orderByRazorpayId(tx, orderId);
    if (!o || o.payerId !== userId || !o.sessionId) return null;
    return { sessionId: o.sessionId, amountPaise: o.amountPaise, currency: o.currency, status: o.status };
  });
}

/** The unlock state a participant may see: whether the pair is unlocked, never who paid. */
export async function unlockState(userId: string, sessionId: string): Promise<{ unlocked: boolean; reportState: string } | null> {
  return withSystem({ action: 'payment.state_read', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx) => {
    const s = await getSession(tx, sessionId);
    if (!s || (s.participantAId !== userId && s.participantBId !== userId)) return null;
    return { unlocked: Boolean(await entitlementOf(tx, sessionId)), reportState: s.reportState };
  });
}
