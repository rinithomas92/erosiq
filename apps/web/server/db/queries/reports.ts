import 'server-only';
import { eq } from 'drizzle-orm';
import { withUser } from '../client';
import { paymentEntitlements } from '../schema';

// Whether the pair is unlocked, under RLS. The reports themselves are read in ./couple-reports.

/** Participants can see whether the pair is unlocked (never who paid). */
export async function isUnlocked(userId: string, sessionId: string): Promise<boolean> {
  return withUser(userId, async (tx) => {
    const r = await tx.select({ id: paymentEntitlements.id }).from(paymentEntitlements).where(eq(paymentEntitlements.sessionId, sessionId)).limit(1);
    return r.length > 0;
  });
}
