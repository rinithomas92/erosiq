import Link from 'next/link';
import { Lock } from 'lucide-react';
import { t } from '@erosiq/content';
import { Button } from '@/components/ui/button';
import { SplitPill } from '@/components/connection/split-pill';
import { AreaScene } from '@/components/report/visuals';
import { fmtRupees } from '@/lib/report/fmt';
import type { BillView } from '@/server/loaders/payments';

/**
 * The bill card on the Compatibility Map: the price
 * for both of you, three blurred chapter thumbnails, and the button. For the second person it becomes "your
 * half needed" with the split pill; for the first payer it says they are waiting; once paid it says read.
 */
export function BillCard({ sessionId, bill, meName, partnerName }: { sessionId: string; bill: BillView; meName: string; partnerName: string }) {
  const price = fmtRupees(bill.price);
  const teasers = [
    { name: 'Conflict Style', line: 'Where you’d likely clash, and why' },
    { name: 'Values & Lifestyle', line: 'What you share and where you differ' },
    { name: 'Intimacy & Affection', line: 'How closeness is likely to feel for each of you' },
  ];

  return (
    <aside aria-labelledby="bill" className="sticky top-24 flex min-w-0 flex-[1_1_320px] flex-col gap-4 self-start rounded-card border-2 border-premium bg-surface p-6 sm:p-7">
      {bill.state === 'PARTNER_PAID_HALF' ? (
        <>
          <SplitPill me={meName} partner={partnerName} mePaid={false} partnerPaid />
          <h2 id="bill" className="font-display text-title font-medium">
            {t('PAY.HALF.NEEDED', { partner: partnerName })}
          </h2>
          <div className="flex flex-wrap gap-3">
            <Button asChild >
              <Link href={`/c/${sessionId}/unlock`}>{t('PAY.HALF.PAY', { amount: fmtRupees(bill.myHalf ?? 0) })}</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/home">{t('PAY.HALF.LATER')}</Link>
            </Button>
          </div>
        </>
      ) : bill.state === 'I_PAID_HALF' ? (
        <>
          <SplitPill me={meName} partner={partnerName} mePaid partnerPaid={false} />
          <h2 id="bill" className="font-display text-title font-medium">
            {t('PAY.WAIT.TITLE', { partner: partnerName })}
          </h2>
          <p className="text-label text-muted">{t('PAY.WAIT.BODY', { partner: partnerName })}</p>
          <Button asChild variant="secondary">
            <Link href={`/c/${sessionId}/unlock`}>View</Link>
          </Button>
        </>
      ) : bill.state === 'PAID' ? (
        <>
          <h2 id="bill" className="font-display text-title font-medium">
            {t('PAY.READ')}
          </h2>
          <Button asChild >
            <Link href={`/c/${sessionId}/report`}>{t('PAY.READ')}</Link>
          </Button>
        </>
      ) : (
        <>
          <h2 id="bill" className="font-display text-[22px] font-medium">
            {bill.free ? t('PAY.MAP.CTA') : 'Your couple report'}
          </h2>
          {!bill.free && (
            <p className="flex flex-col">
              <span className="font-display text-[28px] leading-tight tabular">{price}</span>
              <span className="text-[13px] text-muted">for both of you · split it or one pays</span>
            </p>
          )}
          <p className="text-label text-muted">{t('PAY.MAP.BODY')}</p>
          <ul aria-label={t('PAY.MAP.THUMBS')} className="flex flex-col gap-3">
            {teasers.map((x) => (
              <li key={x.name} className="flex items-start gap-3">
                <Lock aria-hidden className="mt-1 size-4 shrink-0 text-muted" />
                <span className="flex flex-col">
                  <span className="font-semibold">{x.name}</span>
                  <span className="text-[13px] text-muted">{x.line}</span>
                </span>
              </li>
            ))}
          </ul>
          <div aria-hidden className="mx-auto w-24 overflow-hidden rounded-panel border border-line bg-tint p-1 blur-[3px]">
            <AreaScene area="CON" state="CLOSE" />
          </div>
          <Button asChild>
            <Link href={`/c/${sessionId}/unlock`}>{t('PAY.MAP.CTA')}</Link>
          </Button>
        </>
      )}
    </aside>
  );
}
