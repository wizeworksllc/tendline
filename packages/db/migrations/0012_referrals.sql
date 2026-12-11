-- 0012 Referral intake (REF-03, REF-04, REF-05, REF-06, REF-07)
--
-- A Regional Center sends a referral; the agency must answer within 24 hours
-- that skip weekends and its holidays. The clock stops at the first response:
-- contacting the coordinator, or accepting, declining or waitlisting. Every
-- status change is a row in referral_events, so the history stays. Accepting
-- creates the client and links it here. Accepted and declined are final.

-- The agency's days off, which the referral clock skips (REF-04).
CREATE TABLE app.holidays (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  day        date NOT NULL,
  name       text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, day)
);
CALL platform.make_tenant_owned('app.holidays', 'SELECT, INSERT, UPDATE, DELETE');

-- The youngest client a service takes without a case-by-case review (REF-07).
CREATE TABLE app.service_eligibility (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  service    text NOT NULL CHECK (service IN ('crisis', 'fbs', 'consulting', 'training')),
  min_age    smallint NOT NULL CHECK (min_age BETWEEN 0 AND 120),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, service)
);
CALL platform.make_tenant_owned('app.service_eligibility', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.referrals (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  received_at        timestamptz NOT NULL,
  source             text NOT NULL CHECK (source IN ('form', 'email', 'phone')),
  regional_center_id uuid NOT NULL,
  coordinator_name   text NOT NULL CHECK (char_length(coordinator_name) BETWEEN 1 AND 120),
  coordinator_email  text CHECK (char_length(coordinator_email) <= 200),
  coordinator_phone  text CHECK (char_length(coordinator_phone) <= 40),
  first_name         text NOT NULL CHECK (char_length(first_name) BETWEEN 1 AND 80),
  last_name          text NOT NULL CHECK (char_length(last_name) BETWEEN 1 AND 80),
  dob                date NOT NULL,
  uci                text CHECK (uci ~ '^[0-9]{7}$'),
  language           text NOT NULL DEFAULT 'en' CHECK (language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  service            text NOT NULL CHECK (service IN ('crisis', 'fbs', 'consulting', 'training')),
  reason             text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 4000),
  status             text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'accepted', 'declined', 'waitlisted')),
  -- The 24-hour clock, worked out when the referral arrives (REF-04).
  respond_by         timestamptz NOT NULL,
  responded_at       timestamptz,
  client_id          uuid,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, regional_center_id) REFERENCES app.regional_centers (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  CHECK (respond_by > received_at),
  -- Only new referrals wait for a response.
  CHECK ((status = 'new') = (responded_at IS NULL)),
  CHECK ((status = 'accepted') = (client_id IS NOT NULL))
);
CREATE INDEX referrals_status ON app.referrals (tenant_id, status, respond_by);
CALL platform.make_tenant_owned('app.referrals', 'SELECT, INSERT, UPDATE');

-- A referral's details stay as they arrived. Only the status moves on, the
-- first response time is set once, and accepted or declined is final.
CREATE FUNCTION app.protect_referral() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.received_at, NEW.source, NEW.regional_center_id, NEW.coordinator_name, NEW.coordinator_email, NEW.coordinator_phone,
        NEW.first_name, NEW.last_name, NEW.dob, NEW.uci, NEW.language, NEW.service, NEW.reason, NEW.respond_by, NEW.created_at, NEW.created_by)
       IS DISTINCT FROM
       (OLD.received_at, OLD.source, OLD.regional_center_id, OLD.coordinator_name, OLD.coordinator_email, OLD.coordinator_phone,
        OLD.first_name, OLD.last_name, OLD.dob, OLD.uci, OLD.language, OLD.service, OLD.reason, OLD.respond_by, OLD.created_at, OLD.created_by) THEN
      RAISE EXCEPTION 'a referral stays as it arrived' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.status IN ('accepted', 'declined') AND NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'an accepted or declined referral is final' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.responded_at IS NOT NULL AND NEW.responded_at IS DISTINCT FROM OLD.responded_at THEN
      RAISE EXCEPTION 'the first response time does not change' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.client_id IS NOT NULL AND NEW.client_id IS DISTINCT FROM OLD.client_id THEN
      RAISE EXCEPTION 'a referral stays linked to its client' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER referrals_protect BEFORE UPDATE ON app.referrals
  FOR EACH ROW EXECUTE FUNCTION app.protect_referral();

-- REF-05: every status a referral has had, with the reason and the time.
CREATE TABLE app.referral_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  referral_id uuid NOT NULL,
  status      text NOT NULL CHECK (status IN ('new', 'contacted', 'accepted', 'declined', 'waitlisted')),
  note        text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  -- A decline or a waitlist always says why.
  CHECK (status NOT IN ('declined', 'waitlisted') OR char_length(note) > 0),
  at          timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, referral_id) REFERENCES app.referrals (tenant_id, id)
);
CREATE INDEX referral_events_referral ON app.referral_events (tenant_id, referral_id, at);
CALL platform.make_tenant_owned('app.referral_events', 'SELECT, INSERT');
