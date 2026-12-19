// The 24 application tables (technical architecture - mvp.md, "Data model").
// Row-level security, roles, immutability and state-transition triggers live in the hand-written SQL
// migration `0001_security.sql`; this file only defines structure.
import { sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { user } from './auth';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const userRef = (name: string) => text(name).references(() => user.id, { onDelete: 'cascade' });
const created = () => ts('created_at').notNull().defaultNow();

// ---------------------------------------------------------------- enums
export const consentKind = pgEnum('consent_kind', ['privacy_notice', 'terms', 'assessment_notice', 'research', 'shield_selfie', 'shield_id']);
export const scoringStatus = pgEnum('scoring_status', ['draft', 'approved', 'live', 'retired']);
export const assessmentStatus = pgEnum('assessment_status', ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']);
export const versionStatus = pgEnum('assessment_version_status', ['IN_PROGRESS', 'SUBMITTED']);
export const specialCode = pgEnum('response_code', ['NSP', 'WILD', 'UNSURE', 'PNS']);
export const boundarySeverity = pgEnum('boundary_severity', ['DOESNT_MATTER', 'PREFER', 'VERY_IMPORTANT', 'NON_NEGOTIABLE']);
export const boundaryConfirmation = pgEnum('boundary_confirmation', ['FIRM', 'REVIEW_FIRST']);
export const customScope = pgEnum('custom_question_scope', ['personal', 'session']);
export const customFormat = pgEnum('custom_question_format', ['yes_no', 'single_choice', 'scale', 'free_text']);
export const customDirection = pgEnum('custom_question_direction', ['at_least', 'about', 'at_most']);
export const customStatus = pgEnum('custom_question_status', ['active', 'archived']);
/** PRD §22 states (aligned summary p.3; docs/decisions.md D-010). */
export const sessionState = pgEnum('session_state', [
  'INVITE_CREATED',
  'WAITING_FOR_JOIN',
  'JOINED',
  'WAITING_FOR_ASSESSMENT',
  'READY_FOR_ANALYSIS',
  'ANALYZING',
  'RESULTS_READY',
  'DECLINED',
  'CANCELLED',
  'EXPIRED',
  'FAILED',
]);
export const reportState = pgEnum('report_state', ['LOCKED', 'GENERATING', 'READY', 'FAILED']);
export const invitationStatus = pgEnum('invitation_status', ['PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED']);
export const sessionAnswerKind = pgEnum('session_answer_kind', ['custom_question', 'session_question', 'section_17']);
export const constraintState = pgEnum('constraint_state', ['DISCUSS', 'SOFT', 'HARD']);
export const orderStatus = pgEnum('payment_order_status', ['created', 'paid', 'failed', 'expired', 'duplicate', 'refunded']);
// Session bill (docs/plans/couple-report-v2.md, Phase 4): one bill per session, paid in one or two parts.
export const billStatus = pgEnum('session_bill_status', ['UNPAID', 'HALF_PAID', 'PAID']);
export const orderShare = pgEnum('payment_order_share', ['HALF', 'FULL', 'REST']);
export const refundReason = pgEnum('refund_reason', ['DUPLICATE', 'EXCESS', 'ABANDONED_HALF', 'SESSION_CANCELLED']);
export const refundStatus = pgEnum('refund_status', ['PENDING', 'DONE']);
export const nudgeKind = pgEnum('nudge_kind', ['AUTO', 'MANUAL']);

// ---------------------------------------------------------------- identity
export const profiles = pgTable(
  'profiles',
  {
    userId: userRef('user_id').primaryKey(),
    firstName: text('first_name').notNull(),
    /** 18+ is enforced by a trigger on write (architecture: 18+ gate). */
    dateOfBirth: date('date_of_birth', { mode: 'string' }).notNull(),
    gender: text('gender'),
    /** Private: never shown to a partner (Branding: Profile setup "private orientation"). */
    orientation: text('orientation'),
    /** TODO(PRD summary p.8 "relationship-intention options"; Milestone 3): option list pending (D-006). */
    relationshipIntention: text('relationship_intention'),
    avatarKey: text('avatar_key').notNull().default('avatar-01'),
    photoKey: text('photo_key'),
    /** One reminder email 3 days after joining, if their part is unfinished (architecture: Notifications). Opt-out. */
    reminderEmails: boolean('reminder_emails').notNull().default(true),
    erosId: text('eros_id').notNull().unique(),
    createdAt: created(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [check('eros_id_format', sql`${t.erosId} ~ '^ER-[0-9A-HJKMNP-TV-Z]{5}$'`)],
);

export const consents = pgTable(
  'consents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userRef('user_id').notNull(),
    kind: consentKind('kind').notNull(),
    documentVersion: text('document_version').notNull(),
    granted: boolean('granted').notNull(),
    createdAt: created(),
  },
  (t) => [index('consents_user_idx').on(t.userId)],
);

// ---------------------------------------------------------------- content
export const questionnaireVersions = pgTable('questionnaire_versions', {
  id: text('id').primaryKey(),
  sourceSha256: text('source_sha256').notNull(),
  itemCount: integer('item_count').notNull(),
  createdAt: created(),
});

export const items = pgTable(
  'items',
  {
    questionnaireVersionId: text('questionnaire_version_id')
      .notNull()
      .references(() => questionnaireVersions.id),
    itemId: text('item_id').notNull(),
    sortOrder: integer('sort_order').notNull(),
    section: integer('section').notNull(),
    stage: text('stage').notNull(),
    format: text('format').notNull(),
    /** Full generated ItemDef (packages/content/generated). */
    definition: jsonb('definition').notNull(),
  },
  (t) => [primaryKey({ columns: [t.questionnaireVersionId, t.itemId] })],
);

export const scoringVersions = pgTable(
  'scoring_versions',
  {
    id: text('id').primaryKey(),
    config: jsonb('config').notNull(),
    configSha256: text('config_sha256').notNull(),
    status: scoringStatus('status').notNull().default('draft'),
    approvedBy: text('approved_by').references(() => user.id, { onDelete: 'set null' }),
    approvedAt: ts('approved_at'),
    createdAt: created(),
  },
  (t) => [uniqueIndex('scoring_versions_one_live').on(t.status).where(sql`${t.status} = 'live'`)],
);

// ---------------------------------------------------------------- assessment
export const assessments = pgTable('assessments', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: userRef('user_id').notNull().unique(),
  currentVersionId: uuid('current_version_id'),
  status: assessmentStatus('status').notNull().default('NOT_STARTED'),
  createdAt: created(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const assessmentVersions = pgTable(
  'assessment_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    assessmentId: uuid('assessment_id')
      .notNull()
      .references(() => assessments.id, { onDelete: 'cascade' }),
    userId: userRef('user_id').notNull(),
    versionNo: integer('version_no').notNull(),
    questionnaireVersionId: text('questionnaire_version_id')
      .notNull()
      .references(() => questionnaireVersions.id),
    status: versionStatus('status').notNull().default('IN_PROGRESS'),
    submittedAt: ts('submitted_at'),
    createdAt: created(),
  },
  (t) => [
    unique('assessment_versions_no').on(t.assessmentId, t.versionNo),
    index('assessment_versions_user_idx').on(t.userId),
  ],
);

export const responses = pgTable(
  'responses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    assessmentVersionId: uuid('assessment_version_id')
      .notNull()
      .references(() => assessmentVersions.id, { onDelete: 'cascade' }),
    userId: userRef('user_id').notNull(),
    itemId: text('item_id').notNull(),
    /** Matrix row key ('' for single items), e.g. '5.12' row 'space', '12.7' row 'a'. */
    rowKey: text('row_key').notNull().default(''),
    /** Option code, list of codes (multi-select) or null when `code` or `valueEnc` carries the answer. */
    value: jsonb('value'),
    code: specialCode('code'),
    /** Free text (16.1) only: AES-256-GCM ciphertext (architecture: Immutability rules). */
    valueEnc: text('value_enc'),
    keyVersion: smallint('key_version'),
    /** Response time for the careless-responding check (Math v4 §1.1). */
    responseMs: integer('response_ms'),
    answeredAt: ts('answered_at').notNull().defaultNow(),
  },
  (t) => [
    unique('responses_one_per_row').on(t.assessmentVersionId, t.itemId, t.rowKey),
    index('responses_user_idx').on(t.userId),
    check('responses_has_answer', sql`num_nonnulls(${t.value}, ${t.code}, ${t.valueEnc}) >= 1`),
  ],
);

export const priorityProfiles = pgTable('priority_profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  assessmentVersionId: uuid('assessment_version_id')
    .notNull()
    .unique()
    .references(() => assessmentVersions.id, { onDelete: 'cascade' }),
  userId: userRef('user_id').notNull(),
  /** 15.1 ratings keyed INT, PSY, AFF, VAL, CON, SPI, PN. */
  ratings: jsonb('ratings').notNull(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const boundaryDeclarations = pgTable(
  'boundary_declarations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    assessmentVersionId: uuid('assessment_version_id')
      .notNull()
      .references(() => assessmentVersions.id, { onDelete: 'cascade' }),
    userId: userRef('user_id').notNull(),
    /** 12.7 row a–m. */
    rowKey: text('row_key').notNull(),
    severity: boundarySeverity('severity').notNull(),
    /** 15.2: unconfirmed non-negotiables are treated as Very important (Math v4 §4.1). */
    confirmation: boundaryConfirmation('confirmation'),
    confirmedAt: ts('confirmed_at'),
  },
  (t) => [
    unique('boundary_one_per_row').on(t.assessmentVersionId, t.rowKey),
    check('boundary_row_key', sql`${t.rowKey} ~ '^[a-m]$'`),
  ],
);

// ---------------------------------------------------------------- custom questions
export const customQuestions = pgTable(
  'custom_questions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: userRef('owner_id').notNull(),
    scope: customScope('scope').notNull(),
    sessionId: uuid('session_id'),
    /** Edits create new versions; lineage ties them together. */
    lineageId: uuid('lineage_id').notNull(),
    versionNo: integer('version_no').notNull().default(1),
    textEnc: text('text_enc').notNull(),
    keyVersion: smallint('key_version').notNull(),
    format: customFormat('format').notNull(),
    options: jsonb('options'),
    /** A's acceptable answers. Never shown to B (Math v4: Custom questions). */
    acceptable: jsonb('acceptable'),
    direction: customDirection('direction'),
    /** Importance i on [0, 1]. */
    importance: real('importance').notNull(),
    /** "This is a limit for me" (Math v4 custom questions): an unmet limit raises a consideration. */
    isLimit: boolean('is_limit').notNull().default(false),
    constructTag: text('construct_tag'),
    templateId: text('template_id'),
    status: customStatus('status').notNull().default('active'),
    createdAt: created(),
  },
  (t) => [
    unique('custom_questions_version').on(t.lineageId, t.versionNo),
    index('custom_questions_owner_idx').on(t.ownerId),
    check('custom_questions_session_scope', sql`(${t.scope} = 'session') = (${t.sessionId} IS NOT NULL)`),
    check('custom_questions_importance', sql`${t.importance} >= 0 AND ${t.importance} <= 1`),
  ],
);

// ---------------------------------------------------------------- sessions
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    participantAId: userRef('participant_a_id').notNull(),
    participantBId: text('participant_b_id').references(() => user.id, { onDelete: 'cascade' }),
    /** least(a,b) || ':' || greatest(a,b); one active session per unordered pair. */
    pairKey: text('pair_key').generatedAlwaysAs(
      sql`CASE WHEN participant_b_id IS NULL THEN NULL ELSE least(participant_a_id, participant_b_id) || ':' || greatest(participant_a_id, participant_b_id) END`,
    ),
    /** The readable number shown as CS-<n> (starts at 1001). */
    publicNo: integer('public_no').generatedAlwaysAsIdentity({ startWith: 1001 }),
    state: sessionState('state').notNull().default('INVITE_CREATED'),
    reportState: reportState('report_state').notNull().default('LOCKED'),
    questionnaireVersionId: text('questionnaire_version_id').references(() => questionnaireVersions.id),
    scoringVersionId: text('scoring_version_id').references(() => scoringVersions.id),
    engineBuild: text('engine_build'),
    createdAt: created(),
    joinedAt: ts('joined_at'),
    readyAt: ts('ready_at'),
    resultsAt: ts('results_at'),
    endedAt: ts('ended_at'),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [
    check('sessions_distinct_participants', sql`${t.participantBId} IS NULL OR ${t.participantBId} <> ${t.participantAId}`),
    uniqueIndex('sessions_one_active_per_pair')
      .on(t.pairKey)
      .where(sql`${t.state} NOT IN ('RESULTS_READY', 'DECLINED', 'CANCELLED', 'EXPIRED')`),
    index('sessions_a_idx').on(t.participantAId),
    index('sessions_b_idx').on(t.participantBId),
  ],
);

export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    createdBy: userRef('created_by').notNull(),
    /** SHA-256 of the random token; the token itself is never stored. */
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: ts('expires_at').notNull(),
    status: invitationStatus('status').notNull().default('PENDING'),
    claimedBy: text('claimed_by').references(() => user.id, { onDelete: 'set null' }),
    claimedAt: ts('claimed_at'),
    inviteeEmailEnc: text('invitee_email_enc'),
    /** The inviter's optional name for this person ("only for your list"), encrypted. */
    inviteeLabelEnc: text('invitee_label_enc'),
    /** The token, encrypted, so the inviter can copy the same link again; lookups use token_hash. */
    tokenEnc: text('token_enc'),
    keyVersion: smallint('key_version'),
    createdAt: created(),
  },
  (t) => [index('invitations_session_idx').on(t.sessionId)],
);

