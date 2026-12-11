-- 0034 Private-pay invoices (BILL-07)
-- Facility consulting and training are billed to the facility or agency that
-- asked for them, not to a Regional Center. Each customer has its own rates per
-- service, by the day they start. An invoice is a draft until it is issued:
-- then it gets the agency's next number, and its lines never change. After
-- that only the payment, a void, and who it was last emailed to change.

CREATE TABLE app.customers (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  name          text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  contact_name  text CHECK (char_length(contact_name) <= 200),
  -- Where invoices are emailed.
  email         text CHECK (char_length(email) <= 254),
  phone         text CHECK (char_length(phone) <= 40),
  address_line  text CHECK (char_length(address_line) <= 200),
  city          text CHECK (char_length(city) <= 100),
  state         text CHECK (char_length(state) = 2),
  zip           text CHECK (zip ~ '^[0-9]{5}(-[0-9]{4})?$'),
  -- Days from the invoice date to the due date.
  terms_days    integer NOT NULL DEFAULT 30 CHECK (terms_days BETWEEN 0 AND 120),
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CREATE UNIQUE INDEX customers_name ON app.customers (tenant_id, lower(name));
CALL platform.make_tenant_owned('app.customers', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.customer_rates (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  customer_id     uuid NOT NULL,
  service         text NOT NULL CHECK (service IN ('consulting', 'training')),
  unit            text NOT NULL CHECK (unit IN ('hour', 'session')),
  rate_cents      integer NOT NULL CHECK (rate_cents > 0 AND rate_cents <= 1000000),
  effective_from  date NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, customer_id, service, effective_from),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES app.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.customer_rates', 'SELECT, INSERT, DELETE');

CREATE TABLE app.private_invoices (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  customer_id   uuid NOT NULL,
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'paid', 'void')),
  -- What it is for, printed under the number: "November training".
  memo          text CHECK (char_length(memo) <= 200),
  -- Set when it is issued: the agency's next number, from 1001.
  number        integer CHECK (number > 0),
  issued_on     date,
  due_on        date,
  issued_at     timestamptz,
  issued_by     uuid,
  emailed_to    text CHECK (char_length(emailed_to) <= 254),
  emailed_at    timestamptz,
  paid_cents    bigint CHECK (paid_cents >= 0),
  paid_on       date,
  payment_note  text CHECK (char_length(payment_note) <= 500),
  voided_at     timestamptz,
  void_reason   text CHECK (char_length(void_reason) BETWEEN 1 AND 500),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, number),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES app.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, issued_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((status = 'draft') = (number IS NULL)),
  CHECK ((number IS NULL) = (issued_on IS NULL) AND (number IS NULL) = (due_on IS NULL) AND (number IS NULL) = (issued_at IS NULL)),
  CHECK (due_on >= issued_on),
  CHECK ((emailed_to IS NULL) = (emailed_at IS NULL)),
  CHECK ((paid_cents IS NULL) = (paid_on IS NULL)),
  CHECK ((status = 'paid') = (paid_on IS NOT NULL)),
  CHECK (paid_on >= issued_on),
  CHECK ((status = 'void') = (voided_at IS NOT NULL) AND (voided_at IS NULL) = (void_reason IS NULL))
);
CREATE INDEX private_invoices_customer ON app.private_invoices (tenant_id, customer_id);
CALL platform.make_tenant_owned('app.private_invoices', 'SELECT, INSERT, UPDATE, DELETE');

-- An issued invoice keeps what it said. Paid and void are its only next states,
-- a void one is final, and only a draft can be deleted.
CREATE FUNCTION app.private_invoice_rules() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP = 'DELETE' THEN
      IF OLD.status <> 'draft' THEN
        RAISE EXCEPTION 'an issued invoice is kept; void it instead' USING ERRCODE = 'insufficient_privilege';
      END IF;
      RETURN OLD;
    END IF;
    IF OLD.status = 'void' THEN
      RAISE EXCEPTION 'a void invoice does not change' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.status <> 'draft' AND (NEW.customer_id, NEW.memo, NEW.number, NEW.issued_on, NEW.due_on, NEW.issued_at, NEW.issued_by)
       IS DISTINCT FROM (OLD.customer_id, OLD.memo, OLD.number, OLD.issued_on, OLD.due_on, OLD.issued_at, OLD.issued_by) THEN
      RAISE EXCEPTION 'an issued invoice does not change' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.status <> 'draft' AND NEW.status = 'draft' THEN
      RAISE EXCEPTION 'an issued invoice does not go back to draft' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER private_invoices_rules BEFORE UPDATE OR DELETE ON app.private_invoices
  FOR EACH ROW EXECUTE FUNCTION app.private_invoice_rules();

CREATE TABLE app.private_invoice_lines (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  invoice_id    uuid NOT NULL,
  day           date NOT NULL,
  service       text NOT NULL CHECK (service IN ('consulting', 'training')),
  unit          text NOT NULL CHECK (unit IN ('hour', 'session')),
  -- Printed on the invoice. Never a client's name.
  description   text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 300),
  quantity      numeric(7, 2) NOT NULL CHECK (quantity > 0 AND quantity <= 1000),
  rate_cents    integer NOT NULL CHECK (rate_cents > 0),
  amount_cents  bigint NOT NULL CHECK (amount_cents = round(quantity * rate_cents)),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES app.private_invoices (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX private_invoice_lines_invoice ON app.private_invoice_lines (tenant_id, invoice_id);
CALL platform.make_tenant_owned('app.private_invoice_lines', 'SELECT, INSERT, DELETE');

-- Lines change only while their invoice is a draft. The cascade from deleting a
-- draft passes, because the invoice is a draft when it goes.
CREATE FUNCTION app.private_invoice_line_rules() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  DECLARE
    st text;
  BEGIN
    SELECT status INTO st FROM app.private_invoices WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
    IF st IS NOT NULL AND st <> 'draft' THEN
      RAISE EXCEPTION 'the lines of an issued invoice do not change' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN COALESCE(NEW, OLD);
  END
  $$;
CREATE TRIGGER private_invoice_lines_rules BEFORE INSERT OR DELETE ON app.private_invoice_lines
  FOR EACH ROW EXECUTE FUNCTION app.private_invoice_line_rules();
