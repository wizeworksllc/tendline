-- AUTH-06, D-54: a renewal request is written as a draft, sent by staff
-- through the Regional Center's own channel (Tendline never emails it: it
-- names the client), and then answered. What was asked for stays as it was
-- once the request is sent.
ALTER TABLE app.renewal_requests
  ADD COLUMN status      text NOT NULL DEFAULT 'sent' CHECK (status IN ('draft', 'sent', 'answered')),
  ADD COLUMN sent_on     date,
  ADD COLUMN sent_by     uuid,
  ADD COLUMN answered_on date,
  ADD COLUMN answered_by uuid,
  ADD COLUMN updated_at  timestamptz NOT NULL DEFAULT now(),
  ADD FOREIGN KEY (tenant_id, sent_by) REFERENCES app.staff (tenant_id, id),
  ADD FOREIGN KEY (tenant_id, answered_by) REFERENCES app.staff (tenant_id, id);

-- Requests written before this migration marked the authorization at once, so they were sent.
UPDATE app.renewal_requests
   SET sent_on = (requested_at AT TIME ZONE platform.tenant_time_zone(tenant_id))::date,
       sent_by = requested_by;

ALTER TABLE app.renewal_requests
  ALTER COLUMN status SET DEFAULT 'draft',
  ADD CHECK ((status = 'draft') = (sent_on IS NULL)),
  ADD CHECK ((status = 'answered') = (answered_on IS NOT NULL)),
  ADD CHECK (answered_on IS NULL OR answered_on >= sent_on);

-- One draft at a time for an authorization: writing again changes it.
CREATE UNIQUE INDEX renewal_requests_one_draft ON app.renewal_requests (tenant_id, authorization_id) WHERE status = 'draft';

-- What was asked for is kept as sent.
CREATE FUNCTION app.renewal_request_kept() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF OLD.status <> 'draft' AND (NEW.units, NEW.start_date, NEW.end_date, NEW.reason, NEW.client_id)
         IS DISTINCT FROM (OLD.units, OLD.start_date, OLD.end_date, OLD.reason, OLD.client_id) THEN
      RAISE EXCEPTION 'renewal request % was sent; what it asked for cannot change', OLD.id;
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER renewal_request_kept BEFORE UPDATE ON app.renewal_requests
  FOR EACH ROW EXECUTE FUNCTION app.renewal_request_kept();

-- Staff change the status, and AUTH-07 moves requests to an authorization's new version.
GRANT UPDATE ON app.renewal_requests TO tendline_rw;

-- PLAT-01 (0031): only those who see the client's authorizations see its requests. Never the family portal (0035).
CREATE POLICY client_scope ON app.renewal_requests AS RESTRICTIVE
  USING (app.client_is_own(client_id)) WITH CHECK (app.client_is_own(client_id));
CREATE POLICY portal_closed ON app.renewal_requests AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());
