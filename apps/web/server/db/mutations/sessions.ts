import 'server-only';
import { and, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import type { Tx } from '../client';
import {
  assessments,
  assessmentVersions,
  auditLog,
  boundaryDeclarations,
  constraintFlags,
  customQuestions,
  events,
  invitations,
  priorityProfiles,
  profiles,
  responses,
  results,
  sessionCustomAnswers,
  sessions,
  sessionConfirmations,
  sessionSnapshots,
  notifications,
  user,
} from '../schema';

// Cross-user session work (technical architecture - mvp.md, "Session, report and payment lifecycle").
// Every function takes the erosiq_system transaction opened by server/domain (withSystem, audit-logged)
// and every state change is a guarded update: `WHERE state = <expected>`, returning whether it happened.

export type SessionState = (typeof sessions.$inferSelect)['state'];
export type SessionRow = typeof sessions.$inferSelect;

export async function lockSession(tx: Tx, id: string): Promise<SessionRow | null> {
  const r = await tx.execute<{ id: string }>(sql`select id from sessions where id = ${id} for update`);
  if (!r.rows.length) return null;
  const [s] = await tx.select().from(sessions).where(eq(sessions.id, id)).limit(1);
  return s ?? null;
}

export async function getSession(tx: Tx, id: string): Promise<SessionRow | null> {
  const [s] = await tx.select().from(sessions).where(eq(sessions.id, id)).limit(1);
  return s ?? null;
}

/** Guarded transition. The sessions_guard trigger refuses illegal jumps as well. */
export async function moveSession(tx: Tx, id: string, from: SessionState | SessionState[], to: SessionState, extra: Partial<SessionRow> = {}): Promise<boolean> {
  const froms = Array.isArray(from) ? from : [from];
  const r = await tx
    .update(sessions)
    .set({ ...extra, state: to })
    .where(and(eq(sessions.id, id), inArray(sessions.state, froms)))
    .returning({ id: sessions.id });
  return r.length > 0;
}

export async function insertSession(tx: Tx, participantAId: string, participantBId: string | null): Promise<string> {
  const [s] = await tx.insert(sessions).values({ participantAId, participantBId }).returning({ id: sessions.id });
  return s!.id;
}

export async function countRecentAudit(tx: Tx, actorId: string, action: string, sinceMs: number): Promise<number> {
  const [r] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(auditLog)
    .where(and(eq(auditLog.actorId, actorId), eq(auditLog.action, action), gt(auditLog.createdAt, new Date(Date.now() - sinceMs))));
  return r?.n ?? 0;
}

export async function insertInvitation(
  tx: Tx,
  v: { sessionId: string; createdBy: string; tokenHash: string; tokenEnc: string; labelEnc: string | null; emailEnc: string | null; keyVersion: number; expiresAt: Date },
): Promise<void> {
  await tx.insert(invitations).values({
    sessionId: v.sessionId,
    createdBy: v.createdBy,
    tokenHash: v.tokenHash,
    tokenEnc: v.tokenEnc,
    inviteeLabelEnc: v.labelEnc,
    inviteeEmailEnc: v.emailEnc,
    keyVersion: v.keyVersion,
    expiresAt: v.expiresAt,
  });
}

export type InvitationRow = typeof invitations.$inferSelect;

export async function invitationByHash(tx: Tx, tokenHash: string, forUpdate = false): Promise<InvitationRow | null> {
  if (forUpdate) await tx.execute(sql`select id from invitations where token_hash = ${tokenHash} for update`);
  const [i] = await tx.select().from(invitations).where(eq(invitations.tokenHash, tokenHash)).limit(1);
  return i ?? null;
}

export async function latestInvitation(tx: Tx, sessionId: string): Promise<InvitationRow | null> {
  const [i] = await tx.select().from(invitations).where(eq(invitations.sessionId, sessionId)).orderBy(sql`${invitations.createdAt} desc`).limit(1);
  return i ?? null;
}

export async function setInvitationStatus(tx: Tx, id: string, from: InvitationRow['status'], to: InvitationRow['status'], claimedBy?: string): Promise<boolean> {
  const r = await tx
    .update(invitations)
    .set({ status: to, ...(claimedBy ? { claimedBy, claimedAt: new Date() } : {}) })
    .where(and(eq(invitations.id, id), eq(invitations.status, from)))
    .returning({ id: invitations.id });
  return r.length > 0;
}

export async function cancelPendingInvitations(tx: Tx, sessionId: string): Promise<void> {
  await tx.update(invitations).set({ status: 'CANCELLED' }).where(and(eq(invitations.sessionId, sessionId), eq(invitations.status, 'PENDING')));
}

export async function profileCard(tx: Tx, userId: string): Promise<{ firstName: string; avatarKey: string } | null> {
  const [p] = await tx.select({ firstName: profiles.firstName, avatarKey: profiles.avatarKey }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return p ?? null;
}

export async function userIdByErosId(tx: Tx, erosId: string): Promise<string | null> {
  const [p] = await tx.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.erosId, erosId)).limit(1);
  return p?.userId ?? null;
}

