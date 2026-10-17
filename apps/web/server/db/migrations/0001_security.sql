-- ErosIQ security layer (technical architecture - mvp.md: "Privacy and security", "Data model").
-- Hand-written; runs as the owner role after 0000_init.
--
--   erosiq_app     the web app's per-request role. No BYPASSRLS, owns nothing. Sees only its own rows,
--                  and per-transaction identity comes from set_config('erosiq.user_id', $1, true).
--   erosiq_system  cross-user work run only by server/domain (completion gate, webhooks, cron,
--                  deletion). Explicit allow-all policies; every use is audit-logged by the domain.
--   erosiq_auth    Better Auth only: the five auth tables, nothing else (docs/decisions.md D-011).
--
-- Login and passwords are set per environment by server/db/scripts/roles.ts, never stored here.

-- ============================================================ roles
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'erosiq_app') THEN
    CREATE ROLE erosiq_app NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'erosiq_system') THEN
    CREATE ROLE erosiq_system NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'erosiq_auth') THEN
    CREATE ROLE erosiq_auth NOLOGIN NOBYPASSRLS;
  END IF;
END $$;
--> statement-breakpoint
-- The migration owner must be able to hand definer functions and views to erosiq_system.
GRANT erosiq_system TO CURRENT_USER;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO erosiq_app, erosiq_system, erosiq_auth;
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
--> statement-breakpoint

-- ============================================================ foreign keys drizzle can't express (cycles)
ALTER TABLE assessments ADD CONSTRAINT assessments_current_version_fk
  FOREIGN KEY (current_version_id) REFERENCES assessment_versions(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE custom_questions ADD CONSTRAINT custom_questions_session_fk
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE;
--> statement-breakpoint

-- ============================================================ helpers
CREATE FUNCTION app_user_id() RETURNS text
  LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('erosiq.user_id', true), '') $$;
--> statement-breakpoint
-- Immutable rows may only be removed by the account-deletion routine, run as erosiq_system with the flag set.
CREATE FUNCTION deletion_routine_active() RETURNS boolean
  LANGUAGE sql STABLE AS $$
    SELECT coalesce(current_setting('erosiq.deletion_routine', true), '') = 'on'
       AND pg_has_role(current_user, 'erosiq_system', 'MEMBER')
  $$;
--> statement-breakpoint
CREATE FUNCTION raise_immutable() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    RAISE EXCEPTION 'erosiq: % is immutable (% blocked)', TG_TABLE_NAME, TG_OP USING ERRCODE = 'EQ001';
  END $$;
--> statement-breakpoint
CREATE FUNCTION raise_immutable_unless_deleting() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF TG_OP = 'DELETE' AND deletion_routine_active() THEN RETURN OLD; END IF;
    RAISE EXCEPTION 'erosiq: % is immutable (% blocked)', TG_TABLE_NAME, TG_OP USING ERRCODE = 'EQ001';
  END $$;
--> statement-breakpoint

-- Cross-table checks used by policies. Owned by erosiq_system (below) so they read through its policies.
CREATE FUNCTION is_session_participant(sid uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = sid AND app_user_id() IS NOT NULL
        AND app_user_id() IN (s.participant_a_id, s.participant_b_id)
    )
  $$;
--> statement-breakpoint
CREATE FUNCTION session_results_visible(sid uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = sid AND s.state = 'RESULTS_READY' AND app_user_id() IS NOT NULL
        AND app_user_id() IN (s.participant_a_id, s.participant_b_id)
    )
  $$;
--> statement-breakpoint
CREATE FUNCTION session_entitled(sid uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT 1 FROM payment_entitlements e WHERE e.session_id = sid)
  $$;
--> statement-breakpoint

-- ============================================================ integrity and immutability triggers

-- Content: a questionnaire version and its items are never edited; a new questionnaire is a new version.
CREATE TRIGGER questionnaire_versions_immutable BEFORE UPDATE OR DELETE ON questionnaire_versions
  FOR EACH ROW EXECUTE FUNCTION raise_immutable();
--> statement-breakpoint
CREATE TRIGGER items_immutable BEFORE UPDATE OR DELETE ON items
  FOR EACH ROW EXECUTE FUNCTION raise_immutable();
--> statement-breakpoint

