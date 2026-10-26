import 'server-only';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import type { Tx } from '../client';
import { notifications, sessions, user } from '../schema';

/**
 * Deletes a sign-in account and everything that cascades from it. Must run inside withSystem with the
 * deletion routine flag (immutable rows refuse deletion otherwise). Domain-only (ESLint layer rule 2).
 */
export async function deleteUserCascade(tx: Tx, userId: string): Promise<void> {
  // Payment and refund records stay for a year with the payer and the session set to null (DPDP). Postgres can
  // refuse to null the payer while the same row still points at a session the cascade has just removed, so the
  // links are cleared first. The deleted person's own records lose both links; the partner's records lose only the session, so the
  // partner is still named as the payer (a refund can still be sent to them and they are told).
  for (const table of ['payment_orders', 'refunds'] as const) {
    const t = sql.raw(table);
    await tx.execute(sql`update ${t} set payer_id = null, session_id = null where payer_id = ${userId}`);
    await tx.execute(sql`update ${t} set session_id = null where session_id in (select id from sessions where participant_a_id = ${userId} or participant_b_id = ${userId})`);
  }
  await tx.delete(user).where(eq(user.id, userId));
}

/** Everyone `userId` shares a connection with, and those connections (before they cascade away). */
export async function connectionsOf(tx: Tx, userId: string): Promise<{ sessionId: string; partnerId: string | null }[]> {
  const rows = await tx
    .select({ id: sessions.id, a: sessions.participantAId, b: sessions.participantBId })
    .from(sessions)
    .where(or(eq(sessions.participantAId, userId), eq(sessions.participantBId, userId)));
  return rows.map((r) => ({ sessionId: r.id, partnerId: r.a === userId ? r.b : r.a }));
}

/** Accounts with no sign-in activity since `before` (Better Auth sessions, else account creation). */
export async function inactiveUsers(tx: Tx, before: Date): Promise<string[]> {
  const r = await tx.execute<{ id: string }>(sql`
    select u.id from "user" u
    where coalesce((select max(s.updated_at) from "session" s where s.user_id = u.id), u.created_at) < ${before}`);
  return r.rows.map((x) => x.id);
}

/** When the 48-hour erasure notice went out (latest), if it did. */
export async function erasureNoticeAt(tx: Tx, userId: string): Promise<Date | null> {
  const [n] = await tx
    .select({ at: notifications.createdAt })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.kind, 'erasure_notice')))
    .orderBy(desc(notifications.createdAt))
    .limit(1);
  return n?.at ?? null;
}
