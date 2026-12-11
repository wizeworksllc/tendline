-- REF-02 (D-48): what a crisis referral form asks beyond who and why. All
-- optional, so a coordinator in a hurry can still send the short form. Working
-- field list until T&K's own form is compared in discovery.
ALTER TABLE app.referrals
  ADD COLUMN diagnosis text CHECK (diagnosis IS NULL OR length(diagnosis) BETWEEN 1 AND 300),
  ADD COLUMN behaviors text CHECK (behaviors IS NULL OR length(behaviors) BETWEEN 1 AND 2000),
  ADD COLUMN risks text[] NOT NULL DEFAULT '{}' CHECK (risks <@ ARRAY['self_harm', 'harm_others', 'property', 'elopement', 'police', 'hospital']::text[]),
  ADD COLUMN living text CHECK (living IN ('family_home', 'group_home', 'supported_living', 'foster_care', 'own_home', 'other')),
  ADD COLUMN school text CHECK (school IS NULL OR length(school) BETWEEN 1 AND 200),
  ADD COLUMN guardian_name text CHECK (guardian_name IS NULL OR length(guardian_name) BETWEEN 1 AND 120),
  ADD COLUMN guardian_role text CHECK (guardian_role IN ('parent', 'conservator', 'legal_guardian', 'other')),
  ADD COLUMN guardian_phone text CHECK (guardian_phone IS NULL OR length(guardian_phone) BETWEEN 1 AND 40),
  ADD COLUMN interpreter boolean NOT NULL DEFAULT false;