export const sessionSnapshots = pgTable(
  'session_snapshots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    participantId: userRef('participant_id').notNull(),
    assessmentVersionId: uuid('assessment_version_id')
      .notNull()
      .references(() => assessmentVersions.id, { onDelete: 'cascade' }),
    priorities: jsonb('priorities').notNull(),
    boundaries: jsonb('boundaries').notNull(),
    customQuestions: jsonb('custom_questions').notNull(),
    /** Profile relationship intention at freeze time (branch rules and row g; D-048, D-049). */
    intention: text('intention'),
    /** Median response time of the frozen version (Math v4 §1.1 fast-responding check). */
    medianResponseMs: integer('median_response_ms'),
    createdAt: created(),
  },
  (t) => [unique('snapshots_one_per_participant').on(t.sessionId, t.participantId)],
);

export const sessionCustomAnswers = pgTable(
  'session_custom_answers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    answererId: userRef('answerer_id').notNull(),
    kind: sessionAnswerKind('kind').notNull(),
    /** custom_questions.id, or the item id ('17.4') for section 17. */
    questionRef: text('question_ref').notNull(),
    rowKey: text('row_key').notNull().default(''),
    value: jsonb('value'),
    code: specialCode('code'),
    valueEnc: text('value_enc'),
    keyVersion: smallint('key_version'),
    answeredAt: ts('answered_at').notNull().defaultNow(),
  },
  (t) => [unique('session_answers_one').on(t.sessionId, t.answererId, t.kind, t.questionRef, t.rowKey)],
);

