import 'server-only';
import { randomInt } from 'node:crypto';
import { LEGAL_VERSIONS } from '@erosiq/content';
import { isEmail, isPlaceholderEmail, normalizePhone } from '@/lib/auth-identifiers';
import { withSystem } from '@/server/db/system';
import { consumeQuota } from '@/server/db/queries/rate-limit';
import { encryptField } from '@/server/crypto';
import { e2eTestMode } from '@/server/test-mode';
import {
  accountFacts,
  appendAudit,
  clearOpenCases,
  consumeLivenessChallenge,
  consumeOtp,
  countAttempts,
  countOpenReportsAgainst,
  countOtpAttempt,
  countReportsAgainst,
  countSignupsFrom,
  ensureShieldProfile,
  findDuplicateSelfie,
  findOtherAccountWithHash,
  flaggedIdentifierHit,
  getShieldProfile,
  hasApprovedCase,
  hasMoreVerificationCase,
  hasOpenAppeal,
  hasRestrictedCase,
  insertAppeal,
  insertFlaggedIdentifier,
  insertLivenessChallenge,
  insertOtp,
  insertRiskAssessment,
  latestOtp,
  openCase,
  patchShieldProfile,
  recordAttempt,
  recordShieldConsent,
  voidOtps,
  type ShieldLevel,
  type ShieldProfileRow,
} from '@/server/db/mutations/shield';
import type { Tx } from '@/server/db/client';
import { isDisposableEmail } from '@/server/shield/disposable';
import { codeHash, emailHash, normaliseEmail, phoneHash, randomCode, safeEqual } from '@/server/shield/hash';
import { idRequirement, shieldPolicy, type ShieldPolicy } from '@/server/shield/policy';
import { idProvider, otpSender, type IdOutcome } from '@/server/shield/providers';
import { scoreRisk } from '@/server/shield/risk';
import { deleteAccount } from './account';

// ErosShield: the gate in front of the assessment. This file is the only place that changes a person's ErosShield
// state. It never touches the compatibility maths, the scoring, the questionnaire or the reports.
//
// Flow: phone + email possession (OTP) -> live selfie (client-side liveness) -> fraud-risk screening ->
//       PASSED (unlocks the assessment) or NEEDS_REVIEW (an ID check, or an appeal to a reviewer).
// Privacy: no selfie, frame or ID image is received here. Only results, keyed hashes and a selfie fingerprint.

const HOUR = 3_600_000;
const DAY = 86_400_000;

export interface ShieldSignals {
  ipHash: string | null;
  deviceHash: string | null;
}

// ---------------------------------------------------------------- the gate

/** True when this person has finished ErosShield. Read through their own request (RLS), no audit row per page view. */
export { isShieldPassed, bothPassedInSession } from './shield-gate';

// ---------------------------------------------------------------- starting and evaluating

async function ensure(tx: Tx, userId: string, sig: ShieldSignals, p: ShieldPolicy): Promise<ShieldProfileRow> {
  let prof = await ensureShieldProfile(tx, userId, { policyVersion: p.version, signupIpHash: sig.ipHash, deviceHash: sig.deviceHash });
  if (!prof.deviceHash && sig.deviceHash) {
    await patchShieldProfile(tx, userId, { deviceHash: sig.deviceHash });
    prof = { ...prof, deviceHash: sig.deviceHash };
  }
  // Google sign-ups whose email Google marks as verified skip email verification (owner decision).
  if (!prof.emailVerifiedAt) {
    const f = await accountFacts(tx, userId);
    if (f && f.googleLinked && f.emailVerified && !isPlaceholderEmail(f.email)) {
      const now = new Date();
      await patchShieldProfile(tx, userId, { emailVerifiedAt: now, emailHash: emailHash(f.email) });
      prof = { ...prof, emailVerifiedAt: now, emailHash: emailHash(f.email) };
    }
  }
  return prof;
}

/** Creates the person's ErosShield row on first visit (and applies the Google email rule). Idempotent. */
export async function startShield(userId: string, sig: ShieldSignals): Promise<void> {
  const p = shieldPolicy();
  await withSystem({ action: 'shield.start', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    await ensure(tx, userId, sig, p);
    await evaluate(tx, userId, p);
  });
}

const BAD_ID_OUTCOMES = ['MISMATCH', 'DOB_MISMATCH', 'UNREADABLE', 'INCONCLUSIVE'];

