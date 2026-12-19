// ErosShield (verification and safety) tables.
// Privacy by design: no selfie, video frame or ID image is ever stored. Only results (pass/fail, time, method,
// confidence), keyed hashes and a low-resolution perceptual signature of the selfie. Row-level security and
// triggers are in 0014_shield_security.sql. Every table here is written by server/domain only.
import { sql } from 'drizzle-orm';
import { bigserial, boolean, check, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { sessions } from './app';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const userRef = (name: string) => text(name).references(() => user.id, { onDelete: 'cascade' });
const created = () => ts('created_at').notNull().defaultNow();

export const shieldLevel = pgEnum('shield_level', ['NOT_STARTED', 'IN_PROGRESS', 'PASSED', 'NEEDS_REVIEW', 'RESTRICTED']);
export const shieldChannel = pgEnum('shield_channel', ['phone', 'email']);
export const shieldReportCategory = pgEnum('shield_report_category', ['IMPERSONATION', 'COERCION', 'HARASSMENT', 'SUSPICIOUS']);
export const shieldReportStatus = pgEnum('shield_report_status', ['OPEN', 'REVIEWING', 'CLOSED']);
export const shieldCaseStatus = pgEnum('shield_case_status', ['OPEN', 'APPROVED', 'MORE_VERIFICATION', 'RESTRICTED']);
export const shieldIntroStatus = pgEnum('shield_intro_status', ['REQUESTED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'COMPLETED']);

/** One row per person: where they are in ErosShield and the outcome of each layer. No images, ever. */
export const shieldProfiles = pgTable(
  'shield_profiles',
  {
    userId: userRef('user_id').primaryKey(),
    level: shieldLevel('level').notNull().default('NOT_STARTED'),
    policyVersion: integer('policy_version').notNull().default(1),
    /** Keyed HMAC-SHA256 of the normalised phone / email (never the value itself). */
    phoneHash: text('phone_hash'),
    emailHash: text('email_hash'),
    phoneVerifiedAt: ts('phone_verified_at'),
    emailVerifiedAt: ts('email_verified_at'),
    selfieConsentAt: ts('selfie_consent_at'),
    idConsentAt: ts('id_consent_at'),
    livenessPassedAt: ts('liveness_passed_at'),
    livenessMethod: text('liveness_method'),
    livenessConfidence: real('liveness_confidence'),
    /** 64-bit perceptual fingerprint (16 hex chars) of the selfie: not reversible to an image; catches reused photos only. */
    selfieSignature: text('selfie_signature'),
    /** The person asked for the Identity Verified badge, or a rule asked them to verify an ID. */
    idOptIn: boolean('id_opt_in').notNull().default(false),
    idRequired: boolean('id_required').notNull().default(false),
    /** VERIFIED | INCONCLUSIVE | MISMATCH; null before an ID check. A confirmed under-18 is never stored (the account is removed). */
    idOutcome: text('id_outcome'),
    idVerifiedAt: ts('id_verified_at'),
    idMethod: text('id_method'),
    idConfidence: real('id_confidence'),
    signupIpHash: text('signup_ip_hash'),
    deviceHash: text('device_hash'),
    /** A reviewer approved this person: stands in for the live-selfie layer (for example no camera). */
    reviewerApprovedAt: ts('reviewer_approved_at'),
    passedAt: ts('passed_at'),
    createdAt: created(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('shield_profiles_ip_idx').on(t.signupIpHash, t.createdAt),
    index('shield_profiles_device_idx').on(t.deviceHash, t.createdAt),
    index('shield_profiles_selfie_idx').on(t.selfieSignature),
    index('shield_profiles_phone_idx').on(t.phoneHash),
    index('shield_profiles_email_idx').on(t.emailHash),
    check('shield_profiles_signature', sql`${t.selfieSignature} IS NULL OR ${t.selfieSignature} ~ '^[0-9a-f]{16}$'`),
  ],
);

/** A code sent to prove possession of a phone or email. Only a hash of the code is kept. Purged after a day. */
export const shieldOtpChallenges = pgTable(
  'shield_otp_challenges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userRef('user_id').notNull(),
    channel: shieldChannel('channel').notNull(),
    targetHash: text('target_hash').notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull(),
    expiresAt: ts('expires_at').notNull(),
    consumedAt: ts('consumed_at'),
    createdAt: created(),
  },
  (t) => [index('shield_otp_user_idx').on(t.userId, t.channel, t.createdAt)],
);

/** A one-time liveness challenge: the server's nonce the browser must echo back. */
export const shieldLivenessChallenges = pgTable(
  'shield_liveness_challenges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userRef('user_id').notNull(),
    kind: text('kind').notNull(),
    expiresAt: ts('expires_at').notNull(),
    consumedAt: ts('consumed_at'),
    createdAt: created(),
  },
  (t) => [index('shield_liveness_user_idx').on(t.userId, t.createdAt)],
);

/** Result log: layer, outcome, method, confidence, time. Used for repeated-failure signals. No payloads. */
export const shieldAttempts = pgTable(
  'shield_attempts',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: userRef('user_id').notNull(),
    layer: text('layer').notNull(),
    outcome: text('outcome').notNull(),
    method: text('method'),
    confidence: real('confidence'),
    createdAt: created(),
  },
  (t) => [index('shield_attempts_user_idx').on(t.userId, t.layer, t.createdAt), check('shield_attempts_layer', sql`${t.layer} ~ '^[a-z_]{1,32}$'`)],
);

/** Rule-based risk assessments, with the reasons a reviewer needs. Reasons are rule codes and weights, never PII. */
export const shieldRiskAssessments = pgTable(
  'shield_risk_assessments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userRef('user_id').notNull(),
    score: integer('score').notNull(),
    flagged: boolean('flagged').notNull(),
    reasons: jsonb('reasons').notNull(),
    policyVersion: integer('policy_version').notNull(),
    createdAt: created(),
  },
  (t) => [index('shield_risk_user_idx').on(t.userId, t.createdAt)],
);

