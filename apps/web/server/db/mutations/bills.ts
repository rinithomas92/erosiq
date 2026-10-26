import 'server-only';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Tx } from '../client';
import { nudges, paymentOrders, refunds, sessionBills } from '../schema';

// Session bill rows (docs/plans/couple-report-v2.md, Phase 4). System role only, from server/domain. The bill is
// locked (SELECT ... FOR UPDATE) for the whole webhook transaction, which is what makes two payments landing in
// the same instant add up correctly.

export type BillRow = typeof sessionBills.$inferSelect;
export type RefundRow = typeof refunds.$inferSelect;
type Reason = RefundRow['reason'];

/** The bill for a session, created at the given price on first use. Locks the row when asked. */
export async function lockedBill(tx: Tx, sessionId: string, price: number): Promise<BillRow> {
  await tx.insert(sessionBills).values({ sessionId, pricePaise: price }).onConflictDoNothing();
  const [b] = await tx.select().from(sessionBills).where(eq(sessionBills.sessionId, sessionId)).for('update').limit(1);
  return b!;
}

export async function readBill(tx: Tx, sessionId: string): Promise<BillRow | null> {
  const [b] = await tx.select().from(sessionBills).where(eq(sessionBills.sessionId, sessionId)).limit(1);
  return b ?? null;
}

export async function updateBill(tx: Tx, sessionId: string, v: Partial<Pick<BillRow, 'paidPaise' | 'status' | 'firstPaidAt' | 'offerSentAt'>>): Promise<void> {
  await tx.update(sessionBills).set({ ...v, updatedAt: new Date() }).where(eq(sessionBills.sessionId, sessionId));
}

/** What each person has in, from captured orders that are still standing (paid, not refunded). */
export async function standingByPayer(tx: Tx, sessionId: string): Promise<{ payerId: string | null; amount: number; shares: string[] }[]> {
  const rows = await tx
    .select({ payerId: paymentOrders.payerId, amount: paymentOrders.amountPaise, share: paymentOrders.share })
    .from(paymentOrders)
    .where(and(eq(paymentOrders.sessionId, sessionId), eq(paymentOrders.status, 'paid')));
  const by = new Map<string | null, { payerId: string | null; amount: number; shares: string[] }>();
  for (const r of rows) {
    const e = by.get(r.payerId) ?? { payerId: r.payerId, amount: 0, shares: [] };
    e.amount += r.amount;
    e.shares.push(r.share);
    by.set(r.payerId, e);
  }
  return [...by.values()];
}

/** Standing orders of a session (for refunding a half). */
export async function standingOrders(tx: Tx, sessionId: string) {
  return tx
    .select()
    .from(paymentOrders)
    .where(and(eq(paymentOrders.sessionId, sessionId), eq(paymentOrders.status, 'paid')));
}

export async function insertRefund(tx: Tx, v: { orderId: string; sessionId: string | null; payerId: string | null; amountPaise: number; reason: Reason }): Promise<void> {
  await tx.insert(refunds).values(v);
}

export async function pendingRefunds(tx: Tx) {
  return tx
    .select({ refund: refunds, paymentId: paymentOrders.razorpayPaymentId, orderStatus: paymentOrders.status })
    .from(refunds)
    .innerJoin(paymentOrders, eq(paymentOrders.id, refunds.orderId))
    .where(eq(refunds.status, 'PENDING'));
}

/** Locks one pending refund (skipping a row another flush holds) with its order's key and payment id. */
export async function lockPendingRefund(tx: Tx, id: string) {
  const [row] = await tx
    .select({ refund: refunds, orderKey: paymentOrders.razorpayOrderId, paymentId: paymentOrders.razorpayPaymentId, orderStatus: paymentOrders.status })
    .from(refunds)
    .innerJoin(paymentOrders, eq(paymentOrders.id, refunds.orderId))
    .where(and(eq(refunds.id, id), eq(refunds.status, 'PENDING')))
    .for('update', { of: refunds, skipLocked: true })
    .limit(1);
  return row ?? null;
}

export async function markRefundDone(tx: Tx, id: string, providerRefundId: string): Promise<boolean> {
  const r = await tx
    .update(refunds)
    .set({ status: 'DONE', providerRefundId, doneAt: new Date() })
    .where(and(eq(refunds.id, id), eq(refunds.status, 'PENDING')))
    .returning({ id: refunds.id });
  return r.length > 0;
}

export async function refundedTotal(tx: Tx, orderId: string): Promise<number> {
  const [r] = await tx.select({ n: sql<number>`coalesce(sum(${refunds.amountPaise}), 0)::int` }).from(refunds).where(eq(refunds.orderId, orderId));
  return r?.n ?? 0;
}

export async function setOrderRefunded(tx: Tx, orderId: string, from: ('paid' | 'duplicate')[]): Promise<void> {
  await tx.update(paymentOrders).set({ status: 'refunded', updatedAt: new Date() }).where(and(eq(paymentOrders.id, orderId), inArray(paymentOrders.status, from)));
}

export async function setOrderShareAmount(tx: Tx, orderId: string, status: 'expired'): Promise<void> {
  await tx.update(paymentOrders).set({ status, updatedAt: new Date() }).where(and(eq(paymentOrders.id, orderId), eq(paymentOrders.status, 'created')));
}

/** The caller's open order for this session, of any share (to retire it before a different one is made). */
export async function openOrdersOf(tx: Tx, sessionId: string, payerId: string) {
  return tx
    .select()
    .from(paymentOrders)
    .where(and(eq(paymentOrders.sessionId, sessionId), eq(paymentOrders.payerId, payerId), eq(paymentOrders.status, 'created')));
}

export async function nudgesOf(tx: Tx, sessionId: string, fromUser: string) {
  return tx.select().from(nudges).where(and(eq(nudges.sessionId, sessionId), eq(nudges.fromUser, fromUser)));
}

export async function insertNudge(tx: Tx, v: { sessionId: string; fromUser: string; kind: 'AUTO' | 'MANUAL' }): Promise<void> {
  await tx.insert(nudges).values(v);
}

export async function halfPaidBills(tx: Tx) {
  return tx.select().from(sessionBills).where(eq(sessionBills.status, 'HALF_PAID'));
}

export async function billsOfUser(tx: Tx, userId: string) {
  return tx.execute<{ session_id: string }>(
    sql`select b.session_id from session_bills b join sessions s on s.id = b.session_id where b.status = 'HALF_PAID' and (s.participant_a_id = ${userId} or s.participant_b_id = ${userId})`,
  );
}
