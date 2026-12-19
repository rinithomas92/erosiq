'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/server/auth/session';
import {
  consentId,
  consentSelfie,
  issueLivenessChallenge,
  optInToId,
  reportNoCamera,
  sendOtp,
  submitAppeal,
  submitId,
  submitLiveness,
  verifyOtp,
} from '@/server/domain/shield';
import { actOnCase, answerIntroRequest, blockUser, reportUser, requestIntro } from '@/server/domain/shield-safety';
import { requestSignals } from '@/server/shield/request';

// ErosShield Server Actions. Every input is a strict Zod schema; every result carries only the caller's own
// outcome (never another person's data, never who reported whom). No image, frame or ID is ever an input.

const channel = z.enum(['phone', 'email']);
export type ShieldLevelName = 'NOT_STARTED' | 'IN_PROGRESS' | 'PASSED' | 'NEEDS_REVIEW' | 'RESTRICTED';

export type SendCodeResult =
  | { ok: true; expiresInSeconds: number; cooldownSeconds: number }
  | { ok: false; reason: 'signed-out' | 'invalid' | 'disposable' | 'cooldown' | 'rate-limited' | 'already' | 'send-failed'; retryAfterSeconds?: number };

export async function sendCode(input: { channel: 'phone' | 'email'; contact?: string }): Promise<SendCodeResult> {
  const user = await getCurrentUser();
  const p = z.object({ channel, contact: z.string().max(254).optional() }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  const sig = await requestSignals();
  return sendOtp(user.id, p.data.channel, p.data.contact ?? null, sig);
}

export type VerifyCodeResult =
  | { ok: true; level: ShieldLevelName }
  | { ok: false; reason: 'signed-out' | 'invalid' | 'expired' | 'locked' | 'rate-limited' }
  | { ok: false; reason: 'wrong'; attemptsLeft: number };

export async function verifyCode(input: { channel: 'phone' | 'email'; code: string }): Promise<VerifyCodeResult> {
  const user = await getCurrentUser();
  const p = z.object({ channel, code: z.string().length(6) }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  return verifyOtp(user.id, p.data.channel, p.data.code, (await requestSignals()).ip);
}

export type SimpleShieldResult = { ok: boolean };

export async function giveSelfieConsent(): Promise<SimpleShieldResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  await consentSelfie(user.id);
  return { ok: true };
}

export type ChallengeResult = { ok: true; nonce: string; kind: 'blink' | 'turn_head' | 'smile'; expiresInSeconds: number } | { ok: false; reason: 'signed-out' | 'consent' | 'contact' };

export async function getLivenessChallenge(): Promise<ChallengeResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'signed-out' };
  return issueLivenessChallenge(user.id);
}

const livenessInput = z
  .object({
    nonce: z.uuid(),
    kind: z.enum(['blink', 'turn_head', 'smile']),
    passed: z.boolean(),
    confidence: z.number().min(0).max(1),
    signature: z.string().regex(/^[0-9a-f]{16}$/).nullable(),
  })
  .strict();

export type LivenessActionResult =
  | { ok: true; level: ShieldLevelName; outcome: 'passed' | 'failed' | 'inconclusive' }
  | { ok: false; reason: 'signed-out' | 'invalid' | 'invalid-challenge' | 'consent' };

export async function sendLivenessResult(input: z.input<typeof livenessInput>): Promise<LivenessActionResult> {
  const user = await getCurrentUser();
  const p = livenessInput.safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  return submitLiveness(user.id, p.data);
}

export async function noCamera(): Promise<{ ok: boolean; level?: ShieldLevelName }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  return { ok: true, level: await reportNoCamera(user.id) };
}

export async function askForIdBadge(): Promise<SimpleShieldResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  await optInToId(user.id);
  return { ok: true };
}

export async function giveIdConsent(): Promise<SimpleShieldResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  await consentId(user.id);
  return { ok: true };
}

export type CheckIdResult =
  | { ok: true; level: ShieldLevelName; outcome: 'VERIFIED' | 'MISMATCH' | 'DOB_MISMATCH' | 'UNREADABLE' | 'INCONCLUSIVE' }
  | { ok: false; reason: 'signed-out' | 'invalid' | 'under_18' | 'consent' | 'no-profile' | 'rate-limited' };