/** What is left of a reported (or under-18) person after their account is deleted: keyed hashes, a category, dates. */
export const shieldFlaggedIdentifiers = pgTable(
  'shield_flagged_identifiers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').notNull(),
    category: text('category'),
    phoneHash: text('phone_hash'),
    emailHash: text('email_hash'),
    createdAt: created(),
    expiresAt: ts('expires_at').notNull(),
  },
  (t) => [
    index('shield_flagged_phone_idx').on(t.phoneHash),
    index('shield_flagged_email_idx').on(t.emailHash),
    check('shield_flagged_kind', sql`${t.kind} in ('REPORTED', 'UNDER_18')`),
  ],
);

/** A user's report about another person. The reported person can never read these rows (system role only). */
export const shieldReports = pgTable(
  'shield_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Set null when the reporter deletes their account: the report stays, without a name. */
    reporterId: text('reporter_id').references(() => user.id, { onDelete: 'set null' }),
    /** Set null when the reported person deletes theirs: a minimal record stays in shield_flagged_identifiers. */
    reportedId: text('reported_id').references(() => user.id, { onDelete: 'set null' }),
    sessionId: uuid('session_id').references(() => sessions.id, { onDelete: 'set null' }),
    category: shieldReportCategory('category').notNull(),
    noteEnc: text('note_enc'),
    keyVersion: smallint('key_version'),
    status: shieldReportStatus('status').notNull().default('OPEN'),
    createdAt: created(),
    closedAt: ts('closed_at'),
  },
  (t) => [index('shield_reports_reported_idx').on(t.reportedId), index('shield_reports_status_idx').on(t.status, t.createdAt)],
);

export const shieldBlocks = pgTable(
  'shield_blocks',
  {
    blockerId: userRef('blocker_id').notNull(),
    blockedId: userRef('blocked_id').notNull(),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] }), check('shield_blocks_distinct', sql`${t.blockerId} <> ${t.blockedId}`)],
);

/** One row per flagged or reported person that a reviewer needs to look at. */
export const shieldReviewCases = pgTable(
  'shield_review_cases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userRef('user_id').notNull(),
    source: text('source').notNull(),
    status: shieldCaseStatus('status').notNull().default('OPEN'),
    /** Rule codes only (never personal data), copied from the risk assessment or the report category. */
    reasons: jsonb('reasons').notNull(),
    openedAt: ts('opened_at').notNull().defaultNow(),
    resolvedAt: ts('resolved_at'),
    resolvedBy: text('resolved_by').references(() => user.id, { onDelete: 'set null' }),
  },
  (t) => [index('shield_cases_status_idx').on(t.status, t.openedAt), index('shield_cases_user_idx').on(t.userId)],
);

/** Append-only (trigger): who did what to whom, when and why. Holds user ids only. */
export const shieldAuditLog = pgTable('shield_audit_log', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  actorId: text('actor_id'),
  action: text('action').notNull(),
  targetUserId: text('target_user_id'),
  caseId: uuid('case_id'),
  reason: text('reason'),
  meta: jsonb('meta'),
  createdAt: created(),
});

export const shieldAppeals = pgTable(
  'shield_appeals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userRef('user_id').notNull(),
    messageEnc: text('message_enc').notNull(),
    keyVersion: smallint('key_version').notNull(),
    open: boolean('open').notNull().default(true),
    createdAt: created(),
    resolvedAt: ts('resolved_at'),
  },
  (t) => [index('shield_appeals_user_idx').on(t.userId, t.createdAt)],
);

/** Verified interaction (Layer 5), feature-flagged off. A refusal is a normal answer, not evidence of anything. */
export const shieldVideoIntros = pgTable(
  'shield_video_intros',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    requesterId: userRef('requester_id').notNull(),
    responderId: userRef('responder_id').notNull(),
    status: shieldIntroStatus('status').notNull().default('REQUESTED'),
    providerRef: text('provider_ref'),
    createdAt: created(),
    respondedAt: ts('responded_at'),
  },
  (t) => [index('shield_intros_requester_idx').on(t.requesterId, t.createdAt), index('shield_intros_session_idx').on(t.sessionId)],
);
