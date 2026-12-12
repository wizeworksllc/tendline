-- PLAT-07, BILL-01: a typing mistake in a Regional Center rate can be fixed
-- until a month is invoiced at it. Invoice lines keep the rate they were billed
-- at, so a rate no invoice has used can be removed even after its start date;
-- one that an entered month used is kept for corrections and audits.
-- Mileage rates keep app.protect_rate() (0017): miles are paid, not invoiced.

-- True when a month entered on or after the rate's start date billed this service.
CREATE FUNCTION app.rate_invoiced(service uuid, starts date) RETURNS boolean
  LANGUAGE sql STABLE
  AS $$
    SELECT EXISTS (
      SELECT 1
      FROM app.invoice_lines l
      JOIN app.invoices i ON i.id = l.invoice_id AND i.tenant_id = l.tenant_id
      JOIN app.authorizations a ON a.id = l.authorization_id AND a.tenant_id = l.tenant_id
      WHERE a.vendor_service_id = service
        AND (i.month + interval '1 month' - interval '1 day')::date >= starts)
  $$;

CREATE FUNCTION app.protect_vendor_rate() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP = 'DELETE' AND NOT app.rate_invoiced(OLD.vendor_service_id, OLD.effective_from) THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'a rate a month was invoiced at is kept for corrections and audits'
      USING ERRCODE = 'insufficient_privilege';
  END
  $$;

DROP TRIGGER vendor_service_rates_protect ON app.vendor_service_rates;
CREATE TRIGGER vendor_service_rates_protect
  BEFORE UPDATE OR DELETE ON app.vendor_service_rates
  FOR EACH ROW EXECUTE FUNCTION app.protect_vendor_rate();
