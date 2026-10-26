import 'server-only';
import { withSystem } from '@/server/db/system';
import { insertRefund, lockPendingRefund, markRefundDone, pendingRefunds, setOrderRefunded, standingOrders } from '@/server/db/mutations/bills';
import type { Tx } from '@/server/db/client';
import { notify } from './notify';
import { PROVIDERS, type ProviderMode } from './payment-provider';

// Refunds (docs/plans/couple-report-v2.md, Phase 4). A refund is decided inside a transaction (a row in
// `refunds`, PENDING, with its reason) and carried out after commit by flushRefunds(): lock the row, ask the
// provider, mark it DONE. A provider that is down leaves it PENDING, and the next flush (the next webhook, the
// daily job) tries again. A refund is never made twice: the row lock is held across the provider call.

const providerFor = (razorpayOrderId: string): ProviderMode => (razorpayOrderId.startsWith('order_mock_') ? 'mock' : razorpayOrderId.startsWith('order_test_') ? 'test-stub' : 'razorpay');

/** Decides to refund every standing payment on a session's bill (a half nobody completed, or a cancelled session). */
export async function queueRefundsForSession(tx: Tx, sessionId: string, reason: 'ABANDONED_HALF' | 'SESSION_CANCELLED'): Promise<string[]> {
  const orders = await standingOrders(tx, sessionId);
  const payers: string[] = [];
  for (const o of orders) {
    if (o.amountPaise <= 0) continue;
    await insertRefund(tx, { orderId: o.id, sessionId, payerId: o.payerId, amountPaise: o.amountPaise, reason });
    await setOrderRefunded(tx, o.id, ['paid']);
    if (o.payerId) payers.push(o.payerId);
  }
  return payers;
}

/** Carries out every pending refund. Safe to call at any time and from several places at once. */
export async function flushRefunds(): Promise<{ done: number; waiting: number }> {
  const pending = await withSystem({ action: 'refund.scan', targetType: 'job' }, (tx) => pendingRefunds(tx));
  let done = 0;
  for (const p of pending) {
    const finished = await withSystem({ action: 'refund.attempt', targetType: 'refund', targetId: p.refund.id }, async (tx) => {
      // Lock this refund for the whole attempt, so two flushes can never both call the provider.
      const got = await lockPendingRefund(tx, p.refund.id);
      if (!got) return null;
      const row = got.refund;
      const provider = PROVIDERS[providerFor(got.orderKey)];
      try {
        const { refundId } = await provider.refund(got.paymentId ?? '', row.amountPaise);
        await markRefundDone(tx, row.id, refundId);
        if (got.orderStatus === 'duplicate') await setOrderRefunded(tx, row.orderId, ['duplicate']);
        return { payerId: row.payerId, reason: row.reason };
      } catch (e) {
        console.error('refund failed, will retry', { name: (e as Error).name });
        return null;
      }
    });
    if (finished) {
      done++;
      if (finished.payerId) await notify(finished.payerId, finished.reason === 'DUPLICATE' || finished.reason === 'EXCESS' ? 'payment_refunded' : 'half_refunded');
    }
  }
  return { done, waiting: pending.length - done };
}

