'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { CircleAlert, Coins, Lock } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { t } from '@erosiq/content';
import { Bouquet, Envelope } from '@/components/art/line-art';
import { Button } from '@/components/ui/button';
import { SplitPill } from '@/components/connection/split-pill';
import { MomentPage, ThemeMoment } from '@/components/theme/theme-slots';
import { fmtRupees } from '@/lib/report/fmt';
import { createPaymentOrder, getBillStatus, getHalfBack, nudgePartner, payWithTestMode } from '@/server/actions/payments';
import { visibleInterval } from '@/lib/visible-interval';
import type { BillView } from '@/server/loaders/payments';

// 22 · Choose how to pay, and every state of the session bill (docs/plans/couple-report-v2.md, Phase 4). The
// server decides what each person can do; this panel only shows the two right buttons and asks the server to
// act. A payment confirms through a verified webhook: after paying, the panel polls the bill (up to two
// minutes) and then says, calmly, that it will update on its own.

type Phase = 'idle' | 'confirming' | 'slow' | 'failed';
type Share = 'HALF' | 'FULL' | 'REST';

/** Has the payment for this share reached the bill? (HALF from the choice screen lands on I_PAID_HALF or PAID; everything else lands on PAID.) */
const arrived = (share: Share, state: BillView['state'], was: BillView['state']) => (share === 'HALF' && was === 'CHOOSE' ? state === 'I_PAID_HALF' || state === 'PAID' : state === 'PAID');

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

const when = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(iso));

