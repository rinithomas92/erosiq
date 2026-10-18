ALTER TABLE "invitations" ADD COLUMN "invitee_label_enc" text;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "token_enc" text;--> statement-breakpoint
ALTER TABLE "session_snapshots" ADD COLUMN "intention" text;--> statement-breakpoint
ALTER TABLE "session_snapshots" ADD COLUMN "median_response_ms" integer;