-- 0008 Cards and visits (VISIT-01, VISIT-02, VISIT-03, VISIT-04, VISIT-05)
--
-- A card carries only a random token; it maps to a client, never to client
-- data (visit-verification.md). A visit is booked against one of its client's
-- own authorizations. Check-in and check-out points are kept for verification
-- and mileage only; location is never tracked between visits.

CREATE TABLE app.cards (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id          uuid NOT NULL,
  kind               text NOT NULL DEFAULT 'qr_card' CHECK (kind IN ('qr_card', 'site_placard', 'nfc')),
  -- 128 random bits, base32. Unique across every agency and never reused.
  token              text NOT NULL UNIQUE CHECK (token ~ '^[A-Z2-7]{26}$'),
  -- Printed on the card for support calls, e.g. TK-4F7Q.
  short_code         text NOT NULL CHECK (short_code ~ '^[A-Z]{2,4}-[A-Z0-9]{4}$'),
  issued_at          timestamptz NOT NULL DEFAULT now(),
  deactivated_at     timestamptz,
  deactivated_reason text CHECK (deactivated_reason IN ('lost', 'damaged', 'discharged', 'reissued')),
  created_by         uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, short_code),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  CHECK ((deactivated_at IS NULL) = (deactivated_reason IS NULL))
);
-- One active card per client at a time.
CREATE UNIQUE INDEX cards_one_active ON app.cards (tenant_id, client_id) WHERE deactivated_at IS NULL;
CALL platform.make_tenant_owned('app.cards', 'SELECT, INSERT, UPDATE');

-- A visit's authorization must be its own client's.
ALTER TABLE app.authorizations ADD UNIQUE (tenant_id, client_id, id);

CREATE TABLE app.visits (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id               uuid NOT NULL,
  staff_id                uuid NOT NULL,
  authorization_id        uuid NOT NULL,
  scheduled_start         timestamptz NOT NULL,
  scheduled_end           timestamptz NOT NULL CHECK (scheduled_end > scheduled_start),
  location_type           text NOT NULL DEFAULT 'home' CHECK (location_type IN ('home', 'community', 'facility')),
  check_in_at             timestamptz,
  check_in_lat            numeric(9, 6) CHECK (check_in_lat BETWEEN -90 AND 90),
  check_in_lng            numeric(9, 6) CHECK (check_in_lng BETWEEN -180 AND 180),
  check_in_accuracy_m     integer CHECK (check_in_accuracy_m >= 0),
  check_in_card_id        uuid,
  check_in_method         text CHECK (check_in_method IN ('qr', 'manual', 'nfc')),
  manual_reason           text CHECK (char_length(manual_reason) <= 500),
  check_out_at            timestamptz,
  check_out_lat           numeric(9, 6) CHECK (check_out_lat BETWEEN -90 AND 90),
  check_out_lng           numeric(9, 6) CHECK (check_out_lng BETWEEN -180 AND 180),
  check_out_accuracy_m    integer CHECK (check_out_accuracy_m >= 0),
  check_out_card_id       uuid,
  device_id               text,
  offline                 boolean NOT NULL DEFAULT false,
  verification            text CHECK (verification IN ('verified', 'flagged')),
  -- [{ "code": "OUTSIDE_RADIUS", "meters": 380, "radiusMeters": 150 }]: numbers only, never client details.
  flags                   jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(flags) = 'array'),
  units                   numeric(8, 2) CHECK (units >= 0),
  status                  text NOT NULL DEFAULT 'scheduled'
                            CHECK (status IN ('scheduled', 'in_progress', 'submitted', 'approved', 'sent_back', 'billed', 'locked', 'cancelled')),
  cancel_reason           text CHECK (char_length(cancel_reason) <= 500),
  created_at              timestamptz NOT NULL DEFAULT now(),
  created_by              uuid,
  updated_at              timestamptz NOT NULL DEFAULT now(),
  updated_by              uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id, authorization_id) REFERENCES app.authorizations (tenant_id, client_id, id),
  FOREIGN KEY (tenant_id, check_in_card_id) REFERENCES app.cards (tenant_id, id),
  FOREIGN KEY (tenant_id, check_out_card_id) REFERENCES app.cards (tenant_id, id),
  CHECK (check_out_at IS NULL OR (check_in_at IS NOT NULL AND check_out_at > check_in_at)),
  CHECK (check_in_method IS DISTINCT FROM 'manual' OR manual_reason IS NOT NULL),
  CHECK ((status = 'cancelled') = (cancel_reason IS NOT NULL)),
  -- VISIT-05: a manual check-in is always flagged.
  CHECK (check_in_method IS DISTINCT FROM 'manual' OR verification = 'flagged')
);
CREATE INDEX visits_tenant_start ON app.visits (tenant_id, scheduled_start);
CREATE INDEX visits_tenant_staff_start ON app.visits (tenant_id, staff_id, scheduled_start);
CREATE INDEX visits_tenant_authorization ON app.visits (tenant_id, authorization_id);
CALL platform.make_tenant_owned('app.visits', 'SELECT, INSERT, UPDATE');
