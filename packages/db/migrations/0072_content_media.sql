-- 0072 Pictures and files in news and library items (CONTENT-05)
--
-- A picture or a PDF is uploaded to one item, and an image or file block in a
-- version names it by ID. The bytes are in storage; this row says where, and
-- what they are. A row never changes: a new upload is a new row. Agency-wide
-- only, like the item: no client is ever linked to it.

CREATE TABLE app.content_media (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  item_id       uuid NOT NULL,
  kind          text NOT NULL CHECK (kind IN ('image', 'file')),
  -- The name a download gets: picture.webp or document.pdf. The uploaded name is
  -- not kept, as it could name a client.
  name          text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  -- A picture is kept as WebP; a file is a PDF. Read from the bytes, never the name.
  content_type  text NOT NULL CHECK (content_type IN ('image/webp', 'application/pdf')),
  size_bytes    integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 20971520),
  sha256        text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  width         integer CHECK (width BETWEEN 1 AND 1600),
  height        integer CHECK (height BETWEEN 1 AND 20000),
  blob_key      text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES app.content_items (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  -- A picture has a size and is WebP; a file has none and is a PDF.
  CHECK ((kind = 'image') = (width IS NOT NULL AND height IS NOT NULL)),
  CHECK ((kind = 'image') = (content_type = 'image/webp'))
);
CREATE INDEX content_media_item ON app.content_media (tenant_id, item_id);
CALL platform.make_tenant_owned('app.content_media', 'SELECT, INSERT');

-- The portal (0035, 0058) reads a picture or file only of an item it may read;
-- the item's own policy decides which. No writes.
CREATE POLICY portal_addressed ON app.content_media AS RESTRICTIVE
  USING (NOT app.is_portal() OR EXISTS (SELECT 1 FROM app.content_items i WHERE i.id = item_id))
  WITH CHECK (NOT app.is_portal());
