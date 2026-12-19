import 'server-only';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { withUser } from '../client';
import { constraintFlags, invitations, results, sessionCustomAnswers, sessions } from '../schema';

// What a participant may read about their own connections, as erosiq_app under RLS: their sessions,
// the partner's display card (profile_cards view), invitations they created, their own session answers,
// and — once RESULTS_READY — the derived result columns. Never the partner's answers or EngineResult.

export interface ConnectionRow {
  id: string;
  /** The readable number: shown as CS-<n>. */
  publicNo: number;
  participantAId: string;
  participantBId: string | null;
  state: (typeof sessions.$inferSelect)['state'];
  reportState: (typeof sessions.$inferSelect)['reportState'];
  createdAt: Date;
  joinedAt: Date | null;
  resultsAt: Date | null;
  partner: { firstName: string; avatarKey: string; erosId: string; photoKey: string | null } | null;
  invite: { status: string; expiresAt: Date; labelEnc: string | null; keyVersion: number | null } | null;
}

type Card = { user_id: string; first_name: string; avatar_key: string; eros_id: string; photo_key: string | null };

export async function listOwnConnections(userId: string, onlyId?: string): Promise<ConnectionRow[]> {
  return withUser(userId, async (tx) => {
    const rows = await tx
      .select()
      .from(sessions)
      .where(and(or(eq(sessions.participantAId, userId), eq(sessions.participantBId, userId)), onlyId ? eq(sessions.id, onlyId) : undefined))
      .orderBy(desc(sessions.updatedAt));
    if (!rows.length) return [];
    const cards = await tx.execute<Card>(sql`select user_id, first_name, avatar_key, eros_id, photo_key from profile_cards`);
    const byId = new Map(cards.rows.map((c) => [c.user_id, c]));
    const inv = await tx
      .select({ sessionId: invitations.sessionId, status: invitations.status, expiresAt: invitations.expiresAt, labelEnc: invitations.inviteeLabelEnc, keyVersion: invitations.keyVersion, createdAt: invitations.createdAt })
      .from(invitations)
      .where(eq(invitations.createdBy, userId))
      .orderBy(desc(invitations.createdAt));
    const invBySession = new Map<string, (typeof inv)[number]>();
    for (const i of inv) if (!invBySession.has(i.sessionId)) invBySession.set(i.sessionId, i);
    return rows.map((s) => {
      const partnerId = s.participantAId === userId ? s.participantBId : s.participantAId;
      const c = partnerId ? byId.get(partnerId) : undefined;
      const i = invBySession.get(s.id);
      return {
        id: s.id,
        publicNo: s.publicNo,
        participantAId: s.participantAId,
        participantBId: s.participantBId,
        state: s.state,
        reportState: s.reportState,
        createdAt: s.createdAt,
        joinedAt: s.joinedAt,
        resultsAt: s.resultsAt,
        partner: c ? { firstName: c.first_name, avatarKey: c.avatar_key, erosId: c.eros_id, photoKey: c.photo_key } : null,
        invite: i ? { status: i.status, expiresAt: i.expiresAt, labelEnc: i.labelEnc, keyVersion: i.keyVersion } : null,
      };
    });
  });
}

export interface ResultRow {
  pairBand: string;
  balanceBand: string;
  dimensionBands: unknown;
  hasConsideration: boolean;
  questionnaireVersionId: string;
  scoringVersionId: string;
  createdAt: Date;
}

/** RLS returns a row only to the two participants and only once the session is RESULTS_READY. */
export async function getVisibleResult(userId: string, sessionId: string): Promise<ResultRow | null> {
  return withUser(userId, async (tx) => {
    const [r] = await tx
      .select({
        pairBand: results.pairBand,
        balanceBand: results.balanceBand,
        dimensionBands: results.dimensionBands,
        hasConsideration: results.hasConsideration,
        questionnaireVersionId: results.questionnaireVersionId,
        scoringVersionId: results.scoringVersionId,
        createdAt: results.createdAt,
      })
      .from(results)
      .where(eq(results.sessionId, sessionId))
      .limit(1);
    return r ?? null;
  });
}

/** The caller's own considerations (owner-only), for their report in Milestone 6. */
export async function ownConstraintFlags(userId: string, sessionId: string) {
  return withUser(userId, (tx) =>
    tx
      .select({ state: constraintFlags.state, dimension: constraintFlags.dimension, copyId: constraintFlags.copyId })
      .from(constraintFlags)
      .where(and(eq(constraintFlags.sessionId, sessionId), eq(constraintFlags.ownerId, userId))),
  );
}

export interface SessionAnswerWrite {
  kind: 'section_17' | 'session_question' | 'custom_question';
  questionRef: string;
  value: string | number | null;
  code: 'UNSURE' | null;
  valueEnc: string | null;
  keyVersion: number | null;
}

export async function ownSessionAnswers(userId: string, sessionId: string) {
  return withUser(userId, (tx) =>
    tx
      .select({ kind: sessionCustomAnswers.kind, questionRef: sessionCustomAnswers.questionRef, value: sessionCustomAnswers.value, code: sessionCustomAnswers.code, valueEnc: sessionCustomAnswers.valueEnc, keyVersion: sessionCustomAnswers.keyVersion })
      .from(sessionCustomAnswers)
      .where(and(eq(sessionCustomAnswers.sessionId, sessionId), eq(sessionCustomAnswers.answererId, userId))),
  );
}

/** Upserts the caller's own answers for this connection (RLS: answerer = caller, and a participant). */
export async function writeOwnSessionAnswers(userId: string, sessionId: string, rows: SessionAnswerWrite[]): Promise<void> {
  await withUser(userId, async (tx) => {
    for (const r of rows) {
      await tx
        .insert(sessionCustomAnswers)
        .values({ sessionId, answererId: userId, kind: r.kind, questionRef: r.questionRef, rowKey: '', value: r.value, code: r.code, valueEnc: r.valueEnc, keyVersion: r.keyVersion })
        .onConflictDoUpdate({
          target: [sessionCustomAnswers.sessionId, sessionCustomAnswers.answererId, sessionCustomAnswers.kind, sessionCustomAnswers.questionRef, sessionCustomAnswers.rowKey],
          set: { value: r.value, code: r.code, valueEnc: r.valueEnc, keyVersion: r.keyVersion, answeredAt: new Date() },
        });
    }
  });
}

/** The other participant of a session the caller is in (RLS: nobody else's sessions are visible). */
export async function getSessionParticipants(userId: string, sessionId: string): Promise<{ partnerId: string | null } | null> {
  return withUser(userId, async (tx) => {
    const [s] = await tx.select({ a: sessions.participantAId, b: sessions.participantBId }).from(sessions).where(eq(sessions.id, sessionId)).limit(1);
    if (!s) return null;
    return { partnerId: s.a === userId ? s.b : s.a };
  });
}
