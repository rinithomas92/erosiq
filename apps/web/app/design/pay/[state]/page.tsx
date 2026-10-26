import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BillCard } from '@/components/connection/bill-card';
import { BillPanel } from '@/components/connection/bill-panel';
import type { BillView } from '@/server/loaders/payments';

// Dev-only preview of every payment screen with made-up bills (no sign-in, no database), for screenshots and
// accessibility checks: /design/pay/choose, waiting, half-needed, confirming, failed, building, ready, and the
// map bill card as card-choose, card-waiting, card-half-needed, card-paid. Hidden in production like /design.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Payment screen', robots: { index: false, follow: false } };

const base: BillView = {
  mode: 'mock',
  price: 29900,
  free: false,
  state: 'CHOOSE',
  half: 14950,
  cover: 29900,
  rest: null,
  myHalf: null,
  coveredBy: null,
  nudge: { ok: false, nextAt: null, left: 2 },
  canTakeHalfBack: false,
  reportState: 'LOCKED',
};
const STATES: Record<string, { bill: BillView; confirming?: boolean; failed?: boolean }> = {
  choose: { bill: base },
  waiting: { bill: { ...base, state: 'I_PAID_HALF', half: null, cover: null, rest: 14950, nudge: { ok: true, nextAt: null, left: 2 } } },
  'waiting-cooldown': { bill: { ...base, state: 'I_PAID_HALF', half: null, cover: null, rest: 14950, nudge: { ok: false, nextAt: '2026-10-27T09:30:00.000Z', left: 1 }, canTakeHalfBack: true } },
  'half-needed': { bill: { ...base, state: 'PARTNER_PAID_HALF', half: null, cover: null, myHalf: 14950 } },
  confirming: { bill: base, confirming: true },
  failed: { bill: base, failed: true },
  building: { bill: { ...base, state: 'PAID', half: null, cover: null, coveredBy: 'split', reportState: 'GENERATING' } },
  gift: { bill: { ...base, state: 'PAID', half: null, cover: null, coveredBy: 'partner', reportState: 'GENERATING' } },
  ready: { bill: { ...base, state: 'PAID', half: null, cover: null, coveredBy: 'split', reportState: 'READY' } },
  'card-choose': { bill: base },
  'card-waiting': { bill: { ...base, state: 'I_PAID_HALF', half: null, cover: null, rest: 14950 } },
  'card-half-needed': { bill: { ...base, state: 'PARTNER_PAID_HALF', half: null, cover: null, myHalf: 14950 } },
  'card-paid': { bill: { ...base, state: 'PAID', half: null, cover: null, coveredBy: 'me', reportState: 'READY' } },
};

export default async function PayPreview({ params }: { params: Promise<{ state: string }> }) {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DESIGN_PAGE !== 'true') notFound();
  const { state } = await params;
  const s = STATES[state];
  if (!s) notFound();
  const id = '00000000-0000-4000-8000-000000000001';
  return (
    <main id="main" className="mx-auto w-full max-w-app px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
      <p className="mb-4 text-small text-muted">Payment screen: {state}</p>
      {state.startsWith('card-') ? (
        <div className="flex max-w-[460px]">
          <BillCard sessionId={id} bill={s.bill} meName="Alex" partnerName="Jamie" />
        </div>
      ) : (
        <BillPanel sessionId={id} meName="Alex" partnerName="Jamie" initial={s.bill} startConfirming={s.confirming} startFailed={s.failed} />
      )}
    </main>
  );
}