// ---------------------------------------------------------------- results
export const results = pgTable(
  'results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .unique()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    /** Full-precision EngineResult. Never selectable by the app role (column grant), only by domain. */
    engineResult: jsonb('engine_result').notNull(),
    pairBand: text('pair_band').notNull(),
    balanceBand: text('balance_band').notNull(),
    /** Six shared dimension bands/ranges, confidence and consideration markers. */
    dimensionBands: jsonb('dimension_bands').notNull(),
    hasConsideration: boolean('has_consideration').notNull(),
    /** Math v5 SessionScores (both perspectives, every internal value). Domain only: never granted to the app role. */
    sessionScores: jsonb('session_scores'),
    /** The free Compatibility Map (v5 Layer 6.9): overall Index, consideration flag, signature anchors. Readable by participants. */
    freeResult: jsonb('free_result'),
    normsVersion: text('norms_version'),
    questionnaireVersionId: text('questionnaire_version_id')
      .notNull()
      .references(() => questionnaireVersions.id),
    scoringVersionId: text('scoring_version_id')
      .notNull()
      .references(() => scoringVersions.id),
    engineBuild: text('engine_build').notNull(),
    snapshotAId: uuid('snapshot_a_id').notNull(),
    snapshotBId: uuid('snapshot_b_id').notNull(),
    createdAt: created(),
  },
  (t) => [
    foreignKey({ columns: [t.snapshotAId], foreignColumns: [sessionSnapshots.id] }).onDelete('cascade'),
    foreignKey({ columns: [t.snapshotBId], foreignColumns: [sessionSnapshots.id] }).onDelete('cascade'),
  ],
);

