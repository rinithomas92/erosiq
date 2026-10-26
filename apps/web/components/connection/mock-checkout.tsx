'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CircleAlert, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { payWithMock } from '@/server/actions/payments';

/** The fake checkout card (D-091). Real Razorpay Checkout replaces this page; nothing else changes. */
export function MockCheckout({ sessionId, orderId, price, partnerName }: { sessionId: string; orderId: string; price: string; partnerName: string }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  function pay() {
    setFailed(false);
    start(async () => {
      const r = await payWithMock({ orderId });
      if (!r.ok) return setFailed(true);
      router.push(`/c/${sessionId}/report`);
      router.refresh();
    });
  }
  return (
    <section aria-labelledby="co" className="flex w-full max-w-[520px] flex-col gap-5 rounded-card border-2 border-premium bg-surface p-6 sm:p-8">
      <p className="flex items-center gap-2 self-start rounded-full bg-tint px-3 py-1.5 text-small font-semibold">
        <FlaskConical aria-hidden className="size-4" />
        Test checkout · no real payment
      </p>
      <h1 id="co" className="font-display text-h2 font-normal">
        Checkout
      </h1>
      <div className="flex flex-col">
        <div className="flex justify-between gap-4 border-b border-line py-3">
          <span>Detailed reports for you and {partnerName}</span>
          <b className="tabular">{price}</b>
        </div>
        <div className="flex justify-between py-3">
          <span>Total</span>
          <b className="text-lead tabular">{price}</b>
        </div>
      </div>
      <p className="text-label text-muted">Order {orderId}</p>
      {failed && (
        <p role="alert" className="flex gap-2 text-label font-semibold text-err">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          That didn’t go through. Nothing was charged; try again.
        </p>
      )}
      <Button variant="premium" onClick={pay} disabled={pending}>
        {pending ? 'Processing…' : 'Pay (test)'}
      </Button>
      <p className="text-small text-muted">One payment unlocks both reports. This page exists only while PAYMENTS_MODE is set to mock.</p>
    </section>
  );
}
