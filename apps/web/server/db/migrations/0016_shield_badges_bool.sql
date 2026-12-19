-- shield_badges: a missing ID outcome is "no", never null.
CREATE OR REPLACE VIEW shield_badges WITH (security_barrier = true) AS
  SELECT p.user_id,
         (p.level = 'PASSED') AS passed,
         (p.phone_verified_at IS NOT NULL) AS phone_verified,
         (p.liveness_passed_at IS NOT NULL) AS live_person_verified,
         coalesce(p.id_outcome = 'VERIFIED', false) AS identity_verified
  FROM shield_profiles p
  WHERE app_user_id() IS NOT NULL AND (
    p.user_id = app_user_id()
    OR EXISTS (
      SELECT 1 FROM sessions s
      WHERE (s.participant_a_id = app_user_id() AND s.participant_b_id = p.user_id)
         OR (s.participant_b_id = app_user_id() AND s.participant_a_id = p.user_id)
    )
  );
