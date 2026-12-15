-- WEB-13: the agency's own words for each service on its services page.
-- One row per service kind, made on the first change; a kind with no row
-- shows the default words. A service shows on the website when the agency is
-- vendored for it with an active Regional Center, or when it is offered
-- privately (paid by the home, program or family). Text the public reads is
-- kept in English and Spanish together: both or neither.
CREATE TABLE app.website_services (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  kind         text NOT NULL CHECK (kind IN ('crisis', 'fbs', 'consulting', 'training')),
  -- Only the services billed to the customer itself (BILL-07) can be offered privately.
  private_pay  boolean NOT NULL DEFAULT false,
  -- Who the service is for, in one or two sentences.
  summary      jsonb,
  -- More about the service. Paragraphs are split by blank lines.
  body         jsonb,
  -- How it works, in order: [{ en, es }].
  steps        jsonb NOT NULL DEFAULT '[]',
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, kind),
  CONSTRAINT website_services_private_kind CHECK (NOT private_pay OR kind IN ('consulting', 'training')),
  CONSTRAINT website_services_summary_both CHECK (
    summary IS NULL OR (jsonb_typeof(summary->'en') = 'string' AND jsonb_typeof(summary->'es') = 'string')),
  CONSTRAINT website_services_body_both CHECK (
    body IS NULL OR (jsonb_typeof(body->'en') = 'string' AND jsonb_typeof(body->'es') = 'string')),
  CONSTRAINT website_services_steps_short CHECK (jsonb_typeof(steps) = 'array' AND jsonb_array_length(steps) <= 6),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.website_services', 'SELECT, INSERT, UPDATE');