export const constraintFlags = pgTable(
  'constraint_flags',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    resultId: uuid('result_id')
      .notNull()
      .references(() => results.id, { onDelete: 'cascade' }),
    ownerId: userRef('owner_id').notNull(),
    state: constraintState('state').notNull(),
    dimension: text('dimension').notNull(),
    /** Fixed, reviewed copy ID (Math v4 §4.4: constraint copy is never generated). */
    copyId: text('copy_id').notNull(),
    createdAt: created(),
  },
  (t) => [index('constraint_flags_owner_idx').on(t.ownerId)],
);

export const reports = pgTable(
  'reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    ownerId: userRef('owner_id').notNull(),
    copyIds: jsonb('copy_ids').notNull(),
    copyVersion: text('copy_version').notNull(),
    /** Math v5 Layer 6.8: this person's disclosure-filtered report payload (report_payloads in the v5 doc). */
    payload: jsonb('payload'),
    generatedAt: ts('generated_at').notNull().defaultNow(),
  },
  (t) => [unique('reports_one_per_owner').on(t.sessionId, t.ownerId)],
);

// Couple report v2 (docs/plans/couple-report-v2.md): one Together report per session and one private report per
// person, written once after the bill is paid and never changed. Each row is stamped with the template, copy
// and illustration versions it was written with, so old sessions keep rendering as they were.
export const coupleReports = pgTable('couple_reports', {
  sessionId: uuid('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  payload: jsonb('payload').notNull(),
  templateVersion: text('template_version').notNull(),
  copyVersion: text('copy_version').notNull(),
  illustrationVersion: text('illustration_version').notNull(),
  generatedAt: ts('generated_at').notNull().defaultNow(),
});

export const privateReports = pgTable(
  'private_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    ownerId: userRef('owner_id').notNull(),
    payload: jsonb('payload').notNull(),
    templateVersion: text('template_version').notNull(),
    copyVersion: text('copy_version').notNull(),
    illustrationVersion: text('illustration_version').notNull(),
    generatedAt: ts('generated_at').notNull().defaultNow(),
  },
  (t) => [unique('private_reports_one_per_owner').on(t.sessionId, t.ownerId)],
);

