-- WEB-07: what the agency's website footer shows that no other setting holds.
-- Text the public reads is kept in English and Spanish together, as
-- {"en": "...", "es": "..."}, so the site never shows one language's words
-- on the other's page. Both or neither: the API refuses one alone.
ALTER TABLE app.agency_settings
  ADD COLUMN public_email text,
  ADD COLUMN phone_hours jsonb,
  ADD COLUMN tagline jsonb,
  ADD COLUMN bcba_certificate text,
  ADD CONSTRAINT agency_settings_phone_hours_both CHECK (
    phone_hours IS NULL OR (jsonb_typeof(phone_hours->'en') = 'string' AND jsonb_typeof(phone_hours->'es') = 'string')),
  ADD CONSTRAINT agency_settings_tagline_both CHECK (
    tagline IS NULL OR (jsonb_typeof(tagline->'en') = 'string' AND jsonb_typeof(tagline->'es') = 'string'));
