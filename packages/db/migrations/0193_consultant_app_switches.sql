-- 0193 What the consultant app shows (VISIT-22, EXP-01, D-175)
-- Each agency chooses. Null: never chosen, which counts as on, so the settings
-- import may fill it from the agency's own file and never undo a choice.
ALTER TABLE app.agency_settings
  ADD COLUMN drive_times boolean,
  ADD COLUMN pay_miles boolean;

-- EXP-02: miles can be typed for a facility session too, so a paid session is
-- locked against new ones, as a paid visit is.
CREATE OR REPLACE FUNCTION app.trip_paid_locked() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  DECLARE
    trip record;
  BEGIN
    IF TG_OP = 'INSERT' THEN trip := NEW; ELSE trip := OLD; END IF;
    IF EXISTS (SELECT 1 FROM app.visits v WHERE v.tenant_id = trip.tenant_id AND v.id = trip.visit_id AND v.pay_period_id IS NOT NULL)
       OR EXISTS (SELECT 1 FROM app.facility_sessions s WHERE s.tenant_id = trip.tenant_id AND s.id = trip.session_id AND s.pay_period_id IS NOT NULL) THEN
      RAISE EXCEPTION 'the mileage on a paid visit is locked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END;
  $$;
DROP TRIGGER trip_paid_locked_new ON app.trips;
CREATE TRIGGER trip_paid_locked_new BEFORE INSERT ON app.trips
  FOR EACH ROW WHEN (NEW.from_kind = 'typed') EXECUTE FUNCTION app.trip_paid_locked();