// ------------------------------------------------------------------ completion gate inputs

export async function currentSubmittedVersion(tx: Tx, userId: string): Promise<{ id: string; versionNo: number } | null> {
  const [r] = await tx
    .select({ id: assessmentVersions.id, versionNo: assessmentVersions.versionNo })
    .from(assessments)
    .innerJoin(assessmentVersions, eq(assessmentVersions.id, assessments.currentVersionId))
    .where(and(eq(assessments.userId, userId), eq(assessmentVersions.status, 'SUBMITTED')))
    .limit(1);
  return r ?? null;
}

export async function profileIntention(tx: Tx, userId: string): Promise<string | null> {
  const [p] = await tx.select({ i: profiles.relationshipIntention }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return p?.i ?? null;
}

export type CustomQuestionRow = typeof customQuestions.$inferSelect;

/** The questions `authorId` asks in this session: active personal ones plus this session's own. */
export async function questionsAskedBy(tx: Tx, authorId: string, sessionId: string): Promise<CustomQuestionRow[]> {
  return tx
    .select()
    .from(customQuestions)
    .where(
      and(
        eq(customQuestions.ownerId, authorId),
        eq(customQuestions.status, 'active'),
        or(and(eq(customQuestions.scope, 'personal'), isNull(customQuestions.sessionId)), and(eq(customQuestions.scope, 'session'), eq(customQuestions.sessionId, sessionId))),
      ),
    )
    .orderBy(customQuestions.createdAt);
}

export type SessionAnswerRow = typeof sessionCustomAnswers.$inferSelect;

export async function sessionAnswersBy(tx: Tx, sessionId: string, answererId: string): Promise<SessionAnswerRow[]> {
  return tx
    .select()
    .from(sessionCustomAnswers)
    .where(and(eq(sessionCustomAnswers.sessionId, sessionId), eq(sessionCustomAnswers.answererId, answererId)));
}

export async function versionContents(tx: Tx, versionId: string) {
  const rows = await tx
    .select({ itemId: responses.itemId, rowKey: responses.rowKey, value: responses.value, code: responses.code, responseMs: responses.responseMs })
    .from(responses)
    .where(eq(responses.assessmentVersionId, versionId));
  const [pp] = await tx.select({ ratings: priorityProfiles.ratings }).from(priorityProfiles).where(eq(priorityProfiles.assessmentVersionId, versionId)).limit(1);
  const bd = await tx
    .select({ rowKey: boundaryDeclarations.rowKey, severity: boundaryDeclarations.severity, confirmation: boundaryDeclarations.confirmation })
    .from(boundaryDeclarations)
    .where(eq(boundaryDeclarations.assessmentVersionId, versionId));
  return { responses: rows, priorities: (pp?.ratings ?? {}) as Record<string, string>, boundaries: bd };
}

export type SnapshotRow = typeof sessionSnapshots.$inferSelect;

export async function insertSnapshot(tx: Tx, v: Omit<SnapshotRow, 'id' | 'createdAt'>): Promise<string> {
  const [s] = await tx.insert(sessionSnapshots).values(v).returning({ id: sessionSnapshots.id });
  return s!.id;
}

export async function snapshotsOf(tx: Tx, sessionId: string): Promise<SnapshotRow[]> {
  return tx.select().from(sessionSnapshots).where(eq(sessionSnapshots.sessionId, sessionId));
}

export async function insertResult(tx: Tx, v: typeof results.$inferInsert): Promise<string> {
  const [r] = await tx.insert(results).values(v).returning({ id: results.id });
  return r!.id;
}

export async function insertConstraintFlags(tx: Tx, rows: (typeof constraintFlags.$inferInsert)[]): Promise<void> {
  if (rows.length) await tx.insert(constraintFlags).values(rows);
}

export async function insertEvent(tx: Tx, name: string, sessionState: SessionState | null): Promise<void> {
  await tx.insert(events).values({ name, sessionState });
}

/** Sessions where `userId` takes part that are still waiting for both people to finish. */
export async function openSessionsOf(tx: Tx, userId: string): Promise<string[]> {
  const r = await tx
    .select({ id: sessions.id })
    .from(sessions)
    .where(and(or(eq(sessions.participantAId, userId), eq(sessions.participantBId, userId)), inArray(sessions.state, ['WAITING_FOR_ASSESSMENT', 'FAILED'])));
  return r.map((x) => x.id);
}

export async function claimInvitation(tx: Tx, invitationId: string, userId: string): Promise<boolean> {
  const r = await tx
    .update(invitations)
    .set({ status: 'ACCEPTED', claimedBy: userId, claimedAt: new Date() })
    .where(and(eq(invitations.id, invitationId), eq(invitations.status, 'PENDING')))
    .returning({ id: invitations.id });
  return r.length > 0;
}

export async function declineInvitationRow(tx: Tx, invitationId: string): Promise<boolean> {
  return setInvitationStatus(tx, invitationId, 'PENDING', 'DECLINED');
}

export async function versionNoOf(tx: Tx, versionId: string): Promise<number> {
  const [v] = await tx.select({ n: assessmentVersions.versionNo }).from(assessmentVersions).where(eq(assessmentVersions.id, versionId)).limit(1);
  return v?.n ?? 0;
}

export async function insertNotification(tx: Tx, userId: string, kind: string, sessionId: string | null): Promise<void> {
  await tx.insert(notifications).values({ userId, kind, sessionId });
}

export async function emailOf(tx: Tx, userId: string): Promise<string | null> {
  const [u] = await tx.select({ email: user.email }).from(user).where(eq(user.id, userId)).limit(1);
  return u?.email ?? null;
}

/** Joined sessions still waiting for someone's part, joined before `before` (reminder candidates). */
export async function sessionsJoinedBefore(tx: Tx, before: Date): Promise<SessionRow[]> {
  return tx
    .select()
    .from(sessions)
    .where(and(eq(sessions.state, 'WAITING_FOR_ASSESSMENT'), sql`${sessions.joinedAt} < ${before}`));
}

export async function wantsReminders(tx: Tx, userId: string): Promise<boolean> {
  const [p] = await tx.select({ r: profiles.reminderEmails }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return p?.r ?? false;
}

export async function alreadyReminded(tx: Tx, userId: string, sessionId: string): Promise<boolean> {
  const r = await tx
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.sessionId, sessionId), eq(notifications.kind, 'reminder')))
    .limit(1);
  return r.length > 0;
}

// ------------------------------------------------------------------ review and confirm

/** Records that this person confirmed their summary, and which assessment version they confirmed. */
export async function insertConfirmation(tx: Tx, v: { sessionId: string; userId: string; assessmentVersionId: string }): Promise<boolean> {
  const r = await tx.insert(sessionConfirmations).values(v).onConflictDoNothing().returning({ id: sessionConfirmations.userId });
  return r.length > 0;
}

export async function confirmationsOf(tx: Tx, sessionId: string): Promise<{ userId: string; assessmentVersionId: string }[]> {
  return tx
    .select({ userId: sessionConfirmations.userId, assessmentVersionId: sessionConfirmations.assessmentVersionId })
    .from(sessionConfirmations)
    .where(eq(sessionConfirmations.sessionId, sessionId));
}
