-- WEB-11: the roles an agency is hiring for, on its careers page. Text the
-- public reads is kept in English and Spanish together. A closed role is kept
-- for next time and not shown. Applying happens by email or on the agency's
-- own hiring site: Tendline keeps no applications.
CREATE TABLE app.job_openings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  title         jsonb NOT NULL,
  area          jsonb NOT NULL,
  schedule      text NOT NULL CHECK (schedule IN ('full_time', 'part_time', 'per_diem')),
  description   jsonb NOT NULL,
  apply_email   text CHECK (apply_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  apply_url     text CHECK (apply_url ~ '^https://'),
  -- 1 is first; roles with the same number are in title order.
  position      smallint NOT NULL DEFAULT 1 CHECK (position BETWEEN 1 AND 99),
  open          boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  UNIQUE (tenant_id, id),
  CONSTRAINT job_openings_text_both CHECK (
    jsonb_typeof(title->'en') = 'string' AND jsonb_typeof(title->'es') = 'string'
    AND jsonb_typeof(area->'en') = 'string' AND jsonb_typeof(area->'es') = 'string'
    AND jsonb_typeof(description->'en') = 'string' AND jsonb_typeof(description->'es') = 'string'),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.job_openings', 'SELECT, INSERT, UPDATE, DELETE');

-- WEB-11: the careers section joins the home page sections.
ALTER TABLE app.website_blocks DROP CONSTRAINT website_blocks_kind_check;
ALTER TABLE app.website_blocks ADD CONSTRAINT website_blocks_kind_check
  CHECK (kind IN ('hero', 'facts', 'audiences', 'services', 'team', 'how', 'area', 'articles', 'careers'));
