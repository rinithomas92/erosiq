-- ErosShield: a reviewer's approval, or a verified ID, can stand in for the live-selfie layer (for example when someone
-- has no camera). Phone and email are always needed. The badges still say exactly what was done: "Live Person Verified"
-- needs a real liveness pass.
ALTER TABLE shield_profiles ADD COLUMN reviewer_approved_at timestamp with time zone;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION shield_profiles_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NEW.level = 'PASSED' AND (
         NEW.phone_verified_at IS NULL OR NEW.email_verified_at IS NULL
         OR (NEW.liveness_passed_at IS NULL AND NEW.id_outcome IS DISTINCT FROM 'VERIFIED' AND NEW.reviewer_approved_at IS NULL)
       ) THEN
      RAISE EXCEPTION 'erosiq: PASSED needs phone, email and a live-person check (or a verified ID, or a reviewer approval)' USING ERRCODE = 'EQ002';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END $$;