/**
 * Recomputes the person's level from what is on file. Called after every step, report and reviewer action.
 * Risk screening runs only once the three layers are in; its output is "flag for review", never a ban.
 */
export async function evaluate(tx: Tx, userId: string, policy: ShieldPolicy = shieldPolicy()): Promise<ShieldLevel> {
  const p = await getShieldProfile(tx, userId);
  if (!p) return 'NOT_STARTED';
  const set = async (level: ShieldLevel, extra: Partial<ShieldProfileRow> = {}) => {
    if (level !== p.level || Object.keys(extra).length) {
      await patchShieldProfile(tx, userId, { level, ...(level === 'PASSED' && !p.passedAt ? { passedAt: new Date() } : {}), ...extra });
    }
    return level;
  };
  if (await hasRestrictedCase(tx, userId)) return set('RESTRICTED');

  const idDone = p.idOutcome === 'VERIFIED';
  if (idDone) await clearOpenCases(tx, userId, ['RISK', 'LIVENESS', 'ID']);
  const liveFailures = await countAttempts(tx, userId, 'liveness', ['failed', 'inconclusive', 'no_camera'], new Date(0));
  const livenessTrouble = !p.livenessPassedAt && liveFailures >= (await noCameraOrFailed(tx, userId, policy));
  const layersOk = Boolean(p.phoneVerifiedAt && p.emailVerifiedAt && (p.livenessPassedAt || idDone || p.reviewerApprovedAt));

  if (!layersOk) {
    if (livenessTrouble && p.phoneVerifiedAt && p.emailVerifiedAt) {
      await openCase(tx, userId, 'LIVENESS', [liveFailures && (await countAttempts(tx, userId, 'liveness', ['no_camera'], new Date(0))) ? 'NO_CAMERA' : 'LIVENESS_FAILED_OR_INCONCLUSIVE']);
      return set('NEEDS_REVIEW', { idRequired: policy.mode !== 'premium_only' });
    }
    return set(p.level === 'NEEDS_REVIEW' && !livenessTrouble ? 'IN_PROGRESS' : 'IN_PROGRESS');
  }

  // Layer 4: fraud-risk screening (rules only).
  const since = new Date(Date.now() - policy.risk.velocityWindowHours * HOUR);
  const f = await accountFacts(tx, userId);
  const signals = {
    signupsFromIp: p.signupIpHash ? await countSignupsFrom(tx, 'ip', p.signupIpHash, since, userId) : 0,
    signupsFromDevice: p.deviceHash ? await countSignupsFrom(tx, 'device', p.deviceHash, since, userId) : 0,
    disposableEmail: Boolean(f && !isPlaceholderEmail(f.email) && isDisposableEmail(f.email)),
    duplicateSelfie: p.selfieSignature ? (await findDuplicateSelfie(tx, p.selfieSignature, userId, policy.risk.selfieDuplicateDistance)) > 0 : false,
    failedOtps: await countAttempts(tx, userId, 'otp', ['failed'], new Date(Date.now() - DAY)),
    dobMismatch: p.idOutcome === 'DOB_MISMATCH',
    reportsAgainst: await countReportsAgainst(tx, userId),
    flaggedIdentifier: (await findOtherAccountWithHash(tx, userId, p.phoneHash, p.emailHash)) ? false : await flaggedIdentifierHit(tx, p.phoneHash, p.emailHash),
  };
  const risk = scoreRisk(signals, policy);
  await insertRiskAssessment(tx, { userId, score: risk.score, flagged: risk.flagged, reasons: risk.reasons, policyVersion: policy.version });

  const approved = Boolean(p.reviewerApprovedAt) || (await hasApprovedCase(tx, userId));
  const flagged = risk.flagged && !approved && !idDone;
  if (flagged) await openCase(tx, userId, 'RISK', risk.reasons.map((r) => r.code));

  const reviewerRequested = !idDone && (await hasMoreVerificationCase(tx, userId));
  const reasons = idRequirement(
    { riskFlagged: flagged, livenessTrouble: livenessTrouble && !idDone, openReports: await countOpenReportsAgainst(tx, userId), optIn: p.idOptIn, reviewerRequested },
    policy,
  );
  const needsId = reasons.length > 0 && !idDone;
  const badId = p.idOutcome !== null && BAD_ID_OUTCOMES.includes(p.idOutcome);
  if (flagged || needsId || badId) return set('NEEDS_REVIEW', { idRequired: needsId || badId });
  // An opted-in ID is optional: it never holds anyone back; the badge appears when it passes.
  return set('PASSED', { idRequired: false });
}

