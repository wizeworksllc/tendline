-- 0058 News and library (CONTENT-01 to CONTENT-08, D-49)
--
-- An item is an announcement (it ends on a date) or a library article (it
-- stays). Its words are kept as versions: every save adds one, and the item
-- names the version people see. Each version has English and, where written,
-- Spanish, as blocks (a heading, text, a list, a link); no HTML is stored.
-- An item goes to one or more audiences: staff roles, families and facility
-- contacts in the portal, or the public website, and may be narrowed to
-- staff regions. Agency-wide only: no client is ever linked to an item.

CREATE TABLE app.content_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  kind             text NOT NULL CHECK (kind IN ('announcement', 'article')),
  audience         text[] NOT NULL CHECK (
    cardinality(audience) > 0
    AND audience <@ ARRAY['owner', 'operations', 'billing', 'bcba', 'consultant', 'crisis', 'family', 'facility', 'public']
  ),
  -- Staff regions it is narrowed to; empty is every region.
  regions          text[] NOT NULL DEFAULT '{}' CHECK (cardinality(regions) <= 20),
  pinned           boolean NOT NULL DEFAULT false,
  require_confirm  boolean NOT NULL DEFAULT false,
  -- The latest saved version, and the one people see (null while a draft).
  version          integer NOT NULL DEFAULT 1 CHECK (version BETWEEN 1 AND 1000),
  live_version     integer CHECK (live_version BETWEEN 1 AND version),
  publish_at       timestamptz,
  ends_at          timestamptz,
  reminded_at      timestamptz,
  archived_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       uuid,
  updated_at       timestamptz NOT NULL DEFAULT now(),
  updated_by       uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((live_version IS NULL) = (publish_at IS NULL)),
  -- An announcement ends; an article does not.
  CHECK (kind = 'announcement' OR ends_at IS NULL),
  CHECK (kind = 'article' OR live_version IS NULL OR ends_at IS NOT NULL),
  CHECK (ends_at IS NULL OR publish_at IS NULL OR ends_at > publish_at),
  -- The public website shows articles that need no sign-in to confirm.
  CHECK (NOT ('public' = ANY (audience)) OR NOT require_confirm),
  CHECK (reminded_at IS NULL OR live_version IS NOT NULL)
);
CREATE INDEX content_items_live ON app.content_items (tenant_id, publish_at) WHERE live_version IS NOT NULL AND archived_at IS NULL;
CALL platform.make_tenant_owned('app.content_items', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.content_versions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  item_id     uuid NOT NULL,
  version     integer NOT NULL CHECK (version BETWEEN 1 AND 1000),
  title_en    text NOT NULL CHECK (char_length(title_en) BETWEEN 1 AND 160),
  title_es    text CHECK (char_length(title_es) BETWEEN 1 AND 160),
  -- [{"kind": "heading" | "text" | "list" | "link", ...}]
  body_en     jsonb NOT NULL CHECK (jsonb_typeof(body_en) = 'array' AND jsonb_array_length(body_en) BETWEEN 1 AND 60),
  body_es     jsonb CHECK (jsonb_typeof(body_es) = 'array' AND jsonb_array_length(body_es) BETWEEN 1 AND 60),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, item_id, version),
  FOREIGN KEY (tenant_id, item_id) REFERENCES app.content_items (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  -- Spanish is a whole translation or none.
  CHECK ((title_es IS NULL) = (body_es IS NULL))
);
-- A version never changes.
CALL platform.make_tenant_owned('app.content_versions', 'SELECT, INSERT');

-- What each staff member has read and confirmed. One row per person and item.
CREATE TABLE app.content_reads (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  item_id            uuid NOT NULL,
  staff_id           uuid NOT NULL,
  read_version       integer NOT NULL CHECK (read_version >= 1),
  first_read_at      timestamptz NOT NULL DEFAULT now(),
  read_at            timestamptz NOT NULL DEFAULT now(),
  confirmed_version  integer CHECK (confirmed_version >= 1),
  confirmed_at       timestamptz,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, item_id, staff_id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES app.content_items (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  CHECK ((confirmed_version IS NULL) = (confirmed_at IS NULL))
);
CALL platform.make_tenant_owned('app.content_reads', 'SELECT, INSERT, UPDATE');

-- A person reads and confirms only for themselves. With no person (a job, or moving an
-- agency to its own database) the rows are written as they are, as for notices (0044).
CREATE POLICY own_rows ON app.content_reads AS RESTRICTIVE FOR INSERT
  WITH CHECK (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id());
CREATE POLICY own_rows_update ON app.content_reads AS RESTRICTIVE FOR UPDATE
  USING (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id());

-- The portal (0035): families and facility contacts read the live items
-- addressed to them, and the version people see. Nothing else, and no writes.
CREATE POLICY portal_addressed ON app.content_items AS RESTRICTIVE
  USING (NOT app.is_portal() OR (
    audience && ARRAY['family', 'facility']
    AND live_version IS NOT NULL AND publish_at <= now()
    AND (ends_at IS NULL OR ends_at > now()) AND archived_at IS NULL))
  WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_addressed ON app.content_versions AS RESTRICTIVE
  USING (NOT app.is_portal() OR EXISTS (SELECT 1 FROM app.content_items i WHERE i.id = item_id AND i.live_version = version))
  WITH CHECK (NOT app.is_portal());
CREATE POLICY portal_closed ON app.content_reads AS RESTRICTIVE USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- CONTENT-08: Owner and Operations publish; the agency may let BCBAs publish too.
ALTER TABLE app.agency_settings ADD COLUMN content_bcba_publish boolean NOT NULL DEFAULT false;

-- CONTENT-04: one reminder per item to those who have not confirmed.
ALTER TABLE app.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE app.notifications ADD CONSTRAINT notifications_kind_check CHECK (kind IN (
  'authorization_ending', 'authorization_units_low', 'credential_expiring',
  'referral_due_soon', 'referral_overdue', 'visit_sent_back', 'card_inactive_scan',
  'card_far_scans', 'records_due', 'content_reminder'));
