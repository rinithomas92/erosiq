import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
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
import { insertNudge, insertRefund, lockedBill, openOrdersOf, setOrderShareAmount, standingByPayer, updateBill } from '@/server/db/mutations/bills';
import type { Tx } from '@/server/db/client';
import { getSession } from '@/server/db/mutations/sessions';
import { expireOrder, staleOrders } from '@/server/db/mutations/ops';
import { amountFor, applyCapture, statusOf, type Share } from './bill-math';
import { notify } from './notify';
import { PROVIDERS, razorpayGet, signBody, webhookSecret, type MockOutcome } from './payment-provider';
import { flushRefunds } from './refunds';
import { generateReports } from './report';

// Payments (technical architecture - mvp.md, "Payments"; docs/plans/couple-report-v2.md, Phase 4). A session has
// ONE bill. Either person pays all of it, or each pays half, in any order; the report opens for both the moment
// the bill is paid. Only a signature-verified webhook changes a bill: the browser's success callback only
// triggers a refetch. Modes (D-067, D-091):
//   beta-free  PAYMENTS_ENABLED is not "true", or the price is 0: closed beta, reports are free.
//   razorpay   keys present: Razorpay Orders, Checkout and Refunds APIs.
//   test-stub  enabled but no keys, never on Vercel: local orders and a signed test webhook.
//   mock       PAYMENTS_MODE=mock: a practice checkout page. It delivers a real, signed webhook to the real
//              handler, so the bill logic runs exactly as it would in production. Refused on Vercel production.
// The seam for each is the PaymentProvider (payment-provider.ts).

export type PaymentsMode = 'beta-free' | 'razorpay' | 'test-stub' | 'mock';

/** The report price in paise: config REPORT_PRICE_PAISE (env, to try another price) or the product default. */
export function reportPricePaise(): number {
  const raw = process.env.REPORT_PRICE_PAISE;
  if (raw === undefined || raw === '') return REPORT_PRICE_PAISE;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) throw new Error('REPORT_PRICE_PAISE must be a whole number of paise');
  return n;
}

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

export type OrderOutcome =
  | { state: 'unlocked' }
  | { state: 'not-ready' }
  | { state: 'not-allowed' }
  | { state: 'order'; mode: 'razorpay' | 'test-stub' | 'mock'; orderId: string; share: Share; amountPaise: number; currency: string; keyId: string | null };

/** What this person and their partner each have in, from the bill's standing (captured, not refunded) orders. */
async function viewpointIn(tx: Tx, sessionId: string, userId: string, price: number, paid: number) {
  const by = await standingByPayer(tx, sessionId);
  const mine = by.filter((p) => p.payerId === userId).reduce((t, p) => t + p.amount, 0);
  const theirs = by.filter((p) => p.payerId !== userId).reduce((t, p) => t + p.amount, 0);
  return { price, paid, mine, theirs };
}

/**
 * createPaymentOrder(sessionId, share): "my half" (HALF), "I'll cover it" (FULL) or "pay the rest" (REST). The
 * server checks the share against the bill: HALF once per person, FULL only while nothing is paid, REST only by
 * the person who paid their half. A bill that is already paid returns the unlocked state and makes nothing.
 */
