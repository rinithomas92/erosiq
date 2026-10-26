'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Check, CircleAlert, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createPaymentOrder, getUnlockStatus, payWithTestMode } from '@/server/actions/payments';

type Mode = 'beta-free' | 'razorpay' | 'test-stub' | 'mock';
type Phase = 'idle' | 'confirming' | 'unlocked' | 'failed';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, f: (r: unknown) => void) => void };
  }
}

function loadCheckout(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * 22 · Unlock and 23 · Payment result (wireframes 22–23). The checkout's success callback only starts
 * polling the server; only the verified webhook unlocks (architecture: Payments step 3). A failed payment
 * keeps the free map.
 */
export function UnlockPanel({ sessionId, partnerName, price, mode, initiallyUnlocked }: { sessionId: string; partnerName: string; price: string; mode: Mode; initiallyUnlocked: boolean }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(initiallyUnlocked ? 'unlocked' : 'idle');
  const [ready, setReady] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (phase !== 'confirming' && !(phase === 'unlocked' && !ready)) return;
    let n = 0;
    const t = setInterval(async () => {
      n++;
      const s = await getUnlockStatus({ sessionId });
      if (s.ok && s.unlocked) {
        setPhase('unlocked');
        if (s.reportState === 'READY') {
          setReady(true);
          clearInterval(t);
        }
      }
      if (n > 60) clearInterval(t); // about two minutes, then the nightly reconciliation takes over
    }, 2000);
    return () => clearInterval(t);
  }, [phase, ready, sessionId]);

  function pay() {
    start(async () => {
      const r = await createPaymentOrder({ sessionId });
      if (!r.ok) return setPhase('failed');
      if (r.state === 'unlocked') {
        setPhase('unlocked');
        return router.refresh();
      }
      if (r.mode === 'mock') return router.push(`/c/${sessionId}/checkout?order=${r.orderId}`);
      if (r.mode === 'test-stub') {
        setPhase('confirming');
        const t = await payWithTestMode({ orderId: r.orderId });
        if (!t.ok) setPhase('failed');
        return;
      }
      if (!(await loadCheckout()) || !window.Razorpay || !r.keyId) return setPhase('failed');
      const rz = new window.Razorpay({
        key: r.keyId,
        order_id: r.orderId,
        amount: r.amountPaise,
        currency: r.currency,
        name: 'ErosIQ',
        description: 'Two personalised reports',
        handler: () => setPhase('confirming'),
        modal: { ondismiss: () => setPhase((p) => (p === 'confirming' ? p : 'idle')) },
      });
      rz.on('payment.failed', () => setPhase('failed'));
      rz.open();
    });
  }

  if (phase === 'unlocked' || phase === 'confirming') {
    const done = phase === 'unlocked';
    return (
      <section aria-live="polite" className="flex max-w-[640px] flex-col items-start gap-4 rounded-card border border-line bg-surface p-7 sm:p-9">
        <span aria-hidden className="grid size-16 place-items-center rounded-full bg-mark text-page dark:bg-fg">
          <Check className="size-8" strokeWidth={2.4} />
        </span>
        <h1 className="font-display text-h1 font-normal">{done ? 'Reports unlocked for both of you' : 'Confirming your payment'}</h1>
        <p className="text-muted">
          {done
            ? ready || initiallyUnlocked
              ? `${partnerName} can open their own report now too.`
              : 'Your report is being prepared — usually under a minute. You won’t be charged again.'
            : 'This usually takes a few seconds. You won’t be charged twice, and you can leave this page.'}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild disabled={!done}>
            <Link href={`/c/${sessionId}/report`}>Read my report</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href={`/c/${sessionId}`}>Back to map</Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-wrap items-start gap-7">
      <section aria-labelledby="w" className="min-w-0 flex-[999_1_480px] rounded-card border border-line bg-surface p-6 sm:p-8">
        <h2 id="w" className="mb-2 font-display text-title font-medium">
          What each of you gets
        </h2>
        <ul className="flex flex-col gap-2">
          {[
            [`How well ${partnerName} fits what you’re looking for`, ', and how well you fit what they’re looking for'],
            ['Six areas, scored both ways', ', with how sure each score is'],
            ['Where you align', ' and what’s worth understanding, with the points behind each'],
            ['Your must-haves and boundaries', ', checked without revealing anyone’s private answers'],
            ['Every point explained', ': a step-by-step breakdown of your score'],
          ].map(([b, t]) => (
            <li key={b} className="flex gap-3">
              <Check aria-hidden className="mt-1 size-5 shrink-0" strokeWidth={2} />
              <span>
                <b>{b}</b>
                {t}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-label text-muted">Your report is written for you; {partnerName}’s is written for {partnerName}. Neither of you can open the other’s.</p>
      </section>
      <section aria-labelledby="o" className="flex min-w-0 flex-[1_1_360px] flex-col gap-4 rounded-card border-2 border-premium bg-surface p-6 sm:p-8">
        <h2 id="o" className="font-display text-title font-medium">
          Order summary
        </h2>
        <div>
          <div className="flex justify-between border-b border-line py-2.5">
            <span>Two personalised reports</span>
            <b>{mode === 'beta-free' ? 'Free in the beta' : price}</b>
          </div>
          <div className="flex justify-between py-2.5">
            <span>Total</span>
            <b className="text-xl">{mode === 'beta-free' ? 'Free' : price}</b>
          </div>
        </div>
        <p className="font-semibold">One purchase unlocks both reports.</p>
        <p className="text-label text-muted">If {partnerName} pays first, you won’t be charged — this page will simply show “Unlocked”.</p>
        {phase === 'failed' && (
          <p role="alert" className="flex gap-2 text-label font-semibold text-err">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            Payment didn’t go through. You haven’t been charged, and your free map is still here.
          </p>
        )}
        <Button variant="premium" onClick={pay} disabled={pending}>
          {mode === 'beta-free' ? 'Unlock both reports' : mode === 'test-stub' ? 'Pay (test mode)' : mode === 'mock' ? 'Continue to checkout' : phase === 'failed' ? 'Try again' : 'Continue to secure payment'}
        </Button>
        {mode === 'mock' && <p className="text-small text-muted">Test mode: the next page is a practice checkout. No money is taken.</p>}
        {(mode === 'razorpay' || mode === 'test-stub') && (
          <p className="flex gap-2 text-small text-muted">
            <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
            Payment is handled by Razorpay — UPI, cards or net banking. ErosIQ never sees your card or UPI details.
          </p>
        )}
      </section>
    </div>
  );
}
