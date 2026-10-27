import { t } from '@erosiq/content';
import { initial, shortName } from '@/components/report/visuals/charts';

/**
 * The split pill: two halves, one for each person. A half that is paid is filled and ticked, with the word
 * "half paid"; a half still to come is outlined with "half to come". Shape and words, never colour alone.
 */
export function SplitPill({ me, partner, mePaid, partnerPaid }: { me: string; partner: string; mePaid: boolean; partnerPaid: boolean }) {
  const half = (name: string, paid: boolean, side: 'left' | 'right') => (
    <div
      className={`flex min-h-14 flex-1 items-center gap-3 border-2 border-action px-4 py-2 ${side === 'left' ? 'rounded-l-full border-r-0' : 'rounded-r-full'} ${paid ? 'bg-action text-on-action' : 'bg-surface text-fg'}`}
    >
      <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full text-label font-bold ${paid ? 'bg-on-action text-action' : 'border-2 border-action'}`}>
        {initial(name)}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-label font-semibold">{shortName(name, 14)}</span>
        <span className="flex items-center gap-1 text-small">
          {paid && (
            <svg aria-hidden width="14" height="14" viewBox="0 0 14 14" className="shrink-0">
              <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {paid ? t('PAY.PILL.PAID') : t('PAY.PILL.OPEN')}
        </span>
      </span>
    </div>
  );
  return (
    <div role="group" aria-label={t('PAY.PILL.ALT', { a: me, b: partner, sa: mePaid ? t('PAY.PILL.PAID') : t('PAY.PILL.OPEN'), sb: partnerPaid ? t('PAY.PILL.PAID') : t('PAY.PILL.OPEN') })} className="flex w-full max-w-[28rem]">
      {half(me, mePaid, 'left')}
      {half(partner, partnerPaid, 'right')}
    </div>
  );
}
