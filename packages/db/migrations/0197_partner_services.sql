-- 0197 Services and authorizations from community partners (AUTH-01, AUTH-03, VISIT-10, D-179)
-- A service belongs to a Regional Center or to a community partner place (a
-- facility). A partner pays for its own services, with its own codes and rates;
-- an individual's authorization on one counts its units like any other. A
-- partner has no vendor number for the agency, so it is optional there.
DO $$
DECLARE
  old_unique text;
BEGIN
  SELECT c.conname INTO old_unique FROM pg_constraint c
  WHERE c.conrelid = 'app.vendor_services'::regclass AND c.contype = 'u'
    AND pg_get_constraintdef(c.oid) LIKE '%vendor_number%';
  EXECUTE format('ALTER TABLE app.vendor_services DROP CONSTRAINT %I', old_unique);
END
$$;

ALTER TABLE app.vendor_services
  ALTER COLUMN regional_center_id DROP NOT NULL,
  ALTER COLUMN vendor_number DROP NOT NULL,
  ADD COLUMN facility_id uuid,
  ADD CONSTRAINT vendor_services_facility FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id),
  ADD CONSTRAINT vendor_services_one_owner CHECK (num_nonnulls(regional_center_id, facility_id) = 1),
  ADD CONSTRAINT vendor_services_center_vendor_number CHECK (regional_center_id IS NULL OR vendor_number IS NOT NULL);

-- One service per code: at a center with its vendor number, at a partner by code.
CREATE UNIQUE INDEX vendor_services_center_codes ON app.vendor_services (tenant_id, regional_center_id, vendor_number, service_code, sub_code)
  NULLS NOT DISTINCT WHERE regional_center_id IS NOT NULL;
CREATE UNIQUE INDEX vendor_services_facility_codes ON app.vendor_services (tenant_id, facility_id, service_code, sub_code)
  NULLS NOT DISTINCT WHERE facility_id IS NOT NULL;
CREATE INDEX vendor_services_facility ON app.vendor_services (tenant_id, facility_id) WHERE facility_id IS NOT NULL;

-- The owner a month was invoiced with is kept too.
CREATE OR REPLACE FUNCTION app.protect_vendor_service() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.regional_center_id, NEW.facility_id, NEW.vendor_number, NEW.service_code, NEW.sub_code)
         IS DISTINCT FROM (OLD.regional_center_id, OLD.facility_id, OLD.vendor_number, OLD.service_code, OLD.sub_code)
       AND app.rate_invoiced(OLD.id, '-infinity') THEN
      RAISE EXCEPTION 'the codes a month was invoiced with are kept'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF NEW.unit <> OLD.unit
       AND EXISTS (SELECT 1 FROM app.authorizations a WHERE a.tenant_id = OLD.tenant_id AND a.vendor_service_id = OLD.id) THEN
      RAISE EXCEPTION 'the unit an authorization counts in is kept'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;

-- AUTH-03: a partner's units are for each month (D-177), as a center's are by default.
CREATE OR REPLACE FUNCTION app.units_used(auth uuid, month text) RETURNS numeric
  LANGUAGE sql STABLE
  AS $$
  WITH RECURSIVE chain AS (
    SELECT a.id, a.supersedes_id FROM app.authorizations a WHERE a.id = auth
    UNION ALL
    SELECT p.id, p.supersedes_id FROM chain c JOIN app.authorizations p ON p.id = c.supersedes_id
  )
  SELECT CASE WHEN r.units_period = 'total' THEN a.units_used ELSE coalesce((
    SELECT sum(v.units) FROM app.visits v JOIN chain c ON c.id = v.authorization_id
    WHERE v.status IN ('approved', 'billed', 'locked') AND to_char(v.scheduled_start, 'YYYY-MM') = month), 0) END
  FROM app.authorizations a
    JOIN app.vendor_services s ON s.id = a.vendor_service_id
    LEFT JOIN app.regional_centers r ON r.id = s.regional_center_id
  WHERE a.id = auth
  $$;

CREATE OR REPLACE FUNCTION app.units_for_month(auth uuid, month text) RETURNS numeric
  LANGUAGE sql STABLE
  AS $$
  SELECT CASE WHEN r.units_period = 'total' OR month BETWEEN to_char(a.start_date, 'YYYY-MM') AND to_char(a.end_date, 'YYYY-MM')
    THEN a.units_approved ELSE 0 END
  FROM app.authorizations a
    JOIN app.vendor_services s ON s.id = a.vendor_service_id
    LEFT JOIN app.regional_centers r ON r.id = s.regional_center_id
  WHERE a.id = auth
  $$;
