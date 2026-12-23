-- 0187 The service log's own words (D-138; VISIT-27)
--
-- What the consultant did in the visit, and anything else the office should
-- know. Both are part of the billable record and may stay empty. They are not
-- the individual note, which is a separate clinical record (D-128).
ALTER TABLE app.visits
  ADD COLUMN services_performed text CHECK (char_length(services_performed) BETWEEN 1 AND 4000),
  ADD COLUMN additional_details text CHECK (char_length(additional_details) BETWEEN 1 AND 4000);
