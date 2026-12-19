import 'server-only';
import { decryptField, encryptField } from '@/server/crypto';
import { withSystem } from '@/server/db/system';
import { consumeQuota } from '@/server/db/queries/rate-limit';
import { roleOf } from '@/server/db/mutations/ops';
import {
  answerIntro,
  appendAudit,
  attemptSummary,
  closeAppeals,
  declinedIntrosFor,
  getCase,
  getIntro,
  getShieldProfile,
  insertBlock,
  insertIntro,
  insertReport,
  introsForSession,
  isBlockedEitherWay,
  listCases,
  openAppealsFor,
  openCase,
  openSessionsBetween,
  otherParticipant,
  patchShieldProfile,
  purgeExpired,
  reportsSummary,
  resolveCase,
  riskHistory,
  setReportsStatus,
  auditFor,
  allPassed,
  type CaseListRow,
  type ReportCategory,
} from '@/server/db/mutations/shield';
import { lockSession, moveSession } from '@/server/db/mutations/sessions';
import { shieldPolicy } from '@/server/shield/policy';
import { videoProvider } from '@/server/shield/providers';
import { evaluate } from './shield';

// ErosShield Layers 5 and 6: verified interaction (feature-flagged, off by default), and report, block and review.
// A reported person can never see who reported them: nothing here returns a reporter to anyone but the database.

const HOUR = 3_600_000;
const DAY = 86_400_000;

// ---------------------------------------------------------------- Layer 6: report and block

export type ReportResult = { ok: true } | { ok: false; reason: 'invalid' | 'not-in-connection' | 'rate-limited' };

export const REPORT_CATEGORIES: readonly ReportCategory[] = ['IMPERSONATION', 'COERCION', 'HARASSMENT', 'SUSPICIOUS'];

/**
 * Files a report about the other person in a connection. The reporter needs to be in that connection, so reports can't
 * be aimed at strangers. The reported person is told nothing. Opens a review case and re-evaluates them (in the
 * tiered policy an open report makes an ID check required, which is a request, not a verdict).
 */
export async function reportUser(reporterId: string, sessionId: string, category: ReportCategory, note: string | null): Promise<ReportResult> {
  if (!REPORT_CATEGORIES.includes(category)) return { ok: false, reason: 'invalid' };
  const text = note?.trim() ?? '';
  if (text.length > 1000) return { ok: false, reason: 'invalid' };
  if (!(await consumeQuota('shield-report', reporterId, 5, DAY))) return { ok: false, reason: 'rate-limited' };
  return withSystem({ action: 'shield.report', actorId: reporterId, targetType: 'session', targetId: sessionId }, async (tx): Promise<ReportResult> => {
    const o = await otherParticipant(tx, sessionId, reporterId);
    if (!o?.other) return { ok: false, reason: 'not-in-connection' };
    const e = text ? encryptField(text) : null;
    await insertReport(tx, { reporterId, reportedId: o.other, sessionId, category, noteEnc: e?.enc ?? null, keyVersion: e?.keyVersion ?? null });
    await openCase(tx, o.other, 'REPORT', [category]);
    await evaluate(tx, o.other);
    return { ok: true };
  });
}

export type BlockResult = { ok: true } | { ok: false; reason: 'not-in-connection' };

/** Blocks the other person in a connection and ends any open connection between the two. They are not told. */
export async function blockUser(blockerId: string, sessionId: string): Promise<BlockResult> {
  return withSystem({ action: 'shield.block', actorId: blockerId, targetType: 'session', targetId: sessionId }, async (tx): Promise<BlockResult> => {
    const o = await otherParticipant(tx, sessionId, blockerId);
    if (!o?.other) return { ok: false, reason: 'not-in-connection' };
    await insertBlock(tx, blockerId, o.other);
    for (const s of await openSessionsBetween(tx, blockerId, o.other)) {
      const locked = await lockSession(tx, s.id);
      if (locked) await moveSession(tx, s.id, ['INVITE_CREATED', 'WAITING_FOR_JOIN', 'JOINED', 'WAITING_FOR_ASSESSMENT'], 'CANCELLED', { endedAt: new Date() });
    }
    return { ok: true };
  });
}

/** Used by the invite and request paths: a block in either direction makes the connection unavailable. */
export { isBlockedEitherWay };

// ---------------------------------------------------------------- the moderation queue (admin and reviewer roles only)

async function requireReviewer(tx: Parameters<typeof roleOf>[0], actorId: string): Promise<boolean> {
  const role = await roleOf(tx, actorId);
  return role === 'admin' || role === 'reviewer';
}

export interface QueueView {
  rows: (CaseListRow & { reasonCodes: string[] })[];
}

