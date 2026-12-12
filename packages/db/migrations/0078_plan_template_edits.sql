-- CLIENT-03, PLAT-07: plan templates are changed on Settings: Plan templates.
-- edited_at is set by the first save made in the app; from then on the tenant
-- import leaves that template alone, so a change made by staff is not lost.
-- A plan keeps its own copy of the sections, so a change reaches only plans
-- started or revised after it.
ALTER TABLE app.plan_templates
  ADD COLUMN edited_at timestamptz,
  ADD COLUMN edited_by uuid,
  ADD FOREIGN KEY (tenant_id, edited_by) REFERENCES app.staff (tenant_id, id);
