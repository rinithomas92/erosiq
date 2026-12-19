import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { DISTANCE_ITEMS, DISTANCE_TRIGGER, EVENTS, INVITE_EXPIRY_DAYS, SESSION_ITEMS } from '@erosiq/content';
import { ITEMS_BY_ID } from '@erosiq/content/item-bank';
import { analyseV5, freeResult, type Norms, type ScoringConfig } from '@erosiq/engine';
import { LIVE_NORMS, SCORING_VERSIONS } from '@erosiq/content/scoring';
import { decryptField, encryptField } from '@/server/crypto';
import { withSystem } from '@/server/db/system';
import type { Tx } from '@/server/db/client';
import {
  alreadyReminded,
  sessionsJoinedBefore,
  wantsReminders,
  cancelPendingInvitations,
  claimInvitation,
  confirmationsOf,
  insertConfirmation,
  declineInvitationRow,
  versionNoOf,
  countRecentAudit,
  currentSubmittedVersion,
  getSession,
  insertConstraintFlags,
  insertEvent,
  insertInvitation,
  insertResult,
  insertSession,
  insertSnapshot,
  invitationByHash,
  latestInvitation,
  lockSession,
  moveSession,
  openSessionsOf,
  profileCard,
  profileIntention,
  questionsAskedBy,
  sessionAnswersBy,
  snapshotsOf,
  userIdByErosId,
  versionContents,
  type CustomQuestionRow,
  type SessionAnswerRow,
} from '@/server/db/mutations/sessions';
import { writeOwnSessionAnswers, type SessionAnswerWrite } from '@/server/db/queries/sessions';
import { freezeQuestion, ITEM_BANK, median, toParticipantSnapshot, type FrozenBoundary } from './engine-input';
import { mapPayloadFromResult } from './map';
import { notify } from './notify';
import { sendStatusEmail } from '@/server/notify/email';
import { liveScoring } from './scoring';
import { bothPassedInSession } from './shield-gate';
import { allPassed, isBlockedEitherWay } from '@/server/db/mutations/shield';

// Sessions, invites and the mutual-completion gate (technical architecture - mvp.md: "Session, report
// and payment lifecycle", "The mutual-completion gate", "Invite context survives login"). Only this
// module changes session state, always through guarded updates inside withSystem.

const HOUR = 3_600_000;
export const INVITE_LIMIT_PER_HOUR = 10;
export const ID_LOOKUP_LIMIT_PER_HOUR = 20;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const inviteUrl = (token: string) => `${appUrl()}/i/${token}`;

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return (err.code ?? err.cause?.code) === '23505';
}

// ------------------------------------------------------------------ invites

export type CreateInviteOutcome = { ok: true; sessionId: string; url: string } | { ok: false; reason: 'rate-limited' };

/** createInvite: a new session plus a single-use, 14-day link. The token is shown to the inviter only. */
export async function createInvite(userId: string, label: string | null, inviteeEmail: string | null = null): Promise<CreateInviteOutcome> {
  const out = await withSystem({ action: 'session.invite_created', actorId: userId, targetType: 'session' }, async (tx) => {
    if ((await countRecentAudit(tx, userId, 'session.invite_created', HOUR)) > INVITE_LIMIT_PER_HOUR) return { ok: false as const, reason: 'rate-limited' as const };
    const sessionId = await insertSession(tx, userId, null);
    const token = randomBytes(24).toString('base64url');
    const t = encryptField(token);
    const l = label ? encryptField(label) : null;
    const e = inviteeEmail ? encryptField(inviteeEmail) : null;
    await insertInvitation(tx, {
      sessionId,
      createdBy: userId,
      tokenHash: hashToken(token),
      tokenEnc: t.enc,
      labelEnc: l?.enc ?? null,
      emailEnc: e?.enc ?? null,
      keyVersion: t.keyVersion,
      expiresAt: new Date(Date.now() + INVITE_EXPIRY_DAYS * 24 * HOUR),
    });
    await moveSession(tx, sessionId, 'INVITE_CREATED', 'WAITING_FOR_JOIN');
    return { ok: true as const, sessionId, url: inviteUrl(token), inviterName: (await profileCard(tx, userId))?.firstName ?? 'Someone' };
  });
  if (!out.ok) return out;
  // "Invitation received" email (architecture: Notifications): only when the inviter gave an address; the
  // inviter's first name and the link, nothing else. The address is kept encrypted, only on the invitation.
  if (inviteeEmail) {
    await sendStatusEmail(
      inviteeEmail,
      'invitation',
      `${out.inviterName} invited you to ErosIQ`,
      `${out.inviterName} invited you to compare compatibility on ErosIQ, privately. Your answers are never shown to them.`,
      out.url,
    ).catch((err) => console.error('invite email failed', { name: (err as Error).name }));
  }
  return { ok: true, sessionId: out.sessionId, url: out.url };
}

