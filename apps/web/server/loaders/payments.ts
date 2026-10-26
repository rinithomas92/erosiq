import 'server-only';
import { requireProfile } from '@/server/auth/session';
import { isUnlocked } from '@/server/db/queries/reports';
import { mockOrderFor, paymentsMode, type PaymentsMode } from '@/server/domain/payments';

/** What the Unlock page needs: whether the pair is unlocked (never who paid) and how payment works here. */
export async function unlockPage(sessionId: string): Promise<{ unlocked: boolean; mode: PaymentsMode }> {
  const { user } = await requireProfile();
  return { unlocked: await isUnlocked(user.id, sessionId), mode: paymentsMode() };
}

export type CheckoutView = { amountPaise: number; currency: string; sessionId: string } | 'not-mock' | null;

/** The fake checkout page (PAYMENTS_MODE=mock): the caller's own mock order, or why it can't be shown. */
export async function checkoutPage(orderId: string | undefined): Promise<CheckoutView> {
  if (paymentsMode() !== 'mock' || !orderId) return 'not-mock';
  const { user } = await requireProfile();
  return mockOrderFor(user.id, orderId);
}
