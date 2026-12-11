-- 0013 Regional Center billing (BILL-01 to BILL-06, APPR-06)
-- The month-end worksheet is built from approved visits each time it is read.
-- When Billing enters it in a center's eBilling portal, the worksheet is kept
-- as an invoice with its lines, and the visits on it lock: a billed visit no
-- longer changes, so the invoice always matches the visits behind it.

CREATE TABLE app.invoices (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  regional_center_id  uuid NOT NULL,
  -- The first day of the month billed.
  month               date NOT NULL CHECK (extract(day FROM month) = 1),
  lines               integer NOT NULL CHECK (lines > 0),
  units               numeric(10, 2) NOT NULL CHECK (units > 0),
  amount_cents        bigint NOT NULL CHECK (amount_cents >= 0),
  -- BILL-05: the day it was entered in eBilling, and who marked it.
  entered_on          date NOT NULL,
  entered_at          timestamptz NOT NULL DEFAULT now(),
  entered_by          uuid,
  -- BILL-06: the payment, once it arrives. It can be corrected; the audit log keeps each change.
  paid_cents          bigint CHECK (paid_cents >= 0),
  paid_on             date,
  payment_note        text CHECK (char_length(payment_note) <= 500),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, regional_center_id, month),
  FOREIGN KEY (tenant_id, regional_center_id) REFERENCES app.regional_centers (tenant_id, id),
  FOREIGN KEY (tenant_id, entered_by) REFERENCES app.staff (tenant_id, id),
  CHECK (entered_on >= month + interval '1 month'),
  CHECK ((paid_cents IS NULL) = (paid_on IS NULL)),
  CHECK (paid_on IS NULL OR paid_on >= entered_on)
);
CALL platform.make_tenant_owned('app.invoices', 'SELECT, INSERT, UPDATE');

-- What was entered never changes. Only the payment does.
CREATE FUNCTION app.protect_invoice() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.regional_center_id, NEW.month, NEW.lines, NEW.units, NEW.amount_cents, NEW.entered_on, NEW.entered_at, NEW.entered_by)
       IS DISTINCT FROM
       (OLD.regional_center_id, OLD.month, OLD.lines, OLD.units, OLD.amount_cents, OLD.entered_on, OLD.entered_at, OLD.entered_by) THEN
      RAISE EXCEPTION 'an entered invoice does not change' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER invoices_protect BEFORE UPDATE ON app.invoices
  FOR EACH ROW EXECUTE FUNCTION app.protect_invoice();

-- BILL-01, BILL-02: one line per client and authorization, as entered.
CREATE TABLE app.invoice_lines (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  invoice_id        uuid NOT NULL,
  client_id         uuid NOT NULL,
  authorization_id  uuid NOT NULL,
  -- [{ "day": "2026-11-03", "units": 4 }]: units per day, as eBilling asks for them.
  days              jsonb NOT NULL CHECK (jsonb_typeof(days) = 'array' AND jsonb_array_length(days) > 0),
  units             numeric(10, 2) NOT NULL CHECK (units > 0),
  -- Null when the rate changed during the month.
  rate_cents        integer CHECK (rate_cents >= 0),
  amount_cents      bigint NOT NULL CHECK (amount_cents >= 0),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, invoice_id, authorization_id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES app.invoices (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id, authorization_id) REFERENCES app.authorizations (tenant_id, client_id, id)
);
CALL platform.make_tenant_owned('app.invoice_lines', 'SELECT, INSERT');

-- The line a visit was billed on (BILL-02). Set once, when the invoice is entered.
ALTER TABLE app.visits ADD COLUMN invoice_line_id uuid;
ALTER TABLE app.visits ADD CONSTRAINT visits_invoice_line
  FOREIGN KEY (tenant_id, invoice_line_id) REFERENCES app.invoice_lines (tenant_id, id);
CREATE INDEX visits_invoice_line ON app.visits (tenant_id, invoice_line_id) WHERE invoice_line_id IS NOT NULL;

-- APPR-06: a billed visit is locked. Its line never changes, and neither do the
-- status, the times, the units or the authorization that the invoice relies on.
CREATE FUNCTION app.lock_billed_visit() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF OLD.invoice_line_id IS NOT NULL AND (
         NEW.invoice_line_id IS DISTINCT FROM OLD.invoice_line_id
      OR (NEW.status, NEW.units, NEW.check_in_at, NEW.check_out_at, NEW.authorization_id, NEW.client_id)
         IS DISTINCT FROM (OLD.status, OLD.units, OLD.check_in_at, OLD.check_out_at, OLD.authorization_id, OLD.client_id)) THEN
      RAISE EXCEPTION 'this visit is on an entered invoice and is locked' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.invoice_line_id IS NULL AND NEW.invoice_line_id IS NOT NULL AND NEW.status <> 'approved' THEN
      RAISE EXCEPTION 'only an approved visit can be billed' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER visits_lock_billed BEFORE UPDATE ON app.visits
  FOR EACH ROW EXECUTE FUNCTION app.lock_billed_visit();
