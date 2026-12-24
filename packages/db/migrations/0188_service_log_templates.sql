-- 0188 Service log templates, typed times and where in the community (D-146; VISIT-28, VISIT-29, VISIT-30)
--
-- One service log template per service, kept as versions like the note
-- templates (0020): saving adds a version and never changes one. A service
-- with none uses the standard form: Services performed and Additional details.
CREATE TABLE app.service_log_templates (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  service    text NOT NULL CHECK (service IN ('crisis', 'fbs', 'consulting', 'training')),
  version    integer NOT NULL CHECK (version >= 1),
  -- [{ key, label, kind, required, hint?, options? }], checked by the API. One is always services_performed.
  fields     jsonb NOT NULL CHECK (jsonb_typeof(fields) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, service, version),
  FOREIGN KEY (tenant_id, created_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.service_log_templates', 'SELECT, INSERT');

CREATE FUNCTION app.keep_service_log_template() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    RAISE EXCEPTION 'a service log template version is kept as it was; save a new version instead'
      USING ERRCODE = 'insufficient_privilege';
  END
  $$;
CREATE TRIGGER service_log_templates_keep
  BEFORE UPDATE OR DELETE ON app.service_log_templates
  FOR EACH ROW EXECUTE FUNCTION app.keep_service_log_template();

ALTER TABLE app.visits
  -- The template version the log was submitted on; null for the standard form.
  ADD COLUMN service_log_template_id uuid,
  -- Answers to the template's own fields, by key. The two standard ones keep their columns (0187).
  ADD COLUMN service_log_answers jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(service_log_answers) = 'object'),
  -- Where in the community, or where else.
  ADD COLUMN service_log_place_detail text CHECK (char_length(service_log_place_detail) BETWEEN 1 AND 120),
  ADD CONSTRAINT visits_service_log_template_fkey FOREIGN KEY (tenant_id, service_log_template_id) REFERENCES app.service_log_templates (tenant_id, id),
  ADD CONSTRAINT visits_service_log_place_detail CHECK (service_log_place_detail IS NULL OR service_log_place IN ('community_outing', 'other'));

-- A visit nobody checked into, whose times a person typed on its service log. It is always reviewed.
ALTER TABLE app.visits DROP CONSTRAINT visits_check_in_method_check;
ALTER TABLE app.visits
  ADD CONSTRAINT visits_check_in_method_check CHECK (check_in_method IN ('qr', 'manual', 'nfc', 'site', 'typed')),
  ADD CONSTRAINT visits_typed_is_flagged CHECK (check_in_method IS DISTINCT FROM 'typed' OR verification = 'flagged');
