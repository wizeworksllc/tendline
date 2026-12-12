-- PORTAL-03: the day staff ask the signers to sign by, chosen when a plan is
-- sent for signature. Optional. It is a request, not a deadline the system
-- enforces: a signature after it is still recorded. Taking the plan back to
-- draft clears it.
ALTER TABLE app.plans ADD COLUMN sign_by date;
ALTER TABLE app.plans ADD CONSTRAINT plans_sign_by_sent CHECK (sign_by IS NULL OR sent_at IS NOT NULL);