/** The invite link again, for its creator only, while it can still be used. */
export async function inviteLinkFor(userId: string, sessionId: string): Promise<{ url: string; expiresAt: Date; label: string | null } | null> {
  return withSystem({ action: 'session.invite_link_read', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx) => {
    const inv = await latestInvitation(tx, sessionId);
    if (!inv || inv.createdBy !== userId || !inv.tokenEnc || !inv.keyVersion) return null;
    const label = inv.inviteeLabelEnc ? decryptField(inv.inviteeLabelEnc, inv.keyVersion) : null;
    if (inv.status !== 'PENDING' || inv.expiresAt < new Date()) return { url: '', expiresAt: inv.expiresAt, label };
    return { url: inviteUrl(decryptField(inv.tokenEnc, inv.keyVersion)), expiresAt: inv.expiresAt, label };
  });
}

export type InvitePreview = { ok: true; inviterName: string; inviterAvatar: string; mine: boolean } | { ok: false };

/** 05 · Invitation landing, readable before sign-up. Every ended or unknown link looks the same (06). */
export async function previewInvite(token: string, viewerId: string | null): Promise<InvitePreview> {
  return withSystem({ action: 'session.invite_viewed', actorId: viewerId, targetType: 'invitation' }, async (tx) => {
    const inv = await invitationByHash(tx, hashToken(token));
    if (!inv || inv.status !== 'PENDING' || inv.expiresAt < new Date()) return { ok: false };
    const s = await getSession(tx, inv.sessionId);
    if (!s || s.state !== 'WAITING_FOR_JOIN') return { ok: false };
    const card = await profileCard(tx, inv.createdBy);
    if (!card) return { ok: false };
    return { ok: true, inviterName: card.firstName, inviterAvatar: card.avatarKey, mine: viewerId === inv.createdBy };
  });
}

export type AcceptOutcome = { ok: true; sessionId: string } | { ok: false; reason: 'unavailable' | 'own-invite' | 'already-connected' };

/** acceptInvite: binds the single-use link to this account (PRD §8.3) and joins the session. */
export async function acceptInvite(userId: string, token: string): Promise<AcceptOutcome> {
  try {
    const out = await withSystem({ action: 'session.invite_accepted', actorId: userId, targetType: 'invitation' }, async (tx): Promise<AcceptOutcome | { ok: true; sessionId: string; inviterId: string }> => {
      const inv = await invitationByHash(tx, hashToken(token), true);
      if (!inv || inv.status !== 'PENDING' || inv.expiresAt < new Date()) return { ok: false, reason: 'unavailable' };
      if (inv.createdBy === userId) return { ok: false, reason: 'own-invite' };
      if (await isBlockedEitherWay(tx, inv.createdBy, userId)) return { ok: false, reason: 'unavailable' };
      const s = await lockSession(tx, inv.sessionId);
      if (!s || s.state !== 'WAITING_FOR_JOIN') return { ok: false, reason: 'unavailable' };
      if (!(await claimInvitation(tx, inv.id, userId))) return { ok: false, reason: 'unavailable' };
      if (!(await moveSession(tx, s.id, 'WAITING_FOR_JOIN', 'JOINED', { participantBId: userId, joinedAt: new Date() }))) return { ok: false, reason: 'unavailable' };
      await moveSession(tx, s.id, 'JOINED', 'WAITING_FOR_ASSESSMENT');
      return { ok: true, sessionId: s.id, inviterId: inv.createdBy };
    });
    if (out.ok && 'inviterId' in out) {
      await notify(out.inviterId, 'partner_joined', { sessionId: out.sessionId, otherId: userId });
      await runCompletionGate(out.sessionId);
      return { ok: true, sessionId: out.sessionId };
    }
    return out;
  } catch (e) {
    // sessions_one_active_per_pair: these two people already have an active connection.
    if (isUniqueViolation(e)) return { ok: false, reason: 'already-connected' };
    throw e;
  }
}

