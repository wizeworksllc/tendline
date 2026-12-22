-- 0185 The service log's location (D-129; VISIT-26)
--
-- Where the consultant says the service took place: one of the agency's
-- facilities, or one of the fixed places. It is part of the billable record.
-- location_type stays what it was: where the visit was booked, which the
-- check-in is measured against. Logs submitted before today have none.
ALTER TABLE app.visits
  ADD COLUMN service_log_place text
    CHECK (service_log_place IN ('facility', 'on_site', 'community_outing', 'telephone', 'telehealth', 'office', 'other')),
  ADD COLUMN service_log_facility_id uuid,
  ADD CONSTRAINT visits_service_log_facility_fkey FOREIGN KEY (tenant_id, service_log_facility_id) REFERENCES app.facilities (tenant_id, id),
  -- A facility is named when the place is a facility, and only then.
  ADD CONSTRAINT visits_service_log_facility CHECK ((service_log_place IS NOT DISTINCT FROM 'facility') = (service_log_facility_id IS NOT NULL));
