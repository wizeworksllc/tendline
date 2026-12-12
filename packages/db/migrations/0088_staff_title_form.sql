-- STAFF-01, PLAT-02: how a staff member's job title reads in Spanish on the
-- family portal: "consultor" (masculine), "consultora" (feminine) or a form
-- with no gender ("especialista"). The person chooses it; Tendline never
-- guesses it from a name. Neutral until they choose.
ALTER TABLE app.staff
  ADD COLUMN title_form text NOT NULL DEFAULT 'neutral'
    CHECK (title_form IN ('masculine', 'feminine', 'neutral'));
