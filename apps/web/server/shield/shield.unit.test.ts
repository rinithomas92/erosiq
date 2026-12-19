import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChallengeTracker, yawDegrees } from '@/components/shield/liveness';
import { isDisposableEmail } from './disposable';
import { codeHash, emailHash, keyedHash, maskEmail, maskPhone, phoneHash, randomCode, safeEqual, signatureDistance } from './hash';
import { idRequirement, idStepApplies, shieldPolicy, type IdContext } from './policy';
import { scoreRisk, type RiskSignals } from './risk';

const calm: RiskSignals = { signupsFromIp: 0, signupsFromDevice: 0, disposableEmail: false, duplicateSelfie: false, failedOtps: 0, dobMismatch: false, reportsAgainst: 0, flaggedIdentifier: false };
const ctx: IdContext = { riskFlagged: false, livenessTrouble: false, openReports: 0, optIn: false, reviewerRequested: false };

afterEach(() => vi.unstubAllEnvs());

describe('policy: one config object, three selectable levels', () => {
  it('defaults to tiered, and the env var selects another level', () => {
    expect(shieldPolicy().mode).toBe('tiered');
    vi.stubEnv('SHIELD_POLICY_MODE', 'mandatory');
    expect(shieldPolicy().mode).toBe('mandatory');
    vi.stubEnv('SHIELD_POLICY_MODE', 'premium_only');
    expect(shieldPolicy().mode).toBe('premium_only');
    vi.stubEnv('SHIELD_POLICY_MODE', 'nonsense');
    expect(shieldPolicy().mode).toBe('tiered');
  });

  it('tiered: ID only when a rule asks (risk, a report, a failed or unclear liveness check)', () => {
    expect(idRequirement(ctx)).toEqual([]);
    expect(idRequirement({ ...ctx, riskFlagged: true })).toEqual(['RISK_SCORE']);
    expect(idRequirement({ ...ctx, openReports: 1 })).toEqual(['REPORT_AGAINST_USER']);
    expect(idRequirement({ ...ctx, livenessTrouble: true })).toEqual(['LIVENESS_FAILED_OR_INCONCLUSIVE']);
  });

  it('mandatory asks everyone; premium_only never asks automatically; a reviewer can always ask', () => {
    vi.stubEnv('SHIELD_POLICY_MODE', 'mandatory');
    expect(idRequirement(ctx)).toEqual(['POLICY_MANDATORY']);
    vi.stubEnv('SHIELD_POLICY_MODE', 'premium_only');
    expect(idRequirement({ ...ctx, riskFlagged: true, openReports: 3, livenessTrouble: true })).toEqual([]);
    expect(idRequirement({ ...ctx, reviewerRequested: true })).toEqual(['REVIEWER_REQUEST']);
  });

  it('an opt-in shows the ID step without requiring it', () => {
    expect(idStepApplies(ctx)).toBe(false);
    expect(idStepApplies({ ...ctx, optIn: true })).toBe(true);
    expect(idRequirement({ ...ctx, optIn: true })).toEqual([]);
  });

  it('OTP limits match the brief: 5 minutes, 3 guesses, a resend cooldown, per IP and per account', () => {
    const o = shieldPolicy().otp;
    expect(o.ttlSeconds).toBe(300);
    expect(o.maxAttempts).toBe(3);
    expect(o.resendCooldownSeconds).toBeGreaterThan(0);
    expect(o.sendsPerIpPerHour).toBeGreaterThan(0);
    expect(o.sendsPerAccountPerHour).toBeGreaterThan(0);
  });

  it('video introductions are OFF unless switched on, and the retention period is configurable', () => {
    expect(shieldPolicy().features.videoIntro).toBe(false);
    vi.stubEnv('SHIELD_VIDEO_INTRO', 'on');
    expect(shieldPolicy().features.videoIntro).toBe(true);
    expect(shieldPolicy().retention.reportedUserRecordDays).toBe(365);
    vi.stubEnv('SHIELD_REPORTED_RECORD_DAYS', '90');
    expect(shieldPolicy().retention.reportedUserRecordDays).toBe(90);
  });
});

describe('Layer 4 risk rules (rules only; the output is a flag for review, never a ban)', () => {
  const p = shieldPolicy();

  it('scores nothing for a calm account', () => {
    expect(scoreRisk(calm, p)).toEqual({ score: 0, flagged: false, reasons: [] });
  });

  it('records the reason code and weight of every rule that fires', () => {
    const r = scoreRisk({ ...calm, disposableEmail: true }, p);
    expect(r.reasons).toEqual([{ code: 'DISPOSABLE_EMAIL', weight: p.risk.weights.disposableEmail }]);
    expect(r.flagged).toBe(false); // one soft signal alone is not enough (shared networks are common)
  });

  it('sign-up velocity needs the limit, not one other sign-up', () => {
    expect(scoreRisk({ ...calm, signupsFromIp: p.risk.velocityLimit - 1 }, p).reasons).toEqual([]);
    expect(scoreRisk({ ...calm, signupsFromIp: p.risk.velocityLimit }, p).reasons.map((x) => x.code)).toEqual(['SIGNUP_VELOCITY_IP']);
    expect(scoreRisk({ ...calm, signupsFromDevice: p.risk.velocityLimit }, p).reasons.map((x) => x.code)).toEqual(['SIGNUP_VELOCITY_DEVICE']);
  });

  it('repeated failed OTPs fire only at the limit', () => {
    expect(scoreRisk({ ...calm, failedOtps: p.risk.failedOtpLimit - 1 }, p).reasons).toEqual([]);
    expect(scoreRisk({ ...calm, failedOtps: p.risk.failedOtpLimit }, p).reasons.map((x) => x.code)).toEqual(['REPEATED_OTP_FAILURES']);
  });

  it('flags for review when signals add up past the threshold', () => {
    const r = scoreRisk({ ...calm, disposableEmail: true, duplicateSelfie: true }, p);
    expect(r.score).toBe(p.risk.weights.disposableEmail + p.risk.weights.duplicateSelfie);
    expect(r.flagged).toBe(true);
  });

  it('a date-of-birth mismatch or a flagged identifier is enough on its own', () => {
    expect(scoreRisk({ ...calm, dobMismatch: true }, p).flagged).toBe(true);
    expect(scoreRisk({ ...calm, flaggedIdentifier: true }, p).flagged).toBe(true);
  });

  it('caps the score at 100 and is deterministic', () => {
    const all: RiskSignals = { signupsFromIp: 9, signupsFromDevice: 9, disposableEmail: true, duplicateSelfie: true, failedOtps: 99, dobMismatch: true, reportsAgainst: 4, flaggedIdentifier: true };
    expect(scoreRisk(all, p).score).toBe(100);
    expect(scoreRisk(all, p)).toEqual(scoreRisk(all, p));
  });
});

