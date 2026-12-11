-- WEB-08: the images an agency uploads for its public website: its logo,
-- logo for dark backgrounds, icon, wordmark and wordmark for dark
-- backgrounds, the home page photo, a photo beside each service, and a
-- portrait of each person it shows on its website (WEB-09).
--
-- One image per place, and one portrait per person. Replacing one adds a new
-- row with a new ID, so the website's address for it changes and a browser
-- never shows the old one. The bytes are in object storage under the image's
-- ID; never a file name. These are public by design: nothing about a client
-- is ever kept here, and the upload asks the agency to confirm a photo shows
-- no client without written consent, and that a person agreed to show their
-- portrait.
CREATE TABLE app.site_images (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  slot          text NOT NULL CHECK (slot IN (
                  'logo', 'logo_dark', 'icon', 'wordmark', 'wordmark_dark',
                  'hero', 'service_crisis', 'service_fbs', 'service_consulting', 'service_training',
                  'portrait')),
  -- The person a portrait shows (WEB-09); null for every other place.
  staff_id      uuid,
  blob_key      text NOT NULL,
  content_type  text NOT NULL CHECK (content_type IN ('image/svg+xml', 'image/png', 'image/webp', 'image/jpeg')),
  size_bytes    integer NOT NULL CHECK (size_bytes > 0),
  sha256        text NOT NULL,
  width         integer CHECK (width > 0),
  height        integer CHECK (height > 0),
  alt_en        text CHECK (char_length(alt_en) BETWEEN 1 AND 200),
  alt_es        text CHECK (char_length(alt_es) BETWEEN 1 AND 200),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((slot = 'portrait') = (staff_id IS NOT NULL)),
  CHECK ((width IS NULL) = (height IS NULL)),
  -- A photo is a picture with a size, described in both languages.
  CHECK (slot IN ('logo', 'logo_dark', 'icon', 'wordmark', 'wordmark_dark', 'portrait')
         OR (content_type <> 'image/svg+xml' AND width IS NOT NULL AND alt_en IS NOT NULL AND alt_es IS NOT NULL)),
  -- A portrait is a picture with a size.
  CHECK (slot <> 'portrait' OR (content_type <> 'image/svg+xml' AND width IS NOT NULL)),
  -- Brand images are named by the agency's name and portraits by the person's, never described.
  CHECK (slot NOT IN ('logo', 'logo_dark', 'icon', 'wordmark', 'wordmark_dark', 'portrait') OR (alt_en IS NULL AND alt_es IS NULL))
);
CREATE UNIQUE INDEX site_images_one_per_place ON app.site_images (tenant_id, slot) WHERE staff_id IS NULL;
CREATE UNIQUE INDEX site_images_one_per_person ON app.site_images (tenant_id, staff_id) WHERE staff_id IS NOT NULL;
CALL platform.make_tenant_owned('app.site_images', 'SELECT, INSERT, DELETE');

-- WEB-09: the people the agency shows on its website, in its order, each
-- with a public title in English and Spanish. Staff records stay the source:
-- a person made inactive drops off the website.
CREATE TABLE app.website_team (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id    uuid NOT NULL,
  title_en    text NOT NULL CHECK (char_length(title_en) BETWEEN 1 AND 80),
  title_es    text NOT NULL CHECK (char_length(title_es) BETWEEN 1 AND 80),
  -- 1 is first; people with the same number are in name order.
  position    smallint NOT NULL DEFAULT 1 CHECK (position BETWEEN 1 AND 99),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, staff_id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.website_team', 'SELECT, INSERT, UPDATE, DELETE');
