import 'server-only';
import { COUPLE_COPY_VERSION, COUPLE_ILLUSTRATION_VERSION, COUPLE_TEMPLATE_VERSION, SAFETY_TRIGGERS } from '@erosiq/content';
import { LIVE_NORMS } from '@erosiq/content/scoring';
import { buildCouplePayload, buildPrivatePayload, type Person, type SessionScores } from '@erosiq/engine';
import type { Tx } from '@/server/db/client';
import { insertCoupleReport, insertPrivateReport, safetyAnswers, snapshotFor } from '@/server/db/mutations/payments';
import { profileCard } from '@/server/db/mutations/sessions';
import { sessionScoresIn } from './scores';

// Couple report v2, Phase 1: the Together payload (identical for both people) and one Just-for-you payload per
// person, written once after the bill is paid. Both builders only read SessionScores; the privacy rules live in
// packages/engine/src/couple.ts and are covered by the taint tests.

const DISPLAY = LIVE_NORMS.display as { aggMinFacets: number; aggLevels: [number, number] };
type Answer = { itemId: string; value: unknown };

/** True when a person's own safety answers name a trigger. Their raw answers never leave this function. */
export function safetyNoticeApplies(answers: Answer[]): boolean {
  return answers.some((a) => {
    const triggers = (SAFETY_TRIGGERS as Record<string, readonly string[]>)[a.itemId];
    if (!triggers) return false;
    const chosen = Array.isArray(a.value) ? a.value : [a.value];
    return chosen.some((c) => typeof c === 'string' && triggers.includes(c));
  });
}

export async function writeCoupleReports(tx: Tx, sessionId: string, a: string, b: string): Promise<boolean> {
  const scores: SessionScores | null = await sessionScoresIn(tx, sessionId);
  if (!scores) return false;
  const names = { A: (await profileCard(tx, a))?.firstName ?? 'Partner A', B: (await profileCard(tx, b))?.firstName ?? 'Partner B' };
  const safety = { A: false, B: false } as Record<Person, boolean>;
  for (const [who, id] of [['A', a], ['B', b]] as const) {
    const snap = await snapshotFor(tx, sessionId, id);
    safety[who] = snap ? safetyNoticeApplies(await safetyAnswers(tx, snap.assessmentVersionId)) : false;
  }
  const stamp = { templateVersion: COUPLE_TEMPLATE_VERSION, copyVersion: COUPLE_COPY_VERSION, illustrationVersion: COUPLE_ILLUSTRATION_VERSION };
  await insertCoupleReport(tx, { sessionId, payload: buildCouplePayload(scores, names, DISPLAY), ...stamp });
  for (const [who, id] of [['A', a], ['B', b]] as const) {
    await insertPrivateReport(tx, { sessionId, ownerId: id, payload: buildPrivatePayload(scores, who, safety), ...stamp });
  }
  return true;
}
