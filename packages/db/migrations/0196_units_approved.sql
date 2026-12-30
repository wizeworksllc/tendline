-- 0196 Approved units on an authorization (AUTH-01, AUTH-03, AUTH-05, D-178)
-- The office enters the units the agency approves staff to use, at most the
-- units authorized, in the same unit and for the same period (D-177). Staff
-- work to them: units left, booking checks and the low-units alert use them.
-- Billing still holds what goes past the units authorized.
ALTER TABLE app.authorizations ADD COLUMN units_approved numeric(8, 2);
ALTER TABLE app.authorizations DISABLE TRIGGER authorizations_protect;
UPDATE app.authorizations SET units_approved = units_authorized;
ALTER TABLE app.authorizations ENABLE TRIGGER authorizations_protect;
ALTER TABLE app.authorizations
  ALTER COLUMN units_approved SET NOT NULL,
  ADD CONSTRAINT authorizations_units_approved CHECK (units_approved > 0 AND units_approved <= units_authorized);

-- Left out on insert, all of the units authorized are approved, as the API does.
CREATE FUNCTION app.authorization_units_approved() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    NEW.units_approved := coalesce(NEW.units_approved, NEW.units_authorized);
    RETURN NEW;
  END
  $$;
CREATE TRIGGER authorizations_units_approved
  BEFORE INSERT ON app.authorizations
  FOR EACH ROW EXECUTE FUNCTION app.authorization_units_approved();

-- The approved units are terms too: a change is a new version (AUTH-07).
CREATE OR REPLACE FUNCTION app.protect_authorization() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.tenant_id, NEW.client_id, NEW.vendor_service_id, NEW.number, NEW.start_date, NEW.end_date,
        NEW.units_authorized, NEW.units_approved, NEW.version, NEW.supersedes_id)
       IS DISTINCT FROM
       (OLD.tenant_id, OLD.client_id, OLD.vendor_service_id, OLD.number, OLD.start_date, OLD.end_date,
        OLD.units_authorized, OLD.units_approved, OLD.version, OLD.supersedes_id) THEN
      RAISE EXCEPTION 'authorization terms are append-only; add a new version'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;

-- AUTH-03: the units staff may use in a month (YYYY-MM): the approved units.
-- By the month: all of them in every month its dates touch, none outside. For
-- all the dates: all of them, whatever the month.
CREATE OR REPLACE FUNCTION app.units_for_month(auth uuid, month text) RETURNS numeric
  LANGUAGE sql STABLE
  AS $$
  SELECT CASE WHEN r.units_period = 'total' OR month BETWEEN to_char(a.start_date, 'YYYY-MM') AND to_char(a.end_date, 'YYYY-MM')
    THEN a.units_approved ELSE 0 END
  FROM app.authorizations a
    JOIN app.vendor_services s ON s.id = a.vendor_service_id
    JOIN app.regional_centers r ON r.id = s.regional_center_id
  WHERE a.id = auth
  $$;
