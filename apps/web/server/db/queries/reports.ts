import 'server-only';
import { and, eq } from 'drizzle-orm';
import { withUser } from '../client';
import { paymentEntitlements, reports } from '../schema';

// The caller's own report, under RLS: readable only by its owner and only once the pair is entitled.

export async function getOwnReport(userId: string, sessionId: string): Promise<{ copyIds: unknown; copyVersion: string; generatedAt: Date; payload: unknown } | null> {
  return withUser(userId, async (tx) => {
    const [r] = await tx
      .select({ copyIds: reports.copyIds, copyVersion: reports.copyVersion, generatedAt: reports.generatedAt, payload: reports.payload })
      .from(reports)
      .where(and(eq(reports.sessionId, sessionId), eq(reports.ownerId, userId)))
      .limit(1);
    return r ?? null;
  });
}

/** Participants can see whether the pair is unlocked (never who paid). */
export async function isUnlocked(userId: string, sessionId: string): Promise<boolean> {
  return withUser(userId, async (tx) => {
    const r = await tx.select({ id: paymentEntitlements.id }).from(paymentEntitlements).where(eq(paymentEntitlements.sessionId, sessionId)).limit(1);
    return r.length > 0;
  });
}
