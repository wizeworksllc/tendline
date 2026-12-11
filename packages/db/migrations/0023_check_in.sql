-- 0023 Check-in and check-out from the consultant app (VISIT-02, VISIT-05)
--
-- The location check needs the client's address as a point on the map. It is
-- filled in when the address is geocoded (the map adapter); until then the
-- check can't be made, and a visit there is flagged NO_ADDRESS_POINT rather
-- than passed. An address may carry its own radius (a large campus, a rural
-- lot); without one, the agency's radius applies.
--
-- A manual check-in now records why as a code (the words live in i18n), with
-- the consultant's own words optional. Earlier manual check-ins keep their
-- words and get the code "other".

ALTER TABLE app.clients
  ADD COLUMN address_lat      numeric(9, 6) CHECK (address_lat BETWEEN -90 AND 90),
  ADD COLUMN address_lng      numeric(9, 6) CHECK (address_lng BETWEEN -180 AND 180),
  ADD COLUMN address_radius_m integer CHECK (address_radius_m BETWEEN 25 AND 1000),
  ADD CONSTRAINT clients_address_point CHECK ((address_lat IS NULL) = (address_lng IS NULL));

ALTER TABLE app.visits
  ADD COLUMN manual_reason_code text CHECK (manual_reason_code IN ('card_missing', 'code_unreadable', 'camera_broken', 'other'));

-- Row security applies to the owner too (0001); lift it for this one backfill, as 0007 did.
ALTER TABLE app.visits NO FORCE ROW LEVEL SECURITY;
UPDATE app.visits SET manual_reason_code = 'other' WHERE check_in_method = 'manual';
ALTER TABLE app.visits FORCE ROW LEVEL SECURITY;

-- The reason's words were required; the code is now, and the words are optional.
DO $$
DECLARE c text;
BEGIN
  SELECT conname INTO c FROM pg_constraint
  WHERE conrelid = 'app.visits'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%manual_reason IS NOT NULL%';
  IF c IS NOT NULL THEN
    EXECUTE format('ALTER TABLE app.visits DROP CONSTRAINT %I', c);
  END IF;
END
$$;

ALTER TABLE app.visits
  ADD CONSTRAINT visits_manual_reason_code CHECK ((check_in_method IS NOT DISTINCT FROM 'manual') = (manual_reason_code IS NOT NULL));