/** declineInvite: works without an account; the inviter sees only that it was declined. */
export async function declineInvite(token: string, viewerId: string | null): Promise<boolean> {
  return withSystem({ action: 'session.invite_declined', actorId: viewerId, targetType: 'invitation' }, async (tx) => {
    const inv = await invitationByHash(tx, hashToken(token), true);
    if (!inv || inv.status !== 'PENDING' || inv.createdBy === viewerId) return false;
    if (!(await declineInvitationRow(tx, inv.id))) return false;
    return moveSession(tx, inv.sessionId, 'WAITING_FOR_JOIN', 'DECLINED', { endedAt: new Date() });
  });
}

// ------------------------------------------------------------------ ErosIQ ID requests

/**
 * createSession(partnerErosId): a request to someone already on ErosIQ. The answer has the same shape
 * whether or not the ID exists (architecture: "ErosIQ ID"); the other person accepts from their Home.
 */
export async function requestById(userId: string, erosId: string): Promise<{ ok: true } | { ok: false; reason: 'rate-limited' }> {
  let created: { sessionId: string; other: string } | null = null;
  const out = await withSystem({ action: 'session.id_lookup', actorId: userId, targetType: 'profile' }, async (tx): Promise<{ ok: true } | { ok: false; reason: 'rate-limited' }> => {
    if ((await countRecentAudit(tx, userId, 'session.id_lookup', HOUR)) > ID_LOOKUP_LIMIT_PER_HOUR) return { ok: false, reason: 'rate-limited' };
    const other = await userIdByErosId(tx, erosId);
    // A block in either direction gives the same answer as an unknown ID: nothing is revealed (ErosShield, Layer 6).
    if (other && other !== userId && !(await isBlockedEitherWay(tx, userId, other))) {
      try {
        await tx.transaction(async (sp) => {
          const id = await insertSession(sp, userId, other);
          await moveSession(sp, id, 'INVITE_CREATED', 'WAITING_FOR_JOIN');
          created = { sessionId: id, other };
        });
      } catch (e) {
        if (!isUniqueViolation(e)) throw e; // an active connection already exists: same answer
      }
    }
    return { ok: true };
  });
  const c = created as { sessionId: string; other: string } | null;
  if (c) await notify(c.other, 'request_received', { sessionId: c.sessionId, otherId: userId });
  return out;
}

/** The person asked by ID accepts or declines from Home. */
export async function answerRequest(userId: string, sessionId: string, accept: boolean): Promise<boolean> {
  const ok = await withSystem({ action: accept ? 'session.request_accepted' : 'session.request_declined', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx) => {
    const s = await lockSession(tx, sessionId);
    if (!s || s.participantBId !== userId || s.state !== 'WAITING_FOR_JOIN') return false;
    if (!accept) return moveSession(tx, s.id, 'WAITING_FOR_JOIN', 'DECLINED', { endedAt: new Date() });
    await moveSession(tx, s.id, 'WAITING_FOR_JOIN', 'JOINED', { joinedAt: new Date() });
    return moveSession(tx, s.id, 'JOINED', 'WAITING_FOR_ASSESSMENT');
  });
  if (ok && accept) {
    const s = await withSystem({ action: 'session.read', targetType: 'session', targetId: sessionId }, (tx) => getSession(tx, sessionId));
    if (s) await notify(s.participantAId, 'partner_joined', { sessionId, otherId: userId });
    await runCompletionGate(sessionId);
  }
  return ok;
}

