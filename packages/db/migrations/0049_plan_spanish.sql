-- D-40: Spanish for what families read. A plan template may name its plan in
-- Spanish (its section headings carry theirs in the sections JSON). Each plan
-- keeps its own copy, like the English title, so a later template change only
-- affects plans started after it.
ALTER TABLE app.plan_templates ADD COLUMN name_es text CHECK (name_es IS NULL OR length(trim(name_es)) > 0);
ALTER TABLE app.plans ADD COLUMN title_es text CHECK (title_es IS NULL OR length(trim(title_es)) > 0);
