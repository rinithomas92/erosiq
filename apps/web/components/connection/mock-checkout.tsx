'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { CircleAlert, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { payWithMock } from '@/server/actions/payments';

type Outcome = 'success' | 'fail' | 'delay' | 'duplicate' | 'abandon';

/**
 * The practice checkout (PAYMENTS_MODE=mock, D-091). Stands where Razorpay Checkout opens. "Pay (test)" sends a
 * real, signed webhook to the real handler; the test switches below exercise a failed payment, a late webhook,
 * the same webhook delivered twice, and walking away. Real Razorpay Checkout replaces this page; nothing else changes.
 */
export function MockCheckout({ sessionId, orderId, price, full, other, partnerName, share }: { sessionId: string; orderId: string; price: string; full: string; other: string; partnerName: string; share: 'HALF' | 'FULL' | 'REST' }) {
  const router = useRouter();
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  function go(outcome: Outcome) {
    setError(false);
    start(async () => {
      const r = await payWithMock({ orderId, outcome });
      if (outcome === 'abandon') return router.push(`/c/${sessionId}/unlock`);
      if (outcome === 'fail' || r.outcome === 'failed') return router.push(`/c/${sessionId}/unlock?failed=1`);
      if (!r.ok) return setError(true);
      router.push(`/c/${sessionId}/unlock?confirming=1&share=${share}`);
    });
  }
  const what = share === 'FULL' ? `The couple report for you and ${partnerName}` : share === 'REST' ? `The rest of the couple report with ${partnerName}` : `Your half of the couple report with ${partnerName}`;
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
          <span>{share === 'FULL' ? what : `Couple report for you and ${partnerName}`}</span>
          <b className="tabular">{share === 'FULL' ? price : full}</b>
        </div>
        {share !== 'FULL' && (
          <div className="flex justify-between gap-4 border-b border-line py-3">
            <span>{share === 'HALF' ? `${partnerName}’s half` : 'Already paid'}</span>
            <b className="tabular">−{other}</b>
          </div>
        )}
        <div className="flex justify-between py-3">
          <span>You pay</span>
          <b className="text-lead tabular">{price}</b>
        </div>
      </div>
      <p className="text-label text-muted">Order {orderId}</p>
      {error && (
        <p role="alert" className="flex gap-2 text-label font-semibold text-err">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          That didn’t go through. Nothing changed on your bill; try again.
        </p>
      )}
      <Button  onClick={() => go('success')} disabled={pending}>
        {pending ? 'Processing…' : 'Pay (test)'}
      </Button>
      <details className="rounded-panel border border-line p-3">
        <summary className="cursor-pointer text-label font-semibold">Test switches</summary>
        <div className="mt-3 flex flex-wrap gap-2">
          {([['fail', 'Payment fails'], ['delay', 'Webhook arrives late'], ['duplicate', 'Webhook sent twice'], ['abandon', 'Walk away']] as const).map(([o, label]) => (
            <Button key={o} variant="secondary" size="sm" onClick={() => go(o)} disabled={pending}>
              {label}
            </Button>
          ))}
        </div>
      </details>
      <p className="text-small text-muted">This page exists only while PAYMENTS_MODE is set to mock.</p>
    </section>
  );
}
