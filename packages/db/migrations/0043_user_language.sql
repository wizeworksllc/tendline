-- 0043 The language a staff member reads the apps in (VISIT-11, PLAT-02)
-- null until they choose: the agency's default language is used until then.
ALTER TABLE app.user_preferences ADD COLUMN language text CHECK (language IN ('en', 'es'));
