import 'server-only';
import { withSystem } from '@/server/db/system';
import { entitlementOf, moveReportState } from '@/server/db/mutations/payments';
import { getSession } from '@/server/db/mutations/sessions';
import { writeCoupleReports } from './couple-report';
import { notify } from './notify';

// Report generation (docs/plans/couple-report-v2.md): after the bill is paid, one couple report and one private
// report per person are written from the stored session scores (couple-report.ts), once, and never change.

/**
 * After the entitlement commits: REPORT LOCKED → GENERATING → READY (FAILED on error, retried on the next
 * view). Idempotent: an already-ready session is left as it is.
 */
export async function generateReports(sessionId: string): Promise<'ready' | 'locked' | 'failed'> {
  try {
    let fresh: [string, string] | null = null;
    const out = await withSystem({ action: 'report.generate', targetType: 'session', targetId: sessionId }, async (tx): Promise<'ready' | 'locked'> => {
      const s = await getSession(tx, sessionId);
      if (!s || !s.participantBId || s.state !== 'RESULTS_READY' || !(await entitlementOf(tx, sessionId))) return 'locked';
      if (s.reportState === 'READY') return 'ready';
      if (!(await moveReportState(tx, sessionId, ['LOCKED', 'FAILED'], 'GENERATING'))) return s.reportState === 'GENERATING' ? 'ready' : 'locked';
      await writeCoupleReports(tx, sessionId, s.participantAId, s.participantBId);
      await moveReportState(tx, sessionId, ['GENERATING'], 'READY');
      fresh = [s.participantAId, s.participantBId];
      return 'ready';
    });
    const f = fresh as [string, string] | null;
    if (f) {
      await notify(f[0], 'reports_unlocked', { sessionId, otherId: f[1] });
      await notify(f[1], 'reports_unlocked', { sessionId, otherId: f[0] });
    }
    return out;
  } catch (e) {
    console.error('report generation failed', { sessionId, name: (e as Error).name });
    await withSystem({ action: 'report.generate_failed', targetType: 'session', targetId: sessionId }, (tx) => moveReportState(tx, sessionId, ['GENERATING'], 'FAILED')).catch(
      () => undefined,
    );
    return 'failed';
  }
}

/**
 * Admin "trigger a report regeneration" (architecture: Admin area). The couple report rows are written once and
 * never change, so this only finishes a report that never finished (FAILED or stuck); a ready report is left alone.
 */
export async function regenerateReports(sessionId: string): Promise<'ready' | 'locked' | 'failed'> {
  return generateReports(sessionId);
}
