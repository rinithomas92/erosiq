import 'server-only';
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import type { Tx } from '../client';
import {
  account,
  consents,
  profiles,
  sessions,
  shieldAppeals,
  shieldAttempts,
  shieldAuditLog,
  shieldBlocks,
  shieldFlaggedIdentifiers,
  shieldLivenessChallenges,
  shieldOtpChallenges,
  shieldProfiles,
  shieldReports,
  shieldReviewCases,
  shieldRiskAssessments,
  shieldVideoIntros,
  user,
} from '../schema';

// ErosShield state changes and cross-user reads. Every function takes the erosiq_system transaction opened by
// server/domain (withSystem, audit-logged). No image or raw phone/email is ever written here: only results,
// keyed hashes and rule codes.

export type ShieldProfileRow = typeof shieldProfiles.$inferSelect;
export type ShieldLevel = ShieldProfileRow['level'];
export type ShieldChannel = 'phone' | 'email';
export type ReportCategory = (typeof shieldReports.$inferSelect)['category'];
export type CaseStatus = (typeof shieldReviewCases.$inferSelect)['status'];

// ---------------------------------------------------------------- profile

export async function getShieldProfile(tx: Tx, userId: string): Promise<ShieldProfileRow | null> {
  const [p] = await tx.select().from(shieldProfiles).where(eq(shieldProfiles.userId, userId)).limit(1);
  return p ?? null;
}

/** First visit: creates the row with the sign-up signals. Later calls change nothing. */
export async function ensureShieldProfile(tx: Tx, userId: string, v: { policyVersion: number; signupIpHash: string | null; deviceHash: string | null }): Promise<ShieldProfileRow> {
  await tx.insert(shieldProfiles).values({ userId, level: 'IN_PROGRESS', ...v }).onConflictDoNothing();
  const p = await getShieldProfile(tx, userId);
  return p!;
}

export async function patchShieldProfile(tx: Tx, userId: string, patch: Partial<typeof shieldProfiles.$inferInsert>): Promise<void> {
  await tx.update(shieldProfiles).set(patch).where(eq(shieldProfiles.userId, userId));
}

/** What the sign-in account says about itself: Google with a verified email, a phone number, a placeholder email. */
export async function accountFacts(tx: Tx, userId: string): Promise<{ email: string; emailVerified: boolean; phone: string | null; googleLinked: boolean; dob: string | null; role: string } | null> {
  const [u] = await tx
    .select({ email: user.email, emailVerified: user.emailVerified, phone: user.phoneNumber, role: user.role })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!u) return null;
  const g = await tx.select({ id: account.id }).from(account).where(and(eq(account.userId, userId), eq(account.providerId, 'google'))).limit(1);
  const [p] = await tx.select({ dob: profiles.dateOfBirth }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return { email: u.email, emailVerified: u.emailVerified, phone: u.phone, googleLinked: g.length > 0, dob: p?.dob ?? null, role: u.role };
}

export async function recordShieldConsent(tx: Tx, userId: string, kind: 'shield_selfie' | 'shield_id', version: string): Promise<void> {
  await tx.insert(consents).values({ userId, kind, documentVersion: version, granted: true });
}

// ---------------------------------------------------------------- OTP

export async function insertOtp(tx: Tx, v: { userId: string; channel: ShieldChannel; targetHash: string; codeHash: string; maxAttempts: number; expiresAt: Date; id: string }): Promise<void> {
  await tx.insert(shieldOtpChallenges).values(v);
}

export async function latestOtp(tx: Tx, userId: string, channel: ShieldChannel) {
  const [c] = await tx
    .select()
    .from(shieldOtpChallenges)
    .where(and(eq(shieldOtpChallenges.userId, userId), eq(shieldOtpChallenges.channel, channel)))
    .orderBy(desc(shieldOtpChallenges.createdAt))
    .limit(1);
  return c ?? null;
}

/** Counts one guess against a live code, atomically. Returns the new attempt count, or null when the code is spent, expired or out of tries. */
export async function countOtpAttempt(tx: Tx, id: string): Promise<number | null> {
  const r = await tx.execute<{ attempts: number }>(sql`
    update shield_otp_challenges set attempts = attempts + 1
    where id = ${id} and consumed_at is null and expires_at > now() and attempts < max_attempts
    returning attempts`);
  return r.rows[0]?.attempts ?? null;
}

