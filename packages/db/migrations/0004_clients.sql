-- 0004 Staff, clients and authorizations (STAFF-01, CLIENT-01, CLIENT-05, AUTH-01, AUTH-06, AUTH-07)
--
-- Staff here is the minimum the client record needs (who is the BCBA); the
-- full staff module (credentials, pay codes) builds on it. Clients carry PHI:
-- every view and change is audited by the API (PLAT-03). Authorizations are
-- never overwritten (AUTH-07): a change is a new version that supersedes the
-- old one; only the status may change in place.

CREATE TABLE app.staff (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  name       text NOT NULL,
  email      text NOT NULL,
  roles      text[] NOT NULL CHECK (roles <@ ARRAY['owner', 'operations', 'billing', 'bcba', 'consultant', 'crisis']
                                    AND cardinality(roles) > 0),
  title      text NOT NULL,
  region     text,
  active     boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, email)
);
CALL platform.make_tenant_owned('app.staff', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.clients (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  first_name         text NOT NULL,
  last_name          text NOT NULL,
  preferred_name     text,
  dob                date NOT NULL,
  uci                text CHECK (uci ~ '^[0-9]{7}$'),
  regional_center_id uuid NOT NULL,
  services           text[] NOT NULL DEFAULT '{}' CHECK (services <@ ARRAY['crisis', 'fbs', 'consulting', 'training']),
  status             text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_hold', 'discharged')),
  discharged_at      date,
  language           text NOT NULL DEFAULT 'English',
  address_line       text,
  city               text,
  zip                text,
  coordinator_name   text,
  coordinator_email  text,
  coordinator_phone  text,
  bcba_id            uuid,
  created_at         timestamptz NOT NULL DEFAULT now(),
  created_by         uuid,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  updated_by         uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, uci),
  FOREIGN KEY (tenant_id, regional_center_id) REFERENCES app.regional_centers (tenant_id, id),
  FOREIGN KEY (tenant_id, bcba_id) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX clients_tenant_status ON app.clients (tenant_id, status, last_name);
CALL platform.make_tenant_owned('app.clients', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.authorizations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id            uuid NOT NULL,
  vendor_service_id    uuid NOT NULL,
  number               text NOT NULL,
  start_date           date NOT NULL,
  end_date             date NOT NULL CHECK (end_date >= start_date),
  units_authorized     numeric(8, 2) NOT NULL CHECK (units_authorized > 0),
  -- Units on approved visits. Kept here until visits arrive (AUTH-03), then derived.
  units_used           numeric(8, 2) NOT NULL DEFAULT 0 CHECK (units_used >= 0),
  status               text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'renewal_requested', 'ended')),
  renewal_requested_at timestamptz,
  renewal_requested_by uuid,
  version              integer NOT NULL DEFAULT 1,
  supersedes_id        uuid,
  created_at           timestamptz NOT NULL DEFAULT now(),
  created_by           uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, vendor_service_id) REFERENCES app.vendor_services (tenant_id, id),
  FOREIGN KEY (tenant_id, supersedes_id) REFERENCES app.authorizations (tenant_id, id)
);
CREATE INDEX authorizations_tenant_client ON app.authorizations (tenant_id, client_id);
CREATE INDEX authorizations_tenant_end ON app.authorizations (tenant_id, end_date) WHERE status <> 'ended';
CALL platform.make_tenant_owned('app.authorizations', 'SELECT, INSERT, UPDATE');

-- AUTH-07: the terms of an authorization never change. Status and units used may.
CREATE FUNCTION app.protect_authorization() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.tenant_id, NEW.client_id, NEW.vendor_service_id, NEW.number, NEW.start_date, NEW.end_date,
        NEW.units_authorized, NEW.version, NEW.supersedes_id)
       IS DISTINCT FROM
       (OLD.tenant_id, OLD.client_id, OLD.vendor_service_id, OLD.number, OLD.start_date, OLD.end_date,
        OLD.units_authorized, OLD.version, OLD.supersedes_id) THEN
      RAISE EXCEPTION 'authorization terms are append-only; add a new version'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER authorizations_protect
  BEFORE UPDATE ON app.authorizations
  FOR EACH ROW EXECUTE FUNCTION app.protect_authorization();
