-- 0010 Plans (CLIENT-02, CLIENT-03, CLIENT-04)
-- An agency's plan templates, each client's plans in versions, and who signs
-- them. A plan is final when everyone listed has signed. A final plan never
-- changes: a change starts a new version, and every earlier version stays.

-- CLIENT-03: one template per plan type, loaded from tenants/<agency>/templates/plans.json.
CREATE TABLE app.plan_templates (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  type           text NOT NULL CHECK (type IN ('crisis', 'deescalation', 'fbs', 'assessment', 'progress_report')),
  name           text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  -- [{ key, title, kind, hint?, required?, onCard? }]
  sections       jsonb NOT NULL CHECK (jsonb_typeof(sections) = 'array'),
  signer_roles   text[] NOT NULL DEFAULT '{}' CHECK (signer_roles <@ ARRAY['bcba', 'guardian', 'facility', 'consultant', 'other']),
  review_months  integer CHECK (review_months BETWEEN 1 AND 60),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, type)
);
CALL platform.make_tenant_owned('app.plan_templates', 'SELECT, INSERT, UPDATE');

-- CLIENT-02: one row per version. The template's sections are copied in, so an
-- old version reads as it was signed even after the template changes.
CREATE TABLE app.plans (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  client_id      uuid NOT NULL,
  template_id    uuid NOT NULL,
  type           text NOT NULL CHECK (type IN ('crisis', 'deescalation', 'fbs', 'assessment', 'progress_report')),
  title          text NOT NULL,
  version        integer NOT NULL CHECK (version >= 1),
  status         text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'signing', 'final', 'superseded')),
  sections       jsonb NOT NULL CHECK (jsonb_typeof(sections) = 'array'),
  content        jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(content) = 'object'),
  supersedes_id  uuid,
  sent_at        timestamptz,
  final_at       timestamptz,
  review_due     date,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     uuid,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, client_id, type, version),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id),
  FOREIGN KEY (tenant_id, template_id) REFERENCES app.plan_templates (tenant_id, id),
  FOREIGN KEY (tenant_id, supersedes_id) REFERENCES app.plans (tenant_id, id),
  CHECK (status IN ('draft') OR sent_at IS NOT NULL),
  CHECK (status NOT IN ('final', 'superseded') OR final_at IS NOT NULL)
);
-- At most one version being written or signed, and one final, per client and type.
CREATE UNIQUE INDEX plans_one_open ON app.plans (tenant_id, client_id, type) WHERE status IN ('draft', 'signing');
CREATE UNIQUE INDEX plans_one_final ON app.plans (tenant_id, client_id, type) WHERE status = 'final';
CALL platform.make_tenant_owned('app.plans', 'SELECT, INSERT, UPDATE');

-- What a version is never changes. Its words change only while it is a draft.
-- A final version may only become superseded.
CREATE FUNCTION app.protect_plan() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    -- tenant_id is left to row-level security, which refuses any move.
    IF (NEW.client_id, NEW.template_id, NEW.type, NEW.title, NEW.version, NEW.sections, NEW.supersedes_id)
       IS DISTINCT FROM
       (OLD.client_id, OLD.template_id, OLD.type, OLD.title, OLD.version, OLD.sections, OLD.supersedes_id) THEN
      RAISE EXCEPTION 'a plan version keeps its client, type, template and number' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.status <> 'draft' AND NEW.content IS DISTINCT FROM OLD.content THEN
      RAISE EXCEPTION 'only a draft plan can change; start a new version' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF OLD.status IN ('final', 'superseded') AND NOT (OLD.status = 'final' AND NEW.status = 'superseded')
       AND (NEW.status, NEW.final_at, NEW.review_due, NEW.sent_at) IS DISTINCT FROM (OLD.status, OLD.final_at, OLD.review_due, OLD.sent_at) THEN
      RAISE EXCEPTION 'a final plan is locked; start a new version' USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN NEW;
  END
  $$;
CREATE TRIGGER plans_protect BEFORE UPDATE ON app.plans
  FOR EACH ROW EXECUTE FUNCTION app.protect_plan();

-- Who signs a version, in order. Until the family and facility portals exist
-- (PORTAL-03), staff record a paper signature with its date.
CREATE TABLE app.plan_signers (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  plan_id      uuid NOT NULL,
  position     integer NOT NULL CHECK (position >= 1),
  role         text NOT NULL CHECK (role IN ('bcba', 'guardian', 'facility', 'consultant', 'other')),
  name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  staff_id     uuid,
  signed_on    date,
  method       text CHECK (method IN ('in_app', 'paper')),
  recorded_at  timestamptz,
  recorded_by  uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, plan_id, position),
  FOREIGN KEY (tenant_id, plan_id) REFERENCES app.plans (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, recorded_by) REFERENCES app.staff (tenant_id, id),
  CHECK ((signed_on IS NULL) = (method IS NULL)),
  CHECK (method IS DISTINCT FROM 'in_app' OR staff_id IS NOT NULL)
);
CREATE INDEX plan_signers_plan ON app.plan_signers (tenant_id, plan_id);
CALL platform.make_tenant_owned('app.plan_signers', 'SELECT, INSERT, UPDATE, DELETE');

-- The list of signers changes only on a draft. Signatures are recorded only
-- while the plan waits for them, and taken off only when it goes back to draft.
CREATE FUNCTION app.protect_plan_signer() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  DECLARE
    plan_status text;
  BEGIN
    SELECT status INTO plan_status FROM app.plans
      WHERE tenant_id = COALESCE(NEW.tenant_id, OLD.tenant_id) AND id = COALESCE(NEW.plan_id, OLD.plan_id);
    IF TG_OP IN ('INSERT', 'DELETE') AND plan_status <> 'draft' THEN
      RAISE EXCEPTION 'signers change only on a draft plan' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.plan_id IS DISTINCT FROM OLD.plan_id THEN
        RAISE EXCEPTION 'a signer stays on its plan' USING ERRCODE = 'insufficient_privilege';
      END IF;
      IF plan_status IN ('final', 'superseded') THEN
        RAISE EXCEPTION 'a final plan is locked' USING ERRCODE = 'insufficient_privilege';
      END IF;
      IF plan_status = 'draft' AND NEW.signed_on IS NOT NULL THEN
        RAISE EXCEPTION 'send the plan for signature first' USING ERRCODE = 'check_violation';
      END IF;
    END IF;
    RETURN COALESCE(NEW, OLD);
  END
  $$;
CREATE TRIGGER plan_signers_protect BEFORE INSERT OR UPDATE OR DELETE ON app.plan_signers
  FOR EACH ROW EXECUTE FUNCTION app.protect_plan_signer();