export async function createPaymentOrder(userId: string, sessionId: string, share: Share = 'FULL'): Promise<OrderOutcome> {
  const mode = paymentsMode();
  const price = reportPricePaise();
  const out = await withSystem({ action: 'payment.order', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx): Promise<OrderOutcome> => {
    const s = await getSession(tx, sessionId);
    if (!s || (s.participantAId !== userId && s.participantBId !== userId)) return { state: 'not-ready' };
    if (s.state !== 'RESULTS_READY') return { state: 'not-ready' };
    if (await entitlementOf(tx, sessionId)) return { state: 'unlocked' };
    if (mode === 'beta-free' || price === 0) {
      // Closed beta: an internal zero-amount order stands in for payment (D-067). No choice screen, no bill.
      const o = await insertOrder(tx, { razorpayOrderId: `beta_${randomBytes(12).toString('hex')}`, sessionId, payerId: userId, amountPaise: 0, status: 'paid' });
      await insertEntitlement(tx, sessionId, o.id);
      return { state: 'unlocked' };
    }
    // Locking the bill here serialises this with any webhook for the same session.
    const bill = await lockedBill(tx, sessionId, price);
    const vp = await viewpointIn(tx, sessionId, userId, bill.pricePaise, bill.paidPaise);
    const amount = amountFor(share, vp);
    if (amount === null || amount <= 0) return { state: bill.status === 'PAID' ? 'unlocked' : 'not-allowed' };
    const open = await openOrdersOf(tx, sessionId, userId);
    const same = open.find((o) => o.share === share && o.amountPaise === amount);
    // A different, unfinished order of mine is retired so only one stands.
    for (const o of open) if (o !== same) await setOrderShareAmount(tx, o.id, 'expired');
    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? null;
    if (same) return { state: 'order', mode, orderId: same.razorpayOrderId, share, amountPaise: same.amountPaise, currency: same.currency, keyId };
    const { orderId } = await PROVIDERS[mode].createOrder({ sessionId, payerId: userId, amountPaise: amount, currency: REPORT_CURRENCY });
    await insertOrder(tx, { razorpayOrderId: orderId, sessionId, payerId: userId, amountPaise: amount, share });
    return { state: 'order', mode, orderId, share, amountPaise: amount, currency: REPORT_CURRENCY, keyId };
  });
  if (out.state === 'unlocked') await generateReports(sessionId);
  return out;
}

/** True when the body was signed with the webhook secret (the real one, or the local one in mock and test modes). */
export function verifySignature(rawBody: string, signature: string | null): boolean {
  return PROVIDERS[paymentsMode() === 'razorpay' ? 'razorpay' : 'mock'].verifyWebhook(rawBody, signature);
}

type WebhookPayload = { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number } }; order?: { entity?: { id?: string } } } };

export type WebhookOutcome = 'bad-signature' | 'duplicate-event' | 'ignored' | 'unlocked' | 'half-paid' | 'already-paid-refunded' | 'failed';

/**
 * POST /api/webhooks/razorpay: verify the signature, then settle. The only door a payment goes through.
 */
export async function handleRazorpayWebhook(rawBody: string, signature: string | null, eventIdHeader: string | null): Promise<WebhookOutcome> {
  if (!verifySignature(rawBody, signature)) return 'bad-signature';
  const body = JSON.parse(rawBody) as WebhookPayload;
  const pay = body.payload?.payment?.entity;
  const sha = createHash('sha256').update(rawBody).digest('hex');
  return settle({
    eventId: eventIdHeader ?? sha,
    event: body.event ?? '',
    sha,
    orderId: pay?.order_id ?? body.payload?.order?.entity?.id,
    paymentId: pay?.id,
    amountPaise: pay?.amount,
  });
}

/**
 * The single place a payment changes a bill, from a verified webhook or from reconciliation after asking
 * Razorpay directly. One transaction: record the event id (a repeat stops here), lock the order, lock the bill,
 * add the captured amount, and if the bill is now paid insert the entitlement. A payment that crosses the price
 * is refunded for the excess; one that arrives after the bill is paid, or a second half from the same person,
 * is refunded whole. Refunds, report generation and notifications follow after the commit.
 */
