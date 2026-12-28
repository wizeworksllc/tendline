-- 0192 Home, on the one list of locations (D-170; VISIT-26, VISIT-37)
--
-- A visit's location is chosen once, when it is booked, from the list the
-- service log uses. That list had no "home", which most visits are.
ALTER TABLE app.visits DROP CONSTRAINT visits_service_log_place_check;
ALTER TABLE app.visits
  ADD CONSTRAINT visits_service_log_place_check
    CHECK (service_log_place IN ('home', 'facility', 'on_site', 'community_outing', 'telephone', 'telehealth', 'office', 'other'));
