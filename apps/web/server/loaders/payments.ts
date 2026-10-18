import 'server-only';
import { requireProfile } from '@/server/auth/session';
import { isUnlocked } from '@/server/db/queries/reports';
import { paymentsMode, type PaymentsMode } from '@/server/domain/payments';

/** What the Unlock page needs: whether the pair is unlocked (never who paid) and how payment works here. */
export async function unlockPage(sessionId: string): Promise<{ unlocked: boolean; mode: PaymentsMode }> {
  const { user } = await requireProfile();
  return { unlocked: await isUnlocked(user.id, sessionId), mode: paymentsMode() };
}
