import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import type { Tx } from '../client';
import { constraintFlags, coupleReports, paymentEntitlements, paymentOrders, privateReports, reports, responses, results, sessions, sessionSnapshots, webhookEvents } from '../schema';

// Payment, entitlement and report rows (technical architecture - mvp.md, Payments; Reports). System role
// only, from server/domain. The unique payment_entitlements.session_id is what makes "one unlock per pair"
// true even when both people pay in the same second.

export type OrderRow = typeof paymentOrders.$inferSelect;

export async function entitlementOf(tx: Tx, sessionId: string) {
  const [e] = await tx.select().from(paymentEntitlements).where(eq(paymentEntitlements.sessionId, sessionId)).limit(1);
  return e ?? null;
}

export async function insertOrder(tx: Tx, v: { razorpayOrderId: string; sessionId: string; payerId: string; amountPaise: number; status?: OrderRow['status'] }): Promise<OrderRow> {
  const [o] = await tx.insert(paymentOrders).values({ ...v, status: v.status ?? 'created' }).returning();
  return o!;
}

export async function orderByRazorpayId(tx: Tx, razorpayOrderId: string, forUpdate = false): Promise<OrderRow | null> {
  const q = tx.select().from(paymentOrders).where(eq(paymentOrders.razorpayOrderId, razorpayOrderId)).limit(1);
  const [o] = forUpdate ? await q.for('update') : await q;
  return o ?? null;
}

export async function openOrderFor(tx: Tx, sessionId: string, payerId: string): Promise<OrderRow | null> {
  const [o] = await tx
    .select()
    .from(paymentOrders)
    .where(and(eq(paymentOrders.sessionId, sessionId), eq(paymentOrders.payerId, payerId), eq(paymentOrders.status, 'created')))
    .limit(1);
  return o ?? null;
}

export async function setOrderStatus(tx: Tx, id: string, from: OrderRow['status'][], to: OrderRow['status'], paymentId?: string): Promise<boolean> {
  const r = await tx
    .update(paymentOrders)
    .set({ status: to, updatedAt: new Date(), ...(paymentId ? { razorpayPaymentId: paymentId } : {}) })
    .where(and(eq(paymentOrders.id, id), inArray(paymentOrders.status, from)))
    .returning({ id: paymentOrders.id });
  return r.length > 0;
}

export async function insertEntitlement(tx: Tx, sessionId: string, orderId: string): Promise<void> {
  await tx.insert(paymentEntitlements).values({ sessionId, orderId });
}

/** Records a webhook delivery; false when this event id was already processed (idempotency). */
export async function recordWebhook(tx: Tx, eventId: string, eventType: string, payloadSha256: string): Promise<boolean> {
  const r = await tx.insert(webhookEvents).values({ eventId, eventType, payloadSha256 }).onConflictDoNothing().returning({ id: webhookEvents.id });
  return r.length > 0;
}

export async function markWebhookProcessed(tx: Tx, eventId: string): Promise<void> {
  await tx.update(webhookEvents).set({ processedAt: new Date() }).where(eq(webhookEvents.eventId, eventId));
}

export async function moveReportState(tx: Tx, sessionId: string, from: ('LOCKED' | 'GENERATING' | 'READY' | 'FAILED')[], to: 'GENERATING' | 'READY' | 'FAILED'): Promise<boolean> {
  const r = await tx
    .update(sessions)
    .set({ reportState: to })
    .where(and(eq(sessions.id, sessionId), inArray(sessions.reportState, from), eq(sessions.state, 'RESULTS_READY')))
    .returning({ id: sessions.id });
  return r.length > 0;
}

export async function resultForReport(tx: Tx, sessionId: string) {
  const [r] = await tx.select({ engineResult: results.engineResult, dimensionBands: results.dimensionBands, sessionScores: results.sessionScores }).from(results).where(eq(results.sessionId, sessionId)).limit(1);
  return r ?? null;
}

export async function snapshotFor(tx: Tx, sessionId: string, participantId: string) {
  const [s] = await tx
    .select()
    .from(sessionSnapshots)
    .where(and(eq(sessionSnapshots.sessionId, sessionId), eq(sessionSnapshots.participantId, participantId)))
    .limit(1);
  return s ?? null;
}

export async function flagsFor(tx: Tx, sessionId: string, ownerId: string) {
  return tx
    .select({ state: constraintFlags.state, dimension: constraintFlags.dimension, copyId: constraintFlags.copyId })
    .from(constraintFlags)
    .where(and(eq(constraintFlags.sessionId, sessionId), eq(constraintFlags.ownerId, ownerId)));
}

export async function upsertReport(tx: Tx, v: { sessionId: string; ownerId: string; copyIds: unknown; copyVersion: string; payload?: unknown }): Promise<void> {
  await tx
    .insert(reports)
    .values(v)
    .onConflictDoUpdate({ target: [reports.sessionId, reports.ownerId], set: { copyIds: v.copyIds, copyVersion: v.copyVersion, payload: v.payload ?? null, generatedAt: new Date() } });
}

// ---------------------------------------------------------------- couple report v2 (written once, immutable)
export async function insertCoupleReport(tx: Tx, v: typeof coupleReports.$inferInsert): Promise<void> {
  await tx.insert(coupleReports).values(v).onConflictDoNothing();
}

export async function insertPrivateReport(tx: Tx, v: typeof privateReports.$inferInsert): Promise<void> {
  await tx.insert(privateReports).values(v).onConflictDoNothing();
}

/** The raw answers to the safety items (5.13, 13.1) of one frozen assessment version. Domain-only. */
export async function safetyAnswers(tx: Tx, assessmentVersionId: string) {
  return tx
    .select({ itemId: responses.itemId, value: responses.value })
    .from(responses)
    .where(and(eq(responses.assessmentVersionId, assessmentVersionId), inArray(responses.itemId, ['5.13', '13.1'])));
}
