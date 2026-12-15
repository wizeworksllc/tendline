-- WEB-16: a message a visitor sends from the agency website's contact page.
-- The visitor could type anything, health details too, so the words stay in
-- the database under the agency's row-level security: the email to the agency
-- says only that a message came in. What was sent never changes; staff mark it
-- done (and can undo that) or delete it.
CREATE TABLE app.website_messages (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  -- The form's own key: the same form sent twice is kept once.
  key          uuid,
  name         text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  email        text CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 200),
  phone        text CHECK (char_length(phone) BETWEEN 1 AND 40),
  topic        text NOT NULL CHECK (topic IN ('services', 'private_pay', 'careers', 'general')),
  body         text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  -- The language the visitor read the site in, so the answer can be in it.
  lang         text NOT NULL CHECK (lang IN ('en', 'es')),
  received_at  timestamptz NOT NULL DEFAULT now(),
  done_at      timestamptz,
  -- Null when marked done under support access.
  done_by      uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, key),
  CHECK (email IS NOT NULL OR phone IS NOT NULL),
  FOREIGN KEY (tenant_id, done_by) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX website_messages_received ON app.website_messages (tenant_id, received_at DESC);
CALL platform.make_tenant_owned('app.website_messages', 'SELECT, INSERT, UPDATE, DELETE');

-- What the visitor sent never changes.
CREATE FUNCTION app.website_message_kept() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, app
  AS $$
  BEGIN
    -- The agency is left to row-level security, which refuses a move.
    IF (NEW.key, NEW.name, NEW.email, NEW.phone, NEW.topic, NEW.body, NEW.lang, NEW.received_at)
       IS DISTINCT FROM (OLD.key, OLD.name, OLD.email, OLD.phone, OLD.topic, OLD.body, OLD.lang, OLD.received_at) THEN
      RAISE EXCEPTION 'a website message cannot be changed';
    END IF;
    RETURN NEW;
  END $$;
CREATE TRIGGER website_message_kept BEFORE UPDATE ON app.website_messages
  FOR EACH ROW EXECUTE FUNCTION app.website_message_kept();
