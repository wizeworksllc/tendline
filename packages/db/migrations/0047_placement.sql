-- 0047 Placement (TEN-09)
--
-- An agency's data lives in the shared database or in a dedicated one with
-- the same schema. platform.tenants in the SHARED database is the routing
-- table: placement and database_ref say where, moving_since pauses changes
-- while a move copies the data. database_ref is a short name; the address and
-- password of that database are in the vault, never in a table.

ALTER TABLE platform.tenants
  ADD COLUMN moving_since timestamptz,
  ADD CONSTRAINT tenants_database_ref CHECK (
    (placement = 'shared' AND database_ref IS NULL)
    OR (placement = 'dedicated' AND database_ref ~ '^[a-z][a-z0-9_]{0,39}$'));

-- Where one agency's data lives, read by every service before it opens a
-- transaction for that agency (withTenant). The time zone comes with it, so a
-- dedicated database never needs its own copy of the agency's settings.
CREATE FUNCTION platform.tenant_home(p_tenant uuid)
  RETURNS TABLE (database_ref text, moving boolean, time_zone text)
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, platform
  AS $$
    SELECT t.database_ref, t.moving_since IS NOT NULL, t.time_zone
    FROM platform.tenants t
    WHERE t.id = p_tenant
  $$;
REVOKE ALL ON FUNCTION platform.tenant_home(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.tenant_home(uuid) TO tendline_rw;