/** Marks a code used. Returns false when another request already used it. */
export async function consumeOtp(tx: Tx, id: string): Promise<boolean> {
  const r = await tx.update(shieldOtpChallenges).set({ consumedAt: new Date() }).where(and(eq(shieldOtpChallenges.id, id), isNull(shieldOtpChallenges.consumedAt))).returning({ id: shieldOtpChallenges.id });
  return r.length === 1;
}

export async function voidOtps(tx: Tx, userId: string, channel: ShieldChannel): Promise<void> {
  await tx.update(shieldOtpChallenges).set({ consumedAt: new Date() }).where(and(eq(shieldOtpChallenges.userId, userId), eq(shieldOtpChallenges.channel, channel), isNull(shieldOtpChallenges.consumedAt)));
}

// ---------------------------------------------------------------- liveness

export async function insertLivenessChallenge(tx: Tx, userId: string, kind: string, expiresAt: Date): Promise<string> {
  const [r] = await tx.insert(shieldLivenessChallenges).values({ userId, kind, expiresAt }).returning({ id: shieldLivenessChallenges.id });
  return r!.id;
}

/** Single use: succeeds once, for the person it was issued to, before it expires. Returns the challenge kind. */
export async function consumeLivenessChallenge(tx: Tx, userId: string, id: string): Promise<string | null> {
  const r = await tx.execute<{ kind: string }>(sql`
    update shield_liveness_challenges set consumed_at = now()
    where id = ${id} and user_id = ${userId} and consumed_at is null and expires_at > now()
    returning kind`);
  return r.rows[0]?.kind ?? null;
}

// ---------------------------------------------------------------- attempts and signals

export async function recordAttempt(tx: Tx, userId: string, layer: string, outcome: string, method: string | null = null, confidence: number | null = null): Promise<void> {
  await tx.insert(shieldAttempts).values({ userId, layer, outcome, method, confidence });
}

