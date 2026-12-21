-- 0172 Every payment and every email of a private-pay invoice (BILL-07, D-109)
--
-- An invoice kept one payment, so a second one replaced the first. Each payment
-- is now its own row. The invoice keeps the total and the last day paid
-- (paid_cents, paid_on) with its status, worked out here from the payments:
-- 'paid' while it has at least one, 'issued' again when the last is removed.
--
-- Each email about an invoice is a row too: the invoice itself, or a reminder
-- that it is late. The invoice keeps the last time the invoice was emailed.

CREATE TABLE app.private_invoice_payments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  invoice_id    uuid NOT NULL,
  amount_cents  bigint NOT NULL CHECK (amount_cents > 0),
  paid_on       date NOT NULL,
  note          text CHECK (char_length(note) <= 500),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES app.private_invoices (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX private_invoice_payments_invoice ON app.private_invoice_payments (tenant_id, invoice_id);
CREATE INDEX private_invoice_payments_day ON app.private_invoice_payments (tenant_id, paid_on);
CALL platform.make_tenant_owned('app.private_invoice_payments', 'SELECT, INSERT, UPDATE, DELETE');

CREATE TABLE app.private_invoice_emails (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  invoice_id    uuid NOT NULL,
  kind          text NOT NULL CHECK (kind IN ('invoice', 'reminder')),
  sent_to       text NOT NULL CHECK (char_length(sent_to) BETWEEN 1 AND 254),
  sent_at       timestamptz NOT NULL DEFAULT now(),
  sent_by       uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, invoice_id) REFERENCES app.private_invoices (tenant_id, id),
  FOREIGN KEY (tenant_id, sent_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX private_invoice_emails_invoice ON app.private_invoice_emails (tenant_id, invoice_id);
-- What was sent stays as it was.
CALL platform.make_tenant_owned('app.private_invoice_emails', 'SELECT, INSERT');

CREATE POLICY portal_closed ON app.private_invoice_payments AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.private_invoice_emails AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- What is on record moves over. A payment of nothing was never money: that invoice is unpaid.
INSERT INTO app.private_invoice_payments (tenant_id, invoice_id, amount_cents, paid_on, note)
SELECT tenant_id, id, paid_cents, paid_on, payment_note
  FROM app.private_invoices
 WHERE status = 'paid' AND paid_cents > 0;

UPDATE app.private_invoices SET status = 'issued', paid_cents = NULL, paid_on = NULL WHERE status = 'paid' AND paid_cents = 0;

INSERT INTO app.private_invoice_emails (tenant_id, invoice_id, kind, sent_to, sent_at)
SELECT tenant_id, id, 'invoice', emailed_to, emailed_at
  FROM app.private_invoices
 WHERE emailed_to IS NOT NULL;

COMMENT ON COLUMN app.private_invoices.payment_note IS 'Not read since 0172: each payment has its own note.';
COMMENT ON COLUMN app.private_invoices.paid_cents IS 'All payments together, kept by private_payment_total.';
COMMENT ON COLUMN app.private_invoices.paid_on IS 'The last day paid, kept by private_payment_total.';

CREATE FUNCTION app.private_payment_total() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  DECLARE
    inv uuid := COALESCE(NEW.invoice_id, OLD.invoice_id);
    st text;
    total bigint;
    last_day date;
  BEGIN
    IF TG_OP = 'UPDATE' AND NEW.invoice_id <> OLD.invoice_id THEN
      RAISE EXCEPTION 'a payment stays on its invoice' USING ERRCODE = 'insufficient_privilege';
    END IF;
    -- Held first, so two payments saved at once are both in the total.
    SELECT status INTO st FROM app.private_invoices WHERE id = inv FOR UPDATE;
    IF st NOT IN ('issued', 'paid') THEN
      RAISE EXCEPTION 'only an issued invoice takes a payment' USING ERRCODE = 'insufficient_privilege';
    END IF;
    SELECT sum(amount_cents), max(paid_on) INTO total, last_day FROM app.private_invoice_payments WHERE invoice_id = inv;
    UPDATE app.private_invoices
       SET status = CASE WHEN total IS NULL THEN 'issued' ELSE 'paid' END, paid_cents = total, paid_on = last_day
     WHERE id = inv;
    RETURN NULL;
  END
  $$;
CREATE TRIGGER private_invoice_payments_total AFTER INSERT OR UPDATE OR DELETE ON app.private_invoice_payments
  FOR EACH ROW EXECUTE FUNCTION app.private_payment_total();
