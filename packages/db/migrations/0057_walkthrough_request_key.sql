-- 0057 One walkthrough request, one row (MKT-07)
--
-- The form sends a key made once when the page opens. The same key twice is
-- the same request: a second click, or a retry after the answer was lost. It
-- adds nothing, and the API sends no second email. A request without a key
-- (a page opened before this change) is kept as before.

ALTER TABLE platform.walkthrough_requests ADD COLUMN request_key uuid UNIQUE;

DROP FUNCTION platform.add_walkthrough_request(text, text, text, text, text);

-- Returns the new request's id, or null when the key was already used.
CREATE FUNCTION platform.add_walkthrough_request(p_key uuid, p_name text, p_email text, p_phone text, p_agency text, p_message text)
  RETURNS uuid
  LANGUAGE sql VOLATILE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    INSERT INTO platform.walkthrough_requests (request_key, name, email, phone, agency, message)
    VALUES (p_key, p_name, p_email, p_phone, p_agency, p_message)
    ON CONFLICT (request_key) DO NOTHING
    RETURNING id
  $$;
REVOKE ALL ON FUNCTION platform.add_walkthrough_request(uuid, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.add_walkthrough_request(uuid, text, text, text, text, text) TO tendline_rw;

-- The key is part of what was asked: it never changes either.
CREATE OR REPLACE FUNCTION platform.walkthrough_request_kept() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, platform
  AS $$
  BEGIN
    IF (NEW.request_key, NEW.name, NEW.email, NEW.phone, NEW.agency, NEW.message, NEW.received_at)
       IS DISTINCT FROM (OLD.request_key, OLD.name, OLD.email, OLD.phone, OLD.agency, OLD.message, OLD.received_at) THEN
      RAISE EXCEPTION 'a walkthrough request cannot be changed';
    END IF;
    IF OLD.answered_at IS NOT NULL AND (NEW.answered_by, NEW.answered_at) IS DISTINCT FROM (OLD.answered_by, OLD.answered_at) THEN
      RAISE EXCEPTION 'an answered request stays answered';
    END IF;
    RETURN NEW;
  END $$;
