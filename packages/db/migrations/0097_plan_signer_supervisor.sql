-- CLIENT-02: a clinical supervisor or clinical director signs a plan as a
-- supervisor, not as a consultant. Staff sign it in the app.

ALTER TABLE app.plan_signers DROP CONSTRAINT plan_signers_role_check;
ALTER TABLE app.plan_signers ADD CONSTRAINT plan_signers_role_check
  CHECK (role IN ('bcba', 'supervisor', 'guardian', 'facility', 'consultant', 'other'));

ALTER TABLE app.plan_templates DROP CONSTRAINT plan_templates_signer_roles_check;
ALTER TABLE app.plan_templates ADD CONSTRAINT plan_templates_signer_roles_check
  CHECK (signer_roles <@ ARRAY['bcba', 'supervisor', 'guardian', 'facility', 'consultant', 'other']);
