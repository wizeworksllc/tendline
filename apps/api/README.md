# API

`@tendline/api` · Status: **Started**. Settings, staff, clients, documents, schedule, check-in and check-out, notes, behaviors, plans, crisis, referrals, approvals, billing, reports, audit and the public website routes are built (see [API](../../docs/03-architecture/api.md)). Sign-in (PLAT-01) is not: dev runs use `devNoAuth`.

## What it does

The one HTTP API (`/api/v1`) every front end calls. Resolves the tenant from the request host, runs Better Auth (`/auth/*`), sets `app.tenant_id` and the caller's role on each database transaction, and writes an audit event for every read or write of client data.

| | |
| --- | --- |
| Requirements | REF, AUTH, VISIT (server side), APPR, CLIENT, BILL, PAY, CRISIS, DASH, STAFF, PORTAL, LMS, PLAT, TEN |
| Specified in | [API outline](../../docs/03-architecture/api.md), [Architecture](../../docs/03-architecture/architecture.md) |
| Depends on | domain, db, auth, tenancy, contracts, telemetry, documents, adapters/* |
| Future repository | tendline-api (with `apps/worker`) |

Ships as its own container image (`Dockerfile` in this folder) with its own manifests in `deploy/k8s/base/api`.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
