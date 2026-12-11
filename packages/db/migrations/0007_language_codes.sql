-- 0007 Languages as codes (CLIENT-01, STAFF-01)
--
-- A client's language and a staff member's languages were English words
-- ("Spanish"). They are now language codes ("es"): the list lives once, in
-- @tendline/contracts, and each screen shows the name in its own language
-- through @tendline/i18n. The API checks a code is on that list; the database
-- checks only its shape, so adding a language needs no migration.

CREATE TEMPORARY TABLE language_names (name text PRIMARY KEY, code text NOT NULL) ON COMMIT DROP;
INSERT INTO language_names (name, code) VALUES
  ('English', 'en'), ('Spanish', 'es'), ('Arabic', 'ar'), ('Armenian', 'hy'),
  ('Cambodian', 'km'), ('Khmer', 'km'), ('Cantonese', 'yue'), ('Mandarin', 'cmn'),
  ('Farsi', 'fa'), ('Hindi', 'hi'), ('Hmong', 'hmn'), ('Japanese', 'ja'),
  ('Korean', 'ko'), ('Lao', 'lo'), ('Mien', 'ium'), ('Punjabi', 'pa'),
  ('Portuguese', 'pt'), ('Russian', 'ru'), ('Tagalog', 'tl'), ('Thai', 'th'),
  ('Ukrainian', 'uk'), ('Vietnamese', 'vi'), ('ASL', 'ase'),
  ('American Sign Language', 'ase');

-- This rewrite spans every agency, so the owner lifts the forced row security
-- for the length of this transaction and puts it back below.
ALTER TABLE app.clients NO FORCE ROW LEVEL SECURITY;
ALTER TABLE app.staff NO FORCE ROW LEVEL SECURITY;

-- Stop rather than guess: a word with no code is left for a person to fix.
DO $$
DECLARE unknown text;
BEGIN
  SELECT string_agg(DISTINCT w, ', ') INTO unknown
  FROM (
    SELECT language AS w FROM app.clients
    UNION ALL
    SELECT unnest(languages) FROM app.staff
  ) words
  WHERE w NOT IN (SELECT name FROM language_names);
  IF unknown IS NOT NULL THEN
    RAISE EXCEPTION 'No language code for: %. Add it to 0007 or fix the rows first.', unknown;
  END IF;
END $$;

UPDATE app.clients c SET language = n.code FROM language_names n WHERE c.language = n.name;

UPDATE app.staff s
SET languages = ARRAY(
  SELECT DISTINCT n.code FROM unnest(s.languages) w JOIN language_names n ON n.name = w
);

ALTER TABLE app.clients
  ALTER COLUMN language SET DEFAULT 'en',
  ADD CHECK (language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$');

ALTER TABLE app.staff
  ALTER COLUMN languages SET DEFAULT '{en}',
  ADD CHECK (cardinality(languages) BETWEEN 1 AND 10);

ALTER TABLE app.clients FORCE ROW LEVEL SECURITY;
ALTER TABLE app.staff FORCE ROW LEVEL SECURITY;
