-- Partners may also see an optional profile photo (architecture: "Files"; D-075). Same rows as before: the
-- caller and people they share a connection with. Still never date of birth, gender or orientation.
CREATE OR REPLACE VIEW profile_cards WITH (security_barrier = true) AS
  SELECT p.user_id, p.first_name, p.avatar_key, p.eros_id, p.photo_key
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
ALTER VIEW profile_cards OWNER TO erosiq_system;
--> statement-breakpoint
GRANT SELECT ON profile_cards TO erosiq_app;
