// `npm run jobs:daily`: the daily job as a plain local script (no cron service). Safe to run any number of
// times. Usage:  pnpm jobs:daily [--now 2026-11-02T00:00:00Z]
//   1. reconcile payments (the existing nightly reconciliation: open orders checked, stale ones expired)
//   2. bill sweep: day 7 after a half is paid, offer "Pay the rest" or "Get my half back"; day 30, refund the
//      half automatically and reset the bill
//   3. carry out any refund still waiting on the provider
//   4. ErosShield retention: drop spent one-time codes and challenges, and minimal records past their retention period
// `--now` pretends it is another moment, to test the day-7 and day-30 steps without waiting.
// At deploy time, wire this to a scheduler: see "Daily job" in README.md.
import { config } from 'dotenv';
import path from 'node:path';
import { webRoot } from './shared';

config({ path: path.join(webRoot, '.env'), quiet: true });

const i = process.argv.indexOf('--now');
const now = i >= 0 ? new Date(process.argv[i + 1] ?? '') : new Date();
if (Number.isNaN(now.getTime())) throw new Error('--now needs a date, for example --now 2026-11-02T00:00:00Z');

const { reconcilePayments } = await import('@/server/domain/payments');
const { sweepBills } = await import('@/server/domain/bills');
const { flushRefunds } = await import('@/server/domain/refunds');
const { purgeShieldData } = await import('@/server/domain/shield-safety');

const reconcile = await reconcilePayments(now);
const bills = await sweepBills(now);
const refunds = await flushRefunds();
const shield = await purgeShieldData(now);
console.log(JSON.stringify({ now: now.toISOString(), reconcile, bills, refunds, shield }, null, 2));
process.exit(0);