/** Either person may end a connection before results exist. */
export async function cancelSession(userId: string, sessionId: string): Promise<boolean> {
  return withSystem({ action: 'session.cancelled', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx) => {
    const s = await lockSession(tx, sessionId);
    if (!s || (s.participantAId !== userId && s.participantBId !== userId)) return false;
    const ok = await moveSession(tx, s.id, ['INVITE_CREATED', 'WAITING_FOR_JOIN', 'JOINED', 'WAITING_FOR_ASSESSMENT'], 'CANCELLED', { endedAt: new Date() });
    if (ok) await cancelPendingInvitations(tx, s.id);
    // No bill can exist before results (payment needs RESULTS_READY, which cancelling never reaches).
    return ok;
  });
}

// ------------------------------------------------------------------ the questions each person answers per connection

export interface QuestionToAnswer {
  ref: string;
  kind: 'section_17' | 'session_question' | 'custom_question';
  text: string;
  format: string;
  options: { code: string; label: string }[];
  scale?: { low: string; high: string };
  required: boolean;
}

function itemQuestion(id: string, kind: 'section_17' | 'session_question'): QuestionToAnswer {
  const it = ITEMS_BY_ID.get(id as never)!;
  return { ref: id, kind, text: it.text, format: it.format, options: it.options.map((o) => ({ code: o.code, label: o.label ?? o.code })), required: !it.skippable };
}

function customQuestion(q: CustomQuestionRow): QuestionToAnswer {
  const w = JSON.parse(decryptField(q.textEnc, q.keyVersion)) as { text: string; choices?: string[]; low?: string; high?: string };
  const base = { ref: q.id, kind: 'custom_question' as const, text: w.text, format: q.format, required: q.format !== 'free_text' };
  if (q.format === 'yes_no') return { ...base, options: [{ code: 'yes', label: 'Yes' }, { code: 'no', label: 'No' }, { code: 'UNSURE', label: 'I’m not sure' }] };
  if (q.format === 'single_choice') return { ...base, options: ((q.options as string[]) ?? []).map((c, i) => ({ code: c, label: w.choices?.[i] ?? c })) };
  if (q.format === 'scale') return { ...base, options: [1, 2, 3, 4, 5].map((n) => ({ code: String(n), label: String(n) })), scale: { low: w.low ?? '', high: w.high ?? '' } };
  return { ...base, options: [] };
}

function shownSessionItems(own: SessionAnswerRow[]): string[] {
  const sameCity = own.find((a) => a.kind === 'section_17' && a.questionRef === DISTANCE_TRIGGER.item)?.value;
  const distance = typeof sameCity === 'string' && (DISTANCE_TRIGGER.in as readonly string[]).includes(sameCity);
  return SESSION_ITEMS.filter((id) => distance || !(DISTANCE_ITEMS as readonly string[]).includes(id));
}

/** Everything `userId` is asked for this connection: section 17 (private), and the other person's questions. */
export async function questionsFor(
  userId: string,
  sessionId: string,
): Promise<{ questions: QuestionToAnswer[]; partnerId: string; state: string } | null> {
  return withSystem({ action: 'session.questions_read', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx) => {
    const s = await getSession(tx, sessionId);
    if (!s || !s.participantBId || (s.participantAId !== userId && s.participantBId !== userId)) return null;
    const partnerId = s.participantAId === userId ? s.participantBId : s.participantAId;
    const own = await sessionAnswersBy(tx, sessionId, userId);
    const items = shownSessionItems(own).map((id) => itemQuestion(id, id.startsWith('17.') ? 'section_17' : 'session_question'));
    const custom = (await questionsAskedBy(tx, partnerId, sessionId)).map(customQuestion);
    return { questions: [...items, ...custom], partnerId, state: s.state };
  });
}

export interface SessionAnswerInput {
  ref: string;
  kind: QuestionToAnswer['kind'];
  value: string | null;
  text?: string | null | undefined;
}

export type SaveSessionAnswersOutcome = { ok: true; results: boolean } | { ok: false; reason: 'closed' | 'invalid' };

/**
 * saveSessionAnswers: section 17 (private to the answerer), 10.4/10.5, and answers to the other person's
 * questions. Each answer is checked against the question it answers; then the completion gate runs.
 */
