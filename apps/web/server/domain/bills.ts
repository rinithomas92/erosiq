import 'server-only';
import { withSystem } from '@/server/db/system';
import type { Tx } from '@/server/db/client';
import { entitlementOf } from '@/server/db/mutations/payments';
import { getSession } from '@/server/db/mutations/sessions';
import { halfPaidBills, insertNudge, lockedBill, nudgesOf, readBill, standingByPayer, updateBill } from '@/server/db/mutations/bills';
import { buttonsFor, canNudge, sweepAction, type BillStatus } from './bill-math';
import { notify } from './notify';
import { paymentsMode, reportPricePaise, type PaymentsMode } from './payments';
import { flushRefunds, queueRefundsForSession } from './refunds';

// The session bill as a person sees it, and the actions around it (docs/plans/couple-report-v2.md, Phase 4):
// the two buttons, the nudge, taking a half back, and the daily sweep. Money itself only moves in
// payments.ts (the webhook transaction) and refunds.ts.

export type BillState = 'CHOOSE' | 'I_PAID_HALF' | 'PARTNER_PAID_HALF' | 'PAID';

export interface BillView {
  mode: PaymentsMode;
  /** The report price in paise, and each button's amount in paise. */
  price: number;
  free: boolean;
  state: BillState;
  half: number | null;
  cover: number | null;
  /** The rest, for the person who already paid their half. */
  rest: number | null;
  /** My half, when my partner already paid theirs (what is left). */
  myHalf: number | null;
  /** Once PAID: who paid, from this person's side. */
  coveredBy: 'me' | 'partner' | 'split' | null;
  nudge: { ok: boolean; nextAt: string | null; left: number };
  /** The day-7 offer has gone out: "Get my half back" is available. */
  canTakeHalfBack: boolean;
  reportState: string;
}

export async function billView(userId: string, sessionId: string): Promise<BillView | null> {
  const mode = paymentsMode();
  const price = reportPricePaise();
  return withSystem({ action: 'bill.read', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx): Promise<BillView | null> => {
    const s = await getSession(tx, sessionId);
    if (!s || (s.participantAId !== userId && s.participantBId !== userId)) return null;
    const unlocked = Boolean(await entitlementOf(tx, sessionId));
    const bill = await readBill(tx, sessionId);
    const billPrice = bill?.pricePaise ?? price;
    const by = await standingByPayer(tx, sessionId);
    const mine = by.filter((p) => p.payerId === userId).reduce((t, p) => t + p.amount, 0);
    const theirs = by.filter((p) => p.payerId !== userId).reduce((t, p) => t + p.amount, 0);
    const paid = unlocked && !bill ? billPrice : (bill?.paidPaise ?? 0);
    const b = buttonsFor({ price: billPrice, paid: unlocked ? billPrice : paid, mine, theirs });
    const manual = (await nudgesOf(tx, sessionId, userId)).filter((n) => n.kind === 'MANUAL').map((n) => n.sentAt);
    const status: BillStatus = unlocked ? 'PAID' : (bill?.status ?? 'UNPAID');
    const check = canNudge({ status, mine, manualSent: manual, now: new Date() });
    return {
      mode,
      price: billPrice,
      free: mode === 'beta-free' || billPrice === 0,
      state: b.state,
      half: b.state === 'CHOOSE' ? b.half : null,
      cover: b.state === 'CHOOSE' ? b.cover : null,
      rest: b.state === 'I_PAID_HALF' ? b.rest : null,
      myHalf: b.state === 'PARTNER_PAID_HALF' ? b.myHalf : null,
      coveredBy: b.state !== 'PAID' ? null : mine > 0 && theirs > 0 ? 'split' : mine > 0 ? 'me' : theirs > 0 ? 'partner' : null,
      nudge: { ok: check.ok, nextAt: check.nextAt ? check.nextAt.toISOString() : null, left: check.left },
      canTakeHalfBack: status === 'HALF_PAID' && mine > 0 && Boolean(bill?.offerSentAt),
      reportState: s.reportState,
    };
  });
}

export type NudgeResult = 'sent' | 'too-soon' | 'limit' | 'not-allowed';

