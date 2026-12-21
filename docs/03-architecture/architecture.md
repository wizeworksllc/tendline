# System architecture: Tendline

Status: **Draft**. Choices marked *proposed* are recorded in the [Decision log](../06-decisions/decision-log.md) and confirmed in sprint 0.

Two rules shape everything below:

1. **White-label and multi-tenant from the first line of code.** T&K is tenant #1, set up entirely through configuration. Nothing specific to T&K lives in the code.
2. **Portable across clouds.** The first deployment is on Azure, but the platform must move to AWS or Google Cloud with configuration and infrastructure changes only, not code changes.

## Portability rule

The app may depend on a cloud for only three things, each with a direct equivalent on every major cloud:

| Building block | Azure (first deployment) | AWS | Google Cloud |
| --- | --- | --- | --- |
| Managed PostgreSQL | Azure Database for PostgreSQL Flexible Server | RDS / Aurora PostgreSQL | Cloud SQL for PostgreSQL |
| Object storage | Blob Storage | S3 | Cloud Storage |
| Kubernetes (container hosting) | AKS | EKS | GKE |

These are infrastructure, configured outside the code:

| Infrastructure | Azure | AWS | Google Cloud |
| --- | --- | --- | --- |
| A reserved public IP for the edge | Public IP on the AKS load balancer | Elastic IP on an NLB | Static external IP |
| Secrets delivered as environment variables | Key Vault or Doppler | Secrets Manager or Doppler | Secret Manager or Doppler |

Everything else is open source that we run ourselves, or a vendor reached through an interface in our code, so it can be swapped:

