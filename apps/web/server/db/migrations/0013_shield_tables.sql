CREATE TYPE "public"."shield_case_status" AS ENUM('OPEN', 'APPROVED', 'MORE_VERIFICATION', 'RESTRICTED');--> statement-breakpoint
CREATE TYPE "public"."shield_channel" AS ENUM('phone', 'email');--> statement-breakpoint
CREATE TYPE "public"."shield_intro_status" AS ENUM('REQUESTED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'COMPLETED');--> statement-breakpoint
CREATE TYPE "public"."shield_level" AS ENUM('NOT_STARTED', 'IN_PROGRESS', 'PASSED', 'NEEDS_REVIEW', 'RESTRICTED');--> statement-breakpoint
CREATE TYPE "public"."shield_report_category" AS ENUM('IMPERSONATION', 'COERCION', 'HARASSMENT', 'SUSPICIOUS');--> statement-breakpoint
CREATE TYPE "public"."shield_report_status" AS ENUM('OPEN', 'REVIEWING', 'CLOSED');--> statement-breakpoint
ALTER TYPE "public"."consent_kind" ADD VALUE 'shield_selfie';--> statement-breakpoint
ALTER TYPE "public"."consent_kind" ADD VALUE 'shield_id';--> statement-breakpoint
CREATE TABLE "shield_appeals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"message_enc" text NOT NULL,
	"key_version" smallint NOT NULL,
	"open" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "shield_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"layer" text NOT NULL,
	"outcome" text NOT NULL,
	"method" text,
	"confidence" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shield_attempts_layer" CHECK ("shield_attempts"."layer" ~ '^[a-z_]{1,32}$')
);
--> statement-breakpoint
CREATE TABLE "shield_audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"target_user_id" text,
	"case_id" uuid,
	"reason" text,
	"meta" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shield_blocks" (
	"blocker_id" text NOT NULL,
	"blocked_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shield_blocks_blocker_id_blocked_id_pk" PRIMARY KEY("blocker_id","blocked_id"),
	CONSTRAINT "shield_blocks_distinct" CHECK ("shield_blocks"."blocker_id" <> "shield_blocks"."blocked_id")
);
--> statement-breakpoint
CREATE TABLE "shield_flagged_identifiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"category" text,
	"phone_hash" text,
	"email_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "shield_flagged_kind" CHECK ("shield_flagged_identifiers"."kind" in ('REPORTED', 'UNDER_18'))
);
--> statement-breakpoint
CREATE TABLE "shield_liveness_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shield_otp_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"channel" "shield_channel" NOT NULL,
	"target_hash" text NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shield_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"level" "shield_level" DEFAULT 'NOT_STARTED' NOT NULL,
	"policy_version" integer DEFAULT 1 NOT NULL,
	"phone_hash" text,
	"email_hash" text,
	"phone_verified_at" timestamp with time zone,
	"email_verified_at" timestamp with time zone,
	"selfie_consent_at" timestamp with time zone,
	"id_consent_at" timestamp with time zone,
	"liveness_passed_at" timestamp with time zone,
	"liveness_method" text,
	"liveness_confidence" real,
	"selfie_signature" text,
	"id_opt_in" boolean DEFAULT false NOT NULL,
	"id_required" boolean DEFAULT false NOT NULL,
	"id_outcome" text,
	"id_verified_at" timestamp with time zone,
	"id_method" text,
	"id_confidence" real,
	"signup_ip_hash" text,
	"device_hash" text,
	"passed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shield_profiles_signature" CHECK ("shield_profiles"."selfie_signature" IS NULL OR "shield_profiles"."selfie_signature" ~ '^[0-9a-f]{16}$')
);
--> statement-breakpoint
CREATE TABLE "shield_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" text,
	"reported_id" text,
	"session_id" uuid,
	"category" "shield_report_category" NOT NULL,
	"note_enc" text,
	"key_version" smallint,
	"status" "shield_report_status" DEFAULT 'OPEN' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "shield_review_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text NOT NULL,
	"status" "shield_case_status" DEFAULT 'OPEN' NOT NULL,
	"reasons" jsonb NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" text
);
--> statement-breakpoint
CREATE TABLE "shield_risk_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"score" integer NOT NULL,
	"flagged" boolean NOT NULL,
	"reasons" jsonb NOT NULL,
	"policy_version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shield_video_intros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"requester_id" text NOT NULL,
	"responder_id" text NOT NULL,
	"status" "shield_intro_status" DEFAULT 'REQUESTED' NOT NULL,
	"provider_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"responded_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "shield_appeals" ADD CONSTRAINT "shield_appeals_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_attempts" ADD CONSTRAINT "shield_attempts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_blocks" ADD CONSTRAINT "shield_blocks_blocker_id_user_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_blocks" ADD CONSTRAINT "shield_blocks_blocked_id_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_liveness_challenges" ADD CONSTRAINT "shield_liveness_challenges_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_otp_challenges" ADD CONSTRAINT "shield_otp_challenges_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_profiles" ADD CONSTRAINT "shield_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_reports" ADD CONSTRAINT "shield_reports_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_reports" ADD CONSTRAINT "shield_reports_reported_id_user_id_fk" FOREIGN KEY ("reported_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_reports" ADD CONSTRAINT "shield_reports_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_review_cases" ADD CONSTRAINT "shield_review_cases_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_review_cases" ADD CONSTRAINT "shield_review_cases_resolved_by_user_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_risk_assessments" ADD CONSTRAINT "shield_risk_assessments_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_video_intros" ADD CONSTRAINT "shield_video_intros_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_video_intros" ADD CONSTRAINT "shield_video_intros_requester_id_user_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shield_video_intros" ADD CONSTRAINT "shield_video_intros_responder_id_user_id_fk" FOREIGN KEY ("responder_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shield_appeals_user_idx" ON "shield_appeals" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "shield_attempts_user_idx" ON "shield_attempts" USING btree ("user_id","layer","created_at");--> statement-breakpoint
CREATE INDEX "shield_flagged_phone_idx" ON "shield_flagged_identifiers" USING btree ("phone_hash");--> statement-breakpoint
CREATE INDEX "shield_flagged_email_idx" ON "shield_flagged_identifiers" USING btree ("email_hash");--> statement-breakpoint
CREATE INDEX "shield_liveness_user_idx" ON "shield_liveness_challenges" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "shield_otp_user_idx" ON "shield_otp_challenges" USING btree ("user_id","channel","created_at");--> statement-breakpoint
CREATE INDEX "shield_profiles_ip_idx" ON "shield_profiles" USING btree ("signup_ip_hash","created_at");--> statement-breakpoint
CREATE INDEX "shield_profiles_device_idx" ON "shield_profiles" USING btree ("device_hash","created_at");--> statement-breakpoint
CREATE INDEX "shield_profiles_selfie_idx" ON "shield_profiles" USING btree ("selfie_signature");--> statement-breakpoint
CREATE INDEX "shield_profiles_phone_idx" ON "shield_profiles" USING btree ("phone_hash");--> statement-breakpoint
CREATE INDEX "shield_profiles_email_idx" ON "shield_profiles" USING btree ("email_hash");--> statement-breakpoint
CREATE INDEX "shield_reports_reported_idx" ON "shield_reports" USING btree ("reported_id");--> statement-breakpoint
CREATE INDEX "shield_reports_status_idx" ON "shield_reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "shield_cases_status_idx" ON "shield_review_cases" USING btree ("status","opened_at");--> statement-breakpoint
CREATE INDEX "shield_cases_user_idx" ON "shield_review_cases" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "shield_risk_user_idx" ON "shield_risk_assessments" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "shield_intros_requester_idx" ON "shield_video_intros" USING btree ("requester_id","created_at");--> statement-breakpoint
CREATE INDEX "shield_intros_session_idx" ON "shield_video_intros" USING btree ("session_id");