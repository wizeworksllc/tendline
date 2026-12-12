-- PORTAL-03: "Type my name instead". A family member or facility contact who
-- cannot draw signs with their typed name alone: a portal signature then has
-- the typed name and the moment, and no strokes. A drawn signature still has
-- all three. Only a portal signature has any of them.
ALTER TABLE app.plan_signers DROP CONSTRAINT plan_signers_portal_signature;
ALTER TABLE app.plan_signers
  ADD CONSTRAINT plan_signers_portal_signature CHECK (
    (method IS NOT DISTINCT FROM 'portal') = (signed_name IS NOT NULL)
    AND (signed_name IS NULL) = (signed_at IS NULL)
    AND (signature IS NULL OR signed_name IS NOT NULL)
  );

-- PORTAL-03: the family's signature can be the last one on a new version. That
-- makes the version before it superseded, in the same transaction. Postgres
-- checks an updated row against the read rule as well, so the portal must be
-- able to see a superseded row, or the last signature on any version after the
-- first is refused. The API still shows a family only versions sent to sign or
-- final.
ALTER POLICY portal_sent ON app.plans
  USING (NOT app.is_portal() OR status IN ('signing', 'final', 'superseded'));