describe('disposable email blocklist (bundled open-source list, no API)', () => {
  it('blocks known throw-away domains and their sub-domains', () => {
    expect(isDisposableEmail('someone@mailinator.com')).toBe(true);
    expect(isDisposableEmail('SOMEONE@MailInator.com')).toBe(true);
    expect(isDisposableEmail('x@mail.mailinator.com')).toBe(true);
  });
  it('lets real providers through', () => {
    for (const e of ['a@gmail.com', 'a@outlook.com', 'a@proton.me', 'a@company.co.in']) expect(isDisposableEmail(e)).toBe(false);
  });
  it('handles junk input', () => {
    expect(isDisposableEmail('not-an-email')).toBe(false);
    expect(isDisposableEmail('')).toBe(false);
  });
});

describe('keyed hashes (nothing raw is stored)', () => {
  it('is deterministic per purpose and differs between purposes and values', () => {
    expect(emailHash('A@B.com ')).toBe(emailHash('a@b.com'));
    expect(keyedHash('ip', '1.2.3.4')).toBe(keyedHash('ip', '1.2.3.4'));
    expect(keyedHash('ip', 'x')).not.toBe(keyedHash('device', 'x'));
    expect(phoneHash('+919800000001')).not.toBe(phoneHash('+919800000002'));
    expect(emailHash('a@b.com')).toMatch(/^[0-9a-f]{64}$/);
  });
  it('binds a code hash to its challenge, so one cannot be replayed on another', () => {
    expect(codeHash('c1', '123456')).toBe(codeHash('c1', '123456'));
    expect(codeHash('c1', '123456')).not.toBe(codeHash('c2', '123456'));
    expect(codeHash('c1', '123456')).not.toBe(codeHash('c1', '123457'));
  });
  it('a changed key changes every hash (a dump alone cannot be matched against a phone list)', () => {
    const a = phoneHash('+919800000001');
    vi.stubEnv('SHIELD_HASH_KEY', 'another-key');
    expect(phoneHash('+919800000001')).not.toBe(a);
  });
  it('makes codes of the right shape and compares safely', () => {
    for (let i = 0; i < 50; i++) expect(randomCode(6)).toMatch(/^\d{6}$/);
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
  it('measures the distance between two selfie fingerprints in bits', () => {
    expect(signatureDistance('0000000000000000', '0000000000000000')).toBe(0);
    expect(signatureDistance('0000000000000000', 'ffffffffffffffff')).toBe(64);
    expect(signatureDistance('0000000000000001', '0000000000000003')).toBe(1);
  });
  it('masks what it logs', () => {
    expect(maskPhone('+919800000077')).not.toContain('980000007');
    expect(maskPhone('+919800000077').endsWith('77')).toBe(true);
    expect(maskEmail('alex@example.com')).toBe('a•••@example.com');
  });
});

describe('liveness challenge tracker (pure; no camera)', () => {
  const open = { blinkL: 0, blinkR: 0, smileL: 0, smileR: 0, yaw: 0 };
  it('a blink challenge needs two blinks', () => {
    const t = new ChallengeTracker('blink');
    t.update({ ...open, blinkL: 0.9, blinkR: 0.9 });
    t.update(open);
    expect(t.done).toBe(false);
    t.update({ ...open, blinkL: 0.9, blinkR: 0.9 });
    t.update(open);
    expect(t.done).toBe(true);
  });
  it('a held-shut eye is not a blink', () => {
    const t = new ChallengeTracker('blink');
    for (let i = 0; i < 20; i++) t.update({ ...open, blinkL: 0.9, blinkR: 0.9 });
    expect(t.done).toBe(false);
  });
  it('a head turn goes out and comes back', () => {
    const t = new ChallengeTracker('turn_head');
    t.update({ ...open, yaw: 30 });
    expect(t.done).toBe(false);
    t.update({ ...open, yaw: 2 });
    expect(t.done).toBe(true);
  });
  it('a smile has to be held for a few frames', () => {
    const t = new ChallengeTracker('smile');
    for (let i = 0; i < 5; i++) t.update({ ...open, smileL: 0.8, smileR: 0.8 });
    expect(t.done).toBe(false);
    t.update({ ...open, smileL: 0.8, smileR: 0.8 });
    expect(t.done).toBe(true);
  });
  it('reads a head turn from a rotation matrix', () => {
    const a = (30 * Math.PI) / 180;
    // column-major, rotation about the vertical axis
    const m = [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
    expect(Math.abs(yawDegrees(m))).toBeCloseTo(30, 5);
    expect(yawDegrees([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])).toBeCloseTo(0, 5);
  });
});
