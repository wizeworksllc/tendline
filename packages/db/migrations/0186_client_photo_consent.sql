-- PLAT-12, D-131: a photo of an individual needs consent on file first. The
-- row keeps who gave it (the individual, a parent, a guardian or a
-- conservator) and the day they gave it. A photo is never required: without
-- one, the apps show two initials. Staff and facility photos need no consent.
ALTER TABLE app.profile_photos
  ADD COLUMN consent_from text CHECK (consent_from IN ('self', 'parent', 'guardian', 'conservator')),
  ADD COLUMN consent_on   date;

-- Photos of individuals kept before this rule have no consent on file, so they
-- come off. Their files stay in storage, unreachable, as a replaced photo's do.
DELETE FROM app.profile_photos WHERE client_id IS NOT NULL;

ALTER TABLE app.profile_photos
  ADD CONSTRAINT profile_photos_consent CHECK (
    CASE WHEN client_id IS NULL THEN consent_from IS NULL AND consent_on IS NULL
         ELSE consent_from IS NOT NULL AND consent_on IS NOT NULL END
  );