export async function saveSessionAnswers(userId: string, sessionId: string, inputs: readonly SessionAnswerInput[]): Promise<SaveSessionAnswersOutcome> {
  const qs = await questionsFor(userId, sessionId);
  if (!qs || qs.state !== 'WAITING_FOR_ASSESSMENT') return { ok: false, reason: 'closed' };
  // ErosShield: both people must be Passed before either can answer for this connection.
  if (!(await bothPassedInSession(userId, sessionId))) return { ok: false, reason: 'closed' };
  // Once confirmed, this person's part for the connection is frozen.
  if ((await progressOf(userId, sessionId))?.me.confirmed) return { ok: false, reason: 'closed' };
  const rows: SessionAnswerWrite[] = [];
  for (const a of inputs) {
    const q = qs.questions.find((x) => x.ref === a.ref && x.kind === a.kind);
    if (!q) return { ok: false, reason: 'invalid' };
    if (q.format === 'free_text') {
      const t = (a.text ?? '').trim();
      if (!t) continue;
      if (t.length > 1000) return { ok: false, reason: 'invalid' };
      const e = encryptField(t);
      rows.push({ kind: q.kind, questionRef: q.ref, value: null, code: null, valueEnc: e.enc, keyVersion: e.keyVersion });
      continue;
    }
    if (a.value === null) continue;
    if (!q.options.some((o) => o.code === a.value)) return { ok: false, reason: 'invalid' };
    if (q.kind === 'custom_question' && q.format === 'scale') {
      rows.push({ kind: q.kind, questionRef: q.ref, value: (Number(a.value) - 1) / 4, code: null, valueEnc: null, keyVersion: null });
    } else {
      rows.push({ kind: q.kind, questionRef: q.ref, value: a.value, code: a.value === 'UNSURE' ? 'UNSURE' : null, valueEnc: null, keyVersion: null });
    }
  }
  await writeOwnSessionAnswers(userId, sessionId, rows);
  return { ok: true, results: (await runCompletionGate(sessionId)) === 'results' };
}

function missingAnswers(questions: QuestionToAnswer[], own: SessionAnswerRow[]): QuestionToAnswer[] {
  const have = new Set(own.map((a) => `${a.kind}:${a.questionRef}`));
  return questions.filter((q) => q.required && !have.has(`${q.kind}:${q.ref}`));
}

// ------------------------------------------------------------------ the mutual-completion gate

type GateOutcome = 'not-ready' | 'already' | 'results' | 'failed';

/**
 * Runs inside the same request as any write that could complete a session (architecture: "The
 * mutual-completion gate"). Step 1–4 lock the row, check both people are done and freeze two snapshots;
 * step 5 runs the engine in a second transaction. Two people finishing together produce one result: the
 * row lock serialises them and results.session_id is unique.
 */
