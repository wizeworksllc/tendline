-- 0027 Behavior data during a visit (VISIT-08)
--
-- The consultant counts each target behavior from the client's final plan as
-- it happens, and can time it. One row per visit and behavior: how many times,
-- and for how many seconds in all. The rows change only while the note can
-- change; signing the note locks them with it (the API holds that rule, as it
-- does for the note). Behavior names come from the plan, never typed freely.

CREATE TABLE app.visit_behaviors (
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  visit_id   uuid NOT NULL,
  behavior   text NOT NULL CHECK (char_length(behavior) BETWEEN 1 AND 120),
  count      integer NOT NULL DEFAULT 0 CHECK (count BETWEEN 0 AND 999),
  seconds    integer NOT NULL DEFAULT 0 CHECK (seconds BETWEEN 0 AND 86400),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  PRIMARY KEY (tenant_id, visit_id, behavior),
  FOREIGN KEY (tenant_id, visit_id) REFERENCES app.visits (tenant_id, id)
);
CALL platform.make_tenant_owned('app.visit_behaviors', 'SELECT, INSERT, UPDATE, DELETE');
