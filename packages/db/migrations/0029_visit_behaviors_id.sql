-- Every tenant-owned table has an id and a unique (tenant_id, id) key, so other
-- tables can point at a row with a composite foreign key and the isolation
-- suite can look a row up by id. visit_behaviors was made without one (0027).
ALTER TABLE app.visit_behaviors
  ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD CONSTRAINT visit_behaviors_tenant_id_id_key UNIQUE (tenant_id, id);