export async function runCompletionGate(sessionId: string): Promise<GateOutcome> {
  const frozen = await withSystem({ action: 'session.gate', targetType: 'session', targetId: sessionId }, async (tx): Promise<'not-ready' | 'already' | 'frozen'> => {
    const s = await lockSession(tx, sessionId);
    if (!s || !s.participantBId) return 'not-ready';
    if (s.state !== 'WAITING_FOR_ASSESSMENT') return s.state === 'READY_FOR_ANALYSIS' || s.state === 'FAILED' ? 'frozen' : 'already';
    const people = [s.participantAId, s.participantBId];
    if (!(await allPassed(tx, people))) return 'not-ready';
    // Both people must have confirmed their summary; each snapshot is frozen from the version they confirmed.
    const confirmed = await confirmationsOf(tx, sessionId);
    const versions = people.map((p) => {
      const c = confirmed.find((x) => x.userId === p);
      return c ? { id: c.assessmentVersionId } : null;
    });
    if (versions.some((v) => !v)) return 'not-ready';
    for (const p of people) {
      const own = await sessionAnswersBy(tx, sessionId, p);
      const other = p === s.participantAId ? s.participantBId! : s.participantAId;
      const items = shownSessionItems(own).map((id) => itemQuestion(id, id.startsWith('17.') ? 'section_17' : 'session_question'));
      const asked = (await questionsAskedBy(tx, other, sessionId)).map((q) => ({ ref: q.id, kind: 'custom_question' as const, required: q.format !== 'free_text' }));
      if (missingAnswers([...items, ...(asked as QuestionToAnswer[])], own).length) return 'not-ready';
    }
    for (const [i, p] of people.entries()) {
      const v = versions[i]!;
      const c = await versionContents(tx, v.id);
      const bounds: FrozenBoundary[] = c.boundaries.map((b) => ({ rowKey: b.rowKey, severity: b.severity, confirmation: b.confirmation }));
      await insertSnapshot(tx, {
        sessionId,
        participantId: p,
        assessmentVersionId: v.id,
        priorities: c.priorities,
        boundaries: bounds,
        customQuestions: (await questionsAskedBy(tx, p, sessionId)).map(freezeQuestion),
        intention: await profileIntention(tx, p),
        medianResponseMs: median(c.responses.map((r) => r.responseMs).filter((x): x is number => typeof x === 'number')),
      });
    }
    await moveSession(tx, sessionId, 'WAITING_FOR_ASSESSMENT', 'READY_FOR_ANALYSIS', { readyAt: new Date() });
    return 'frozen';
  });
  if (frozen !== 'frozen') return frozen;
  return analyseSession(sessionId);
}

const ENGINE_BUILD = () => process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.ENGINE_BUILD ?? 'local';

/** Step 5: READY_FOR_ANALYSIS (or FAILED, on retry) → ANALYZING → RESULTS_READY. Reruns give identical output. */
export async function analyseSession(sessionId: string): Promise<GateOutcome> {
  try {
    let people: [string, string] | null = null;
    const out = await withSystem({ action: 'session.analyse', targetType: 'session', targetId: sessionId }, async (tx): Promise<GateOutcome> => {
      const s = await lockSession(tx, sessionId);
      if (!s || !s.participantBId) return 'not-ready';
      if (!(await moveSession(tx, sessionId, ['READY_FOR_ANALYSIS', 'FAILED'], 'ANALYZING'))) return 'already';
      await writeResult(tx, sessionId, s.participantAId, s.participantBId);
      people = [s.participantAId, s.participantBId];
      return 'results';
    });
    const p = people as [string, string] | null;
    if (p) {
      await notify(p[0], 'map_ready', { sessionId, otherId: p[1] });
      await notify(p[1], 'map_ready', { sessionId, otherId: p[0] });
    }
    return out;
  } catch (e) {
    console.error('analysis failed', { sessionId, code: (e as { code?: string }).code, name: (e as Error).name });
    await withSystem({ action: 'session.analyse_failed', targetType: 'session', targetId: sessionId }, (tx) =>
      moveSession(tx, sessionId, ['READY_FOR_ANALYSIS', 'ANALYZING'], 'FAILED'),
    ).catch(() => undefined);
    return 'failed';
  }
}

/**
 * Math v5 computation order from the frozen snapshots: Layers 1–5 (with and without custom criteria), then
 * Layer 6. Pure apart from reading the snapshots; also used to rebuild scores for results stored before v5.
 */
export async function computeV5(tx: Tx, sessionId: string, aId: string, bId: string, scoringId?: string) {
  const snaps = await snapshotsOf(tx, sessionId);
  const sa = snaps.find((x) => x.participantId === aId)!;
  const sb = snaps.find((x) => x.participantId === bId)!;
  const [ca, cb, ansA, ansB] = await Promise.all([
    versionContents(tx, sa.assessmentVersionId),
    versionContents(tx, sb.assessmentVersionId),
    sessionAnswersBy(tx, sessionId, aId),
    sessionAnswersBy(tx, sessionId, bId),
  ]);
  const live = await liveScoring();
  const config = ((scoringId && SCORING_VERSIONS[scoringId as keyof typeof SCORING_VERSIONS]) || live) as unknown as ScoringConfig;
  const v5 = analyseV5({
    a: toParticipantSnapshot(sa, ca.responses, ansA),
    b: toParticipantSnapshot(sb, cb.responses, ansB),
    config,
    itemBank: ITEM_BANK,
    norms: LIVE_NORMS as unknown as Norms,
  });
  return { v5, sa, sb, config };
}

