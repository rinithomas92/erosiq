import 'server-only';
import { requireProfile } from '@/server/auth/session';
import { mockOrderFor, paymentsMode } from '@/server/domain/payments';

export type CheckoutView = { amountPaise: number; currency: string; sessionId: string; share: 'HALF' | 'FULL' | 'REST' } | 'not-mock' | null;

/** The fake checkout page (PAYMENTS_MODE=mock): the caller's own mock order, or why it can't be shown. */
export async function checkoutPage(orderId: string | undefined): Promise<CheckoutView> {
  if (paymentsMode() !== 'mock' || !orderId) return 'not-mock';
  const { user } = await requireProfile();
  return mockOrderFor(user.id, orderId);
}

// The session bill (docs/plans/couple-report-v2.md, Phase 4), as the signed-in person sees it.
export type { BillView } from '@/server/domain/bills';
import { billView } from '@/server/domain/bills';

export async function billFor(sessionId: string) {
  const { user } = await requireProfile();
  return billView(user.id, sessionId);
}
