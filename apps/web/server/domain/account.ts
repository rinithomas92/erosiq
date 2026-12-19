import 'server-only';
import { withSystem } from '@/server/db/system';
import { connectionsOf, deleteUserCascade, erasureNoticeAt, inactiveUsers } from '@/server/db/mutations/accounts';
import { keepReportedRecord, wipeNotesBy } from '@/server/db/mutations/shield';
import { shieldPolicy } from '@/server/shield/policy';
import { refundHalfPaidBill } from './bills';
import { notify } from './notify';
import { flushRefunds } from './refunds';

// DPDP duties (technical architecture - mvp.md, "DPDP Act duties"; product decision OD-20).
// Deleting an account hard-deletes the profile, answers, custom questions, notifications and every
// connection the person was in — so shared results and reports go for both people. Payment records stay
// for a year with the payer and session set to null (foreign keys `on delete set null`).

export async function deleteAccount(userId: string, reason: 'user' | 'inactivity' = 'user'): Promise<void> {
  const partners = await withSystem(
    { action: reason === 'user' ? 'account.deleted' : 'account.erased_inactive', actorId: reason === 'user' ? userId : null, targetType: 'user', targetId: userId },
    async (tx) => {
      const conns = await connectionsOf(tx, userId);
      // ErosShield retention: a reported person's minimal record (category, dates, keyed phone/email hashes) outlives the account for
      // the policy's retention period, so a re-registration is flagged for review. Notes on reports go with the account they were about,
      // or were written by.
      await keepReportedRecord(tx, userId, new Date(Date.now() + shieldPolicy().retention.reportedUserRecordDays * 86_400_000));
      await wipeNotesBy(tx, userId);
      // A half that is in on a bill nobody finished goes back at once, before the connection disappears.
      for (const c of conns) await refundHalfPaidBill(tx, c.sessionId);
      await deleteUserCascade(tx, userId);
      return [...new Set(conns.map((c) => c.partnerId).filter((p): p is string => Boolean(p)))];
    },
    { deletionRoutine: true },
  );
  await flushRefunds();
  // The other person sees "this connection is no longer available" (OD-20); nothing about why.
  for (const p of partners) await notify(p, 'connection_ended');
}

const DAY = 86_400_000;

/**
 * Nightly inactivity erasure: after a year without sign-in, a 48-hour notice; then deletion if they still
 * haven't signed in. Returns counts only.
 */
export async function runInactivityErasure(now = new Date()): Promise<{ noticed: number; erased: number }> {
  const stale = await withSystem({ action: 'cron.inactivity_scan', targetType: 'job' }, (tx) => inactiveUsers(tx, new Date(now.getTime() - 365 * DAY)));
  let noticed = 0;
  let erased = 0;
  for (const id of stale) {
    const notice = await withSystem({ action: 'cron.inactivity_check', targetType: 'user', targetId: id }, (tx) => erasureNoticeAt(tx, id));
    if (!notice) {
      await notify(id, 'erasure_notice');
      noticed++;
    } else if (now.getTime() - notice.getTime() >= 2 * DAY) {
      await deleteAccount(id, 'inactivity');
      erased++;
    }
  }
  return { noticed, erased };
}