export async function moderationQueue(actorId: string, onlyOpen = true): Promise<QueueView | null> {
  return withSystem({ action: 'shield.queue_read', actorId, targetType: 'queue' }, async (tx) => {
    if (!(await requireReviewer(tx, actorId))) return null;
    await appendAudit(tx, { actorId, action: 'queue_viewed', reason: onlyOpen ? 'open cases' : 'all cases' });
    const rows = await listCases(tx, onlyOpen);
    return { rows: rows.map((r) => ({ ...r, reasonCodes: Array.isArray(r.reasons) ? (r.reasons as unknown[]).filter((x): x is string => typeof x === 'string') : [] })) };
  });
}

export interface CaseView {
  id: string;
  userId: string;
  source: string;
  status: string;
  openedAt: Date;
  level: string | null;
  reasons: string[];
  /** Every risk assessment with its rule codes and weights: why this person was flagged. */
  risk: { at: Date; score: number; flagged: boolean; reasons: { code: string; weight: number }[] }[];
  layers: { phone: boolean; email: boolean; live: boolean; idOutcome: string | null };
  attempts: { layer: string; outcome: string; method: string | null; at: Date }[];
  /** Category, date and the reporter's note. Never who reported. */
  reports: { category: string; status: string; at: Date; note: string | null }[];
  appeals: { message: string; at: Date }[];
  audit: { id: number; at: Date; action: string; reason: string | null; actorIsMe: boolean }[];
}

export async function caseDetail(actorId: string, caseId: string): Promise<CaseView | null> {
  return withSystem({ action: 'shield.case_read', actorId, targetType: 'case', targetId: caseId }, async (tx) => {
    if (!(await requireReviewer(tx, actorId))) return null;
    const c = await getCase(tx, caseId);
    if (!c) return null;
    await appendAudit(tx, { actorId, action: 'case_viewed', targetUserId: c.userId, caseId, reason: 'review' });
    const p = await getShieldProfile(tx, c.userId);
    const reports = await reportsSummary(tx, c.userId);
    const appeals = await openAppealsFor(tx, c.userId);
    return {
      id: c.id,
      userId: c.userId,
      source: c.source,
      status: c.status,
      openedAt: c.openedAt,
      level: p?.level ?? null,
      reasons: Array.isArray(c.reasons) ? (c.reasons as string[]) : [],
      risk: (await riskHistory(tx, c.userId)).map((r) => ({ at: r.createdAt, score: r.score, flagged: r.flagged, reasons: r.reasons as { code: string; weight: number }[] })),
      layers: { phone: Boolean(p?.phoneVerifiedAt), email: Boolean(p?.emailVerifiedAt), live: Boolean(p?.livenessPassedAt), idOutcome: p?.idOutcome ?? null },
      attempts: await attemptSummary(tx, c.userId),
      reports: reports.map((r) => ({ category: r.category, status: r.status, at: r.at, note: r.noteEnc && r.keyVersion ? decryptField(r.noteEnc, r.keyVersion) : null })),
      appeals: appeals.map((a) => ({ message: decryptField(a.messageEnc, a.keyVersion), at: a.createdAt })),
      audit: (await auditFor(tx, c.userId)).map((a) => ({ id: a.id, at: a.createdAt, action: a.action, reason: a.reason, actorIsMe: a.actorId === actorId })),
    };
  });
}

export type ReviewAction = 'approve' | 'request_verification' | 'restrict';
export type ReviewResult = { ok: true } | { ok: false; reason: 'forbidden' | 'invalid' | 'not-found' | 'own-case' | 'closed' };

/** Approve, ask for more verification, or restrict. A written reason is required, and every action goes in the append-only audit log. */
export async function actOnCase(actorId: string, caseId: string, action: ReviewAction, reason: string): Promise<ReviewResult> {
  const why = reason.trim();
  if (why.length < 10 || why.length > 500 || !['approve', 'request_verification', 'restrict'].includes(action)) return { ok: false, reason: 'invalid' };
  return withSystem({ action: `shield.review_${action}`, actorId, targetType: 'case', targetId: caseId }, async (tx): Promise<ReviewResult> => {
    if (!(await requireReviewer(tx, actorId))) return { ok: false, reason: 'forbidden' };
    const c = await getCase(tx, caseId);
    if (!c) return { ok: false, reason: 'not-found' };
    if (c.userId === actorId) return { ok: false, reason: 'own-case' };
    const status = action === 'approve' ? 'APPROVED' : action === 'restrict' ? 'RESTRICTED' : 'MORE_VERIFICATION';
    if (!(await resolveCase(tx, caseId, status, actorId))) return { ok: false, reason: 'closed' };
    if (action === 'approve') {
      // Stands in for the live-selfie layer when that was the sticking point; phone and email are still needed.
      await patchShieldProfile(tx, c.userId, { reviewerApprovedAt: new Date() });
      await closeAppeals(tx, c.userId);
      if (c.source === 'REPORT') await setReportsStatus(tx, c.userId, 'CLOSED');
    } else {
      await setReportsStatus(tx, c.userId, 'REVIEWING');
    }
    if (action === 'restrict') await closeAppeals(tx, c.userId);
    await appendAudit(tx, { actorId, action: `review_${action}`, targetUserId: c.userId, caseId, reason: why, meta: { source: c.source } });
    await evaluate(tx, c.userId);
    return { ok: true };
  });
}

