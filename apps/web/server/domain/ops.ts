import 'server-only';
import { BETA_METRICS, EVENTS } from '@erosiq/content';
import { withSystem } from '@/server/db/system';
import {
  eventCounts,
  expireInvitations,
  expireOrder,
  recentAudit,
  roleOf,
  scoringVersionList,
  sessionsNeedingAnalysis,
  sessionsNeedingReports,
  sessionStateCounts,
  staleOrders,
} from '@/server/db/mutations/ops';
import { runInactivityErasure } from './account';
import { generateReports } from './report';
import { analyseSession } from './sessions';

// Scheduled jobs (technical architecture - mvp.md, Operations "Scheduled jobs") and the admin area
// ("Admin area": funnel metrics, scoring versions; no screen ever shows a user's answers; reads audited).

const DAY = 86_400_000;

export const JOBS = {
  'expire-invites': async () => ({
    expired: await withSystem({ action: 'cron.expire_invites', targetType: 'job' }, (tx) => expireInvitations(tx, new Date())),
  }),
  'retry-reports': async () => {
    const ids = await withSystem({ action: 'cron.retry_reports', targetType: 'job' }, (tx) => sessionsNeedingReports(tx));
    let ready = 0;
    for (const id of ids) if ((await generateReports(id)) === 'ready') ready++;
    const stuck = await withSystem({ action: 'cron.retry_analysis', targetType: 'job' }, (tx) => sessionsNeedingAnalysis(tx));
    let analysed = 0;
    for (const id of stuck) if ((await analyseSession(id)) === 'results') analysed++;
    return { reports: ready, analysed };
  },
  // TODO(technical architecture §Payments "Webhook delayed"; live keys): ask Razorpay for each open order's
  // payments and complete any captured one through the webhook path. Until live keys exist, stale orders expire.
  'reconcile-payments': async () => {
    const orders = await withSystem({ action: 'cron.reconcile_payments', targetType: 'job' }, (tx) => staleOrders(tx, new Date(Date.now() - DAY)));
    for (const o of orders) await withSystem({ action: 'payment.order_expired', targetType: 'order', targetId: o.id }, (tx) => expireOrder(tx, o.id));
    return { expired: orders.length };
  },
  'inactivity-erasure': () => runInactivityErasure(),
  'funnel-metrics': async () => funnel(),
} as const;

export type JobName = keyof typeof JOBS;

export async function funnel() {
  return withSystem({ action: 'admin.funnel_read', targetType: 'events' }, async (tx) => {
    const counts = await eventCounts(tx, new Date(Date.now() - 30 * DAY));
    const states = await sessionStateCounts(tx);
    const metrics = BETA_METRICS.map((m) => {
      const den = counts[m.denominator] ?? 0;
      return { id: m.id, label: m.label, numerator: counts[m.numerator] ?? 0, denominator: den, simulated: m.simulatedRate };
    });
    return { since: new Date(Date.now() - 30 * DAY), counts, states, metrics, events: EVENTS };
  });
}

/** Admin and reviewer roles only (architecture: Admin area). Every read is audit-logged by withSystem. */
export async function adminView(userId: string) {
  const role = await withSystem({ action: 'admin.role_check', actorId: userId, targetType: 'user', targetId: userId }, (tx) => roleOf(tx, userId));
  if (role !== 'admin' && role !== 'reviewer') return null;
  const [f, versions, audit] = await Promise.all([
    funnel(),
    withSystem({ action: 'admin.scoring_versions_read', actorId: userId, targetType: 'scoring_versions' }, (tx) => scoringVersionList(tx)),
    withSystem({ action: 'admin.audit_read', actorId: userId, targetType: 'audit_log' }, (tx) => recentAudit(tx)),
  ]);
  return { role, funnel: f, versions, audit };
}