async function noCameraOrFailed(tx: Tx, userId: string, policy: ShieldPolicy): Promise<number> {
  // One "no camera" is enough to need review; otherwise the policy's failure count.
  return (await countAttempts(tx, userId, 'liveness', ['no_camera'], new Date(0))) > 0 ? 1 : policy.liveness.maxFailures;
}

// ---------------------------------------------------------------- Layer 1: phone and email

export type ContactPlan = {
  phone: { verified: boolean; /** The number is fixed because they signed up with it. */ fixed: boolean };
  email: { verified: boolean; /** Verified by Google, so no code was needed. */ viaGoogle: boolean; /** Phone-only account: they must supply a real address. */ needsInput: boolean; fixed: boolean };
};

export async function contactPlan(userId: string, sig: ShieldSignals): Promise<ContactPlan | null> {
  const p = shieldPolicy();
  return withSystem({ action: 'shield.contact_plan', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    const prof = await ensure(tx, userId, sig, p);
    const f = await accountFacts(tx, userId);
    if (!f) return null;
    const placeholder = isPlaceholderEmail(f.email);
    return {
      phone: { verified: Boolean(prof.phoneVerifiedAt), fixed: Boolean(f.phone) },
      email: { verified: Boolean(prof.emailVerifiedAt), viaGoogle: Boolean(prof.emailVerifiedAt && f.googleLinked && f.emailVerified), needsInput: placeholder, fixed: !placeholder },
    };
  });
}

export type SendOtpResult =
  | { ok: true; expiresInSeconds: number; cooldownSeconds: number }
  | { ok: false; reason: 'invalid' | 'disposable' | 'cooldown' | 'rate-limited' | 'already' | 'send-failed'; retryAfterSeconds?: number };

/**
 * Sends a code that proves possession of a phone or email. Limits (all stored in Postgres, so serverless instances
 * agree): per IP, per account, per target; a resend cooldown; 5-minute expiry; 3 guesses per code.
 */
export async function sendOtp(userId: string, channel: 'phone' | 'email', input: string | null, sig: ShieldSignals & { ip: string | null }): Promise<SendOtpResult> {
  const policy = shieldPolicy();
  const o = policy.otp;
  const state = await withSystem({ action: 'shield.otp_prepare', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    const prof = await ensure(tx, userId, sig, policy);
    const f = await accountFacts(tx, userId);
    return f ? { prof, f } : null;
  });
  if (!state) return { ok: false, reason: 'invalid' };
  const { prof, f } = state;
  if (channel === 'phone' ? prof.phoneVerifiedAt : prof.emailVerifiedAt) return { ok: false, reason: 'already' };

  let target: string | null;
  if (channel === 'phone') target = f.phone ?? (input ? normalizePhone(input) : null);
  else target = isPlaceholderEmail(f.email) ? (input && isEmail(input) ? normaliseEmail(input) : null) : f.email;
  if (!target) return { ok: false, reason: 'invalid' };
  if (channel === 'email' && isDisposableEmail(target)) return { ok: false, reason: 'disposable' };

  // Rate limits first, so nothing below runs for a flood. Keys are hashed inside consumeQuota.
  const tooMany =
    !(await consumeQuota('shield-otp-ip', sig.ip ?? 'unknown', o.sendsPerIpPerHour, HOUR)) ||
    !(await consumeQuota('shield-otp-acct', userId, o.sendsPerAccountPerHour, HOUR)) ||
    !(await consumeQuota(`shield-otp-target-${channel}`, target, o.sendsPerTargetPerHour, HOUR));
  if (tooMany) return { ok: false, reason: 'rate-limited', retryAfterSeconds: 3600 };

  const code = randomCode(o.length);
  const tHash = channel === 'phone' ? phoneHash(target) : emailHash(target);
  const cooled = await withSystem({ action: 'shield.otp_send', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    const last = await latestOtp(tx, userId, channel);
    if (last && Date.now() - last.createdAt.getTime() < o.resendCooldownSeconds * 1000) {
      return Math.ceil((o.resendCooldownSeconds * 1000 - (Date.now() - last.createdAt.getTime())) / 1000);
    }
    await voidOtps(tx, userId, channel);
    const id = crypto.randomUUID();
    await insertOtp(tx, { id, userId, channel, targetHash: tHash, codeHash: codeHash(id, code), maxAttempts: o.maxAttempts, expiresAt: new Date(Date.now() + o.ttlSeconds * 1000) });
    return 0;
  });
  if (cooled > 0) return { ok: false, reason: 'cooldown', retryAfterSeconds: cooled };
  try {
    await otpSender(channel).send({ channel, target, code });
  } catch (e) {
    console.error('shield otp send failed', { channel, name: (e as Error).name });
    return { ok: false, reason: 'send-failed' };
  }
  return { ok: true, expiresInSeconds: o.ttlSeconds, cooldownSeconds: o.resendCooldownSeconds };
}

