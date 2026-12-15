-- WEB-15: what clients' families, caregivers, homes and coordinators say about
-- the agency, on its testimonials page and the home page. Real words only,
-- each shown with the person's written agreement: the staff member who
-- confirmed it and when are kept with the quote. A quote can show that a
-- person gets services, so the name is optional and the role is enough.
-- The quote is kept in English and Spanish together.
CREATE TABLE app.website_testimonials (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  quote         jsonb NOT NULL,
  -- As the person agreed to be named, for example "Maria G.". Null: the role alone.
  name          text CHECK (char_length(name) BETWEEN 1 AND 60),
  role          text NOT NULL CHECK (role IN ('family', 'caregiver', 'provider', 'staff', 'coordinator')),
  -- The service the words are about. Null: the agency in general.
  service       text CHECK (service IN ('crisis', 'fbs', 'consulting', 'training')),
  -- 1 is first; quotes with the same number are newest first.
  position      smallint NOT NULL DEFAULT 1 CHECK (position BETWEEN 1 AND 99),
  shown         boolean NOT NULL DEFAULT true,
  consented_at  timestamptz NOT NULL DEFAULT now(),
  consented_by  uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid,
  UNIQUE (tenant_id, id),
  CONSTRAINT website_testimonials_quote_both CHECK (
    jsonb_typeof(quote->'en') = 'string' AND jsonb_typeof(quote->'es') = 'string'),
  FOREIGN KEY (tenant_id, consented_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.website_testimonials', 'SELECT, INSERT, UPDATE, DELETE');

-- WEB-15: the testimonials section joins the home page sections.
ALTER TABLE app.website_blocks DROP CONSTRAINT website_blocks_kind_check;
ALTER TABLE app.website_blocks ADD CONSTRAINT website_blocks_kind_check
  CHECK (kind IN ('hero', 'facts', 'audiences', 'services', 'team', 'how', 'area', 'articles', 'careers', 'testimonials'));
