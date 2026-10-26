CREATE TYPE "public"."session_bill_status" AS ENUM('UNPAID', 'HALF_PAID', 'PAID');--> statement-breakpoint
CREATE TYPE "public"."nudge_kind" AS ENUM('AUTO', 'MANUAL');--> statement-breakpoint
CREATE TYPE "public"."payment_order_share" AS ENUM('HALF', 'FULL', 'REST');--> statement-breakpoint
CREATE TYPE "public"."refund_reason" AS ENUM('DUPLICATE', 'EXCESS', 'ABANDONED_HALF', 'SESSION_CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."refund_status" AS ENUM('PENDING', 'DONE');--> statement-breakpoint
CREATE TABLE "nudges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"from_user" text NOT NULL,
	"kind" "nudge_kind" DEFAULT 'MANUAL' NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"session_id" uuid,
	"payer_id" text,
	"amount_paise" integer NOT NULL,
	"reason" "refund_reason" NOT NULL,
	"status" "refund_status" DEFAULT 'PENDING' NOT NULL,
	"provider_refund_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"done_at" timestamp with time zone,
	CONSTRAINT "refunds_positive" CHECK ("refunds"."amount_paise" > 0)
);
--> statement-breakpoint
CREATE TABLE "session_bills" (
	"session_id" uuid PRIMARY KEY NOT NULL,
	"price_paise" integer NOT NULL,
	"paid_paise" integer DEFAULT 0 NOT NULL,
	"status" "session_bill_status" DEFAULT 'UNPAID' NOT NULL,
	"first_paid_at" timestamp with time zone,
	"offer_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_bills_paid_range" CHECK ("session_bills"."paid_paise" >= 0 and "session_bills"."paid_paise" <= "session_bills"."price_paise")
);
--> statement-breakpoint
ALTER TABLE "payment_orders" ADD COLUMN "share" "payment_order_share" DEFAULT 'FULL' NOT NULL;--> statement-breakpoint
ALTER TABLE "nudges" ADD CONSTRAINT "nudges_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nudges" ADD CONSTRAINT "nudges_from_user_user_id_fk" FOREIGN KEY ("from_user") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_order_id_payment_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."payment_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payer_id_user_id_fk" FOREIGN KEY ("payer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_bills" ADD CONSTRAINT "session_bills_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "nudges_session_idx" ON "nudges" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "refunds_order_idx" ON "refunds" USING btree ("order_id");--> statement-breakpoint

-- Session bill: row-level security like every other payment table. Writes are system-role only (the verified
-- webhook transaction and the daily job); participants may read their session's bill. Nudges and refunds
-- are system-only: people see them only through the typed bill view.
ALTER TABLE session_bills ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE session_bills FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE nudges ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE nudges FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE refunds FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY system_all ON session_bills TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON nudges TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON refunds TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON session_bills, nudges, refunds TO erosiq_system;
--> statement-breakpoint
GRANT SELECT ON session_bills TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_participant ON session_bills FOR SELECT TO erosiq_app USING (is_session_participant(session_id));