| Need | Choice | Notes |
| --- | --- | --- |
| Edge: TLS, routing, agency domains, firewall | **Caddy** in the cluster (D-28), with the **Coraza** firewall and the OWASP Core Rule Set (D-30) | On-demand certificates for agency domains, checked against `tenant_domains` |
| Sign-in, organizations, SSO, MFA | **Better Auth** (open source, runs in our app, data in our Postgres) | See [Identity](#identity) |
| Background jobs and schedules | A worker process that makes one pass over every agency every 15 minutes (D-31) | No cloud queue service, and no job library that needs DDL rights |
| Monitoring, traces, errors | **OpenTelemetry → WizeLens** | Any OpenTelemetry backend can replace it; client data stripped before export |
| Road distance for mileage | **Valhalla** (open-source routing, our own container, California map data) | Coordinates never leave our network |
| Address to coordinates | Geocoding interface; self-hosted Nominatim (D-27) | Never Azure Maps |
| Map display in the staff app | MapLibre GL with any tile provider | Tile requests carry no client information |
| Email | Email interface; Azure Communication Services for now (D-34), replaced before it retires in 2028 (Q-30) | Per-tenant sender domains |
| Text messages | SMS interface; provider that signs a BAA | No client information in messages |
| AI (add-on) | Model interface; any provider that signs a BAA (Azure OpenAI while on Azure) | Behind the `ai_pack` flag |
| Infrastructure as code | **OpenTofu**, one module per cloud, in `deploy/opentofu` (D-28) | Moving clouds means writing one module |
| CI/CD | GitHub Actions building standard container images | Same pipeline for every cloud |

**Enforcement:** the app imports no cloud vendor SDK outside `packages/adapters/*`. A lint rule fails the build if one appears elsewhere. Local development and CI run the whole platform with Docker Compose (Postgres, MinIO for S3-compatible storage, Valhalla, a fake mail and SMS sink). The test suite passing with no cloud at all is the proof the code is portable.

## Overview

```mermaid
flowchart TB
  subgraph Clients
    PWA[Consultant app<br/>installable PWA, offline]
    WEB[Staff web app]
    PORTAL[Family and facility portal]
    SITE[Tenant website<br/>referral form, card page]
  end
  EDGE[Edge: Caddy in the cluster<br/>TLS, agency domains]
  subgraph Containers["Containers (any cloud)"]
    APP[Web + API<br/>Next.js, TypeScript<br/>tenant resolved from domain]
    AUTH[Better Auth<br/>orgs, SSO, MFA, codes]
    JOBS[Worker<br/>a pass every 15 min]
    ROUTE[Valhalla<br/>road distance]
  end
  DB[(PostgreSQL<br/>tenant_id + row-level security)]
  OBJ[(Object storage<br/>per-tenant prefixes)]
  WL[WizeLens<br/>OpenTelemetry]
  PWA & WEB & PORTAL & SITE --> EDGE --> APP
  APP --- AUTH
  APP --> DB
  APP --> OBJ
  JOBS --> DB
  APP --> ROUTE
  APP & JOBS -. telemetry, no client data .-> WL
```

## Stack (*proposed*)

| Layer | Choice | Why |
| --- | --- | --- |
| Language | TypeScript end to end, one monorepo | Shared types between app, API and worker; WizeWorks' standard |
| Web app, portal, tenant websites | Next.js (App Router), standard Node server output | Runs in any container; no host-specific features |
| Consultant app | Next.js PWA with Serwist service worker | Installs from the browser; offline; no app store review delays |
| Offline storage | IndexedDB, encrypted, with an outbound sync queue | Check-ins and notes survive no signal |
| Database | PostgreSQL 18 (16 minimum), standard extensions only (`pgcrypto`, `citext`) | Runs on every managed Postgres |
| ORM / migrations | Drizzle, with hand-written SQL migrations (D-23) | Versioned migrations in the repo |
| Files | Storage interface with Azure Blob, S3 and GCS adapters; short-lived signed URLs | Plans, uploads, receipts, signed PDFs |
| Jobs | A worker container, one pass every 15 minutes, one agency at a time under RLS (D-31) | Built: notices (PLAT-04), including records past their retention day (Q-14, D-43), and the email that tells people about them. Still to come: disposing of records, which waits for counsel. Card deactivation needs no job: discharge turns the card off at once (CLIENT-06) |
| Identity | Better Auth | Open source, self-hosted, multi-tenant |
| Observability | OpenTelemetry SDK → WizeLens | Vendor-neutral standard |

## White-label multi-tenancy

The platform is built so whoever runs it (WizeWorks, or T&K if it owns the code under Option A) can sell it to other agencies under their own brand.

### Tenants and the platform operator

- A **tenant** is one agency: its users, clients, settings and brand. T&K is the first.
- The **platform operator** runs the deployment and onboards tenants from the platform console (see [Roles and permissions](../01-product/roles-and-permissions.md)).
- Each tenant is a Better Auth organization and a row in `tenants` (see [Data model](data-model.md)).

### Finding the tenant

- Every request is matched to a tenant by its domain: a custom domain (`app.tkinnovators.com`) or a Tendline subdomain (`tk.tendline.app`; platform domain to be registered).
- The edge passes the original host; the app looks it up in `tenant_domains`. An unknown domain gets a plain 404.
- A user signed in to one tenant can't use that session on another tenant's domain.

### Keeping tenants apart

- Every tenant-owned table has `tenant_id NOT NULL`, and foreign keys include `tenant_id`, so a row can't point at another tenant's row.
- PostgreSQL row-level security on every tenant-owned table, keyed on `app.tenant_id` set at the start of each request's transaction. The app's database role cannot bypass it.
- A migration check fails the build if a new table lacks `tenant_id` or a row-level security policy.
- Automated tests try to read and write across tenants for every entity and every role (see [Testing and acceptance](../05-delivery/testing-and-acceptance.md)).
- Files live under `tenants/<tenant_id>/…` in object storage; signed URLs are issued only after the same tenant and role checks.
- Jobs carry their `tenant_id` and run inside that tenant's scope.
- Visit code tokens are unique across all tenants, and the code's URL uses the tenant's own domain.

### Placement

- **Shared** (default): many tenants in one database, separated by row-level security.
- **Dedicated database** (TEN-09, D-41): any tenant can be moved to its own database with the same schema. A routing table maps tenant to database, so the code doesn't change.
  - The routing table is `platform.tenants` in the shared database: `placement`, `database_ref` (a short name such as `tk_own`) and `moving_since`. The address and password of each dedicated database are in the vault, as `TENANT_DATABASE_URL_<REF>` for services and `TENANT_DATABASE_OWNER_URL_<REF>` for migrations and moves.
  - `withTenant` asks `platform.tenant_home()` where the agency lives (kept for 5 seconds), then opens the transaction there. The API and the worker turn this on once at start (`usePlacement`); no route or job knows about it.
  - Platform data (agencies, addresses, branding, operators) and sign-in data (`auth.*`) always stay in the shared database. The agency's time zone comes with the route; its addresses are read with `domainsOf`. A dedicated database holds the agency's own rows, its `platform.tenants` row and a key-only `auth.user` row for each sign-in its rows point to. Sign-in, passwords and two-step keys are never copied.
  - A move: changes pause (the agency's transactions become read-only and the API answers `503 MOVING`), every table is copied in one transaction from one snapshot, each table is compared by row count and a hash of its rows, then the route switches. A failure leaves the route alone. The old copy is removed by a separate purge. Runbook: [Operations](../05-delivery/operations.md#move-an-agencys-data).
  - Every release migrates every database in the environment, the shared one and each dedicated one.
- **Dedicated deployment**: a tenant that needs it (or T&K under Option A) can run its own full copy on its own cloud account.

### Branding (configuration, not code)

| Item | Per tenant |
| --- | --- |
| Name, logos, colors, fonts | Design tokens applied across staff app, portal, consultant app and website |
| Installed app | PWA name, icons and splash generated per tenant |
| Domains | App, portal and website domains with managed certificates at the edge |
| Email | Verified sender domain, templates, signature |
| Text messages | Sender number or name |
| Printed cards | Card and placard templates, crisis line number |
| Website | Pages and content per tenant, built from the platform's website module |
| Legal | Privacy policy, terms, support contact |
| Words | Terminology overrides (for example "consultant" or "technician") |
| Language | Default language; English and Spanish available |

### Configuration, not code

Regional Centers, vendor numbers, service codes, rates, note templates, document templates, verification thresholds, holidays, mileage rules and add-on flags are all per-tenant settings. A new agency is onboarded without a deployment.

## Identity

| Who | How they sign in |
| --- | --- |
| Tenant staff | Better Auth. SSO through the tenant's own identity provider over OIDC or SAML (T&K: Microsoft 365), or email and password with MFA for tenants without one |
| Families and facilities | Passwordless code by email or text, plus a second factor |
| Platform operator staff | Separate operator organization, MFA required; access to tenant data only through logged, time-limited break-glass |

- Sessions are stored in Postgres, so removing a user ends every session at once.
- With SSO, the platform checks the identity provider at each session renewal (at most every 12 hours), and Operations can remove access in the platform immediately. Automatic user provisioning from the identity provider (SCIM) is a later option.
- MFA: authenticator app or passkey; SMS only as a fallback.
- Built now (PLAT-01): staff email and password, with an authenticator app required before any client data; invites and resets by an emailed set-password link; one session cookie per agency address, refused on any other agency's address. The staff and consultant apps share the same screens (`@tendline/ui/auth`) and pass the calls through their own address. Automatic logoff (hipaa-compliance.md): a 12-hour limit on every session, 15 minutes idle on the web apps (`IdleSignOut`, and the API's own check), and a 5-minute lock with a lock code on the consultant app (`AppLock`). Still to come: SSO, passkeys and the operator organization. See [Identity package](../../packages/auth/README.md).
- Portal sign-in codes (PORTAL-01): a code, by email or by text, goes only to a portal member of the agency, asked for on that agency's own portal address. An unknown address or number, a staff member, another agency's contact or the staff app's address gets the same answer and nothing is sent. The code is made and sent after the answer, so the answer time does not show who has access (PLAT-01).

## Hosting and ownership

- Tendline runs on its own AKS cluster: one nonprod cluster for dev and staging, and a separate production cluster. See [Hosting](hosting.md) (D-28).
- The first deployment runs on Azure, in the platform operator's cloud account (under Option A that can be T&K's own).
- Environments: `dev`, `staging` and `production`. Only production holds real client data (see [Operations](../05-delivery/operations.md)).
- Every cloud service that touches client data must be covered by that cloud's BAA. Azure, AWS and Google Cloud all offer one.

