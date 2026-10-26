import { describe, expect, it } from 'vitest';
import { amountFor, applyCapture, buttonsFor, canNudge, firstHalf, secondHalf, statusOf, sweepAction } from './bill-math';

const P = 29900;
const v = (paid: number, mine: number, theirs: number, price = P) => ({ price, paid, mine, theirs });

describe('halves', () => {
  it('29900 splits exactly into 14950 and 14950', () => {
    expect([firstHalf(P), secondHalf(P)]).toEqual([14950, 14950]);
  });
  it('an odd price rounds the first half up and the second takes the rest', () => {
    expect([firstHalf(29901), secondHalf(29901)]).toEqual([14951, 14950]);
    expect(firstHalf(29901) + secondHalf(29901)).toBe(29901);
    expect([firstHalf(1), secondHalf(1)]).toEqual([1, 0]);
  });
  it('status follows the paid amount', () => {
    expect([statusOf(P, 0), statusOf(P, 14950), statusOf(P, P)]).toEqual(['UNPAID', 'HALF_PAID', 'PAID']);
  });
});

describe('what each person can pay', () => {
  it('nothing paid: my half or all of it, never the rest', () => {
    expect(amountFor('HALF', v(0, 0, 0))).toBe(14950);
    expect(amountFor('FULL', v(0, 0, 0))).toBe(P);
    expect(amountFor('REST', v(0, 0, 0))).toBeNull();
  });
  it('I paid my half: I can pay the rest, not another half or all of it', () => {
    const me = v(14950, 14950, 0);
    expect(amountFor('REST', me)).toBe(14950);
    expect(amountFor('HALF', me)).toBeNull();
    expect(amountFor('FULL', me)).toBeNull();
  });
  it('my partner paid their half: I can pay my half, which is what is left; I cannot pay the rest or all', () => {
    const me = v(14950, 0, 14950);
    expect(amountFor('HALF', me)).toBe(14950);
    expect(amountFor('REST', me)).toBeNull();
    expect(amountFor('FULL', me)).toBeNull();
  });
  it('with an odd price the second person pays what remains', () => {
    expect(amountFor('HALF', v(14951, 0, 14951, 29901))).toBe(14950);
  });
  it('nothing can be paid once the bill is paid', () => {
    for (const s of ['HALF', 'FULL', 'REST'] as const) expect(amountFor(s, v(P, P, 0))).toBeNull();
  });
});

describe('the two buttons', () => {
  it('matches the table', () => {
    expect(buttonsFor(v(0, 0, 0))).toEqual({ state: 'CHOOSE', half: 14950, cover: P });
    expect(buttonsFor(v(14950, 14950, 0))).toEqual({ state: 'I_PAID_HALF', rest: 14950 });
    expect(buttonsFor(v(14950, 0, 14950))).toEqual({ state: 'PARTNER_PAID_HALF', myHalf: 14950 });
    expect(buttonsFor(v(P, P, 0))).toEqual({ state: 'PAID' });
    expect(buttonsFor(v(P, 14950, 14950))).toEqual({ state: 'PAID' });
  });
});

