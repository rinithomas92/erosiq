import Link from 'next/link';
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
  const thumbs = [
    { area: 'CON', state: 'CLOSE', label: t('AREA.CON.SHORT') },
    { area: 'VAL', state: 'IN_SYNC', label: t('AREA.VAL.SHORT') },
    { area: 'PSY', state: 'DIFFERENT', label: t('AREA.PSY.SHORT') },
  ] as const;

  return (
    <aside aria-labelledby="bill" className="flex min-w-0 flex-[1_1_320px] flex-col gap-4 rounded-card border-2 border-premium bg-surface p-6 sm:p-7">
      {bill.state === 'PARTNER_PAID_HALF' ? (
        <>
          <SplitPill me={meName} partner={partnerName} mePaid={false} partnerPaid />
          <h2 id="bill" className="font-display text-title font-medium">
            {t('PAY.HALF.NEEDED', { partner: partnerName })}
          </h2>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="premium">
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
          <Button asChild variant="premium">
            <Link href={`/c/${sessionId}/report`}>{t('PAY.READ')}</Link>
          </Button>
        </>
      ) : (
        <>
          <h2 id="bill" className="font-display text-title font-medium">
            {bill.free ? t('PAY.MAP.CTA') : t('PAY.MAP.TITLE', { price })}
          </h2>
          <p className="text-label text-muted">{t('PAY.MAP.BODY')}</p>
          <ul aria-label={t('PAY.MAP.THUMBS')} className="grid grid-cols-3 gap-2">
            {thumbs.map((x) => (
              <li key={x.area} aria-hidden className="flex flex-col gap-1 overflow-hidden rounded-panel border border-line bg-tint p-1.5">
                <div className="blur-[3px]">
                  <AreaScene area={x.area} state={x.state} />
                </div>
                <span className="truncate text-center text-small font-semibold blur-[1.5px]">{x.label}</span>
              </li>
            ))}
          </ul>
          <Button asChild variant="premium">
            <Link href={`/c/${sessionId}/unlock`}>{t('PAY.MAP.CTA')}</Link>
          </Button>
        </>
      )}
    </aside>
  );
}