export type VerifyOtpResult =
  | { ok: true; level: ShieldLevel }
  | { ok: false; reason: 'wrong'; attemptsLeft: number }
  | { ok: false; reason: 'expired' | 'locked' | 'rate-limited' | 'invalid' };

export async function verifyOtp(userId: string, channel: 'phone' | 'email', code: string, ip: string | null): Promise<VerifyOtpResult> {
  const policy = shieldPolicy();
  if (!/^\d{6}$/.test(code)) return { ok: false, reason: 'invalid' };
  if (!(await consumeQuota('shield-otp-verify-acct', userId, policy.otp.verifyAttemptsPerAccountPerHour, HOUR)) || !(await consumeQuota('shield-otp-verify-ip', ip ?? 'unknown', 60, HOUR))) {
    return { ok: false, reason: 'rate-limited' };
  }
  return withSystem({ action: 'shield.otp_verify', actorId: userId, targetType: 'user', targetId: userId }, async (tx): Promise<VerifyOtpResult> => {
    const c = await latestOtp(tx, userId, channel);
    if (!c || c.consumedAt || c.expiresAt.getTime() < Date.now()) return { ok: false, reason: 'expired' };
    const n = await countOtpAttempt(tx, c.id);
    if (n === null) return { ok: false, reason: 'locked' };
    if (!safeEqual(codeHash(c.id, code), c.codeHash)) {
      await recordAttempt(tx, userId, 'otp', 'failed', channel);
      return { ok: false, reason: 'wrong', attemptsLeft: Math.max(0, c.maxAttempts - n) };
    }
    if (!(await consumeOtp(tx, c.id))) return { ok: false, reason: 'expired' };
    await recordAttempt(tx, userId, 'otp', 'verified', channel);
    await patchShieldProfile(tx, userId, channel === 'phone' ? { phoneVerifiedAt: new Date(), phoneHash: c.targetHash } : { emailVerifiedAt: new Date(), emailHash: c.targetHash });
    return { ok: true, level: await evaluate(tx, userId, policy) };
  });
}

// ---------------------------------------------------------------- Layer 2: live selfie

export async function consentSelfie(userId: string): Promise<void> {
  await withSystem({ action: 'shield.consent_selfie', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    await recordShieldConsent(tx, userId, 'shield_selfie', LEGAL_VERSIONS.privacy_notice);
    await patchShieldProfile(tx, userId, { selfieConsentAt: new Date() });
  });
}

export type LivenessChallenge = { ok: true; nonce: string; kind: 'blink' | 'turn_head' | 'smile'; expiresInSeconds: number } | { ok: false; reason: 'consent' | 'contact' };

/** A random challenge the browser must complete. The nonce is single-use, short-lived and tied to this person. */
export async function issueLivenessChallenge(userId: string): Promise<LivenessChallenge> {
  const policy = shieldPolicy();
  return withSystem({ action: 'shield.liveness_issue', actorId: userId, targetType: 'user', targetId: userId }, async (tx): Promise<LivenessChallenge> => {
    const p = await getShieldProfile(tx, userId);
    if (!p?.selfieConsentAt) return { ok: false, reason: 'consent' };
    if (!p.phoneVerifiedAt || !p.emailVerifiedAt) return { ok: false, reason: 'contact' };
    const kind = policy.liveness.challenges[randomInt(policy.liveness.challenges.length)]!;
    const nonce = await insertLivenessChallenge(tx, userId, kind, new Date(Date.now() + policy.liveness.challengeTtlSeconds * 1000));
    return { ok: true, nonce, kind, expiresInSeconds: policy.liveness.challengeTtlSeconds };
  });
}

export interface LivenessSubmission {
  nonce: string;
  kind: string;
  /** What the browser says happened. */
  passed: boolean;
  confidence: number;
  /** 16 hex chars: a low-resolution perceptual fingerprint of the selfie. Not an image; never reversible to one. */
  signature: string | null;
}

