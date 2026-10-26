import 'server-only';
import { requireProfile } from '@/server/auth/session';
import { isUnlocked } from '@/server/db/queries/reports';
import { getConnection } from './connections';
import { getCoupleReport, getPrivateReport, type StoredCouple, type StoredPrivate } from '@/server/db/queries/couple-reports';
import { generateReports } from '@/server/domain/report';

// Couple report v2 loaders. `null` means "answer 404": not a participant, not paid, or no such session. RLS
// gives no row to anyone else, so a stranger and a missing report look the same (never a 403).

/** 'none' = not a participant (404), 'locked' = not paid yet, 'open' = paid. */
export async function coupleReportAccess(sessionId: string): Promise<'none' | 'locked' | 'open'> {
  const { user } = await requireProfile();
  if (!(await getConnection(sessionId))) return 'none';
  return (await isUnlocked(user.id, sessionId)) ? 'open' : 'locked';
}

export async function loadCoupleReport(sessionId: string): Promise<StoredCouple | null> {
  const { user } = await requireProfile();
  const r = await getCoupleReport(user.id, sessionId);
  if (r) return r;
  await generateReports(sessionId); // retried on view if an earlier attempt failed; a no-op unless paid
  return getCoupleReport(user.id, sessionId);
}

export async function loadPrivateReport(sessionId: string): Promise<StoredPrivate | null> {
  const { user } = await requireProfile();
  return getPrivateReport(user.id, sessionId);
}

// Types the report UI imports (the UI never imports the engine or the domain).
export type { CoupleArea, CouplePayload, FitState, PartnerNeedsRow, PersonScores, PrivatePayload, PublicScore } from '@/server/domain/scores';
