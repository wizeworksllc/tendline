-- 0009 Approvals (APPR-01, APPR-02, APPR-03, APPR-04, APPR-05)
-- Every decision on a visit is a row: approved, approved automatically, sent
-- back, or reopened. Rows are never changed or deleted, so the history stays.

-- The consultant's words on why a flagged visit is still right ("Session held
-- at the park for the community goal"). Shown to the reviewer.
ALTER TABLE app.visits ADD COLUMN explanation text CHECK (char_length(explanation) <= 1000);

CREATE TABLE app.approvals (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  visit_id    uuid NOT NULL,
  decision    text NOT NULL CHECK (decision IN ('approved', 'auto_approved', 'sent_back', 'reopened')),
  -- Required when the visit goes back to someone: what to fix, or why it needs a second look.
  comment     text CHECK (char_length(comment) <= 1000),
  -- The staff member who decided. Empty for an automatic approval, and until sign-in (PLAT-01) names the person.
  decided_by  uuid,
  decided_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, visit_id) REFERENCES app.visits (tenant_id, id),
  FOREIGN KEY (tenant_id, decided_by) REFERENCES app.staff (tenant_id, id),
  CHECK (decision NOT IN ('sent_back', 'reopened') OR comment IS NOT NULL),
  CHECK (decision <> 'auto_approved' OR decided_by IS NULL)
);
CREATE INDEX approvals_tenant_visit ON app.approvals (tenant_id, visit_id, decided_at);
CALL platform.make_tenant_owned('app.approvals', 'SELECT, INSERT');

-- APPR-05: nobody approves their own visit, whatever path the row comes from.
CREATE FUNCTION app.approvals_not_own_visit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.decision = 'approved' AND NEW.decided_by IS NOT NULL AND EXISTS (
    SELECT 1 FROM app.visits v WHERE v.tenant_id = NEW.tenant_id AND v.id = NEW.visit_id AND v.staff_id = NEW.decided_by
  ) THEN
    RAISE EXCEPTION 'A visit cannot be approved by the person who did it' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER approvals_not_own_visit BEFORE INSERT ON app.approvals
  FOR EACH ROW EXECUTE FUNCTION app.approvals_not_own_visit();