describe('one captured payment', () => {
  const cap = (paid: number, amount: number, share: 'HALF' | 'FULL' | 'REST', payerAlreadyPaidPart = false) => applyCapture({ price: P, paid, amount, share, payerAlreadyPaidPart });
  it('a half on an empty bill makes it half paid', () => {
    expect(cap(0, 14950, 'HALF')).toMatchObject({ paid: 14950, status: 'HALF_PAID', refundAll: 0, refundExcess: 0 });
  });
  it('the second half, or the rest, completes it', () => {
    expect(cap(14950, 14950, 'HALF')).toMatchObject({ paid: P, status: 'PAID', refundAll: 0, refundExcess: 0 });
    expect(cap(14950, 14950, 'REST', true)).toMatchObject({ paid: P, status: 'PAID' });
  });
  it('all of it on an empty bill completes it', () => {
    expect(cap(0, P, 'FULL')).toMatchObject({ paid: P, status: 'PAID', refundAll: 0, refundExcess: 0 });
  });
  it('FULL after a half: only the rest stays, the excess goes back', () => {
    expect(cap(14950, P, 'FULL')).toMatchObject({ paid: P, status: 'PAID', refundExcess: 14950, refundAll: 0, applied: 14950 });
  });
  it('anything after the bill is paid goes back whole', () => {
    expect(cap(P, P, 'FULL')).toMatchObject({ paid: P, status: 'PAID', refundAll: P, refundExcess: 0, applied: 0 });
    expect(cap(P, 14950, 'HALF')).toMatchObject({ refundAll: 14950 });
  });
  it('a second half from the same person goes back whole and changes nothing', () => {
    expect(cap(14950, 14950, 'HALF', true)).toMatchObject({ paid: 14950, status: 'HALF_PAID', refundAll: 14950, applied: 0 });
  });
  it('paid never exceeds the price after refunds, for any order of any captures', () => {
    for (const first of [14950, P]) {
      for (const second of [14950, P]) {
        const a = cap(0, first, first === P ? 'FULL' : 'HALF');
        const b = cap(a.paid, second, second === P ? 'FULL' : 'HALF');
        expect(b.paid).toBeLessThanOrEqual(P);
        // money in minus money back equals what the bill holds
        expect(first + second - a.refundAll - a.refundExcess - b.refundAll - b.refundExcess).toBe(b.paid);
      }
    }
  });
});

describe('nudges', () => {
  const now = new Date('2026-10-26T12:00:00Z');
  const h = (n: number) => new Date(now.getTime() - n * 3_600_000);
  it('only the person who paid their half, only while half paid', () => {
    expect(canNudge({ status: 'HALF_PAID', mine: 14950, manualSent: [], now }).ok).toBe(true);
    expect(canNudge({ status: 'HALF_PAID', mine: 0, manualSent: [], now }).ok).toBe(false);
    expect(canNudge({ status: 'UNPAID', mine: 0, manualSent: [], now }).ok).toBe(false);
    expect(canNudge({ status: 'PAID', mine: 14950, manualSent: [], now }).ok).toBe(false);
  });
  it('once per 24 hours', () => {
    const c = canNudge({ status: 'HALF_PAID', mine: 1, manualSent: [h(3)], now });
    expect(c.ok).toBe(false);
    expect(c.nextAt?.getTime()).toBe(h(3).getTime() + 24 * 3_600_000);
    expect(canNudge({ status: 'HALF_PAID', mine: 1, manualSent: [h(25)], now }).ok).toBe(true);
  });
  it('twice per bill', () => {
    const c = canNudge({ status: 'HALF_PAID', mine: 1, manualSent: [h(100), h(50)], now });
    expect(c).toMatchObject({ ok: false, left: 0, nextAt: null });
  });
});

describe('the daily job', () => {
  const t0 = new Date('2026-10-01T00:00:00Z');
  const at = (days: number) => new Date(t0.getTime() + days * 86_400_000);
  it('does nothing before day 7, offers on day 7 once, refunds from day 30', () => {
    const base = { status: 'HALF_PAID' as const, firstPaidAt: t0, offerSentAt: null };
    expect(sweepAction({ ...base, now: at(6.9) })).toBe('none');
    expect(sweepAction({ ...base, now: at(7) })).toBe('offer');
    expect(sweepAction({ ...base, offerSentAt: at(7), now: at(8) })).toBe('none');
    expect(sweepAction({ ...base, offerSentAt: at(7), now: at(30) })).toBe('refund');
    expect(sweepAction({ ...base, now: at(31) })).toBe('refund');
  });
  it('ignores bills that are not half paid', () => {
    expect(sweepAction({ status: 'PAID', firstPaidAt: t0, offerSentAt: null, now: at(40) })).toBe('none');
    expect(sweepAction({ status: 'UNPAID', firstPaidAt: null, offerSentAt: null, now: at(40) })).toBe('none');
  });
});
