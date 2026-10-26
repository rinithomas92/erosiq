CREATE TABLE "couple_reports" (
	"session_id" uuid PRIMARY KEY NOT NULL,
	"payload" jsonb NOT NULL,
	"template_version" text NOT NULL,
	"copy_version" text NOT NULL,
	"illustration_version" text NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "private_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"owner_id" text NOT NULL,
	"payload" jsonb NOT NULL,
	"template_version" text NOT NULL,
	"copy_version" text NOT NULL,
	"illustration_version" text NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "private_reports_one_per_owner" UNIQUE("session_id","owner_id")
);
--> statement-breakpoint
ALTER TABLE "couple_reports" ADD CONSTRAINT "couple_reports_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_reports" ADD CONSTRAINT "private_reports_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_reports" ADD CONSTRAINT "private_reports_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

-- Couple report v2: both tables are written once, after the bill is paid, and never changed. Only the
-- account-deletion routine may remove rows. Reads: the couple report by the two participants once the session
-- is entitled; a private report by its owner alone (anyone else sees no row, so the app answers 404).
ALTER TABLE couple_reports ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE couple_reports FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE private_reports ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE private_reports FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY system_all ON couple_reports TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON private_reports TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON couple_reports, private_reports TO erosiq_system;
--> statement-breakpoint
GRANT SELECT ON couple_reports, private_reports TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_participant ON couple_reports FOR SELECT TO erosiq_app
  USING (is_session_participant(session_id) AND session_entitled(session_id));
--> statement-breakpoint
CREATE POLICY app_own ON private_reports FOR SELECT TO erosiq_app
  USING (owner_id = app_user_id() AND session_entitled(session_id));
--> statement-breakpoint
CREATE TRIGGER couple_reports_immutable BEFORE UPDATE OR DELETE ON couple_reports
  FOR EACH ROW EXECUTE FUNCTION raise_immutable_unless_deleting();
--> statement-breakpoint
CREATE TRIGGER private_reports_immutable BEFORE UPDATE OR DELETE ON private_reports
  FOR EACH ROW EXECUTE FUNCTION raise_immutable_unless_deleting();