-- Scoring versions: config frozen once out of draft; status only moves forward; one live (unique index).
CREATE FUNCTION scoring_versions_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  DECLARE rank_old int; rank_new int;
  BEGIN
    IF TG_OP = 'DELETE' THEN
      IF OLD.status <> 'draft' THEN
        RAISE EXCEPTION 'erosiq: scoring version % is % and cannot be deleted', OLD.id, OLD.status USING ERRCODE = 'EQ001';
      END IF;
      RETURN OLD;
    END IF;
    IF OLD.status <> 'draft' AND (NEW.config IS DISTINCT FROM OLD.config OR NEW.config_sha256 IS DISTINCT FROM OLD.config_sha256 OR NEW.id <> OLD.id) THEN
      RAISE EXCEPTION 'erosiq: scoring version % config is frozen; create a new version', OLD.id USING ERRCODE = 'EQ001';
    END IF;
    rank_old := array_position(ARRAY['draft','approved','live','retired'], OLD.status::text);
    rank_new := array_position(ARRAY['draft','approved','live','retired'], NEW.status::text);
    IF rank_new < rank_old THEN
      RAISE EXCEPTION 'erosiq: scoring status cannot go from % to %', OLD.status, NEW.status USING ERRCODE = 'EQ002';
    END IF;
    -- Checked only on a status change, so deleting an approver's account (FK SET NULL) still works.
    IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'live') AND NEW.approved_by IS NULL THEN
      RAISE EXCEPTION 'erosiq: scoring version % needs an approver', NEW.id USING ERRCODE = 'EQ002';
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER scoring_versions_guard BEFORE UPDATE OR DELETE ON scoring_versions
  FOR EACH ROW EXECUTE FUNCTION scoring_versions_guard();
--> statement-breakpoint

-- 18+ gate on write (architecture: "18+ gate"). The ErosIQ ID never changes once issued.
CREATE FUNCTION profiles_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NEW.date_of_birth > (current_date - interval '18 years')::date THEN
      RAISE EXCEPTION 'erosiq: ErosIQ is for people 18 and over' USING ERRCODE = 'EQ018';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.eros_id <> OLD.eros_id THEN
      RAISE EXCEPTION 'erosiq: an ErosIQ ID never changes' USING ERRCODE = 'EQ001';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER profiles_guard BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION profiles_guard();
--> statement-breakpoint

-- Append-only records.
CREATE TRIGGER consents_append_only BEFORE UPDATE OR DELETE ON consents
  FOR EACH ROW EXECUTE FUNCTION raise_immutable_unless_deleting();
--> statement-breakpoint
CREATE TRIGGER audit_log_append_only BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION raise_immutable();
--> statement-breakpoint

-- Assessment versions: frozen on submit; editing creates a new version.
CREATE FUNCTION assessment_versions_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      IF OLD.status = 'SUBMITTED' AND NOT deletion_routine_active() THEN
        RAISE EXCEPTION 'erosiq: submitted assessment versions are immutable' USING ERRCODE = 'EQ001';
      END IF;
      RETURN OLD;
    END IF;
    IF OLD.status = 'SUBMITTED' THEN
      RAISE EXCEPTION 'erosiq: submitted assessment versions are immutable' USING ERRCODE = 'EQ001';
    END IF;
    IF NEW.user_id <> OLD.user_id OR NEW.assessment_id <> OLD.assessment_id OR NEW.version_no <> OLD.version_no
       OR NEW.questionnaire_version_id <> OLD.questionnaire_version_id THEN
      RAISE EXCEPTION 'erosiq: assessment version identity cannot change' USING ERRCODE = 'EQ001';
    END IF;
    IF NEW.status = 'SUBMITTED' THEN
      NEW.submitted_at := coalesce(NEW.submitted_at, now());
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER assessment_versions_guard BEFORE UPDATE OR DELETE ON assessment_versions
  FOR EACH ROW EXECUTE FUNCTION assessment_versions_guard();
--> statement-breakpoint
CREATE FUNCTION assessment_versions_owner_check() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM assessments a WHERE a.id = NEW.assessment_id AND a.user_id = NEW.user_id) THEN
      RAISE EXCEPTION 'erosiq: assessment version must belong to its owner''s assessment' USING ERRCODE = 'EQ003';
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER assessment_versions_owner_check BEFORE INSERT ON assessment_versions
  FOR EACH ROW EXECUTE FUNCTION assessment_versions_owner_check();