export async function checkId(input: { simulate?: 'VERIFIED' | 'UNDER_18' | 'MISMATCH' | 'DOB_MISMATCH' | 'UNREADABLE' | 'INCONCLUSIVE' }): Promise<CheckIdResult> {
  const user = await getCurrentUser();
  const p = z.object({ simulate: z.enum(['VERIFIED', 'UNDER_18', 'MISMATCH', 'DOB_MISMATCH', 'UNREADABLE', 'INCONCLUSIVE']).optional() }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  return submitId(user.id, p.data.simulate);
}

export type AppealActionResult = { ok: true } | { ok: false; reason: 'signed-out' | 'invalid' | 'not-needed' | 'already' };

export async function sendAppeal(input: { message: string }): Promise<AppealActionResult> {
  const user = await getCurrentUser();
  const p = z.object({ message: z.string().min(10).max(1500) }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  return submitAppeal(user.id, p.data.message);
}

// ---------------------------------------------------------------- Layer 6: report and block

export type ReportActionResult = { ok: true } | { ok: false; reason: 'signed-out' | 'invalid' | 'not-in-connection' | 'rate-limited' };

export async function reportPerson(input: { sessionId: string; category: 'IMPERSONATION' | 'COERCION' | 'HARASSMENT' | 'SUSPICIOUS'; note?: string }): Promise<ReportActionResult> {
  const user = await getCurrentUser();
  const p = z.object({ sessionId: z.uuid(), category: z.enum(['IMPERSONATION', 'COERCION', 'HARASSMENT', 'SUSPICIOUS']), note: z.string().max(1000).optional() }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  return reportUser(user.id, p.data.sessionId, p.data.category, p.data.note ?? null);
}

export type BlockActionResult = { ok: true } | { ok: false; reason: 'signed-out' | 'invalid' | 'not-in-connection' };

export async function blockPerson(input: { sessionId: string }): Promise<BlockActionResult> {
  const user = await getCurrentUser();
  const p = z.object({ sessionId: z.uuid() }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  return blockUser(user.id, p.data.sessionId);
}

// ---------------------------------------------------------------- moderation (admin and reviewer roles; checked again in the domain)

export type ReviewActionResult = { ok: true } | { ok: false; reason: 'signed-out' | 'invalid' | 'forbidden' | 'not-found' | 'own-case' | 'closed' };

export async function reviewCase(input: { caseId: string; action: 'approve' | 'request_verification' | 'restrict'; reason: string }): Promise<ReviewActionResult> {
  const user = await getCurrentUser();
  const p = z.object({ caseId: z.uuid(), action: z.enum(['approve', 'request_verification', 'restrict']), reason: z.string().min(10).max(500) }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  return actOnCase(user.id, p.data.caseId, p.data.action, p.data.reason);
}

// ---------------------------------------------------------------- Layer 5 (feature-flagged)

export type IntroRequestResult = { ok: true } | { ok: false; reason: 'signed-out' | 'invalid' | 'disabled' | 'not-verified' | 'not-in-connection' | 'pending' };

export async function requestVideoIntro(input: { sessionId: string }): Promise<IntroRequestResult> {
  const user = await getCurrentUser();
  const p = z.object({ sessionId: z.uuid() }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  const r = await requestIntro(user.id, p.data.sessionId);
  return r.ok ? { ok: true } : r;
}

export type IntroAnswerResult = { ok: true; accepted: boolean } | { ok: false; reason: 'signed-out' | 'invalid' | 'disabled' | 'closed' };

export async function answerVideoIntro(input: { introId: string; accept: boolean }): Promise<IntroAnswerResult> {
  const user = await getCurrentUser();
  const p = z.object({ introId: z.uuid(), accept: z.boolean() }).strict().safeParse(input);
  if (!user) return { ok: false, reason: 'signed-out' };
  if (!p.success) return { ok: false, reason: 'invalid' };
  return answerIntroRequest(user.id, p.data.introId, p.data.accept);
}
