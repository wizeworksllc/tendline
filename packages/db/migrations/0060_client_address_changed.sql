-- 0060 When a client's address last changed (VISIT-01, the consultant's Today)
--
-- The consultant app marks a visit "New address" when the client's address
-- changed after this consultant's last visit with them, so nobody drives to
-- the old house. Set by the database whenever the address line, city or ZIP
-- changes, so no screen can forget it. Existing clients start with none.
ALTER TABLE app.clients ADD COLUMN address_changed_at timestamptz;

CREATE FUNCTION app.mark_client_address_changed() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.address_line, NEW.city, NEW.zip) IS DISTINCT FROM (OLD.address_line, OLD.city, OLD.zip) THEN
      NEW.address_changed_at := now();
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER clients_address_changed BEFORE UPDATE ON app.clients
  FOR EACH ROW EXECUTE FUNCTION app.mark_client_address_changed();