async function settle(e: { eventId: string; event: string; sha: string; orderId: string | undefined; paymentId: string | undefined; amountPaise?: number }): Promise<WebhookOutcome> {
  const { eventId, event, sha, orderId, paymentId } = e;
  // Set inside the transaction, read after it commits.
  const after: { report: string | null; half: { sessionId: string; payerId: string } | null } = { report: null, half: null };
  const outcome = await withSystem<WebhookOutcome>({ action: 'payment.webhook', targetType: 'order', targetId: orderId ?? undefined }, async (tx): Promise<WebhookOutcome> => {
    if (!(await recordWebhook(tx, eventId, event, sha))) return 'duplicate-event';
    const paidEvent = event === 'order.paid' || event === 'payment.captured';
    if ((!paidEvent && event !== 'payment.failed') || !orderId) {
      await markWebhookProcessed(tx, eventId);
      return 'ignored';
    }
    const order = await orderByRazorpayId(tx, orderId, true);
    if (!order || !order.sessionId) return 'ignored';
    if (event === 'payment.failed') {
      await setOrderStatus(tx, order.id, ['created'], 'failed');
      await markWebhookProcessed(tx, eventId);
      return 'failed';
    }
    if (order.status !== 'created' && order.status !== 'expired') {
      // The same payment delivered again under another event id: nothing changes.
      await markWebhookProcessed(tx, eventId);
      return order.status === 'paid' ? 'unlocked' : 'ignored';
    }
    const sessionId = order.sessionId;
    const bill = await lockedBill(tx, sessionId, reportPricePaise());
    const standing = await standingByPayer(tx, sessionId);
    const payerAlreadyPaidPart = standing.some((p) => p.payerId === order.payerId && p.amount > 0);
    const amount = e.amountPaise && e.amountPaise > 0 ? e.amountPaise : order.amountPaise;
    const d = applyCapture({ price: bill.pricePaise, paid: bill.paidPaise, amount, share: order.share, payerAlreadyPaidPart });

    // The order: a refund-whole payment is a duplicate (its refund follows); anything else stands as paid.
    await setOrderStatus(tx, order.id, ['created', 'expired'], 'paid', paymentId);
    if (d.refundAll > 0) {
      await setOrderStatus(tx, order.id, ['paid'], 'duplicate');
      await insertRefund(tx, { orderId: order.id, sessionId, payerId: order.payerId, amountPaise: d.refundAll, reason: 'DUPLICATE' });
      await markWebhookProcessed(tx, eventId);
      return 'already-paid-refunded';
    }
    if (d.refundExcess > 0) await insertRefund(tx, { orderId: order.id, sessionId, payerId: order.payerId, amountPaise: d.refundExcess, reason: 'EXCESS' });

    const wasEmpty = bill.paidPaise === 0;
    await updateBill(tx, sessionId, { paidPaise: d.paid, status: d.status, ...(wasEmpty && d.paid > 0 ? { firstPaidAt: new Date() } : {}) });
    if (d.status === 'PAID') {
      try {
        await tx.transaction((sp) => insertEntitlement(sp, sessionId, order.id));
      } catch (err) {
        if (!isUnique(err)) throw err; // already entitled: the bill lock makes this a can't-happen, kept as a guard
      }
      after.report = sessionId;
    } else if (wasEmpty && order.payerId) {
      await insertNudge(tx, { sessionId, fromUser: order.payerId, kind: 'AUTO' });
      after.half = { sessionId, payerId: order.payerId };
    }
    await markWebhookProcessed(tx, eventId);
    return d.status === 'PAID' ? 'unlocked' : 'half-paid';
  });
  await flushRefunds();
  if (after.half) await notifyPartnerPaidHalf(after.half.sessionId, after.half.payerId);
  if (after.report) await generateReports(after.report);
  return outcome;
}

/** The one automatic notification: "{name} paid their half", to the partner. */
async function notifyPartnerPaidHalf(sessionId: string, payerId: string): Promise<void> {
  const s = await withSystem({ action: 'payment.half_notice', targetType: 'session', targetId: sessionId }, (tx) => getSession(tx, sessionId));
  if (!s) return;
  const partner = s.participantAId === payerId ? s.participantBId : s.participantAId;
  if (partner) await notify(partner, 'partner_paid_half', { sessionId, otherId: payerId });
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
      const r = await razorpayGet<{ items: { id: string; status: string; amount?: number }[] }>(`/orders/${o.razorpayOrderId}/payments`).catch(() => ({ items: [] }));
      const captured = r.items.find((p) => p.status === 'captured');
      if (captured) {
        const out = await settle({ eventId: `reconcile:${captured.id}`, event: 'payment.captured', sha: 'reconciled', orderId: o.razorpayOrderId, paymentId: captured.id, amountPaise: captured.amount });
        if (out === 'unlocked' || out === 'half-paid' || out === 'already-paid-refunded') completed++;
        continue;
      }
    }
    if (now.getTime() - o.createdAt.getTime() > 24 * 3_600_000) {
      await withSystem({ action: 'payment.order_expired', targetType: 'order', targetId: o.id }, (tx) => expireOrder(tx, o.id));
      expired++;
    }
  }
  await flushRefunds();
  return { checked: open.length, completed, expired };
}

