-- 0032 Sidebar preferences and pinned clients (NAV-05, NAV-08)
--
-- docs/07-standards/navigation.md §7 and §9. Each staff member keeps their
-- own sidebar choice and up to 5 pinned clients, on every device they sign in
-- from. A person reads and writes only their own rows: the RESTRICTIVE
-- own_rows policies below narrow tenant_isolation to app.current_staff_id().
-- Unset (system work with no person) sees every row of the agency, like 0031.
--
-- A pin also follows client scope (0031): when its client leaves the person's
-- scope, the pin is hidden without an error, and comes back if the client does.

CREATE TABLE app.user_preferences (
  id                uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id          uuid NOT NULL,
  -- null until the person chooses, so the screen width decides (navigation.md §11).
  sidebar_collapsed boolean,
  show_pinned       boolean NOT NULL DEFAULT true,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, staff_id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id)
);
CALL platform.make_tenant_owned('app.user_preferences', 'SELECT, INSERT, UPDATE');

CREATE TABLE app.user_pinned_clients (
  id        uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL DEFAULT app.current_tenant_id() REFERENCES platform.tenants (id),
  staff_id  uuid NOT NULL,
  client_id uuid NOT NULL,
  pinned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, staff_id, client_id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, staff_id) REFERENCES app.staff (tenant_id, id),
  FOREIGN KEY (tenant_id, client_id) REFERENCES app.clients (tenant_id, id)
);
CALL platform.make_tenant_owned('app.user_pinned_clients', 'SELECT, INSERT, DELETE');

CREATE POLICY own_rows ON app.user_preferences AS RESTRICTIVE
  USING (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id())
  WITH CHECK (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id());
CREATE POLICY own_rows ON app.user_pinned_clients AS RESTRICTIVE
  USING (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id())
  WITH CHECK (app.current_staff_id() IS NULL OR staff_id = app.current_staff_id());
CREATE POLICY client_scope ON app.user_pinned_clients AS RESTRICTIVE
  USING (app.client_in_scope(client_id)) WITH CHECK (app.client_in_scope(client_id));

-- At most 5 pins a person (NAV-08), counting the pins they can see now. A
-- trigger, because a CHECK cannot count rows.
CREATE FUNCTION app.pins_at_most_five() RETURNS trigger
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF (SELECT count(*) FROM app.user_pinned_clients WHERE tenant_id = NEW.tenant_id AND staff_id = NEW.staff_id) >= 5 THEN
      RAISE EXCEPTION 'A person can pin at most 5 clients' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END;
  $$;
CREATE TRIGGER pins_at_most_five BEFORE INSERT ON app.user_pinned_clients
  FOR EACH ROW EXECUTE FUNCTION app.pins_at_most_five();
