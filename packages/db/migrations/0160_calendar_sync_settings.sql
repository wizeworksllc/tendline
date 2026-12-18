-- CAL-01 (D-86): calendar sync, the agency's part. Behind the calendar_sync
-- switch (TEN-08, platform.tenants.feature_flags), Owner and Operations choose
-- whether staff may connect a calendar and which providers they may use. Off,
-- with no provider chosen, until they do.
ALTER TABLE app.agency_settings
  ADD COLUMN calendar_sync_on boolean NOT NULL DEFAULT false,
  ADD COLUMN calendar_providers text[] NOT NULL DEFAULT '{}'
    CHECK (calendar_providers <@ ARRAY['google', 'microsoft', 'test']);
