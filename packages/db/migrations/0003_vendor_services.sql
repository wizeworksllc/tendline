-- 0003 Regional Center settings and vendored services (PLAT-07, BILL-01)
--
-- A Regional Center gains what the billing worksheet needs: the counties it
-- serves, how it is invoiced, how the worksheet groups and rounds, the date its
-- layout was checked against a real sample invoice, and the vendor services
-- contact. Vendored services carry the codes every authorization and invoice
-- line uses. Rates are effective-dated and append-only: a new rate is a new
-- row with its start date, so past visits keep billing at the rate in effect
-- on the visit date.

ALTER TABLE app.regional_centers
  DROP COLUMN contact,
  ADD COLUMN counties             text[] NOT NULL DEFAULT '{}',
  ADD COLUMN invoice_method       text NOT NULL DEFAULT 'ebilling'
                                    CHECK (invoice_method IN ('ebilling', 'paper')),
  ADD COLUMN worksheet_grouping   text NOT NULL DEFAULT 'client_authorization'
                                    CHECK (worksheet_grouping IN ('client_authorization', 'client', 'service')),
  ADD COLUMN unit_rounding        text NOT NULL DEFAULT 'per_visit'
                                    CHECK (unit_rounding IN ('per_visit', 'per_month')),
  -- NULL until billing staff compare the worksheet with a sample invoice (BILL-01).
  ADD COLUMN layout_checked_on    date,
  ADD COLUMN vendor_contact_name  text,
  ADD COLUMN vendor_contact_phone text;

CREATE TABLE app.vendor_services (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  regional_center_id uuid NOT NULL,
  name               text NOT NULL,
  vendor_number      text NOT NULL,
  service_code       text NOT NULL,
  sub_code           text,
  unit               text NOT NULL CHECK (unit IN ('15min', 'hour', 'day', 'visit')),
  active             boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         uuid,
  UNIQUE (tenant_id, id),
  UNIQUE NULLS NOT DISTINCT (tenant_id, regional_center_id, vendor_number, service_code, sub_code),
  FOREIGN KEY (tenant_id, regional_center_id) REFERENCES app.regional_centers (tenant_id, id)
);
CALL platform.make_tenant_owned('app.vendor_services', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.vendor_service_rates (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  vendor_service_id uuid NOT NULL,
  rate_cents        integer NOT NULL CHECK (rate_cents > 0),
  effective_from    date NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, vendor_service_id, effective_from),
  FOREIGN KEY (tenant_id, vendor_service_id) REFERENCES app.vendor_services (tenant_id, id)
);
CALL platform.make_tenant_owned('app.vendor_service_rates', 'SELECT, INSERT, DELETE');

-- Rates are never changed. A rate that has not started yet may be removed, so a
-- typing mistake can be fixed before any visit bills at it.
CREATE FUNCTION app.protect_rate() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP = 'DELETE' AND OLD.effective_from > current_date THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'a rate that has started is kept for corrections and audits'
      USING ERRCODE = 'insufficient_privilege';
  END
  $$;
CREATE TRIGGER vendor_service_rates_protect
  BEFORE UPDATE OR DELETE ON app.vendor_service_rates
  FOR EACH ROW EXECUTE FUNCTION app.protect_rate();
