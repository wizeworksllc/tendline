-- Q-29, EXP-01, VISIT-10: the drive to a facility session is paid as mileage,
-- and the next trip of the day starts at the facility. An agency can turn this
-- off (Settings: Mileage), and then sessions pay hours only, as before.
--
-- A trip now arrives at a visit or at a session, never both. A trip can also
-- start at a session (from_kind 'session').
ALTER TABLE app.agency_settings
  ADD COLUMN mileage_facility_sessions boolean NOT NULL DEFAULT true;

ALTER TABLE app.trips
  ALTER COLUMN visit_id DROP NOT NULL,
  ADD COLUMN session_id uuid,
  ADD COLUMN from_session_id uuid,
  ADD CONSTRAINT trips_session_fk FOREIGN KEY (tenant_id, session_id) REFERENCES app.facility_sessions (tenant_id, id),
  ADD CONSTRAINT trips_from_session_fk FOREIGN KEY (tenant_id, from_session_id) REFERENCES app.facility_sessions (tenant_id, id),
  ADD CONSTRAINT trips_one_stop CHECK ((visit_id IS NULL) <> (session_id IS NULL)),
  ADD CONSTRAINT trips_session_unique UNIQUE (tenant_id, session_id);

ALTER TABLE app.trips DROP CONSTRAINT trips_from_kind_check;
ALTER TABLE app.trips ADD CONSTRAINT trips_from_kind_check CHECK (from_kind IN ('home', 'visit', 'session', 'none'));
ALTER TABLE app.trips DROP CONSTRAINT trips_check;
ALTER TABLE app.trips ADD CONSTRAINT trips_from_stop CHECK (
  (from_kind = 'visit') = (from_visit_id IS NOT NULL) AND (from_kind = 'session') = (from_session_id IS NOT NULL));

-- A trip to a session follows the session (sessions have no client, so no client scope).
DROP POLICY client_scope ON app.trips;
CREATE POLICY client_scope ON app.trips AS RESTRICTIVE
  USING (session_id IS NOT NULL OR EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id))
  WITH CHECK (session_id IS NOT NULL OR EXISTS (SELECT 1 FROM app.visits v WHERE v.id = visit_id));

-- Mileage on a paid visit or session is locked with it.
CREATE OR REPLACE FUNCTION app.trip_paid_locked() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF EXISTS (SELECT 1 FROM app.visits v WHERE v.tenant_id = OLD.tenant_id AND v.id = OLD.visit_id AND v.pay_period_id IS NOT NULL)
       OR EXISTS (SELECT 1 FROM app.facility_sessions s WHERE s.tenant_id = OLD.tenant_id AND s.id = OLD.session_id AND s.pay_period_id IS NOT NULL) THEN
      RAISE EXCEPTION 'the mileage on a paid visit is locked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END;
  $$;
