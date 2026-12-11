-- 0020 Session note templates (VISIT-07, PLAT-07)
-- One template per service, kept as versions: saving adds a version and never
-- changes one, so a note written on version 3 is always read with version 3.

CREATE TABLE app.note_templates (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  service    text NOT NULL CHECK (service IN ('crisis', 'fbs', 'consulting', 'training')),
  version    integer NOT NULL CHECK (version >= 1),
  name       text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  -- [{ key, label, kind, required, hint?, options? }], checked by the API.
  fields     jsonb NOT NULL CHECK (jsonb_typeof(fields) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, service, version),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.note_templates', 'SELECT, INSERT');

CREATE FUNCTION app.keep_note_template() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    RAISE EXCEPTION 'a note template version is kept as it was; save a new version instead'
      USING ERRCODE = 'insufficient_privilege';
  END
  $$;
CREATE TRIGGER note_templates_keep
  BEFORE UPDATE OR DELETE ON app.note_templates
  FOR EACH ROW EXECUTE FUNCTION app.keep_note_template();