async function writeResult(tx: Tx, sessionId: string, aId: string, bId: string) {
  const { v5, sa, sb, config } = await computeV5(tx, sessionId, aId, bId);
  const result = v5.engine;
  const [va, vb] = await Promise.all([versionNoOf(tx, sa.assessmentVersionId), versionNoOf(tx, sb.assessmentVersionId)]);
  const payload = mapPayloadFromResult(result, { [aId]: va, [bId]: vb });
  const resultId = await insertResult(tx, {
    sessionId,
    engineResult: result,
    pairBand: payload.pairLabel,
    balanceBand: payload.balance ?? 'Not enough answers',
    dimensionBands: payload.stored,
    hasConsideration: payload.stored.considerations.length > 0,
    sessionScores: v5.scores,
    freeResult: v5.scores ? freeResult(v5.scores) : null,
    normsVersion: v5.scores?.normsVersion ?? null,
    questionnaireVersionId: config.questionnaireVersion,
    scoringVersionId: config.version,
    engineBuild: ENGINE_BUILD(),
    snapshotAId: sa.id,
    snapshotBId: sb.id,
  });
  const flags = [
    ...result.directions.AB.considerations.map((c) => ({ owner: aId, c })),
    ...result.directions.BA.considerations.map((c) => ({ owner: bId, c })),
  ];
  await insertConstraintFlags(
    tx,
    flags.map(({ owner, c }) => ({
      sessionId,
      resultId,
      ownerId: owner,
      state: c.state,
      dimension: c.dimension,
      // TODO(technical architecture §Reports; Milestone 6): fixed copy IDs from the reviewed copy library.
      copyId: c.source === 'boundary' ? `BND-${c.row}-${c.state}` : `CUSTOM-${c.state}`,
    })),
  );
  await moveSession(tx, sessionId, 'ANALYZING', 'RESULTS_READY', {
    resultsAt: new Date(),
    questionnaireVersionId: config.questionnaireVersion,
    scoringVersionId: config.version,
    engineBuild: ENGINE_BUILD(),
  });
  await insertEvent(tx, EVENTS.resultReady, 'RESULTS_READY');
  if (result.pair?.capNote.length) await insertEvent(tx, EVENTS.resultCapNote, 'RESULTS_READY');
}

// ------------------------------------------------------------------ review and confirm

export interface PersonProgress {
  /** A submitted assessment and every required answer for this connection. */
  assessment: boolean;
  /** Reviewed the summary and confirmed; the snapshot is frozen from that version. */
  confirmed: boolean;
}

/** Done / not done for the caller and their partner, never any answers. Null unless the caller is a participant. */
export async function progressOf(userId: string, sessionId: string): Promise<{ me: PersonProgress; partner: PersonProgress } | null> {
  return withSystem({ action: 'session.progress_read', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx) => {
    const s = await getSession(tx, sessionId);
    if (!s || !s.participantBId || (s.participantAId !== userId && s.participantBId !== userId)) return null;
    const confirmed = await confirmationsOf(tx, sessionId);
    const one = async (p: string): Promise<PersonProgress> => {
      const other = p === s.participantAId ? s.participantBId! : s.participantAId;
      const own = await sessionAnswersBy(tx, sessionId, p);
      const items = shownSessionItems(own).map((id) => itemQuestion(id, id.startsWith('17.') ? 'section_17' : 'session_question'));
      const asked = (await questionsAskedBy(tx, other, sessionId)).map((q) => ({ ref: q.id, kind: 'custom_question' as const, required: q.format !== 'free_text' }));
      const done = Boolean(await currentSubmittedVersion(tx, p)) && !missingAnswers([...items, ...(asked as QuestionToAnswer[])], own).length;
      return { assessment: done, confirmed: confirmed.some((c) => c.userId === p) };
    };
    const partnerId = s.participantAId === userId ? s.participantBId : s.participantAId;
    return { me: await one(userId), partner: await one(partnerId) };
  });
}

