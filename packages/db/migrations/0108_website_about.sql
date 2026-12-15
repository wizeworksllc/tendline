-- WEB-14: the agency's about page: a line under the heading, its story, its
-- mission, its values and how it is different. Text the public reads is kept
-- in English and Spanish together: both or neither. Values and differences are
-- [{ title: {en, es}, body: {en, es} | null }], 6 at most each.
ALTER TABLE app.agency_settings
  ADD COLUMN about_intro jsonb,
  ADD COLUMN about_story jsonb,
  ADD COLUMN about_mission jsonb,
  ADD COLUMN about_values jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN about_different jsonb NOT NULL DEFAULT '[]',
  ADD CONSTRAINT agency_settings_about_intro_both CHECK (
    about_intro IS NULL OR (jsonb_typeof(about_intro->'en') = 'string' AND jsonb_typeof(about_intro->'es') = 'string')),
  ADD CONSTRAINT agency_settings_about_story_both CHECK (
    about_story IS NULL OR (jsonb_typeof(about_story->'en') = 'string' AND jsonb_typeof(about_story->'es') = 'string')),
  ADD CONSTRAINT agency_settings_about_mission_both CHECK (
    about_mission IS NULL OR (jsonb_typeof(about_mission->'en') = 'string' AND jsonb_typeof(about_mission->'es') = 'string')),
  ADD CONSTRAINT agency_settings_about_values_short CHECK (jsonb_typeof(about_values) = 'array' AND jsonb_array_length(about_values) <= 6),
  ADD CONSTRAINT agency_settings_about_different_short CHECK (jsonb_typeof(about_different) = 'array' AND jsonb_array_length(about_different) <= 6);
