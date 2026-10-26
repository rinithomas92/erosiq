ALTER TABLE "reports" ADD COLUMN "payload" jsonb;--> statement-breakpoint
ALTER TABLE "results" ADD COLUMN "session_scores" jsonb;--> statement-breakpoint
ALTER TABLE "results" ADD COLUMN "free_result" jsonb;--> statement-breakpoint
ALTER TABLE "results" ADD COLUMN "norms_version" text;--> statement-breakpoint
-- Math v5: participants may read the free result (overall Index, flag, anchors) and its norms version.
-- session_scores holds both perspectives and stays domain-only (no grant), like engine_result.
GRANT SELECT (free_result, norms_version) ON results TO erosiq_app;