// ---------------------------------------------------------------- payments
export const paymentOrders = pgTable('payment_orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  razorpayOrderId: text('razorpay_order_id').notNull().unique(),
  razorpayPaymentId: text('razorpay_payment_id'),
  sessionId: uuid('session_id').references(() => sessions.id, { onDelete: 'set null' }),
  /** Kept (set null on deletion) for one year of payment records (DPDP; architecture: Payments). */
  payerId: text('payer_id').references(() => user.id, { onDelete: 'set null' }),
  amountPaise: integer('amount_paise').notNull(),
  /** Which part of the session bill this order pays (HALF: my half, FULL: all of it, REST: what is left after my half). */
  share: orderShare('share').notNull().default('FULL'),
  currency: text('currency').notNull().default('INR'),
  status: orderStatus('status').notNull().default('created'),
  createdAt: created(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

/** One bill per session. paid_paise only ever moves through the verified-webhook transaction, under a row lock. */
export const sessionBills = pgTable('session_bills', {
  sessionId: uuid('session_id')
    .primaryKey()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  pricePaise: integer('price_paise').notNull(),
  paidPaise: integer('paid_paise').notNull().default(0),
  status: billStatus('status').notNull().default('UNPAID'),
  /** When the first part was captured: the clock for the day-7 offer and the day-30 refund. */
  firstPaidAt: ts('first_paid_at'),
  offerSentAt: ts('offer_sent_at'),
  createdAt: created(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
}, (t) => [check('session_bills_paid_range', sql`${t.paidPaise} >= 0 and ${t.paidPaise} <= ${t.pricePaise}`)]);

/** "{name} paid their half" (AUTO, once) and the manual nudge (at most once per 24 hours, twice per bill). */
/**
 * Review and confirm: one row per person per session, written when they confirm their summary. It records which
 * assessment version they confirmed, so later profile edits never change this session. Both rows unlock the analysis.
 */
export const sessionConfirmations = pgTable(
  'session_confirmations',
  {
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    userId: userRef('user_id').notNull(),
    assessmentVersionId: uuid('assessment_version_id')
      .notNull()
      .references(() => assessmentVersions.id, { onDelete: 'cascade' }),
    confirmedAt: ts('confirmed_at').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.userId] })],
);