export async function countAttempts(tx: Tx, userId: string, layer: string, outcomes: string[], since: Date): Promise<number> {
  const r = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from shield_attempts
    where user_id = ${userId} and layer = ${layer} and outcome in (${sql.join(outcomes.map((o) => sql`${o}`), sql`, `)}) and created_at >= ${since}`);
  return r.rows[0]?.n ?? 0;
}

export async function lastAttemptOutcome(tx: Tx, userId: string, layer: string): Promise<string | null> {
  const [a] = await tx.select({ o: shieldAttempts.outcome }).from(shieldAttempts).where(and(eq(shieldAttempts.userId, userId), eq(shieldAttempts.layer, layer))).orderBy(desc(shieldAttempts.id)).limit(1);
  return a?.o ?? null;
}

/** Other people whose profile row shares this IP (or device) hash and was created inside the window. */
export async function countSignupsFrom(tx: Tx, column: 'ip' | 'device', hash: string, since: Date, excludeUserId: string): Promise<number> {
  const col = column === 'ip' ? shieldProfiles.signupIpHash : shieldProfiles.deviceHash;
  const r = await tx.select({ id: shieldProfiles.userId }).from(shieldProfiles).where(and(eq(col, hash), gt(shieldProfiles.createdAt, since), ne(shieldProfiles.userId, excludeUserId)));
  return r.length;
}

/** Another account whose selfie fingerprint is within `maxDistance` bits of this one (reused photo). */
export async function findDuplicateSelfie(tx: Tx, signature: string, excludeUserId: string, maxDistance: number): Promise<number> {
  const r = await tx.execute<{ n: number }>(sql`
    select count(*)::int as n from shield_profiles
    where user_id <> ${excludeUserId} and selfie_signature is not null
      and bit_count(('x' || selfie_signature)::bit(64) # ('x' || ${signature})::bit(64)) <= ${maxDistance}`);
  return r.rows[0]?.n ?? 0;
}

/** Another account that already verified this phone or email hash. */
export async function findOtherAccountWithHash(tx: Tx, userId: string, phoneHash: string | null, emailHash: string | null): Promise<boolean> {
  const conds = [phoneHash ? eq(shieldProfiles.phoneHash, phoneHash) : undefined, emailHash ? eq(shieldProfiles.emailHash, emailHash) : undefined].filter((x) => x !== undefined);
  if (!conds.length) return false;
  const r = await tx.select({ id: shieldProfiles.userId }).from(shieldProfiles).where(and(ne(shieldProfiles.userId, userId), or(...conds))).limit(1);
  return r.length > 0;
}

export async function flaggedIdentifierHit(tx: Tx, phoneHash: string | null, emailHash: string | null): Promise<boolean> {
  const conds = [phoneHash ? eq(shieldFlaggedIdentifiers.phoneHash, phoneHash) : undefined, emailHash ? eq(shieldFlaggedIdentifiers.emailHash, emailHash) : undefined].filter((x) => x !== undefined);
  if (!conds.length) return false;
  const r = await tx.select({ id: shieldFlaggedIdentifiers.id }).from(shieldFlaggedIdentifiers).where(and(gt(shieldFlaggedIdentifiers.expiresAt, new Date()), or(...conds))).limit(1);
  return r.length > 0;
}

export async function insertFlaggedIdentifier(tx: Tx, v: { kind: 'REPORTED' | 'UNDER_18'; category: string | null; phoneHash: string | null; emailHash: string | null; expiresAt: Date }): Promise<void> {
  if (!v.phoneHash && !v.emailHash) return;
  await tx.insert(shieldFlaggedIdentifiers).values(v);
}

// ---------------------------------------------------------------- risk and review cases

export interface RiskReason {
  code: string;
  weight: number;
}

export async function insertRiskAssessment(tx: Tx, v: { userId: string; score: number; flagged: boolean; reasons: RiskReason[]; policyVersion: number }): Promise<void> {
  await tx.insert(shieldRiskAssessments).values(v);
}

export async function latestRisk(tx: Tx, userId: string) {
  const [r] = await tx.select().from(shieldRiskAssessments).where(eq(shieldRiskAssessments.userId, userId)).orderBy(desc(shieldRiskAssessments.createdAt)).limit(1);
  return r ?? null;
}

export async function openCase(tx: Tx, userId: string, source: string, reasons: string[]): Promise<string> {
  const [existing] = await tx
    .select({ id: shieldReviewCases.id })
    .from(shieldReviewCases)
    .where(and(eq(shieldReviewCases.userId, userId), eq(shieldReviewCases.source, source), eq(shieldReviewCases.status, 'OPEN')))
    .limit(1);
  if (existing) {
    await tx.update(shieldReviewCases).set({ reasons }).where(eq(shieldReviewCases.id, existing.id));
    return existing.id;
  }
  const [c] = await tx.insert(shieldReviewCases).values({ userId, source, reasons }).returning({ id: shieldReviewCases.id });
  return c!.id;
}

export async function hasOpenCase(tx: Tx, userId: string): Promise<boolean> {
  const r = await tx.select({ id: shieldReviewCases.id }).from(shieldReviewCases).where(and(eq(shieldReviewCases.userId, userId), inArray(shieldReviewCases.status, ['OPEN', 'MORE_VERIFICATION']))).limit(1);
  return r.length > 0;
}

export async function hasMoreVerificationCase(tx: Tx, userId: string): Promise<boolean> {
  const r = await tx.select({ id: shieldReviewCases.id }).from(shieldReviewCases).where(and(eq(shieldReviewCases.userId, userId), eq(shieldReviewCases.status, 'MORE_VERIFICATION'))).limit(1);
  return r.length > 0;
}

export async function hasApprovedCase(tx: Tx, userId: string): Promise<boolean> {
  const r = await tx.select({ id: shieldReviewCases.id }).from(shieldReviewCases).where(and(eq(shieldReviewCases.userId, userId), eq(shieldReviewCases.status, 'APPROVED'))).limit(1);
  return r.length > 0;
}

export async function hasRestrictedCase(tx: Tx, userId: string): Promise<boolean> {
  const r = await tx.select({ id: shieldReviewCases.id }).from(shieldReviewCases).where(and(eq(shieldReviewCases.userId, userId), eq(shieldReviewCases.status, 'RESTRICTED'))).limit(1);
  return r.length > 0;
}

/** Auto-clears a user's open cases from one source once the check that answers them has passed. */
export async function clearOpenCases(tx: Tx, userId: string, sources: string[]): Promise<number> {
  const r = await tx
    .update(shieldReviewCases)
    .set({ status: 'APPROVED', resolvedAt: new Date(), resolvedBy: null })
    .where(and(eq(shieldReviewCases.userId, userId), inArray(shieldReviewCases.source, sources), inArray(shieldReviewCases.status, ['OPEN', 'MORE_VERIFICATION'])))
    .returning({ id: shieldReviewCases.id });
  return r.length;
}

export async function getCase(tx: Tx, id: string) {
  const [c] = await tx.select().from(shieldReviewCases).where(eq(shieldReviewCases.id, id)).limit(1);
  return c ?? null;
}

export async function resolveCase(tx: Tx, id: string, status: Exclude<CaseStatus, 'OPEN'>, resolvedBy: string | null): Promise<boolean> {
  const r = await tx
    .update(shieldReviewCases)
    .set({ status, resolvedAt: status === 'MORE_VERIFICATION' ? null : new Date(), resolvedBy })
    .where(and(eq(shieldReviewCases.id, id), inArray(shieldReviewCases.status, ['OPEN', 'MORE_VERIFICATION'])))
    .returning({ id: shieldReviewCases.id });
  return r.length === 1;
}

export interface CaseListRow {
  id: string;
  userId: string;
  source: string;
  status: CaseStatus;
  reasons: unknown;
  openedAt: Date;
  level: ShieldLevel | null;
  openReports: number;
  hasOpenAppeal: boolean;
}

/** Cases for the moderation queue, open ones first. No names, no contact details: ids and reasons only. */
export async function listCases(tx: Tx, onlyOpen: boolean, limit = 100): Promise<CaseListRow[]> {
  const r = await tx.execute<{ id: string; user_id: string; source: string; status: CaseStatus; reasons: unknown; opened_at: Date; level: ShieldLevel | null; open_reports: number; open_appeal: boolean }>(sql`
    select c.id, c.user_id, c.source, c.status, c.reasons, c.opened_at, p.level,
      (select count(*)::int from shield_reports r where r.reported_id = c.user_id and r.status <> 'CLOSED') as open_reports,
      exists (select 1 from shield_appeals a where a.user_id = c.user_id and a.open) as open_appeal
    from shield_review_cases c left join shield_profiles p on p.user_id = c.user_id
    ${onlyOpen ? sql`where c.status in ('OPEN', 'MORE_VERIFICATION')` : sql``}
    order by (c.status in ('OPEN', 'MORE_VERIFICATION')) desc, c.opened_at desc limit ${limit}`);
  return r.rows.map((x) => ({ id: x.id, userId: x.user_id, source: x.source, status: x.status, reasons: x.reasons, openedAt: new Date(x.opened_at), level: x.level, openReports: x.open_reports, hasOpenAppeal: x.open_appeal }));
}

export async function auditFor(tx: Tx, targetUserId: string, limit = 50) {
  return tx.select().from(shieldAuditLog).where(eq(shieldAuditLog.targetUserId, targetUserId)).orderBy(desc(shieldAuditLog.id)).limit(limit);
}

export async function appendAudit(tx: Tx, v: { actorId: string | null; action: string; targetUserId?: string | null; caseId?: string | null; reason?: string | null; meta?: Record<string, unknown> | null }): Promise<void> {
  await tx.insert(shieldAuditLog).values({ actorId: v.actorId, action: v.action, targetUserId: v.targetUserId ?? null, caseId: v.caseId ?? null, reason: v.reason ?? null, meta: v.meta ?? null });
}

export async function riskHistory(tx: Tx, userId: string, limit = 5) {
  return tx.select().from(shieldRiskAssessments).where(eq(shieldRiskAssessments.userId, userId)).orderBy(desc(shieldRiskAssessments.createdAt)).limit(limit);
}

export async function attemptSummary(tx: Tx, userId: string) {
  return tx.select({ layer: shieldAttempts.layer, outcome: shieldAttempts.outcome, method: shieldAttempts.method, at: shieldAttempts.createdAt }).from(shieldAttempts).where(eq(shieldAttempts.userId, userId)).orderBy(desc(shieldAttempts.id)).limit(30);
}

// ---------------------------------------------------------------- reports and blocks

export async function insertReport(tx: Tx, v: { reporterId: string; reportedId: string; sessionId: string | null; category: ReportCategory; noteEnc: string | null; keyVersion: number | null }): Promise<string> {
  const [r] = await tx.insert(shieldReports).values(v).returning({ id: shieldReports.id });
  return r!.id;
}

export async function countOpenReportsAgainst(tx: Tx, userId: string): Promise<number> {
  const r = await tx.execute<{ n: number }>(sql`select count(*)::int as n from shield_reports where reported_id = ${userId} and status <> 'CLOSED'`);
  return r.rows[0]?.n ?? 0;
}

export async function countReportsAgainst(tx: Tx, userId: string): Promise<number> {
  const r = await tx.execute<{ n: number }>(sql`select count(*)::int as n from shield_reports where reported_id = ${userId}`);
  return r.rows[0]?.n ?? 0;
}

/** Reviewer view of the reports against one person: category, date and the note, never who reported. */
export async function reportsSummary(tx: Tx, userId: string) {
  return tx.select({ id: shieldReports.id, category: shieldReports.category, status: shieldReports.status, at: shieldReports.createdAt, noteEnc: shieldReports.noteEnc, keyVersion: shieldReports.keyVersion }).from(shieldReports).where(eq(shieldReports.reportedId, userId)).orderBy(desc(shieldReports.createdAt));
}

export async function setReportsStatus(tx: Tx, reportedId: string, status: 'REVIEWING' | 'CLOSED'): Promise<void> {
  await tx.update(shieldReports).set({ status, closedAt: status === 'CLOSED' ? new Date() : null }).where(and(eq(shieldReports.reportedId, reportedId), ne(shieldReports.status, 'CLOSED')));
}

export async function insertBlock(tx: Tx, blockerId: string, blockedId: string): Promise<void> {
  await tx.insert(shieldBlocks).values({ blockerId, blockedId }).onConflictDoNothing();
}

export async function isBlockedEitherWay(tx: Tx, a: string, b: string): Promise<boolean> {
  const r = await tx.select({ x: shieldBlocks.blockerId }).from(shieldBlocks).where(or(and(eq(shieldBlocks.blockerId, a), eq(shieldBlocks.blockedId, b)), and(eq(shieldBlocks.blockerId, b), eq(shieldBlocks.blockedId, a)))).limit(1);
  return r.length > 0;
}

export async function blockedByMe(tx: Tx, me: string, other: string): Promise<boolean> {
  const r = await tx.select({ x: shieldBlocks.blockerId }).from(shieldBlocks).where(and(eq(shieldBlocks.blockerId, me), eq(shieldBlocks.blockedId, other))).limit(1);
  return r.length > 0;
}

export async function otherParticipant(tx: Tx, sessionId: string, me: string): Promise<{ other: string | null; state: string } | null> {
  const [s] = await tx.select({ a: sessions.participantAId, b: sessions.participantBId, state: sessions.state }).from(sessions).where(eq(sessions.id, sessionId)).limit(1);
  if (!s || (s.a !== me && s.b !== me)) return null;
  return { other: s.a === me ? s.b : s.a, state: s.state };
}

/** Every session the two people share that is still open (for ending it when one blocks the other). */
export async function openSessionsBetween(tx: Tx, a: string, b: string): Promise<{ id: string }[]> {
  return tx
    .select({ id: sessions.id })
    .from(sessions)
    .where(
      and(
        or(and(eq(sessions.participantAId, a), eq(sessions.participantBId, b)), and(eq(sessions.participantAId, b), eq(sessions.participantBId, a))),
        sql`${sessions.state} not in ('RESULTS_READY', 'DECLINED', 'CANCELLED', 'EXPIRED')`,
      ),
    );
}

// ---------------------------------------------------------------- appeals

export async function insertAppeal(tx: Tx, userId: string, messageEnc: string, keyVersion: number): Promise<void> {
  await tx.insert(shieldAppeals).values({ userId, messageEnc, keyVersion });
}

export async function hasOpenAppeal(tx: Tx, userId: string): Promise<boolean> {
  const r = await tx.select({ id: shieldAppeals.id }).from(shieldAppeals).where(and(eq(shieldAppeals.userId, userId), eq(shieldAppeals.open, true))).limit(1);
  return r.length > 0;
}

export async function openAppealsFor(tx: Tx, userId: string) {
  return tx.select().from(shieldAppeals).where(and(eq(shieldAppeals.userId, userId), eq(shieldAppeals.open, true)));
}

export async function closeAppeals(tx: Tx, userId: string): Promise<void> {
  await tx.update(shieldAppeals).set({ open: false, resolvedAt: new Date() }).where(and(eq(shieldAppeals.userId, userId), eq(shieldAppeals.open, true)));
}

// ---------------------------------------------------------------- video intros (Layer 5)

export async function insertIntro(tx: Tx, v: { sessionId: string; requesterId: string; responderId: string }): Promise<string> {
  const [r] = await tx.insert(shieldVideoIntros).values(v).returning({ id: shieldVideoIntros.id });
  return r!.id;
}

export async function getIntro(tx: Tx, id: string) {
  const [r] = await tx.select().from(shieldVideoIntros).where(eq(shieldVideoIntros.id, id)).limit(1);
  return r ?? null;
}

export async function answerIntro(tx: Tx, id: string, responderId: string, status: 'ACCEPTED' | 'DECLINED', providerRef: string | null): Promise<boolean> {
  const r = await tx
    .update(shieldVideoIntros)
    .set({ status, respondedAt: new Date(), providerRef })
    .where(and(eq(shieldVideoIntros.id, id), eq(shieldVideoIntros.responderId, responderId), eq(shieldVideoIntros.status, 'REQUESTED')))
    .returning({ id: shieldVideoIntros.id });
  return r.length === 1;
}

export async function introsForSession(tx: Tx, sessionId: string) {
  return tx.select().from(shieldVideoIntros).where(eq(shieldVideoIntros.sessionId, sessionId)).orderBy(desc(shieldVideoIntros.createdAt));
}

/** How many video-introduction requests this person made that were declined (all connections). */
export async function declinedIntrosFor(tx: Tx, requesterId: string): Promise<number> {
  const r = await tx.execute<{ n: number }>(sql`select count(*)::int as n from shield_video_intros where requester_id = ${requesterId} and status = 'DECLINED'`);
  return r.rows[0]?.n ?? 0;
}

// ---------------------------------------------------------------- retention

/** Daily job: drops spent codes and challenges, and expired minimal records. Returns counts only. */
export async function purgeExpired(tx: Tx, v: { otpBefore: Date; livenessBefore: Date }): Promise<{ otp: number; liveness: number; flagged: number }> {
  const o = await tx.delete(shieldOtpChallenges).where(lt(shieldOtpChallenges.createdAt, v.otpBefore)).returning({ id: shieldOtpChallenges.id });
  const l = await tx.delete(shieldLivenessChallenges).where(lt(shieldLivenessChallenges.createdAt, v.livenessBefore)).returning({ id: shieldLivenessChallenges.id });
  const f = await tx.delete(shieldFlaggedIdentifiers).where(lt(shieldFlaggedIdentifiers.expiresAt, new Date())).returning({ id: shieldFlaggedIdentifiers.id });
  return { otp: o.length, liveness: l.length, flagged: f.length };
}

/**
 * Before an account is deleted: a reported person's minimal record stays (category, dates, keyed hashes) for the
 * retention period, and the free-text notes on reports against them are wiped. Returns whether anything was kept.
 */
export async function keepReportedRecord(tx: Tx, userId: string, expiresAt: Date): Promise<boolean> {
  const reports = await tx.select({ category: shieldReports.category }).from(shieldReports).where(and(eq(shieldReports.reportedId, userId), isNotNull(shieldReports.reportedId)));
  if (!reports.length) return false;
  const p = await getShieldProfile(tx, userId);
  await tx.update(shieldReports).set({ noteEnc: null, keyVersion: null }).where(eq(shieldReports.reportedId, userId));
  if (p?.phoneHash || p?.emailHash) {
    await insertFlaggedIdentifier(tx, { kind: 'REPORTED', category: [...new Set(reports.map((r) => r.category))].join(','), phoneHash: p.phoneHash, emailHash: p.emailHash, expiresAt });
    return true;
  }
  return false;
}

/** Cleared on reporter deletion too: the report stays but its free-text note goes with the person who wrote it. */
export async function wipeNotesBy(tx: Tx, reporterId: string): Promise<void> {
  await tx.update(shieldReports).set({ noteEnc: null, keyVersion: null }).where(eq(shieldReports.reporterId, reporterId));
}

/** True when every listed person has level PASSED (used inside the completion gate's transaction). */
export async function allPassed(tx: Tx, userIds: readonly string[]): Promise<boolean> {
  if (!userIds.length) return false;
  const r = await tx.select({ id: shieldProfiles.userId }).from(shieldProfiles).where(and(inArray(shieldProfiles.userId, [...userIds]), eq(shieldProfiles.level, 'PASSED')));
  return r.length === new Set(userIds).size;
}
