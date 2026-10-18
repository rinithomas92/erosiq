-- 18+ is judged on the calendar date in India (launch market), matching the app's check (docs/decisions.md D-043).
-- Without this, someone turning 18 today in IST is refused for up to 5.5 hours while UTC is still on yesterday.
CREATE OR REPLACE FUNCTION profiles_guard() RETURNS trigger
  LANGUAGE plpgsql AS $$
  BEGIN
    IF NEW.date_of_birth > ((now() AT TIME ZONE 'Asia/Kolkata')::date - interval '18 years')::date THEN
      RAISE EXCEPTION 'erosiq: ErosIQ is for people 18 and over' USING ERRCODE = 'EQ018';
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.eros_id <> OLD.eros_id THEN
      RAISE EXCEPTION 'erosiq: an ErosIQ ID never changes' USING ERRCODE = 'EQ001';
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
  END $$;
