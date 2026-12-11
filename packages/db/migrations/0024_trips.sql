-- 0024 Mileage for each visit (EXP-01, EXP-02, EXP-04)
--
-- Each visit pays for the trip that arrived at it: from the person's start
-- point for the day's first visit, or from the visit before. The road miles
-- come from the routing adapter at check-in; the consultant may claim a
-- different number with a reason, and an edit past the agency's percent flags
-- the visit (MILEAGE_EDITED). The points are kept so the trip can be checked
-- later even if the person's start point changes.
--
-- A person's start point and usual commute are kept on their staff record.
-- How the commute is set is open question Q-10; until then it is miles per
-- person, taken off the first trip from the start point. The trip home is not
-- recorded, so it is never paid or deducted.

ALTER TABLE app.staff
  ADD COLUMN start_lat     numeric(9, 6) CHECK (start_lat BETWEEN -90 AND 90),
  ADD COLUMN start_lng     numeric(9, 6) CHECK (start_lng BETWEEN -180 AND 180),
  ADD COLUMN commute_miles numeric(5, 1) NOT NULL DEFAULT 0 CHECK (commute_miles BETWEEN 0 AND 200),
  ADD CONSTRAINT staff_start_point CHECK ((start_lat IS NULL) = (start_lng IS NULL));

CREATE TABLE app.trips (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  visit_id         uuid NOT NULL,
  -- home: the person's start point; visit: the visit before; none: the agency counts from the first visit.
  from_kind        text NOT NULL CHECK (from_kind IN ('home', 'visit', 'none')),
  from_visit_id    uuid,
  from_lat         numeric(9, 6) CHECK (from_lat BETWEEN -90 AND 90),
  from_lng         numeric(9, 6) CHECK (from_lng BETWEEN -180 AND 180),
  to_lat           numeric(9, 6) CHECK (to_lat BETWEEN -90 AND 90),
  to_lng           numeric(9, 6) CHECK (to_lng BETWEEN -180 AND 180),
  -- Null when no route could be worked out (no point at one end, or no answer from the router).
  road_miles       numeric(6, 1) CHECK (road_miles >= 0),
  -- The road miles are a straight-line estimate: local development only.
  estimated        boolean NOT NULL DEFAULT false,
  commute_miles    numeric(5, 1) NOT NULL DEFAULT 0 CHECK (commute_miles >= 0),
  calculated_miles numeric(6, 1) CHECK (calculated_miles >= 0),
  claimed_miles    numeric(6, 1) NOT NULL CHECK (claimed_miles BETWEEN 0 AND 500),
  edit_reason      text CHECK (char_length(edit_reason) BETWEEN 1 AND 500),
  -- The rate in effect on the visit's day, thousandths of a dollar; null when the agency has none yet.
  rate_mills       integer CHECK (rate_mills > 0),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  updated_by       uuid,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, visit_id),
  FOREIGN KEY (tenant_id, visit_id) REFERENCES app.visits (tenant_id, id),
  FOREIGN KEY (tenant_id, from_visit_id) REFERENCES app.visits (tenant_id, id),
  CHECK ((from_kind = 'visit') = (from_visit_id IS NOT NULL)),
  -- EXP-02: miles that differ from the worked-out miles carry a reason.
  CHECK (edit_reason IS NOT NULL OR claimed_miles = coalesce(calculated_miles, 0))
);
CALL platform.make_tenant_owned('app.trips', 'SELECT, INSERT, UPDATE');