--> statement-breakpoint

-- Rows that belong to an assessment version: writable only while it is in progress, and only by its owner.
CREATE FUNCTION version_children_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  DECLARE v record;
  BEGIN
    IF TG_OP = 'DELETE' THEN
      SELECT status, user_id INTO v FROM assessment_versions WHERE id = OLD.assessment_version_id;
      IF FOUND AND v.status = 'SUBMITTED' AND NOT deletion_routine_active() THEN
        RAISE EXCEPTION 'erosiq: % rows of a submitted version are immutable', TG_TABLE_NAME USING ERRCODE = 'EQ001';
      END IF;
      RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' AND (NEW.assessment_version_id <> OLD.assessment_version_id OR NEW.user_id <> OLD.user_id) THEN
      RAISE EXCEPTION 'erosiq: % rows cannot move between versions', TG_TABLE_NAME USING ERRCODE = 'EQ001';
    END IF;
    SELECT status, user_id INTO v FROM assessment_versions WHERE id = NEW.assessment_version_id;
    IF NOT FOUND OR v.user_id <> NEW.user_id THEN
      RAISE EXCEPTION 'erosiq: % row must belong to its owner''s version', TG_TABLE_NAME USING ERRCODE = 'EQ003';
    END IF;
    IF v.status = 'SUBMITTED' THEN
      RAISE EXCEPTION 'erosiq: % rows of a submitted version are immutable', TG_TABLE_NAME USING ERRCODE = 'EQ001';
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER responses_guard BEFORE INSERT OR UPDATE OR DELETE ON responses
  FOR EACH ROW EXECUTE FUNCTION version_children_guard();
--> statement-breakpoint
CREATE TRIGGER priority_profiles_guard BEFORE INSERT OR UPDATE OR DELETE ON priority_profiles
  FOR EACH ROW EXECUTE FUNCTION version_children_guard();
--> statement-breakpoint
CREATE TRIGGER boundary_declarations_guard BEFORE INSERT OR UPDATE OR DELETE ON boundary_declarations
  FOR EACH ROW EXECUTE FUNCTION version_children_guard();
--> statement-breakpoint