/** "Send {partner} a nudge": at most once per 24 hours and twice per bill, only by the person who paid their half. */
export async function sendNudge(userId: string, sessionId: string, now = new Date()): Promise<NudgeResult> {
  let partner: string | null = null;
  const result = await withSystem({ action: 'bill.nudge', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx): Promise<NudgeResult> => {
    const s = await getSession(tx, sessionId);
    if (!s || (s.participantAId !== userId && s.participantBId !== userId)) return 'not-allowed';
    const bill = await lockedBill(tx, sessionId, reportPricePaise());
    const by = await standingByPayer(tx, sessionId);
    const mine = by.filter((p) => p.payerId === userId).reduce((t, p) => t + p.amount, 0);
    const manual = (await nudgesOf(tx, sessionId, userId)).filter((n) => n.kind === 'MANUAL').map((n) => n.sentAt);
    const c = canNudge({ status: bill.status, mine, manualSent: manual, now });
    if (!c.ok) return bill.status !== 'HALF_PAID' || mine <= 0 ? 'not-allowed' : c.left === 0 ? 'limit' : 'too-soon';
    await insertNudge(tx, { sessionId, fromUser: userId, kind: 'MANUAL' });
    partner = s.participantAId === userId ? s.participantBId : s.participantAId;
    return 'sent';
  });
  if (result === 'sent' && partner) await notify(partner, 'nudge', { sessionId, otherId: userId });
  return result;
}

/** "Get my half back" after the day-7 offer: the half goes back in full and the bill starts again. */
export async function takeHalfBack(userId: string, sessionId: string): Promise<'refunded' | 'not-allowed'> {
  const out = await withSystem({ action: 'bill.half_back', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx): Promise<'refunded' | 'not-allowed'> => {
    const s = await getSession(tx, sessionId);
    if (!s || (s.participantAId !== userId && s.participantBId !== userId)) return 'not-allowed';
    const bill = await lockedBill(tx, sessionId, reportPricePaise());
    const by = await standingByPayer(tx, sessionId);
    if (bill.status !== 'HALF_PAID' || !bill.offerSentAt || !by.some((p) => p.payerId === userId && p.amount > 0)) return 'not-allowed';
    await refundAndReset(tx, sessionId, 'ABANDONED_HALF');
    return 'refunded';
  });
  if (out === 'refunded') await flushRefunds();
  return out;
}

async function refundAndReset(tx: Tx, sessionId: string, reason: 'ABANDONED_HALF' | 'SESSION_CANCELLED'): Promise<string[]> {
  const payers = await queueRefundsForSession(tx, sessionId, reason);
  await updateBill(tx, sessionId, { paidPaise: 0, status: 'UNPAID', firstPaidAt: null, offerSentAt: null });
  return payers;
}

/**
 * A session ended (an account was deleted, or the session was cancelled) before the bill was fully paid: any half
 * that is in goes back at once, in the same request. Call inside the ending transaction, then flushRefunds().
 */
export async function refundHalfPaidBill(tx: Tx, sessionId: string): Promise<void> {
  const bill = await readBill(tx, sessionId);
  if (!bill || bill.status !== 'HALF_PAID') return;
  await lockedBill(tx, sessionId, bill.pricePaise);
  await refundAndReset(tx, sessionId, 'SESSION_CANCELLED');
}

/**
 * The daily sweep (npm run jobs:daily): day 7 after a half is paid, offer the payer "Pay the rest" or "Get my
 * half back"; day 30, refund the half automatically and reset the bill. Safe to run any number of times: the
 * offer is stamped, and a refunded bill is no longer half paid. `now` can be set for tests.
 */
export async function sweepBills(now = new Date()): Promise<{ offered: number; refunded: number; flushed: number }> {
  const ids = await withSystem({ action: 'cron.bill_sweep_scan', targetType: 'job' }, async (tx) => (await halfPaidBills(tx)).map((b) => b.sessionId));
  let offered = 0;
  let refunded = 0;
  for (const sessionId of ids) {
    const r = await withSystem({ action: 'cron.bill_sweep', targetType: 'session', targetId: sessionId }, async (tx) => {
      const bill = await lockedBill(tx, sessionId, reportPricePaise());
      const action = sweepAction({ status: bill.status, firstPaidAt: bill.firstPaidAt, offerSentAt: bill.offerSentAt, now });
      if (action === 'none') return { action, payers: [] as string[] };
      const by = await standingByPayer(tx, sessionId);
      const payers = by.filter((p) => p.payerId && p.amount > 0).map((p) => p.payerId as string);
      if (action === 'offer') {
        await updateBill(tx, sessionId, { offerSentAt: now });
        return { action, payers };
      }
      await refundAndReset(tx, sessionId, 'ABANDONED_HALF');
      return { action, payers };
    });
    if (r.action === 'offer') {
      offered++;
      for (const p of r.payers) await notify(p, 'half_offer', { sessionId });
    } else if (r.action === 'refund') refunded++;
  }
  const f = await flushRefunds();
  return { offered, refunded, flushed: f.done };
}