export const nudges = pgTable(
  'nudges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    fromUser: userRef('from_user').notNull(),
    kind: nudgeKind('kind').notNull().default('MANUAL'),
    sentAt: ts('sent_at').notNull().defaultNow(),
  },
  (t) => [index('nudges_session_idx').on(t.sessionId)],
);

/** Every refund, with its reason. Created in the same transaction as the decision; the provider call follows. */
export const refunds = pgTable(
  'refunds',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => paymentOrders.id),
    sessionId: uuid('session_id').references(() => sessions.id, { onDelete: 'set null' }),
    payerId: text('payer_id').references(() => user.id, { onDelete: 'set null' }),
    amountPaise: integer('amount_paise').notNull(),
    reason: refundReason('reason').notNull(),
    status: refundStatus('status').notNull().default('PENDING'),
    providerRefundId: text('provider_refund_id'),
    createdAt: created(),
    doneAt: ts('done_at'),
  },
  (t) => [index('refunds_order_idx').on(t.orderId), check('refunds_positive', sql`${t.amountPaise} > 0`)],
);

export const paymentEntitlements = pgTable('payment_entitlements', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** One unlock per pair. */
  sessionId: uuid('session_id')
    .notNull()
    .unique()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  orderId: uuid('order_id')
    .notNull()
    .unique()
    .references(() => paymentOrders.id),
  unlockedAt: ts('unlocked_at').notNull().defaultNow(),
});

export const webhookEvents = pgTable('webhook_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventId: text('event_id').notNull().unique(),
  eventType: text('event_type').notNull(),
  payloadSha256: text('payload_sha256').notNull(),
  receivedAt: ts('received_at').notNull().defaultNow(),
  processedAt: ts('processed_at'),
});

// ---------------------------------------------------------------- operations
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: userRef('user_id').notNull(),
    /** Fixed kinds only; no free text and no relationship detail (architecture: Notifications). */
    kind: text('kind').notNull(),
    sessionId: uuid('session_id').references(() => sessions.id, { onDelete: 'cascade' }),
    readAt: ts('read_at'),
    createdAt: created(),
  },
  (t) => [
    index('notifications_user_idx').on(t.userId),
    check('notifications_kind', sql`${t.kind} ~ '^[a-z_]{1,48}$'`),
  ],
);

export const events = pgTable(
  'events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    /** Event names only, never answer content or free text. */
    name: text('name').notNull(),
    sessionState: sessionState('session_state'),
    occurredAt: ts('occurred_at').notNull().defaultNow(),
  },
  (t) => [check('events_name', sql`${t.name} ~ '^[a-z][a-z0-9_.]{1,63}$'`), index('events_name_idx').on(t.name, t.occurredAt)],
);

export const auditLog = pgTable('audit_log', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  actorId: text('actor_id'),
  action: text('action').notNull(),
  targetType: text('target_type'),
  targetId: text('target_id'),
  meta: jsonb('meta'),
  createdAt: created(),
});