-- Custom questions: wording is versioned (edit = new row); only archiving changes a row. Caps: 5 personal,
-- 3 per session (Math v4 "Shrink, then cap"; architecture: custom_questions).
CREATE FUNCTION custom_questions_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  DECLARE n int;
  BEGIN
    IF TG_OP = 'UPDATE' THEN
      IF (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status') OR NOT (OLD.status = 'active' AND NEW.status = 'archived') THEN
        RAISE EXCEPTION 'erosiq: custom questions change only by a new version or by archiving' USING ERRCODE = 'EQ001';
      END IF;
      RETURN NEW;
    END IF;
    IF NEW.scope = 'personal' THEN
      SELECT count(DISTINCT lineage_id) INTO n FROM custom_questions
        WHERE owner_id = NEW.owner_id AND scope = 'personal' AND status = 'active' AND lineage_id <> NEW.lineage_id;
      IF n >= 5 THEN
        RAISE EXCEPTION 'erosiq: at most 5 personal custom questions' USING ERRCODE = 'EQ004';
      END IF;
    ELSE
      SELECT count(DISTINCT lineage_id) INTO n FROM custom_questions
        WHERE session_id = NEW.session_id AND status = 'active' AND lineage_id <> NEW.lineage_id;
      IF n >= 3 THEN
        RAISE EXCEPTION 'erosiq: at most 3 session questions' USING ERRCODE = 'EQ004';
      END IF;
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER custom_questions_guard BEFORE INSERT OR UPDATE ON custom_questions
  FOR EACH ROW EXECUTE FUNCTION custom_questions_guard();
--> statement-breakpoint

-- Session lifecycle (PRD §22 states; architecture "Session, report and payment lifecycle"). The domain
-- uses guarded updates; this trigger is the database's own refusal of any illegal jump.
CREATE FUNCTION sessions_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  DECLARE ok boolean;
  BEGIN
    IF NEW.participant_a_id <> OLD.participant_a_id
       OR (OLD.participant_b_id IS NOT NULL AND NEW.participant_b_id IS DISTINCT FROM OLD.participant_b_id) THEN
      RAISE EXCEPTION 'erosiq: session participants cannot change' USING ERRCODE = 'EQ001';
    END IF;
    IF NEW.state <> OLD.state THEN
      ok := (OLD.state, NEW.state) IN (
        ('INVITE_CREATED', 'WAITING_FOR_JOIN'), ('INVITE_CREATED', 'CANCELLED'), ('INVITE_CREATED', 'EXPIRED'),
        ('WAITING_FOR_JOIN', 'JOINED'), ('WAITING_FOR_JOIN', 'DECLINED'), ('WAITING_FOR_JOIN', 'CANCELLED'), ('WAITING_FOR_JOIN', 'EXPIRED'),
        ('JOINED', 'WAITING_FOR_ASSESSMENT'), ('JOINED', 'CANCELLED'),
        ('WAITING_FOR_ASSESSMENT', 'READY_FOR_ANALYSIS'), ('WAITING_FOR_ASSESSMENT', 'CANCELLED'),
        ('READY_FOR_ANALYSIS', 'ANALYZING'),
        ('ANALYZING', 'RESULTS_READY'), ('ANALYZING', 'FAILED'),
        ('FAILED', 'ANALYZING')
      );
      IF NOT ok THEN
        RAISE EXCEPTION 'erosiq: session cannot go from % to %', OLD.state, NEW.state USING ERRCODE = 'EQ002';
      END IF;
      IF NEW.state = 'JOINED' AND NEW.participant_b_id IS NULL THEN
        RAISE EXCEPTION 'erosiq: a joined session needs its second participant' USING ERRCODE = 'EQ002';
      END IF;
    END IF;
    IF NEW.report_state <> OLD.report_state THEN
      ok := (OLD.report_state, NEW.report_state) IN (
        ('LOCKED', 'GENERATING'), ('GENERATING', 'READY'), ('GENERATING', 'FAILED'), ('FAILED', 'GENERATING')
      );
      IF NOT ok OR NEW.state <> 'RESULTS_READY' THEN
        RAISE EXCEPTION 'erosiq: report cannot go from % to % in session state %', OLD.report_state, NEW.report_state, NEW.state USING ERRCODE = 'EQ002';
      END IF;
      IF OLD.report_state = 'LOCKED' AND NOT EXISTS (SELECT 1 FROM payment_entitlements e WHERE e.session_id = NEW.id) THEN
        RAISE EXCEPTION 'erosiq: reports unlock only after a verified payment' USING ERRCODE = 'EQ005';
      END IF;
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER sessions_guard BEFORE UPDATE ON sessions
  FOR EACH ROW EXECUTE FUNCTION sessions_guard();
--> statement-breakpoint
CREATE FUNCTION sessions_insert_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NEW.state <> 'INVITE_CREATED' OR NEW.report_state <> 'LOCKED' THEN
      RAISE EXCEPTION 'erosiq: sessions start as INVITE_CREATED / LOCKED' USING ERRCODE = 'EQ002';
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER sessions_insert_guard BEFORE INSERT ON sessions
  FOR EACH ROW EXECUTE FUNCTION sessions_insert_guard();
--> statement-breakpoint

-- Snapshots: exactly the two participants, each a submitted version of their own; never changed.
CREATE FUNCTION session_snapshots_insert_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM sessions s WHERE s.id = NEW.session_id AND NEW.participant_id IN (s.participant_a_id, s.participant_b_id)
    ) THEN
      RAISE EXCEPTION 'erosiq: snapshot participant is not in this session' USING ERRCODE = 'EQ003';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM assessment_versions v
      WHERE v.id = NEW.assessment_version_id AND v.user_id = NEW.participant_id AND v.status = 'SUBMITTED'
    ) THEN
      RAISE EXCEPTION 'erosiq: snapshots freeze a submitted version of the participant''s own assessment' USING ERRCODE = 'EQ003';
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER session_snapshots_insert_guard BEFORE INSERT ON session_snapshots
  FOR EACH ROW EXECUTE FUNCTION session_snapshots_insert_guard();
--> statement-breakpoint
CREATE TRIGGER session_snapshots_immutable BEFORE UPDATE OR DELETE ON session_snapshots
  FOR EACH ROW EXECUTE FUNCTION raise_immutable_unless_deleting();
--> statement-breakpoint

