// The session bill's rules as pure functions (docs/plans/couple-report-v2.md, Phase 4). No I/O, so the whole
// state machine is covered by plain unit tests. The database layer only applies what these decide, under a row
// lock on the bill.
//
//   price     the report price in paise (config REPORT_PRICE_PAISE, kept on the bill when it is created)
//   paid      what has been captured and not refunded; never above the price
//   status    UNPAID (paid = 0), HALF_PAID (0 < paid < price), PAID (paid = price)
//
// The first half is rounded up and the second half is whatever remains, so a price of an odd number of paise
// still adds up exactly (29900 gives 14950 and 14950; 29901 gives 14951 and 14950).

export type BillStatus = 'UNPAID' | 'HALF_PAID' | 'PAID';
export type Share = 'HALF' | 'FULL' | 'REST';
export type RefundReason = 'DUPLICATE' | 'EXCESS' | 'ABANDONED_HALF' | 'SESSION_CANCELLED';

export const firstHalf = (price: number) => Math.ceil(price / 2);
export const secondHalf = (price: number) => price - firstHalf(price);

export function statusOf(price: number, paid: number): BillStatus {
  return paid >= price ? 'PAID' : paid > 0 ? 'HALF_PAID' : 'UNPAID';
}

/** What the viewer has put in and what their partner has, from the bill's captured orders. */
export interface Viewpoint {
  price: number;
  paid: number;
  /** Captured and not refunded, by this viewer. */
  mine: number;
  /** Captured and not refunded, by their partner. */
  theirs: number;
}

/** The amount an order of this share would be for, or null when that share is not allowed right now. */
export function amountFor(share: Share, v: Viewpoint): number | null {
  const status = statusOf(v.price, v.paid);
  if (status === 'PAID') return null;
  const rest = v.price - v.paid;
  switch (share) {
    case 'FULL':
      // "I'll cover it": only while nothing has been paid.
      return v.paid === 0 ? v.price : null;
    case 'HALF':
      // "Pay my half": once per person. The first half is rounded up; if the partner already paid, it is the rest.
      if (v.mine > 0) return null;
      return v.paid === 0 ? firstHalf(v.price) : rest;
    case 'REST':
      // "Pay the rest for {partner}": by the person who already paid their half.
      return v.mine > 0 && rest > 0 ? rest : null;
  }
}

export type ButtonSet =
  | { state: 'CHOOSE'; half: number; cover: number }
  | { state: 'I_PAID_HALF'; rest: number }
  | { state: 'PARTNER_PAID_HALF'; myHalf: number }
  | { state: 'PAID' };

/** Which two buttons the viewer sees (the table in Prompt 1, "Model"). */
export function buttonsFor(v: Viewpoint): ButtonSet {
  const status = statusOf(v.price, v.paid);
  if (status === 'PAID') return { state: 'PAID' };
  if (status === 'UNPAID') return { state: 'CHOOSE', half: firstHalf(v.price), cover: v.price };
  if (v.mine > 0) return { state: 'I_PAID_HALF', rest: v.price - v.paid };
  return { state: 'PARTNER_PAID_HALF', myHalf: v.price - v.paid };
}

export interface Capture {
  price: number;
  /** The bill's paid amount before this capture. */
  paid: number;
  /** What this payment captured. */
  amount: number;
  share: Share;
  /** Whether this payer already has a captured, unrefunded HALF or FULL on this bill. */
  payerAlreadyPaidPart: boolean;
}

export interface CaptureDecision {
  /** The bill's paid amount afterwards (never above the price). */
  paid: number;
  status: BillStatus;
  /** Refund of the whole payment (the bill was already paid, or this person already paid their part). */
  refundAll: number;
  /** Refund of the part above the price (this payment crossed the line). */
  refundExcess: number;
  /** The captured amount that stays on the bill. */
  applied: number;
}

/** What one captured payment does to the bill. Applied inside the webhook transaction, under the bill lock. */
export function applyCapture(c: Capture): CaptureDecision {
  const before = statusOf(c.price, c.paid);
  // The bill was already paid in full, or this person already paid their half: all of this payment goes back.
  if (before === 'PAID' || (c.share === 'HALF' && c.payerAlreadyPaidPart)) {
    return { paid: c.paid, status: before, refundAll: c.amount, refundExcess: 0, applied: 0 };
  }
  const room = c.price - c.paid;
  const applied = Math.min(c.amount, room);
  const paid = c.paid + applied;
  return { paid, status: statusOf(c.price, paid), refundAll: 0, refundExcess: c.amount - applied, applied };
}

export const NUDGE_COOLDOWN_MS = 24 * 3_600_000;
export const NUDGE_MAX_PER_BILL = 2;
export const OFFER_AFTER_DAYS = 7;
export const REFUND_AFTER_DAYS = 30;

export interface NudgeCheck {
  ok: boolean;
  /** When the next manual nudge may go out, if the cooldown is what blocks it. */
  nextAt: Date | null;
  left: number;
}

/** The manual nudge: at most once per 24 hours and twice per bill, only by someone who has paid their half. */
export function canNudge(opts: { status: BillStatus; mine: number; manualSent: Date[]; now: Date }): NudgeCheck {
  const left = Math.max(0, NUDGE_MAX_PER_BILL - opts.manualSent.length);
  if (opts.status !== 'HALF_PAID' || opts.mine <= 0 || left === 0) return { ok: false, nextAt: null, left };
  const last = opts.manualSent.reduce<Date | null>((m, d) => (!m || d > m ? d : m), null);
  const next = last ? new Date(last.getTime() + NUDGE_COOLDOWN_MS) : null;
  if (next && next > opts.now) return { ok: false, nextAt: next, left };
  return { ok: true, nextAt: null, left };
}

/** The daily job's decision for one half-paid bill. */
export function sweepAction(opts: { status: BillStatus; firstPaidAt: Date | null; offerSentAt: Date | null; now: Date }): 'none' | 'offer' | 'refund' {
  if (opts.status !== 'HALF_PAID' || !opts.firstPaidAt) return 'none';
  const days = (opts.now.getTime() - opts.firstPaidAt.getTime()) / 86_400_000;
  if (days >= REFUND_AFTER_DAYS) return 'refund';
  if (days >= OFFER_AFTER_DAYS && !opts.offerSentAt) return 'offer';
  return 'none';
}
