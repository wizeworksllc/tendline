-- WEB-10: the home page sections an agency turns on, orders and fills.
-- One row per kind, made on the first change; a kind with no row shows with
-- its default place, on/off and words. Text the public reads is kept in
-- English and Spanish together: both or neither.
CREATE TABLE app.website_blocks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  kind        text NOT NULL CHECK (kind IN ('hero', 'facts', 'audiences', 'services', 'team', 'how', 'area', 'articles')),
  -- 0 is the top section; the others count from 1.
  position    smallint NOT NULL CHECK (position BETWEEN 0 AND 20),
  enabled     boolean NOT NULL DEFAULT true,
  title       jsonb,
  body        jsonb,
  -- "facts": [{ value: {en, es}, label: {en, es} }]; "audiences": [{ audience, title, body }].
  items       jsonb NOT NULL DEFAULT '[]',
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, kind),
  CONSTRAINT website_blocks_hero_on_top CHECK ((kind = 'hero') = (position = 0) AND (kind <> 'hero' OR enabled)),
  CONSTRAINT website_blocks_title_both CHECK (
    title IS NULL OR (jsonb_typeof(title->'en') = 'string' AND jsonb_typeof(title->'es') = 'string')),
  CONSTRAINT website_blocks_body_both CHECK (
    body IS NULL OR (jsonb_typeof(body->'en') = 'string' AND jsonb_typeof(body->'es') = 'string')),
  CONSTRAINT website_blocks_items_short CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) <= 4),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.website_blocks', 'SELECT, INSERT, UPDATE');
