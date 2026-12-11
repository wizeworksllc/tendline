-- 0041 Visit expenses (EXP-03)
-- Money a consultant spent for a visit, besides mileage: parking, tolls,
-- supplies. Each has a category, an amount and, when there is one, a photo of
-- the receipt. The receipt's bytes are in object storage under an ID-only key.
-- Added and removed by the visit's own consultant until the note is signed;
-- never changed in place. Paid through the payroll export with the visit.

CREATE TABLE app.visit_expenses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  visit_id       uuid NOT NULL,
  category       text NOT NULL CHECK (category IN ('parking', 'tolls', 'supplies', 'meal', 'other')),
  amount_cents   integer NOT NULL CHECK (amount_cents BETWEEN 1 AND 100000),
  -- What it was for. Required for "other". Never a client's name.
  note           text CHECK (char_length(note) BETWEEN 1 AND 300),
  receipt_key    text,
  receipt_type   text CHECK (receipt_type IN ('image/jpeg', 'image/png', 'image/heic', 'application/pdf')),
  receipt_bytes  integer CHECK (receipt_bytes > 0),
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  UNIQUE (tenant_id, id),
  CONSTRAINT visit_expenses_receipt CHECK ((receipt_key IS NULL) = (receipt_type IS NULL) AND (receipt_key IS NULL) = (receipt_bytes IS NULL)),
  CONSTRAINT visit_expenses_other_note CHECK (category <> 'other' OR note IS NOT NULL),
  FOREIGN KEY (tenant_id, visit_id) REFERENCES app.visits (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX visit_expenses_visit ON app.visit_expenses (tenant_id, visit_id);
CALL platform.make_tenant_owned('app.visit_expenses', 'SELECT, INSERT, DELETE');
