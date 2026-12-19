// ErosShield policy: the ONE place that decides how strict verification is. Change a value here (or its env
// override) and the gate, the flow and the explainer follow. No other file hard-codes a limit.
//
// The three options in the reference image are the three `mode`s:
//   mandatory     government ID + selfie match for everyone
//   tiered        everyone: phone + email + live selfie + 18+ + risk screening; ID only when a rule asks or the person opts in (default)
//   premium_only  basic verification for everyone; full ID verification is offered to premium members only.
//                 There is no premium membership yet, so ID stays opt-in and is never required.

export type VerificationMode = 'mandatory' | 'tiered' | 'premium_only';
export const VERIFICATION_MODES: readonly VerificationMode[] = ['mandatory', 'tiered', 'premium_only'];

function mode(): VerificationMode {
  const m = process.env.SHIELD_POLICY_MODE as VerificationMode | undefined;
  return m && VERIFICATION_MODES.includes(m) ? m : 'tiered';
}

const num = (name: string, fallback: number) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export interface ShieldPolicy {
  /** Bump when a rule changes; stored on every profile and risk assessment so old decisions stay explainable. */
  version: number;
  mode: VerificationMode;
  otp: {
    length: number;
    ttlSeconds: number;
    maxAttempts: number;
    resendCooldownSeconds: number;
    sendsPerTargetPerHour: number;
    sendsPerAccountPerHour: number;
    sendsPerIpPerHour: number;
    verifyAttemptsPerAccountPerHour: number;
  };
  liveness: {
    challenges: readonly ('blink' | 'turn_head' | 'smile')[];
    challengeTtlSeconds: number;
    minConfidence: number;
    /** Failed or inconclusive liveness checks before the person is sent to review. */
    maxFailures: number;
  };
  risk: {
    /** A score at or above this flags the person for review (never a ban). */
    reviewThreshold: number;
    weights: {
      signupVelocityIp: number;
      signupVelocityDevice: number;
      disposableEmail: number;
      duplicateSelfie: number;
      repeatedOtpFailures: number;
      dobMismatch: number;
      reportedBefore: number;
      flaggedIdentifier: number;
    };
    velocityWindowHours: number;
    /** Sign-ups from one IP (or device) inside the window before the velocity rule fires. */
    velocityLimit: number;
    failedOtpLimit: number;
    /** Perceptual-hash distance (bits of 64) at or below which two selfies count as the same photo. */
    selfieDuplicateDistance: number;
    /** Open reports against a person that make an ID check required in tiered mode. */
    reportsForId: number;
  };
  retention: {
    /** How long a minimal record (category, dates, keyed phone/email hashes) outlives a reported person's deleted account. */
    reportedUserRecordDays: number;
    otpChallengeHours: number;
    livenessChallengeHours: number;
  };
  features: {
    /** Layer 5 (verified interaction). OFF by default. */
    videoIntro: boolean;
    /** Refusals before the requester sees a gentle safety reminder. */
    refusalReminderThreshold: number;
  };
}

export function shieldPolicy(): ShieldPolicy {
  return {
    version: 1,
    mode: mode(),
    otp: {
      length: 6,
      ttlSeconds: 300,
      maxAttempts: 3,
      resendCooldownSeconds: num('SHIELD_OTP_COOLDOWN_SECONDS', 60),
      sendsPerTargetPerHour: 5,
      sendsPerAccountPerHour: 10,
      sendsPerIpPerHour: 20,
      verifyAttemptsPerAccountPerHour: 15,
    },
    liveness: { challenges: ['blink', 'turn_head', 'smile'], challengeTtlSeconds: 120, minConfidence: 0.6, maxFailures: 3 },
    risk: {
      reviewThreshold: 50,
      weights: {
        signupVelocityIp: 25,
        signupVelocityDevice: 25,
        disposableEmail: 30,
        duplicateSelfie: 40,
        repeatedOtpFailures: 20,
        dobMismatch: 60,
        reportedBefore: 35,
        flaggedIdentifier: 50,
      },
      velocityWindowHours: 24,
      velocityLimit: 3,
      failedOtpLimit: 5,
      selfieDuplicateDistance: 6,
      reportsForId: 1,
    },
    retention: { reportedUserRecordDays: num('SHIELD_REPORTED_RECORD_DAYS', 365), otpChallengeHours: 24, livenessChallengeHours: 24 },
    features: { videoIntro: process.env.SHIELD_VIDEO_INTRO === 'on', refusalReminderThreshold: 3 },
  };
}

/** Facts the policy needs to decide whether an ID check is required. */
export interface IdContext {
  /** The risk rules flagged this person. */
  riskFlagged: boolean;
  /** A person or rule asked for review: liveness failed or was inconclusive too often. */
  livenessTrouble: boolean;
  /** Open reports against the person. */
  openReports: number;
  /** The person asked for the Identity Verified badge. */
  optIn: boolean;
  /** A reviewer asked for more verification. Honoured in every mode. */
  reviewerRequested: boolean;
}

/** Why an ID check is needed, in rule codes; empty when it is not. */
export function idRequirement(ctx: IdContext, p: ShieldPolicy = shieldPolicy()): string[] {
  const why: string[] = [];
  if (ctx.reviewerRequested) why.push('REVIEWER_REQUEST');
  if (p.mode === 'mandatory') why.push('POLICY_MANDATORY');
  // premium_only: no automatic ID requirement (ID is offered to premium members, and there is no premium tier yet).
  if (p.mode === 'tiered') {
    if (ctx.riskFlagged) why.push('RISK_SCORE');
    if (ctx.openReports >= p.risk.reportsForId) why.push('REPORT_AGAINST_USER');
    if (ctx.livenessTrouble) why.push('LIVENESS_FAILED_OR_INCONCLUSIVE');
  }
  return why;
}

/** True when the Identity Verified step should be shown to this person (required, or offered because they opted in). */
export const idStepApplies = (ctx: IdContext, p: ShieldPolicy = shieldPolicy()) => ctx.optIn || idRequirement(ctx, p).length > 0;
