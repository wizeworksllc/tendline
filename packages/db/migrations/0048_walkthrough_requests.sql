-- 0047 Walkthrough requests (MKT-07)
--
-- An agency asks for a walkthrough on Tendline's own website. The request
-- belongs to no agency: it is a platform table, read and answered only by an
-- operator (D-32). Contact details only; the form asks for no client data.
--
-- The visitor is nobody, so the app role cannot insert directly. The API adds
-- a request through platform.add_walkthrough_request, which can only add one.

CREATE TABLE platform.walkthrough_requests (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  email       text NOT NULL CHECK (email = lower(email) AND length(email) BETWEEN 3 AND 200),
  phone       text CHECK (length(phone) <= 40),
  agency      text NOT NULL CHECK (length(trim(agency)) BETWEEN 1 AND 160),
  message     text CHECK (length(message) <= 2000),
  received_at timestamptz NOT NULL DEFAULT now(),
  answered_by uuid REFERENCES platform.operators (id),
  answered_at timestamptz,
  CHECK ((answered_by IS NULL) = (answered_at IS NULL))
);
CREATE INDEX walkthrough_requests_received ON platform.walkthrough_requests (received_at DESC);

CREATE FUNCTION platform.add_walkthrough_request(p_name text, p_email text, p_phone text, p_agency text, p_message text)
  RETURNS uuid
  LANGUAGE sql VOLATILE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    INSERT INTO platform.walkthrough_requests (name, email, phone, agency, message)
    VALUES (p_name, p_email, p_phone, p_agency, p_message)
    RETURNING id
  $$;
REVOKE ALL ON FUNCTION platform.add_walkthrough_request(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.add_walkthrough_request(text, text, text, text, text) TO tendline_rw;

-- What was asked never changes; an answer is marked once.
CREATE FUNCTION platform.walkthrough_request_kept() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, platform
  AS $$
  BEGIN
    IF (NEW.name, NEW.email, NEW.phone, NEW.agency, NEW.message, NEW.received_at)
       IS DISTINCT FROM (OLD.name, OLD.email, OLD.phone, OLD.agency, OLD.message, OLD.received_at) THEN
      RAISE EXCEPTION 'a walkthrough request cannot be changed';
    END IF;
    IF OLD.answered_at IS NOT NULL AND (NEW.answered_by, NEW.answered_at) IS DISTINCT FROM (OLD.answered_by, OLD.answered_at) THEN
      RAISE EXCEPTION 'an answered request stays answered';
    END IF;
    RETURN NEW;
  END $$;
CREATE TRIGGER walkthrough_request_kept BEFORE UPDATE ON platform.walkthrough_requests
  FOR EACH ROW EXECUTE FUNCTION platform.walkthrough_request_kept();

GRANT SELECT, UPDATE ON platform.walkthrough_requests TO tendline_rw;
ALTER TABLE platform.walkthrough_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY operator_read ON platform.walkthrough_requests FOR SELECT TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL);
CREATE POLICY operator_answer ON platform.walkthrough_requests FOR UPDATE TO tendline_rw
  USING (platform.acting_operator() IS NOT NULL)
  WITH CHECK (answered_by = platform.acting_operator());