-- Results: written once, inside the ANALYZING transaction (completion gate step 5), never updated.
CREATE FUNCTION results_insert_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM sessions s WHERE s.id = NEW.session_id AND s.state = 'ANALYZING') THEN
      RAISE EXCEPTION 'erosiq: results are written only while the session is ANALYZING' USING ERRCODE = 'EQ002';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM session_snapshots WHERE id = NEW.snapshot_a_id AND session_id = NEW.session_id)
       OR NOT EXISTS (SELECT 1 FROM session_snapshots WHERE id = NEW.snapshot_b_id AND session_id = NEW.session_id)
       OR NEW.snapshot_a_id = NEW.snapshot_b_id THEN
      RAISE EXCEPTION 'erosiq: a result must cite both of its session''s snapshots' USING ERRCODE = 'EQ003';
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER results_insert_guard BEFORE INSERT ON results
  FOR EACH ROW EXECUTE FUNCTION results_insert_guard();
--> statement-breakpoint
CREATE TRIGGER results_immutable BEFORE UPDATE OR DELETE ON results
  FOR EACH ROW EXECUTE FUNCTION raise_immutable_unless_deleting();
--> statement-breakpoint

-- Reports exist only after entitlement (one verified payment unlocks both).
CREATE FUNCTION reports_insert_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM payment_entitlements e WHERE e.session_id = NEW.session_id) THEN
      RAISE EXCEPTION 'erosiq: reports are created only after entitlement' USING ERRCODE = 'EQ005';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM sessions s WHERE s.id = NEW.session_id AND NEW.owner_id IN (s.participant_a_id, s.participant_b_id)
    ) THEN
      RAISE EXCEPTION 'erosiq: report owner is not in this session' USING ERRCODE = 'EQ003';
    END IF;
    RETURN NEW;
  END $$;
--> statement-breakpoint
CREATE TRIGGER reports_insert_guard BEFORE INSERT ON reports
  FOR EACH ROW EXECUTE FUNCTION reports_insert_guard();
--> statement-breakpoint
CREATE TRIGGER payment_entitlements_immutable BEFORE UPDATE OR DELETE ON payment_entitlements
  FOR EACH ROW EXECUTE FUNCTION raise_immutable_unless_deleting();
--> statement-breakpoint

-- ============================================================ partner display card
-- A partner needs the other person's first name and avatar, never their DOB, gender or orientation.
-- Owned by erosiq_system so it reads profiles through the system policy; the WHERE clause is the limit.
CREATE VIEW profile_cards WITH (security_barrier = true) AS
  SELECT p.user_id, p.first_name, p.avatar_key, p.eros_id
  FROM profiles p
  WHERE app_user_id() IS NOT NULL AND (
    p.user_id = app_user_id()
    OR EXISTS (
      SELECT 1 FROM sessions s
      WHERE (s.participant_a_id = app_user_id() AND s.participant_b_id = p.user_id)
         OR (s.participant_b_id = app_user_id() AND s.participant_a_id = p.user_id)
    )
  );
--> statement-breakpoint

-- ============================================================ row-level security
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles','consents','questionnaire_versions','items','scoring_versions','assessments','assessment_versions',
    'responses','priority_profiles','boundary_declarations','custom_questions','sessions','invitations',
    'session_snapshots','session_custom_answers','results','constraint_flags','reports','payment_orders',
    'payment_entitlements','webhook_events','notifications','events','audit_log'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY system_all ON %I TO erosiq_system USING (true) WITH CHECK (true)', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO erosiq_system', t);
  END LOOP;
END $$;
--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO erosiq_system;
--> statement-breakpoint

-- Content is readable by everyone signed in.
GRANT SELECT ON questionnaire_versions, items, scoring_versions TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_read ON questionnaire_versions FOR SELECT TO erosiq_app USING (true);
--> statement-breakpoint
CREATE POLICY app_read ON items FOR SELECT TO erosiq_app USING (true);
--> statement-breakpoint
CREATE POLICY app_read ON scoring_versions FOR SELECT TO erosiq_app USING (status IN ('approved', 'live', 'retired'));
--> statement-breakpoint