export function BillPanel({ sessionId, meName, partnerName, initial, startConfirming, startFailed, awaiting }: { sessionId: string; meName: string; partnerName: string; initial: BillView; startConfirming?: boolean; startFailed?: boolean; awaiting?: Share }) {
  const router = useRouter();
  const [bill, setBill] = useState<BillView>(initial);
  const [phase, setPhase] = useState<Phase>(startFailed ? 'failed' : startConfirming ? 'confirming' : 'idle');
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [choice, setChoice] = useState<'HALF' | 'FULL'>('HALF');
  // What the payer was paying and where the bill stood before: together they say when the payment has arrived.
  const paying = useRef<{ share: Share; was: BillView['state'] }>({ share: awaiting ?? 'FULL', was: awaiting === 'HALF' ? 'CHOOSE' : initial.state });
  const ticks = useRef(0);

  const refresh = useCallback(async () => {
    const r = await getBillStatus({ sessionId });
    if (r.ok) setBill(r.bill);
    return r.ok ? r.bill : null;
  }, [sessionId]);

  useEffect(() => {
    // Back from the checkout with the webhook already in: nothing left to wait for.
    if (phase === 'confirming' && arrived(paying.current.share, bill.state, paying.current.was)) setPhase('idle');
  }, [phase, bill.state]);

  // While confirming: every 2 seconds for about two minutes. Waiting on a partner: every 15 seconds.
  const building = bill.state === 'PAID' && bill.reportState !== 'READY';
  const goToReport = bill.state === 'PAID' && bill.reportState === 'READY';
  useEffect(() => {
    // Paid and the report is ready: open it directly instead of stopping on another page.
    if (goToReport) router.replace(`/c/${sessionId}/report?paid=1`);
  }, [goToReport, router, sessionId]);
  useEffect(() => {
    const fast = phase === 'confirming' || building;
    const slow = bill.state === 'I_PAID_HALF' && phase === 'idle';
    if (!fast && !slow) return;
    ticks.current = 0;
    return visibleInterval(async () => {
      ticks.current++;
      const b = await refresh();
      if (phase === 'confirming' && b && arrived(paying.current.share, b.state, paying.current.was)) setPhase('idle');
      if (phase === 'confirming' && ticks.current > 60) setPhase('slow'); // about two minutes
    }, fast ? 2000 : 15000);
  }, [phase, building, bill.state, refresh]);

  function begin(share: 'HALF' | 'FULL' | 'REST') {
    setNote(null);
    start(async () => {
      paying.current = { share, was: bill.state };
      const r = await createPaymentOrder({ sessionId, share });
      if (!r.ok) {
        if (r.reason === 'not-allowed') await refresh();
        else setPhase('failed');
        return;
      }
      if (r.state === 'unlocked') {
        await refresh();
        return router.refresh();
      }
      if (r.mode === 'mock') return router.push(`/c/${sessionId}/checkout?order=${r.orderId}`);
      if (r.mode === 'test-stub') {
        setPhase('confirming');
        const x = await payWithTestMode({ orderId: r.orderId });
        if (!x.ok) setPhase('failed');
        return;
      }
      if (!(await loadCheckout()) || !window.Razorpay || !r.keyId) return setPhase('failed');
      const rz = new window.Razorpay({
        key: r.keyId,
        order_id: r.orderId,
        amount: r.amountPaise,
        currency: r.currency,
        name: 'ErosIQ',
        description: 'Your couple report',
        handler: () => setPhase('confirming'), // only starts the polling: the webhook alone changes the bill
        modal: { ondismiss: () => setPhase((p) => (p === 'confirming' ? p : 'idle')) },
      });
      rz.on('payment.failed', () => setPhase('failed'));
      rz.open();
    });
  }

  function nudge() {
    start(async () => {
      const r = await nudgePartner({ sessionId });
      await refresh();
      setNote(r.ok && r.result === 'sent' ? t('PAY.WAIT.NUDGE.SENT') : r.ok && r.result === 'limit' ? t('PAY.WAIT.NUDGE.LIMIT') : null);
    });
  }

  function halfBack() {
    start(async () => {
      const r = await getHalfBack({ sessionId });
      await refresh();
      if (r.ok) setNote(t('PAY.WAIT.BACK.DONE'));
    });
  }

  const shell = 'flex max-w-[680px] flex-col items-start gap-5 rounded-card border border-line bg-surface p-6 sm:p-9';

  // ---- confirming
  if (phase === 'confirming' || phase === 'slow') {
    return (
      <section aria-live="polite" className={shell}>
        <h1 className="font-display text-h1 font-normal">{t('PAY.CONFIRMING')}</h1>
        <p className="text-muted">{phase === 'slow' ? t('PAY.CONFIRMING.SLOW') : t('PAY.CONFIRMING.BODY')}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => router.push(`/c/${sessionId}`)}>
            {t('PAY.BACK')}
          </Button>
        </div>
      </section>
    );
  }

  // ---- paid in full: building, then ready
  if (bill.state === 'PAID') {
    const ready = bill.reportState === 'READY';
    const headline = bill.coveredBy === 'partner' ? t('BUILDING.GIFT', { x: partnerName }) : t('BUILDING.BOTH');
    return (
      <section aria-live="polite" className={shell}>
        {!ready ? (
          <>
            <MomentPage />
            <ThemeMoment name="calculating" />
          </>
        ) : (
          <Bouquet title="A bouquet of flowers" size={200} draw />
        )}
        <h1 className="font-display text-h1 font-normal">{ready ? t('PAY.READ') : t('BUILDING.TITLE')}</h1>
        <p className="text-muted">{ready ? headline : `${headline} ${t('BUILDING.WAIT')}`}</p>
        <div className="flex flex-wrap gap-3">
          {ready && (
            <Button asChild>
              <Link href={`/c/${sessionId}/report`}>{t('PAY.READ')}</Link>
            </Button>
          )}
          <Button asChild variant="secondary">
            <Link href={`/c/${sessionId}`}>{t('PAY.BACK')}</Link>
          </Button>
        </div>
      </section>
    );
  }

  // ---- I paid my half: waiting for my partner
  if (bill.state === 'I_PAID_HALF') {
    return (
      <section aria-live="polite" className={shell}>
        <Envelope title="A letter on its way" size={180} />
        <SplitPill me={meName} partner={partnerName} mePaid partnerPaid={false} />
        <h1 className="font-display text-h1 font-normal">{t('PAY.WAIT.TITLE', { partner: partnerName })}</h1>
        <p className="text-muted">{t('PAY.WAIT.BODY', { partner: partnerName })}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => begin('REST')} disabled={pending}>
            {t('PAY.WAIT.REST', { partner: partnerName, amount: fmtRupees(bill.rest ?? 0) })}
          </Button>
          <Button onClick={nudge} disabled={pending || !bill.nudge.ok}>
            {t('PAY.WAIT.NUDGE', { partner: partnerName })}
          </Button>
        </div>
        {!bill.nudge.ok && bill.nudge.nextAt && <p className="text-small text-muted">{t('PAY.WAIT.NUDGE.NEXT', { when: when(bill.nudge.nextAt) })}</p>}
        {!bill.nudge.ok && !bill.nudge.nextAt && bill.nudge.left === 0 && <p className="text-small text-muted">{t('PAY.WAIT.NUDGE.LIMIT')}</p>}
        {bill.canTakeHalfBack && (
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <p className="text-small text-muted">{t('PAY.WAIT.BACK.NOTE')}</p>
            <Button variant="quiet" size="sm" onClick={halfBack} disabled={pending} className="self-start">
              {t('PAY.WAIT.BACK')}
            </Button>
          </div>
        )}
        {note && <p role="status" className="text-label font-semibold">{note}</p>}
        <Button asChild variant="quiet" size="sm">
          <Link href={`/c/${sessionId}`}>{t('PAY.BACK')}</Link>
        </Button>
      </section>
    );
  }

  // ---- my partner paid their half
  if (bill.state === 'PARTNER_PAID_HALF') {
    return (
      <section aria-live="polite" className={shell}>
        <SplitPill me={meName} partner={partnerName} mePaid={false} partnerPaid />
        <h1 className="font-display text-h1 font-normal">{t('PAY.HALF.NEEDED', { partner: partnerName })}</h1>
        {phase === 'failed' && <FailedNote />}
        <div className="flex flex-wrap gap-3">
          <Button  onClick={() => begin('HALF')} disabled={pending}>
            {t('PAY.HALF.PAY', { amount: fmtRupees(bill.myHalf ?? 0) })}
          </Button>
          <Button asChild variant="secondary">
            <Link href={`/c/${sessionId}`}>{t('PAY.HALF.LATER')}</Link>
          </Button>
        </div>
      </section>
    );
  }

  // ---- nothing paid yet: choose
  const half = bill.half ?? 0;
  const cover = bill.cover ?? 0;
  if (bill.free) {
    return (
      <section className={shell}>
        <h1 className="font-display text-h1 font-normal">{t('PAY.MAP.CTA')}</h1>
        <p className="text-muted">{t('PAY.CHOOSE.NOTE')}</p>
        <Button  onClick={() => begin('FULL')} disabled={pending}>
          {t('PAY.MAP.CTA')}
        </Button>
      </section>
    );
  }
  return (
    <section aria-labelledby="choose" className="flex max-w-[860px] flex-col gap-5">
      <h1 id="choose" className="font-display text-h1 font-normal">
        {t('PAY.CHOOSE.TITLE')}
      </h1>
      {phase === 'failed' && <FailedNote />}
      <RadioGroup.Root value={choice} onValueChange={(v) => setChoice(v as 'HALF' | 'FULL')} aria-labelledby="choose" className="grid gap-4 sm:grid-cols-2">
        {(
          [
            { v: 'HALF', title: t('PAY.CHOOSE.SPLIT.TITLE'), price: fmtRupees(half), body: `You pay now, ${partnerName} pays their half.`, coins: 2 },
            { v: 'FULL', title: t('PAY.CHOOSE.COVER.TITLE'), price: fmtRupees(cover), body: 'Opens for both of you right away.', coins: 1 },
          ] as const
        ).map((o) => (
          <RadioGroup.Item
            key={o.v}
            value={o.v}
            className="group relative flex min-h-[140px] items-start gap-4 rounded-card border border-line bg-surface p-5 pl-12 text-left transition-transform duration-150 ease-out active:scale-[0.99] hover:bg-tint data-[state=checked]:border-2 data-[state=checked]:border-accent data-[state=checked]:bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]"
          >
            <span aria-hidden className="absolute top-5 left-5 grid size-5 place-items-center rounded-full border-[1.5px] border-ctl group-data-[state=checked]:border-accent">
              <RadioGroup.Indicator>
                <span className="block size-2.5 rounded-full bg-accent" />
              </RadioGroup.Indicator>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="font-display text-[20px] font-medium">{o.title}</span>
              <span className="text-[24px] leading-tight tabular">{o.price}</span>
              <span className="text-[14px] text-muted">{o.body}</span>
            </span>
            <span aria-hidden className="flex shrink-0 -space-x-2 text-accent">
              {Array.from({ length: o.coins }, (_, i) => (
                <Coins key={i} className="size-10" strokeWidth={1.4} />
              ))}
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      {choice === 'HALF' && (
        <p className="max-w-[60ch] text-[14px] text-muted">The report opens for both of you once {partnerName} pays. We’ll remind {partnerName}, and you can switch to paying the rest anytime.</p>
      )}
      <Button onClick={() => begin(choice)} disabled={pending} className="w-full">
        {choice === 'HALF' ? `Pay ${fmtRupees(half)}` : `Pay ${fmtRupees(cover)}`}
      </Button>
      <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted">
        <Lock aria-hidden className="size-3.5" />
        Secure payment by Razorpay · UPI, cards, netbanking ·{' '}
        <Link href="/privacy#refunds" className="underline">
          Refund policy
        </Link>
      </p>
      <p className="max-w-[60ch] text-base text-muted">{t('PAY.CHOOSE.NOTE')}</p>
    </section>
  );
}

function FailedNote() {
  return (
    <div role="alert" className="flex max-w-[60ch] gap-2 rounded-panel border-2 border-action bg-tint p-4 text-base">
      <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div>
        <p className="font-semibold">{t('PAY.FAILED.TITLE')}</p>
        <p>{t('PAY.FAILED.BODY')}</p>
        <p className="text-muted">{t('PAY.FAILED.REFUND')}</p>
      </div>
    </div>
  );
}
