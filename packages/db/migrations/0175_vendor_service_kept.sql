-- 0175 What an invoice or an authorization used is kept (PLAT-07, BILL-02, D-114)
-- The office can now fix a vendored service. An entered month reads the vendor
-- number and codes from the service, and an authorization counts its units in the
-- service's unit, so those stay as they were once used. The way to change them is
-- to end the service and add a new one.
CREATE FUNCTION app.protect_vendor_service() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.regional_center_id, NEW.vendor_number, NEW.service_code, NEW.sub_code)
         IS DISTINCT FROM (OLD.regional_center_id, OLD.vendor_number, OLD.service_code, OLD.sub_code)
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
CREATE TRIGGER vendor_services_protect
  BEFORE UPDATE ON app.vendor_services
  FOR EACH ROW EXECUTE FUNCTION app.protect_vendor_service();
