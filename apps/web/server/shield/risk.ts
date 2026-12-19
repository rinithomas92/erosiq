import type { ShieldPolicy } from './policy';

// Layer 4: rule-based fraud-risk score. No model, no black box, no LLM: a handful of named rules with weights from
// the policy. The output is only "flag for review" with the reasons; it never bans or accuses anyone. Reasons are
// rule codes and weights, so a reviewer (and the person, in plain words) can see exactly why.

export interface RiskSignals {
  /** Other people whose ErosShield profile was created from the same IP inside the velocity window. */
  signupsFromIp: number;
  signupsFromDevice: number;
  disposableEmail: boolean;
  /** Another account has a selfie fingerprint within the duplicate distance. */
  duplicateSelfie: boolean;
  /** Wrong codes in the last day. */
  failedOtps: number;
  /** The ID's date of birth did not agree with the date of birth the person gave. */
  dobMismatch: boolean;
  /** All reports ever made about this person (a count; never who made them). */
  reportsAgainst: number;
  /** Phone or email matches a minimal record kept after a reported (or under-18) account was deleted. */
  flaggedIdentifier: boolean;
}

export interface RiskReason {
  code: RiskRule;
  weight: number;
}

export type RiskRule =
  | 'SIGNUP_VELOCITY_IP'
  | 'SIGNUP_VELOCITY_DEVICE'
  | 'DISPOSABLE_EMAIL'
  | 'DUPLICATE_SELFIE'
  | 'REPEATED_OTP_FAILURES'
  | 'DOB_MISMATCH'
  | 'REPORTED_BEFORE'
  | 'FLAGGED_IDENTIFIER';

export interface RiskResult {
  score: number;
  /** True means "ask a reviewer to look", never "this person is bad". */
  flagged: boolean;
  reasons: RiskReason[];
}

export function scoreRisk(s: RiskSignals, policy: ShieldPolicy): RiskResult {
  const { weights: w, velocityLimit, failedOtpLimit, reviewThreshold } = policy.risk;
  const reasons: RiskReason[] = [];
  if (s.signupsFromIp >= velocityLimit) reasons.push({ code: 'SIGNUP_VELOCITY_IP', weight: w.signupVelocityIp });
  if (s.signupsFromDevice >= velocityLimit) reasons.push({ code: 'SIGNUP_VELOCITY_DEVICE', weight: w.signupVelocityDevice });
  if (s.disposableEmail) reasons.push({ code: 'DISPOSABLE_EMAIL', weight: w.disposableEmail });
  if (s.duplicateSelfie) reasons.push({ code: 'DUPLICATE_SELFIE', weight: w.duplicateSelfie });
  if (s.failedOtps >= failedOtpLimit) reasons.push({ code: 'REPEATED_OTP_FAILURES', weight: w.repeatedOtpFailures });
  if (s.dobMismatch) reasons.push({ code: 'DOB_MISMATCH', weight: w.dobMismatch });
  if (s.reportsAgainst > 0) reasons.push({ code: 'REPORTED_BEFORE', weight: w.reportedBefore });
  if (s.flaggedIdentifier) reasons.push({ code: 'FLAGGED_IDENTIFIER', weight: w.flaggedIdentifier });
  const score = Math.min(100, reasons.reduce((n, r) => n + r.weight, 0));
  return { score, flagged: score >= reviewThreshold, reasons };
}