-- Owner-only rows: responses, versions, priorities, boundaries and custom questions are readable only by their owner.
GRANT SELECT, INSERT, UPDATE ON profiles TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON profiles TO erosiq_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
GRANT SELECT, INSERT ON consents TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON consents TO erosiq_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON assessments TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON assessments TO erosiq_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON assessment_versions TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON assessment_versions TO erosiq_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON responses, priority_profiles, boundary_declarations TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON responses TO erosiq_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
CREATE POLICY app_own ON priority_profiles TO erosiq_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
CREATE POLICY app_own ON boundary_declarations TO erosiq_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON custom_questions TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON custom_questions TO erosiq_app USING (owner_id = app_user_id()) WITH CHECK (owner_id = app_user_id());
--> statement-breakpoint

-- Sessions: participants read; every state change goes through server/domain as erosiq_system.
GRANT SELECT ON sessions TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_participant ON sessions FOR SELECT TO erosiq_app
  USING (app_user_id() IN (participant_a_id, participant_b_id));
--> statement-breakpoint
GRANT SELECT ON invitations TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON invitations FOR SELECT TO erosiq_app
  USING (created_by = app_user_id() OR claimed_by = app_user_id());
--> statement-breakpoint
-- session_snapshots: no app access at all (system only).

-- B's answers to A's questions and both people's section 17 answers: visible only to whoever gave them.
GRANT SELECT, INSERT, UPDATE ON session_custom_answers TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON session_custom_answers TO erosiq_app
  USING (answerer_id = app_user_id())
  WITH CHECK (answerer_id = app_user_id() AND is_session_participant(session_id));
--> statement-breakpoint

-- Results: both participants, only once RESULTS_READY, and never the full EngineResult (directional
-- scores stay internal): the app role is granted the derived columns only.
GRANT SELECT (id, session_id, pair_band, balance_band, dimension_bands, has_consideration,
              questionnaire_version_id, scoring_version_id, engine_build, created_at) ON results TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_participant ON results FOR SELECT TO erosiq_app USING (session_results_visible(session_id));
--> statement-breakpoint
GRANT SELECT ON constraint_flags TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON constraint_flags FOR SELECT TO erosiq_app USING (owner_id = app_user_id());
--> statement-breakpoint
GRANT SELECT ON reports TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON reports FOR SELECT TO erosiq_app
  USING (owner_id = app_user_id() AND session_entitled(session_id));
--> statement-breakpoint

-- Payments: the payer sees their orders; both participants see the unlock. Writes are webhook/domain only.
GRANT SELECT ON payment_orders TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON payment_orders FOR SELECT TO erosiq_app USING (payer_id = app_user_id());
--> statement-breakpoint
GRANT SELECT ON payment_entitlements TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_participant ON payment_entitlements FOR SELECT TO erosiq_app USING (is_session_participant(session_id));
--> statement-breakpoint
-- webhook_events and audit_log: no app access.

GRANT SELECT, UPDATE (read_at) ON notifications TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_own ON notifications TO erosiq_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
-- Analytics events: write-only from the app; no free text (CHECK on name).
GRANT INSERT ON events TO erosiq_app;
--> statement-breakpoint
GRANT USAGE ON SEQUENCE events_id_seq TO erosiq_app;
--> statement-breakpoint
CREATE POLICY app_insert ON events FOR INSERT TO erosiq_app WITH CHECK (true);
--> statement-breakpoint

GRANT SELECT ON profile_cards TO erosiq_app;
--> statement-breakpoint

-- Better Auth: its own role, its own tables only. The app role cannot read emails or tokens.
GRANT SELECT, INSERT, UPDATE, DELETE ON "user", "session", account, verification, rate_limit TO erosiq_auth;
--> statement-breakpoint
-- The deletion routine (erosiq_system) removes the auth user, which cascades through every user-owned row.
GRANT SELECT, DELETE ON "user", "session", account TO erosiq_system;
--> statement-breakpoint

-- Hand the definer functions and the view to erosiq_system so they read through its policies.
ALTER FUNCTION is_session_participant(uuid) OWNER TO erosiq_system;
--> statement-breakpoint
ALTER FUNCTION session_results_visible(uuid) OWNER TO erosiq_system;
--> statement-breakpoint
ALTER FUNCTION session_entitled(uuid) OWNER TO erosiq_system;
--> statement-breakpoint
ALTER VIEW profile_cards OWNER TO erosiq_system;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION is_session_participant(uuid), session_results_visible(uuid), session_entitled(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION is_session_participant(uuid), session_results_visible(uuid), session_entitled(uuid) TO erosiq_app, erosiq_system;
