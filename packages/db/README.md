# Database

`@tendline/db` · Status: **Tenancy core built** (sprint 0).

## What it does

Schema, versioned migrations, row-level security policies, composite tenant foreign keys, and the helper that opens a transaction with `app.tenant_id`, user and roles set. Holds the check that fails the build when a table lacks `tenant_id` or a policy. ORM chosen in sprint 0 (Drizzle or Prisma).

| | |
| --- | --- |
| Requirements | TEN-01, TEN-09, AUTH-07, PLAT-03 |
| Specified in | [Data model](../../docs/03-architecture/data-model.md) |
| Depends on | config |
| Future repository | tendline-platform |

## How it works

- `migrations/*.sql`: plain SQL, applied in order by `src/migrate.ts` as the owner role. Never edit an applied file; add a new one.
- Two schemas: `platform` (tenants, domains; services cannot read them) and `app` (tenant data).
- Every `app` table calls `platform.make_tenant_owned(...)`: forced row-level security on `tenant_id = app.current_tenant_id()`.
- Services connect as a member of `tendline_rw` (`NOBYPASSRLS`) and reach tenant data only inside `withTenant(db, { tenantId }, tx => ...)`.
- `resolveTenant(db, host)` is the only way to read platform data: host to tenant, or `null` for 404.
- `src/placement.ts` (TEN-09): where each agency's data lives. `usePlacement(db, placementFromEnv(db))` makes `withTenant` open each agency's transaction in its own database, read-only while it moves. `mirrorUser` gives a dedicated database a key-only copy of a new sign-in; `domainsOf` reads an agency's addresses from the shared database.
- `src/move-tenant.ts` (TEN-09): `moveTenant` and `purgeTenantCopy`, behind `pnpm --filter @tendline/db move-tenant`. Table order comes from the foreign keys, so a new table needs no change here. Runbook: [Operations](../../docs/05-delivery/operations.md#move-an-agencys-data).
- `src/roles.ts`: makes the environment's login (`tendline_app_<env>`) and keeps every other login out of its database. The migration Job runs it before the migrations (`APP_DB_LOGIN`, `APP_DB_PASSWORD`).

## Commands

```bash
pnpm stack:up                                                  # local Postgres
node G:/code/@wizeworks/agent-queue/run.mjs pnpm --filter @tendline/db test
DATABASE_OWNER_URL=... pnpm --filter @tendline/db migrate      # also every TENANT_DATABASE_OWNER_URL_<REF>
DATABASE_OWNER_URL=... pnpm --filter @tendline/db move-tenant move <slug> --to <ref|shared>
DATABASE_OWNER_URL=... pnpm --filter @tendline/db move-tenant purge <slug> --from <ref|shared>
```

`test/catalog.test.ts` is the `migrations-rls` check: it fails the build for any `app` table without `tenant_id NOT NULL`, forced RLS, the `tenant_isolation` policy and a `(tenant_id, id)` key.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
