-- Local roles that mirror the shape on the cluster (packages/db/src/roles.ts).
--   tendline_owner      owns the schema, runs migrations. BYPASSRLS, as on Azure:
--                       a migration can fill a table for every agency at once.
--                       No service signs in as it.
--   tendline_rw         NOLOGIN group: the grants every service role inherits.
--                       NOBYPASSRLS, so row-level security always applies.
--   tendline_app        local login for the services; member of tendline_rw.
-- On the cluster the logins are tendline_app_dev / tendline_app_staging.
CREATE ROLE tendline_owner LOGIN CREATEROLE BYPASSRLS PASSWORD 'tendline_owner';
CREATE ROLE tendline_rw NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE tendline_app LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD 'tendline_app' IN ROLE tendline_rw;
-- On the cluster the owner creates tendline_rw, so it may add logins to it.
-- The same here, without taking on the group's rights itself.
GRANT tendline_rw TO tendline_owner WITH ADMIN TRUE, INHERIT FALSE, SET FALSE;
ALTER DATABASE tendline OWNER TO tendline_owner;
-- Tests create a fresh database per run, owned by tendline_owner.
ALTER ROLE tendline_owner CREATEDB;
\connect tendline
ALTER SCHEMA public OWNER TO tendline_owner;
