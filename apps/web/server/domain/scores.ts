import 'server-only';
import { LIVE_NORMS } from '@erosiq/content/scoring';
import { freeResult, reportPayload, type FreeResult, type ReportPayload, type SessionScores } from '@erosiq/engine';
import { withSystem } from '@/server/db/system';
import type { Tx } from '@/server/db/client';
import { resultForReport } from '@/server/db/mutations/payments';
import { getSession } from '@/server/db/mutations/sessions';
import { computeV5 } from './sessions';

// Math v5 scores for a session: written once at the completion gate (results.session_scores) and read back
// from there. Results stored before v5 are rebuilt from their frozen snapshots (never re-saved: results are
// immutable). Only per-person, disclosure-filtered views leave this module (Layer 6.8).

const display = LIVE_NORMS.display as { aggMinFacets: number; aggLevels: [number, number] };

export async function sessionScoresIn(tx: Tx, sessionId: string): Promise<SessionScores | null> {
  const r = await resultForReport(tx, sessionId);
  if (!r) return null;
  if (r.sessionScores) return r.sessionScores as SessionScores;
  const s = await getSession(tx, sessionId);
  if (!s?.participantBId) return null;
  return (await computeV5(tx, sessionId, s.participantAId, s.participantBId, s.scoringVersionId ?? undefined)).v5.scores;
}

/** Which side of the session a participant is on, or null if they aren't in it. */
export function sideOf(s: { participantAId: string; participantBId: string | null }, userId: string): 'A' | 'B' | null {
  return s.participantAId === userId ? 'A' : s.participantBId === userId ? 'B' : null;
}

export function payloadFor(scores: SessionScores, side: 'A' | 'B'): ReportPayload {
  return reportPayload(scores, side, display);
}

/** The free Compatibility Map for a participant: the same for both people. */
export async function freeResultFor(userId: string, sessionId: string): Promise<FreeResult | null> {
  return withSystem({ action: 'result.free_read', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx) => {
    const s = await getSession(tx, sessionId);
    if (!s || !sideOf(s, userId) || s.state !== 'RESULTS_READY') return null;
    const scores = await sessionScoresIn(tx, sessionId);
    return scores ? freeResult(scores) : null;
  });
}

export type { AreaView, FacetAttribution, FreeResult, PublicScore, ReportPayload } from '@erosiq/engine';

// Couple report v2 payload types, for the report UI (it never imports the engine itself).
export type { CoupleArea, CouplePayload, FitState, PartnerNeedsRow, PersonScores, PrivatePayload } from '@erosiq/engine';
