-- TEN-06, TEN-11: what each agency had stored at the end of each month, so the
-- console's Usage page shows a past month's storage, not today's. The worker
-- writes this month's row on every pass; the last pass in a month leaves that
-- month's end-of-month size. Bytes only: no file names, no client.
CREATE TABLE app.storage_snapshots (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  -- The first day of the month, on the agency's own clock, as the Usage page's other counts read it.
  month      date NOT NULL CHECK (extract(day FROM month) = 1),
  bytes      bigint NOT NULL CHECK (bytes >= 0),
  taken_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, month)
);
CALL platform.make_tenant_owned('app.storage_snapshots', 'SELECT, INSERT, UPDATE');

-- Closed to a portal session (0035): only the worker and the console's API read and write these.
CREATE POLICY portal_closed ON app.storage_snapshots AS RESTRICTIVE
  USING (NOT app.is_portal()) WITH CHECK (NOT app.is_portal());

-- The agencies the Usage page counts: every one but a closed one. A suspended
-- agency still keeps its files, so the worker records its storage too, though
-- it runs no other job for it (working_tenants).
CREATE FUNCTION platform.counted_tenants()
  RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT t.id FROM platform.tenants t WHERE t.status <> 'closed' ORDER BY t.slug
  $$;
REVOKE ALL ON FUNCTION platform.counted_tenants() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.counted_tenants() TO tendline_rw;

-- TEN-06: downloading a month's usage is logged in the operator audit log (0066, 0104).
ALTER TABLE platform.operator_events DROP CONSTRAINT operator_events_action_check;
ALTER TABLE platform.operator_events ADD CONSTRAINT operator_events_action_check CHECK (action IN (
  'tenant_created', 'tenant_renamed', 'plan_changed', 'flag_changed', 'went_live',
  'domain_added', 'domain_verified', 'domain_checked', 'domain_steps_sent', 'domain_made_main', 'domain_removed',
  'owner_invited',
  'request_made', 'request_approved', 'request_declined', 'access_ended',
  'restore_test_logged', 'walkthrough_answered',
  'usage_downloaded'));