// ---------------------------------------------------------------- Layer 5: verified interaction (feature flag, off by default)

export type IntroResult = { ok: true; introId: string } | { ok: false; reason: 'disabled' | 'not-verified' | 'not-in-connection' | 'pending' };

/**
 * Offers the other person a privacy-protected video introduction before an offline date. The call itself goes through
 * the VideoIntroProvider stub, so no call starts today. Declining is a normal answer and is never held against anyone.
 */
export async function requestIntro(userId: string, sessionId: string): Promise<IntroResult> {
  if (!shieldPolicy().features.videoIntro) return { ok: false, reason: 'disabled' };
  if (!(await consumeQuota('shield-intro', userId, 10, HOUR))) return { ok: false, reason: 'pending' };
  return withSystem({ action: 'shield.intro_request', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx): Promise<IntroResult> => {
    const o = await otherParticipant(tx, sessionId, userId);
    if (!o?.other) return { ok: false, reason: 'not-in-connection' };
    if (!(await allPassed(tx, [userId, o.other]))) return { ok: false, reason: 'not-verified' };
    if ((await introsForSession(tx, sessionId)).some((i) => i.status === 'REQUESTED')) return { ok: false, reason: 'pending' };
    return { ok: true, introId: await insertIntro(tx, { sessionId, requesterId: userId, responderId: o.other }) };
  });
}

export type IntroAnswer = { ok: true; accepted: boolean } | { ok: false; reason: 'disabled' | 'closed' };

export async function answerIntroRequest(userId: string, introId: string, accept: boolean): Promise<IntroAnswer> {
  if (!shieldPolicy().features.videoIntro) return { ok: false, reason: 'disabled' };
  return withSystem({ action: 'shield.intro_answer', actorId: userId, targetType: 'intro', targetId: introId }, async (tx): Promise<IntroAnswer> => {
    const i = await getIntro(tx, introId);
    if (!i || i.responderId !== userId) return { ok: false, reason: 'closed' };
    const room = accept ? await videoProvider().createRoom(introId) : null;
    if (!(await answerIntro(tx, introId, userId, accept ? 'ACCEPTED' : 'DECLINED', room?.ref ?? null))) return { ok: false, reason: 'closed' };
    return { ok: true, accepted: accept };
  });
}

export interface IntroView {
  enabled: boolean;
  /** The latest request for this connection, from my point of view. */
  latest: { id: string; status: 'REQUESTED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'COMPLETED'; mine: boolean } | null;
  /** True once enough of my requests were declined: a gentle safety reminder for me. Says nothing about anyone's honesty. */
  showSafetyReminder: boolean;
}

export async function introView(userId: string, sessionId: string): Promise<IntroView> {
  const policy = shieldPolicy();
  if (!policy.features.videoIntro) return { enabled: false, latest: null, showSafetyReminder: false };
  return withSystem({ action: 'shield.intro_view', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx) => {
    const o = await otherParticipant(tx, sessionId, userId);
    if (!o) return { enabled: true, latest: null, showSafetyReminder: false };
    const [l] = await introsForSession(tx, sessionId);
    return {
      enabled: true,
      latest: l ? { id: l.id, status: l.status, mine: l.requesterId === userId } : null,
      showSafetyReminder: (await declinedIntrosFor(tx, userId)) >= policy.features.refusalReminderThreshold,
    };
  });
}

// ---------------------------------------------------------------- retention

/** Daily job: drops spent codes and liveness challenges, and minimal records past the retention period. Counts only. */
export async function purgeShieldData(now: Date): Promise<{ otp: number; liveness: number; flagged: number }> {
  const policy = shieldPolicy();
  return withSystem({ action: 'cron.shield_retention', targetType: 'job' }, (tx) =>
    purgeExpired(tx, { otpBefore: new Date(now.getTime() - policy.retention.otpChallengeHours * HOUR), livenessBefore: new Date(now.getTime() - policy.retention.livenessChallengeHours * HOUR) }),
  );
}
