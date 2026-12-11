-- 0039 Facilities (VISIT-10, CLIENT-01)
-- A facility is a place clients live or spend the day: a group home, a day
-- program or a supported living site. A client may belong to one. A visit
-- booked at a facility names it, and is checked into with no client card:
-- the phone's location is checked against the facility's address instead.

CREATE TABLE app.facilities (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  name              text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  type              text NOT NULL CHECK (type IN ('group_home', 'day_program', 'supported_living', 'other')),
  address_line      text NOT NULL CHECK (char_length(address_line) BETWEEN 1 AND 200),
  city              text NOT NULL CHECK (char_length(city) BETWEEN 1 AND 100),
  zip               text NOT NULL CHECK (zip ~ '^[0-9]{5}(-[0-9]{4})?$'),
  -- The address as a map point, from the geocoder; null until it is found.
  address_lat       numeric(9, 6) CHECK (address_lat BETWEEN -90 AND 90),
  address_lng       numeric(9, 6) CHECK (address_lng BETWEEN -180 AND 180),
  -- How near the phone must be; null uses the agency's radius.
  address_radius_m  integer CHECK (address_radius_m BETWEEN 25 AND 1000),
  phone             text CHECK (char_length(phone) <= 40),
  -- Who is billed for training there (BILL-07), when it is billed directly.
  customer_id       uuid,
  active            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        uuid,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  updated_by        uuid,
  UNIQUE (tenant_id, id),
  CONSTRAINT facilities_address_point CHECK ((address_lat IS NULL) = (address_lng IS NULL)),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES app.customers (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CREATE UNIQUE INDEX facilities_name ON app.facilities (tenant_id, lower(name));
CALL platform.make_tenant_owned('app.facilities', 'SELECT, INSERT, UPDATE');

-- Where the client lives or spends the day, when that is a facility.
ALTER TABLE app.clients
  ADD COLUMN facility_id uuid,
  ADD CONSTRAINT clients_facility FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id);
CREATE INDEX clients_facility_id ON app.clients (tenant_id, facility_id) WHERE facility_id IS NOT NULL;

-- The facility a visit is at. Only a visit at a facility names one.
ALTER TABLE app.visits
  ADD COLUMN facility_id uuid,
  ADD CONSTRAINT visits_facility FOREIGN KEY (tenant_id, facility_id) REFERENCES app.facilities (tenant_id, id),
  ADD CONSTRAINT visits_facility_location CHECK (facility_id IS NULL OR location_type = 'facility');

-- 'site': checked in at a facility with no card, by the phone's location only.
ALTER TABLE app.visits DROP CONSTRAINT visits_check_in_method_check;
ALTER TABLE app.visits
  ADD CONSTRAINT visits_check_in_method_check CHECK (check_in_method IN ('qr', 'manual', 'nfc', 'site')),
  ADD CONSTRAINT visits_site_needs_facility CHECK (check_in_method IS DISTINCT FROM 'site' OR facility_id IS NOT NULL);
