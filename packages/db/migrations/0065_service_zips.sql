-- WEB-12: the ZIP codes an agency serves, for "Do we come to you?" on its
-- website. Each is a full 5-digit ZIP or its first 3 digits, which covers
-- every ZIP that starts with them.
ALTER TABLE app.agency_settings
  ADD COLUMN service_zips text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT agency_settings_service_zips_shape CHECK (
    cardinality(service_zips) <= 400
    AND (cardinality(service_zips) = 0 OR array_to_string(service_zips, ',') ~ '^([0-9]{3}|[0-9]{5})(,([0-9]{3}|[0-9]{5}))*$'));
