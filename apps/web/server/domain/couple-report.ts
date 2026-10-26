import 'server-only';
import { COUPLE_COPY_VERSION, COUPLE_ILLUSTRATION_VERSION, COUPLE_TEMPLATE_VERSION } from '@erosiq/content';
import { LIVE_NORMS } from '@erosiq/content/scoring';
import { buildCouplePayload, buildPrivatePayload, type SessionScores } from '@erosiq/engine';
import type { Tx } from '@/server/db/client';
import { insertCoupleReport, insertPrivateReport } from '@/server/db/mutations/payments';
import { profileCard } from '@/server/db/mutations/sessions';
import { sessionScoresIn } from './scores';

// Couple report v2, Phase 1: the Together payload (identical for both people) and one Just-for-you payload per
// person, written once after the bill is paid. Both builders only read SessionScores; the privacy rules live in
// packages/engine/src/couple.ts and are covered by the taint tests. Safety items 5.13 and 13.1 are not read
// here at all: the fixed "Healthy relationships" note (SAFETY.NOTE) is shown to everyone alike.

const DISPLAY = LIVE_NORMS.display as { aggMinFacets: number; aggLevels: [number, number] };

export async function writeCoupleReports(tx: Tx, sessionId: string, a: string, b: string): Promise<boolean> {
  const scores: SessionScores | null = await sessionScoresIn(tx, sessionId);
  if (!scores) return false;
  const names = { A: (await profileCard(tx, a))?.firstName ?? 'Partner A', B: (await profileCard(tx, b))?.firstName ?? 'Partner B' };
  const stamp = { templateVersion: COUPLE_TEMPLATE_VERSION, copyVersion: COUPLE_COPY_VERSION, illustrationVersion: COUPLE_ILLUSTRATION_VERSION };
  await insertCoupleReport(tx, { sessionId, payload: buildCouplePayload(scores, names, DISPLAY), ...stamp });
  for (const [who, id] of [['A', a], ['B', b]] as const) {
    await insertPrivateReport(tx, { sessionId, ownerId: id, payload: buildPrivatePayload(scores, who), ...stamp });
  }
  return true;
}
