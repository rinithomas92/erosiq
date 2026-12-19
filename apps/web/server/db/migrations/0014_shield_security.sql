-- ErosShield security layer. Hand-written; runs as the owner role after 0013_shield_tables.
--   * Row-level security is forced on every shield table. erosiq_system (server/domain) may do anything; every use is
--     audit-logged by withSystem. erosiq_app (a person's own request) may read only its own shield_profiles row.
--   * Reports, blocks, cases, appeals, risk assessments and the audit log are system-only: the reported person can
--     never read who reported them, through any query.
--   * A partner sees a person's badges only through the shield_badges view: three yes/no badges and "passed", never data.
--   * shield_audit_log is append-only. A PASSED level needs the three layers on the row.

ALTER TABLE shield_profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_profiles FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_otp_challenges ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_otp_challenges FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_liveness_challenges ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_liveness_challenges FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_attempts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_attempts FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_risk_assessments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_risk_assessments FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_flagged_identifiers ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_flagged_identifiers FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_reports ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_reports FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_blocks ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_blocks FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_review_cases ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_review_cases FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_audit_log ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_audit_log FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_appeals ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_appeals FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_video_intros ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE shield_video_intros FORCE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY system_all ON shield_profiles TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_otp_challenges TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_liveness_challenges TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_attempts TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_risk_assessments TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_flagged_identifiers TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_reports TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_blocks TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_review_cases TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_audit_log TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_appeals TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY system_all ON shield_video_intros TO erosiq_system USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON
  shield_profiles, shield_otp_challenges, shield_liveness_challenges, shield_attempts, shield_risk_assessments,
  shield_flagged_identifiers, shield_reports, shield_blocks, shield_review_cases, shield_appeals, shield_video_intros
  TO erosiq_system;
--> statement-breakpoint
-- The audit log: insert and read only, for the system role.
GRANT SELECT, INSERT ON shield_audit_log TO erosiq_system;
--> statement-breakpoint
GRANT USAGE, SELECT ON SEQUENCE shield_attempts_id_seq, shield_audit_log_id_seq TO erosiq_system;
--> statement-breakpoint

-- A person reads their own ErosShield row (status, which layers are done). Nothing else.
CREATE POLICY app_own ON shield_profiles FOR SELECT TO erosiq_app USING (user_id = app_user_id());
--> statement-breakpoint
GRANT SELECT (user_id, level, policy_version, phone_verified_at, email_verified_at, selfie_consent_at, id_consent_at,
              liveness_passed_at, id_opt_in, id_required, id_outcome, id_verified_at, passed_at, created_at)
  ON shield_profiles TO erosiq_app;
--> statement-breakpoint

-- Badges: what the other person in a connection (or the person themselves) may see. Yes/no only.
CREATE VIEW shield_badges WITH (security_barrier = true) AS
  SELECT p.user_id,
         (p.level = 'PASSED') AS passed,
         (p.phone_verified_at IS NOT NULL) AS phone_verified,
         (p.liveness_passed_at IS NOT NULL) AS live_person_verified,
         (p.id_outcome = 'VERIFIED') AS identity_verified
  FROM shield_profiles p
  WHERE app_user_id() IS NOT NULL AND (
    p.user_id = app_user_id()
    OR EXISTS (
      SELECT 1 FROM sessions s
      WHERE (s.participant_a_id = app_user_id() AND s.participant_b_id = p.user_id)
         OR (s.participant_b_id = app_user_id() AND s.participant_a_id = p.user_id)
    )
  );
--> statement-breakpoint
ALTER VIEW shield_badges OWNER TO erosiq_system;
--> statement-breakpoint
GRANT SELECT ON shield_badges TO erosiq_app;
--> statement-breakpoint

-- Append-only audit log.
CREATE TRIGGER shield_audit_log_append_only BEFORE UPDATE OR DELETE ON shield_audit_log
  FOR EACH ROW EXECUTE FUNCTION raise_immutable();
--> statement-breakpoint

-- PASSED needs phone, email and live-person proof on the row, and updated_at moves. A database rule, not just a code rule.
CREATE FUNCTION shield_profiles_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NEW.level = 'PASSED' AND (NEW.phone_verified_at IS NULL OR NEW.email_verified_at IS NULL OR NEW.liveness_passed_at IS NULL) THEN
      RAISE EXCEPTION 'erosiq: PASSED needs phone, email and live-person verification' USING ERRCODE = 'EQ002';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER shield_profiles_guard BEFORE INSERT OR UPDATE ON shield_profiles
  FOR EACH ROW EXECUTE FUNCTION shield_profiles_guard();
