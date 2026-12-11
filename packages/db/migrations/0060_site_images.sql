-- WEB-08: the images an agency uploads for its public website: its logo,
-- logo for dark backgrounds, icon, wordmark and wordmark for dark
-- backgrounds, the home page photo, and a photo beside each service.
--
-- One image per slot. Replacing one adds a new row with a new ID, so the
-- website's address for it changes and a browser never shows the old one.
-- The bytes are in object storage under the image's ID; never a file name.
-- These are public by design: nothing about a client is ever kept here, and
-- the upload asks the agency to confirm a photo shows no client without
-- written consent.
CREATE TABLE app.site_images (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  slot          text NOT NULL CHECK (slot IN (
                  'logo', 'logo_dark', 'icon', 'wordmark', 'wordmark_dark',
                  'hero', 'service_crisis', 'service_fbs', 'service_consulting', 'service_training')),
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
  UNIQUE (tenant_id, slot),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((width IS NULL) = (height IS NULL)),
  -- A photo is a picture with a size, described in both languages.
  CHECK (slot IN ('logo', 'logo_dark', 'icon', 'wordmark', 'wordmark_dark')
         OR (content_type <> 'image/svg+xml' AND width IS NOT NULL AND alt_en IS NOT NULL AND alt_es IS NOT NULL)),
  -- Brand images are named by the agency's name, never described.
  CHECK (slot NOT IN ('logo', 'logo_dark', 'icon', 'wordmark', 'wordmark_dark') OR (alt_en IS NULL AND alt_es IS NULL))
);
CALL platform.make_tenant_owned('app.site_images', 'SELECT, INSERT, DELETE');