## Data access and scope

- Role scope (see [Roles and permissions](../01-product/roles-and-permissions.md)) is enforced in the database with row-level security, layered on tenant isolation.
- Each request runs with the tenant, user ID and roles set on the database session.
- Built now (migration 0031): `withTenant` works out the client IDs a limited role may see and sets them on the session (`app.scope`, `app.client_ids`, `app.crisis_ids`). Restrictive policies then check `app.client_in_scope` (clients, plans, crisis calls, contacts) or the narrower `app.client_is_own` (authorizations, team, documents, referrals, visits, and through them notes, approvals, trips and behavior data). Owner, Operations and Billing get `app.scope = 'all'`. Before that, the API checks each route against `ROLE_ACCESS` (`apps/api/src/access.ts`); a route not in its table is refused.
- An audit row is written for each read and change of client data (see [HIPAA compliance](../04-security/hipaa-compliance.md)).

## Offline sync (consultant app)

- Today's schedule, the assigned clients' plans and authorization counts are cached encrypted on the device at sign-in and refreshed when online.
- Actions taken offline (check-in, check-out, note, data, mileage) go into a local queue with device time, GPS and a sequence number.
- On reconnect the queue syncs in order. The server validates each item, keeps the original timestamps, and flags any it can't verify.
- Cached data is wiped on sign-out, on account deactivation, and after 7 days without contact.

## Logging without leaking client data

- Logs and traces carry IDs only, never names, notes, addresses or UCI numbers.
- The exporters in `@tendline/telemetry` strip known client-data fields before anything leaves the app: headers, URLs and query strings (the route template stays), query text, error messages, and any value that looks like an email, phone number or token. Tests fail if one reaches a trace or metric (PLAT-11, built).
- Error lines on stderr carry the error's type and the route, never its message.
- WizeLens still receives only scrubbed telemetry, and is covered by the WizeWorks BAA as a backstop.

## Backups and the escape hatch

- The managed database's point-in-time restore (35 days) on whichever cloud.
- A nightly encrypted logical backup (`pg_dump`) plus a copy of object storage, kept in a separate account. It restores to any Postgres, which makes moving clouds a routine operation.

## Key non-functional targets

| Area | Target |
| --- | --- |
| Availability | 99.9% monthly for the API and apps |
| Performance | Main screens under 2 s on 4G; QR check-in under 3 s online |
| Backups | Point-in-time restore 35 days; nightly portable backup kept 35 days |
| Recovery | Restore within 4 hours; data loss no more than 15 minutes |
| Cloud move | Full move to another cloud in under 2 weeks, with no code changes |
| New tenant | Onboarded through the console in under 1 day, with no deployment |
| Accessibility | WCAG 2.1 AA |
| Languages | English and Spanish |
| Browsers | Current Chrome, Edge, Safari; iOS 16+ and Android 10+ for the PWA (confirm against T&K's phones) |
