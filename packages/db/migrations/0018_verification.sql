-- 0018 Visit verification settings (VISIT-02, APPR-01, PLAT-07)
-- The limits the field app checks a visit against, and when a visit that
-- passes is approved on its own (visit-verification.md).

ALTER TABLE app.agency_settings
  -- A check-in point this far from the client's address flags OUTSIDE_RADIUS.
  ADD COLUMN check_in_radius_meters  integer NOT NULL DEFAULT 150 CHECK (check_in_radius_meters BETWEEN 25 AND 1000),
  -- A reported GPS accuracy worse than this flags LOW_GPS_ACCURACY.
  ADD COLUMN gps_accuracy_meters     integer NOT NULL DEFAULT 100 CHECK (gps_accuracy_meters BETWEEN 10 AND 500),
  -- A check-in this far before or after the scheduled time flags OFF_SCHEDULE.
  ADD COLUMN schedule_window_minutes integer NOT NULL DEFAULT 60 CHECK (schedule_window_minutes BETWEEN 5 AND 240),
  -- A phone clock this far from the server's flags CLOCK_SKEW.
  ADD COLUMN clock_skew_minutes      integer NOT NULL DEFAULT 5 CHECK (clock_skew_minutes BETWEEN 1 AND 60),
  -- APPR-01: a visit that passes every check is approved without a supervisor.
  ADD COLUMN auto_approve            boolean NOT NULL DEFAULT true,
  -- A client's first this-many visits go to a supervisor even when they pass. 0 is off.
  ADD COLUMN review_first_visits     integer NOT NULL DEFAULT 0 CHECK (review_first_visits BETWEEN 0 AND 10);