export type ConfirmOutcome = { ok: true; results: boolean } | { ok: false; reason: 'closed' | 'incomplete' | 'already' };

/**
 * Review and confirm: freezes this person's assessment version for this connection. Their later profile or
 * assessment edits never change it. When both have confirmed, the completion gate runs the analysis.
 */
export async function confirmAssessment(userId: string, sessionId: string): Promise<ConfirmOutcome> {
  const out = await withSystem({ action: 'session.confirmed', actorId: userId, targetType: 'session', targetId: sessionId }, async (tx): Promise<ConfirmOutcome | { ok: true; results: boolean }> => {
    const s = await lockSession(tx, sessionId);
    if (!s || !s.participantBId || (s.participantAId !== userId && s.participantBId !== userId)) return { ok: false, reason: 'closed' };
    if (s.state !== 'WAITING_FOR_ASSESSMENT') return { ok: false, reason: 'closed' };
    if (!(await allPassed(tx, [s.participantAId, s.participantBId]))) return { ok: false, reason: 'closed' };
    const v = await currentSubmittedVersion(tx, userId);
    if (!v) return { ok: false, reason: 'incomplete' };
    const other = s.participantAId === userId ? s.participantBId : s.participantAId;
    const own = await sessionAnswersBy(tx, sessionId, userId);
    const items = shownSessionItems(own).map((id) => itemQuestion(id, id.startsWith('17.') ? 'section_17' : 'session_question'));
    const asked = (await questionsAskedBy(tx, other, sessionId)).map((q) => ({ ref: q.id, kind: 'custom_question' as const, required: q.format !== 'free_text' }));
    if (missingAnswers([...items, ...(asked as QuestionToAnswer[])], own).length) return { ok: false, reason: 'incomplete' };
    if (!(await insertConfirmation(tx, { sessionId, userId, assessmentVersionId: v.id }))) return { ok: false, reason: 'already' };
    return { ok: true, results: false };
  });
  if (!out.ok) return out;
  const g = await runCompletionGate(sessionId);
  return { ok: true, results: g === 'results' };
}

/** After a submit or a session answer: try every open session this person is in. */
export async function runGatesFor(userId: string): Promise<void> {
  const ids = await withSystem({ action: 'session.gate_scan', actorId: userId, targetType: 'user', targetId: userId }, (tx) => openSessionsOf(tx, userId));
  for (const id of ids) await runCompletionGate(id);
}

/**
 * Reminders (architecture: Notifications; product decision OD-18): nobody is reminded before accepting.
 * After joining, one email at 3 days to a participant whose part is unfinished, unless they opted out.
 * Never repeated; declined or cancelled connections never get one.
 */
export async function runReminders(now = new Date()): Promise<{ reminded: number }> {
  const due = await withSystem({ action: 'cron.reminders', targetType: 'job' }, async (tx) => {
    const out: { userId: string; sessionId: string; otherId: string }[] = [];
    for (const s of await sessionsJoinedBefore(tx, new Date(now.getTime() - 3 * 24 * HOUR))) {
      if (!s.participantBId) continue;
      for (const p of [s.participantAId, s.participantBId]) {
        const other = p === s.participantAId ? s.participantBId : s.participantAId;
        if (!(await wantsReminders(tx, p)) || (await alreadyReminded(tx, p, s.id))) continue;
        const own = await sessionAnswersBy(tx, s.id, p);
        const items = shownSessionItems(own).map((id) => itemQuestion(id, id.startsWith('17.') ? 'section_17' : 'session_question'));
        const asked = (await questionsAskedBy(tx, other, s.id)).map((q) => ({ ref: q.id, kind: 'custom_question' as const, required: q.format !== 'free_text' }));
        const done = Boolean(await currentSubmittedVersion(tx, p)) && !missingAnswers([...items, ...(asked as QuestionToAnswer[])], own).length;
        if (!done) out.push({ userId: p, sessionId: s.id, otherId: other });
      }
    }
    return out;
  });
  for (const d of due) await notify(d.userId, 'reminder', { sessionId: d.sessionId, otherId: d.otherId });
  return { reminded: due.length };
}