const capturedBody = (orderId: string, amount: number, paymentId: string) =>
  JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: paymentId, order_id: orderId, amount } } } });

/** Delivers a signed webhook to the real handler, as the provider would. */
async function deliver(body: string, eventId: string): Promise<WebhookOutcome> {
  return handleRazorpayWebhook(body, signBody(body), eventId);
}

/**
 * test-stub only: what Razorpay would send after a successful test payment, signed with the local webhook
 * secret and fed through the real handler. Refuses to run anywhere else.
 */
export async function simulateTestPayment(userId: string, orderId: string): Promise<WebhookOutcome | 'not-allowed'> {
  if (paymentsMode() !== 'test-stub' || process.env.VERCEL_ENV || !orderId.startsWith('order_test_')) return 'not-allowed';
  const own = await withSystem({ action: 'payment.test_simulated', actorId: userId, targetType: 'order', targetId: orderId }, (tx) => orderByRazorpayId(tx, orderId));
  if (!own || own.payerId !== userId || !webhookSecret()) return 'not-allowed';
  return deliver(capturedBody(orderId, own.amountPaise, `pay_test_${randomBytes(8).toString('hex')}`), `evt_test_${randomBytes(8).toString('hex')}`);
}

export const MOCK_DELAY_MS = Number(process.env.MOCK_PAYMENT_DELAY_MS ?? 4000);

/**
 * mock mode only: the practice checkout. Every outcome goes through the real webhook handler with a valid
 * signature, so the entitlement, refunds, report generation and notifications all run for real.
 *   success    one delivery        fail       a payment.failed event      delay      the webhook arrives later
 *   duplicate  the same event twice and the same payment again under a new event id    abandon   nothing arrives
 */
export async function payMockOrder(userId: string, orderId: string, outcome: MockOutcome = 'success'): Promise<WebhookOutcome | 'delayed' | 'abandoned' | 'not-allowed'> {
  if (paymentsMode() !== 'mock' || !orderId.startsWith('order_mock_')) return 'not-allowed';
  const own = await withSystem({ action: 'payment.mock_paid', actorId: userId, targetType: 'order', targetId: orderId }, (tx) => orderByRazorpayId(tx, orderId));
  if (!own || own.payerId !== userId) return 'not-allowed';
  const payId = `pay_mock_${randomBytes(8).toString('hex')}`;
  const ok = capturedBody(orderId, own.amountPaise, payId);
  switch (outcome) {
    case 'abandon':
      return 'abandoned';
    case 'fail':
      return deliver(JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: payId, order_id: orderId } } } }), `mock:fail:${orderId}`);
    case 'delay':
      setTimeout(() => void deliver(ok, `mock:${orderId}`).catch(() => undefined), MOCK_DELAY_MS);
      return 'delayed';
    case 'duplicate': {
      const first = await deliver(ok, `mock:${orderId}`);
      await deliver(ok, `mock:${orderId}`); // same event id: ignored
      await deliver(ok, `mock:${orderId}:again`); // same payment, new event id: changes nothing
      return first;
    }
    default:
      return deliver(ok, `mock:${orderId}`);
  }
}

/** A mock order the caller may see on the fake checkout page: amount and session, never anyone else's. */
export async function mockOrderFor(userId: string, orderId: string): Promise<{ sessionId: string; amountPaise: number; currency: string; status: string; share: Share } | null> {
  if (paymentsMode() !== 'mock' || !orderId.startsWith('order_mock_')) return null;
  return withSystem({ action: 'payment.mock_read', actorId: userId, targetType: 'order', targetId: orderId }, async (tx) => {
    const o = await orderByRazorpayId(tx, orderId);
    if (!o || o.payerId !== userId || !o.sessionId) return null;
    return { sessionId: o.sessionId, amountPaise: o.amountPaise, currency: o.currency, status: o.status, share: o.share };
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

export { openOrderFor, statusOf };