export type LivenessResult = { ok: true; level: ShieldLevel; outcome: 'passed' | 'failed' | 'inconclusive' } | { ok: false; reason: 'invalid-challenge' | 'invalid' | 'consent' };

/**
 * Records a liveness result.
 *
 * DEV PLACEHOLDER (docs/decisions.md D-099): the browser decides whether the challenge was completed and sends the
 * verdict. A person with developer tools can send a "pass" without ever showing a face, so this proves a cooperative
 * camera, not a live human. Before launch, replace it with a server-side liveness provider (a service that receives
 * the video stream and returns the verdict itself). What IS enforced here, server-side: the challenge is one the
 * server issued to this person, it is single-use, unexpired and of the kind submitted; and only a result plus a
 * fingerprint is stored. No frame ever reaches this function.
 */
export async function submitLiveness(userId: string, s: LivenessSubmission): Promise<LivenessResult> {
  const policy = shieldPolicy();
  if (s.signature !== null && !/^[0-9a-f]{16}$/.test(s.signature)) return { ok: false, reason: 'invalid' };
  if (!(s.confidence >= 0 && s.confidence <= 1)) return { ok: false, reason: 'invalid' };
  return withSystem({ action: 'shield.liveness_submit', actorId: userId, targetType: 'user', targetId: userId }, async (tx): Promise<LivenessResult> => {
    const p = await getShieldProfile(tx, userId);
    if (!p?.selfieConsentAt) return { ok: false, reason: 'consent' };
    const issued = await consumeLivenessChallenge(tx, userId, s.nonce);
    if (!issued || issued !== s.kind) return { ok: false, reason: 'invalid-challenge' };
    const method = 'client_landmarks_v1_UNVERIFIED';
    const outcome = s.passed && s.confidence >= policy.liveness.minConfidence ? 'passed' : s.confidence >= 0.3 ? 'inconclusive' : 'failed';
    await recordAttempt(tx, userId, 'liveness', outcome, method, s.confidence);
    if (outcome === 'passed') {
      await patchShieldProfile(tx, userId, { livenessPassedAt: new Date(), livenessMethod: method, livenessConfidence: s.confidence, selfieSignature: s.signature });
    }
    return { ok: true, level: await evaluate(tx, userId, policy), outcome };
  });
}

/** No camera (or the person won't use it): routed to Needs Review, where a reviewer or an ID check takes over. */
export async function reportNoCamera(userId: string): Promise<ShieldLevel> {
  const policy = shieldPolicy();
  return withSystem({ action: 'shield.no_camera', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    await recordAttempt(tx, userId, 'liveness', 'no_camera');
    return evaluate(tx, userId, policy);
  });
}

// ---------------------------------------------------------------- Layer 3: identity (optional or risk-triggered)

/** The person asks for the Identity Verified badge. */
export async function optInToId(userId: string): Promise<void> {
  await withSystem({ action: 'shield.id_opt_in', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    await patchShieldProfile(tx, userId, { idOptIn: true });
  });
}

export async function consentId(userId: string): Promise<void> {
  await withSystem({ action: 'shield.consent_id', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    await recordShieldConsent(tx, userId, 'shield_id', LEGAL_VERSIONS.privacy_notice);
    await patchShieldProfile(tx, userId, { idConsentAt: new Date() });
  });
}

export type IdSubmitResult =
  | { ok: true; level: ShieldLevel; outcome: Exclude<IdOutcome, 'UNDER_18'> }
  | { ok: false; reason: 'under_18' | 'consent' | 'no-profile' | 'rate-limited' };

/**
 * Runs the ID check (mock adapter for now). Outcomes are kept apart:
 *  - confirmed under 18: blocked; the account and everything on it is deleted (no DOB or ID data is kept; only a keyed
 *    hash of the phone/email stays for the retention period so a re-registration is flagged for review)
 *  - unreadable / inconclusive / selfie mismatch / date-of-birth mismatch: Needs Review, with retry or appeal
 *  - verified: Identity Verified badge
 */
