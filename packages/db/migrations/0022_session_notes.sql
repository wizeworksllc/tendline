-- 0022 Session notes (VISIT-07, VISIT-09)
--
-- One note per visit, written on the note template version that was current
-- when it was started. The consultant's answers autosave as a draft; signing
-- locks the row for good. A visit sent back for changes (APPR-03) gets a new
-- version of the note that starts from the signed one, so what was first
-- signed stays as it was.

CREATE TABLE app.session_notes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  visit_id    uuid NOT NULL,
  version     integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  template_id uuid NOT NULL,
  -- { field key: answer }, checked against the template by the API.
  answers     jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(answers) = 'object'),
  ai_drafted  boolean NOT NULL DEFAULT false,
  signed_at   timestamptz,
  signed_by   uuid,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, visit_id, version),
  FOREIGN KEY (tenant_id, visit_id) REFERENCES app.visits (tenant_id, id),
  FOREIGN KEY (tenant_id, template_id) REFERENCES app.note_templates (tenant_id, id),
  FOREIGN KEY (tenant_id, signed_by) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.session_notes', 'SELECT, INSERT, UPDATE');

-- VISIT-09: a signed note is kept as it was signed.
CREATE FUNCTION app.keep_signed_note() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF TG_OP = 'DELETE' OR OLD.signed_at IS NOT NULL THEN
      RAISE EXCEPTION 'a signed session note is kept as it was signed'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER session_notes_keep
  BEFORE UPDATE OR DELETE ON app.session_notes
  FOR EACH ROW EXECUTE FUNCTION app.keep_signed_note();
