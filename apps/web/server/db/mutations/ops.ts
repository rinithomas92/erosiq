import 'server-only';
import { and, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import type { Tx } from '../client';
import { auditLog, events, invitations, paymentEntitlements, paymentOrders, scoringVersions, sessions, user } from '../schema';

// Scheduled-job and admin queries (technical architecture - mvp.md, Operations). System role, domain only.

export async function expireInvitations(tx: Tx, now: Date): Promise<number> {
  const due = await tx
    .select({ id: invitations.id, sessionId: invitations.sessionId })
    .from(invitations)
    .where(and(eq(invitations.status, 'PENDING'), lt(invitations.expiresAt, now)));
  for (const d of due) {
    await tx.update(invitations).set({ status: 'EXPIRED' }).where(and(eq(invitations.id, d.id), eq(invitations.status, 'PENDING')));
    await tx.update(sessions).set({ state: 'EXPIRED', endedAt: now }).where(and(eq(sessions.id, d.sessionId), eq(sessions.state, 'WAITING_FOR_JOIN')));
  }
  return due.length;
}

export async function sessionsNeedingReports(tx: Tx): Promise<string[]> {
  const r = await tx
    .select({ id: sessions.id })
    .from(sessions)
    .innerJoin(paymentEntitlements, eq(paymentEntitlements.sessionId, sessions.id))
    .where(and(eq(sessions.state, 'RESULTS_READY'), inArray(sessions.reportState, ['LOCKED', 'GENERATING', 'FAILED'])));
  return r.map((x) => x.id);
}

export async function sessionsNeedingAnalysis(tx: Tx): Promise<string[]> {
  const r = await tx.select({ id: sessions.id }).from(sessions).where(inArray(sessions.state, ['READY_FOR_ANALYSIS', 'FAILED']));
  return r.map((x) => x.id);
}

export async function staleOrders(tx: Tx, before: Date) {
  return tx.select().from(paymentOrders).where(and(eq(paymentOrders.status, 'created'), lt(paymentOrders.createdAt, before)));
}

export async function expireOrder(tx: Tx, id: string): Promise<void> {
  await tx.update(paymentOrders).set({ status: 'expired', updatedAt: new Date() }).where(and(eq(paymentOrders.id, id), eq(paymentOrders.status, 'created')));
}

export async function eventCounts(tx: Tx, since: Date): Promise<Record<string, number>> {
  const r = await tx
    .select({ name: events.name, n: sql<number>`count(*)::int` })
    .from(events)
    .where(gte(events.occurredAt, since))
    .groupBy(events.name);
  return Object.fromEntries(r.map((x) => [x.name, x.n]));
}

export async function sessionStateCounts(tx: Tx): Promise<Record<string, number>> {
  const r = await tx.select({ state: sessions.state, n: sql<number>`count(*)::int` }).from(sessions).groupBy(sessions.state);
  return Object.fromEntries(r.map((x) => [x.state, x.n]));
}

export async function scoringVersionList(tx: Tx) {
  return tx.select({ id: scoringVersions.id, status: scoringVersions.status, sha: scoringVersions.configSha256, createdAt: scoringVersions.createdAt }).from(scoringVersions);
}

export async function roleOf(tx: Tx, userId: string): Promise<string | null> {
  const [u] = await tx.select({ role: user.role }).from(user).where(eq(user.id, userId)).limit(1);
  return u?.role ?? null;
}

export async function recentAudit(tx: Tx, limit = 30) {
  return tx
    .select({ action: auditLog.action, targetType: auditLog.targetType, at: auditLog.createdAt })
    .from(auditLog)
    .orderBy(sql`${auditLog.id} desc`)
    .limit(limit);
}

/** Submitted versions in a window, with their stored responses (for aggregate data-quality figures only). */
export async function submittedVersionsSince(tx: Tx, since: Date) {
  const vs = await tx.execute<{ id: string }>(sql`select id from assessment_versions where status = 'SUBMITTED' and submitted_at >= ${since}`);
  const out: { versionId: string; rows: { itemId: string; rowKey: string; value: unknown; code: string | null; responseMs: number | null }[] }[] = [];
  for (const v of vs.rows) {
    const rows = await tx.execute<{ item_id: string; row_key: string; value: unknown; code: string | null; response_ms: number | null }>(
      sql`select item_id, row_key, value, code, response_ms from responses where assessment_version_id = ${v.id}`,
    );
    out.push({ versionId: v.id, rows: rows.rows.map((r) => ({ itemId: r.item_id, rowKey: r.row_key, value: r.value, code: r.code, responseMs: r.response_ms })) });
  }
  return out;
}

export async function scoringRow(tx: Tx, id: string) {
  const [r] = await tx.select().from(scoringVersions).where(eq(scoringVersions.id, id)).limit(1);
  return r ?? null;
}

export async function liveScoringId(tx: Tx): Promise<string | null> {
  const [r] = await tx.select({ id: scoringVersions.id }).from(scoringVersions).where(eq(scoringVersions.status, 'live')).limit(1);
  return r?.id ?? null;
}

/** draft → approved, recording who approved (the trigger insists on an approver). */
export async function approveScoring(tx: Tx, id: string, adminId: string): Promise<boolean> {
  const r = await tx
    .update(scoringVersions)
    .set({ status: 'approved', approvedBy: adminId, approvedAt: new Date() })
    .where(and(eq(scoringVersions.id, id), eq(scoringVersions.status, 'draft')))
    .returning({ id: scoringVersions.id });
  return r.length > 0;
}

/** approved → live; the previous live version is retired in the same transaction (one live at a time). */
export async function makeScoringLive(tx: Tx, id: string): Promise<boolean> {
  const [target] = await tx.select({ status: scoringVersions.status }).from(scoringVersions).where(eq(scoringVersions.id, id)).limit(1);
  if (target?.status !== 'approved') return false;
  await tx.update(scoringVersions).set({ status: 'retired' }).where(eq(scoringVersions.status, 'live'));
  await tx.update(scoringVersions).set({ status: 'live' }).where(eq(scoringVersions.id, id));
  return true;
}
