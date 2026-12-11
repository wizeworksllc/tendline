-- 0044 Notices for staff (PLAT-04)
--
-- A notice tells one staff member that something needs them: an authorization
-- ending or low on units (AUTH-04), a credential expiring (STAFF-03), a
-- referral near or past its respond-by time (REF-04), a visit sent back
-- (APPR-03). The row holds the kind and the record it is about, never words
-- or client details: the screens write the words when the person reads it,
-- with what that person is allowed to see.
--
-- dedupe_key makes each notice once: the worker runs its checks every hour,
-- and an insert that has been made before does nothing.

CREATE TABLE app.notifications (
  id          uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id    uuid NOT NULL,
  kind        text NOT NULL CHECK (kind IN (
                'authorization_ending', 'authorization_units_low', 'credential_expiring',
                'referral_due_soon', 'referral_overdue', 'visit_sent_back')),
  entity_id   uuid NOT NULL,
  -- The one thing that varies: days left for a credential (60 or 30). Never client data.
  detail      jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key  text NOT NULL CHECK (char_length(dedupe_key) BETWEEN 1 AND 200),
  created_at  timestamptz NOT NULL DEFAULT now(),
  read_at     timestamptz,
  emailed_at  timestamptz,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, staff_id, dedupe_key),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
CREATE INDEX notifications_unread ON app.notifications (tenant_id, staff_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX notifications_unsent ON app.notifications (tenant_id, created_at) WHERE emailed_at IS NULL;
CALL platform.make_tenant_owned('app.notifications', 'SELECT, INSERT, UPDATE');

-- A person reads and marks only their own notices. Anyone in the agency may make one
-- for someone else: a supervisor who sends a visit back tells its consultant.
CREATE POLICY own_rows ON app.notifications AS RESTRICTIVE
  USING (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id())
  WITH CHECK (true);

-- Only read_at and emailed_at ever change: a notice is not rewritten.
CREATE FUNCTION app.notification_kept() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (NEW.staff_id, NEW.kind, NEW.entity_id, NEW.detail, NEW.dedupe_key, NEW.created_at)
       IS DISTINCT FROM (OLD.staff_id, OLD.kind, OLD.entity_id, OLD.detail, OLD.dedupe_key, OLD.created_at) THEN
      RAISE EXCEPTION 'A notice can only be marked read or emailed' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END;
  $$;
CREATE TRIGGER notification_kept BEFORE UPDATE ON app.notifications
  FOR EACH ROW EXECUTE FUNCTION app.notification_kept();

-- The worker runs each agency's checks in that agency's scope. It needs the
-- list of agencies to visit, and nothing else from platform.tenants.
CREATE FUNCTION platform.working_tenants()
  RETURNS TABLE (tenant_id uuid, slug text)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT t.id, t.slug FROM platform.tenants t WHERE t.status IN ('onboarding', 'active') ORDER BY t.slug
  $$;
REVOKE ALL ON FUNCTION platform.working_tenants() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.working_tenants() TO tendline_rw;