export async function submitId(userId: string, simulate?: IdOutcome): Promise<IdSubmitResult> {
  const policy = shieldPolicy();
  if (!(await consumeQuota('shield-id', userId, 8, DAY))) return { ok: false, reason: 'rate-limited' };
  const claimed = await withSystem({ action: 'shield.id_prepare', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    const p = await getShieldProfile(tx, userId);
    const f = await accountFacts(tx, userId);
    return p && f?.dob ? { consent: Boolean(p.idConsentAt), dob: f.dob } : null;
  });
  if (!claimed) return { ok: false, reason: 'no-profile' };
  if (!claimed.consent) return { ok: false, reason: 'consent' };
  const honoured = simulate && (process.env.NODE_ENV !== 'production' || e2eTestMode()) ? simulate : undefined;
  const r = await idProvider().verify({ userId, claimedDob: claimed.dob, ...(honoured ? { simulate: honoured } : {}) });
  if (r.outcome === 'UNDER_18') {
    await blockUnder18(userId, policy);
    return { ok: false, reason: 'under_18' };
  }
  const outcome = r.outcome;
  const level = await withSystem({ action: 'shield.id_result', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    await recordAttempt(tx, userId, 'id', outcome.toLowerCase(), r.method, r.confidence);
    await patchShieldProfile(tx, userId, { idOutcome: outcome, idMethod: r.method, idConfidence: r.confidence, ...(outcome === 'VERIFIED' ? { idVerifiedAt: new Date(), idRequired: false } : {}) });
    return evaluate(tx, userId, policy);
  });
  return { ok: true, level, outcome };
}

async function blockUnder18(userId: string, policy: ShieldPolicy): Promise<void> {
  await withSystem({ action: 'shield.under_18_block', actorId: userId, targetType: 'user', targetId: userId }, async (tx) => {
    const p = await getShieldProfile(tx, userId);
    await insertFlaggedIdentifier(tx, {
      kind: 'UNDER_18',
      category: null,
      phoneHash: p?.phoneHash ?? null,
      emailHash: p?.emailHash ?? null,
      expiresAt: new Date(Date.now() + policy.retention.reportedUserRecordDays * DAY),
    });
    // No date of birth, no ID data, no name: only that a block happened.
    await appendAudit(tx, { actorId: null, action: 'under_18_blocked', targetUserId: null, reason: 'ID check confirmed the person is under 18; account removed' });
  });
  await deleteAccount(userId);
}

// ---------------------------------------------------------------- appeal

export type AppealResult = { ok: true } | { ok: false; reason: 'not-needed' | 'already' | 'invalid' };

export async function submitAppeal(userId: string, message: string): Promise<AppealResult> {
  const text = message.trim();
  if (text.length < 10 || text.length > 1500) return { ok: false, reason: 'invalid' };
  return withSystem({ action: 'shield.appeal', actorId: userId, targetType: 'user', targetId: userId }, async (tx): Promise<AppealResult> => {
    const p = await getShieldProfile(tx, userId);
    if (!p || p.level !== 'NEEDS_REVIEW') return { ok: false, reason: 'not-needed' };
    if (await hasOpenAppeal(tx, userId)) return { ok: false, reason: 'already' };
    const e = encryptField(text);
    await insertAppeal(tx, userId, e.enc, e.keyVersion);
    await openCase(tx, userId, 'APPEAL', ['APPEAL_SUBMITTED']);
    return { ok: true };
  });
}

export async function hasAppeal(userId: string): Promise<boolean> {
  return withSystem({ action: 'shield.appeal_status', actorId: userId, targetType: 'user', targetId: userId }, (tx) => hasOpenAppeal(tx, userId));
}

// ---------------------------------------------------------------- dev / e2e only

/** Never in production: throws on any Vercel deployment and on any production build outside end-to-end test mode. */
function assertDevOrE2E(): void {
  if (process.env.VERCEL_ENV) throw new Error('Seeding ErosShield as passed is dev and end-to-end only. It never runs on a deployment.');
  if (process.env.NODE_ENV === 'production' && !e2eTestMode()) throw new Error('Seeding ErosShield as passed is dev and end-to-end only.');
}

/** Marks a person as Passed with method "dev_seed". The only way around the verification steps, and only outside production. */
export async function devSeedPassed(userId: string): Promise<void> {
  assertDevOrE2E();
  const now = new Date();
  await withSystem({ action: 'shield.dev_seed_passed', actorId: null, targetType: 'user', targetId: userId }, async (tx) => {
    await ensureShieldProfile(tx, userId, { policyVersion: shieldPolicy().version, signupIpHash: null, deviceHash: null });
    await patchShieldProfile(tx, userId, {
      level: 'PASSED',
      phoneVerifiedAt: now,
      emailVerifiedAt: now,
      livenessPassedAt: now,
      livenessMethod: 'dev_seed',
      passedAt: now,
    });
  });
}
