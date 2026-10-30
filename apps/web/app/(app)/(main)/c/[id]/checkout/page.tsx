import type { Metadata } from 'next';
import { BackLink } from '@/components/ui/back-link';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { MockCheckout } from '@/components/connection/mock-checkout';
import { billFor, checkoutPage } from '@/server/loaders/payments';
import { getConnection } from '@/server/loaders/connections';

export const metadata: Metadata = { title: 'Checkout (test)' };
export const dynamic = 'force-dynamic';

/**
 * Practice checkout for PAYMENTS_MODE=mock (D-091). Stands where Razorpay Checkout will open: shows the
 * order and a "Pay (test)" button that settles it through the same path as a verified webhook.
 */
export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ order?: string }> }) {
  const [{ id }, { order }] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const o = await checkoutPage(order);
  if (o === 'not-mock') redirect(`/c/${id}/unlock`);
  const c = await getConnection(id);
  if (!o || o.sessionId !== id || !c || !order) notFound();
  if (c.unlocked) redirect(`/c/${id}/report`);
  const money = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: o.currency, minimumFractionDigits: paise % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 }).format(paise / 100);
  const bill = await billFor(id);
  const fullPaise = Math.max(bill?.price ?? o.amountPaise, o.amountPaise);
  return (
    <div className="flex flex-col gap-7">
      <BackLink href={`/c/${id}/unlock`} className="mb-0">Back to payment</BackLink>
      <MockCheckout sessionId={id} orderId={order} price={money(o.amountPaise)} full={money(fullPaise)} other={money(fullPaise - o.amountPaise)} partnerName={c.name ?? 'your partner'} share={o.share} />
    </div>
  );
}
