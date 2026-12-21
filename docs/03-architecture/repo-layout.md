# Repository layout

Status: **Draft**. Decided in D-22.

Tendline starts as **one monorepo** so one person can move fast in sprint 0 and 1. It is laid out so it can split into several repositories later (for example when ownership is settled, when a second team joins, or when T&K takes its own tenant configuration) without rewriting code.

## The tree

```
apps/                 Deployables. One container image each.
  api/                HTTP API /api/v1, Better Auth, tenant from host, audit
  worker/             Timed jobs: notices and their emails (D-31)
  staff/              Staff web app (Owner, Ops, Billing, BCBA)
  field/              Consultant app: installable PWA, offline
  portal/             Family and facility portal
  site/               Tenant public website, referral form, visit code page /c/{token}
  console/            Platform operator console (no client data)
  www/                Tendline's own website, tendline.app (no tenant, no client data)
packages/             Libraries. No package imports an app.
  config/             tsconfig, ESLint (cloud-SDK ban), Prettier
  domain/             Pure business rules, no I/O
  db/                 Schema, migrations, row-level security, tenant transaction
  auth/               Better Auth setup
  tenancy/            Host to tenant, branding, terminology, flags, placement
  contracts/          API schemas, sync protocol, OpenAPI
  ui/                 White-label design system
  i18n/               English and Spanish, terminology overrides
  telemetry/          OpenTelemetry and the PHI scrubber
  documents/          PDFs and spreadsheets: cards, worksheets, invoices
  mail/               Every email: templates, the agency frame, HTML and plain text
  releases/           Release notes, one file a change, and who reads which
  adapters/           The ONLY place a vendor SDK may appear
    storage/ email/ sms/ geocoding/ routing/ map/ payroll/ model/ telephony/ calendar/
tenants/              Per-agency configuration as data (no code, no client data)
  _template/  tkinnovators/  demo-agency/
tests/
  e2e/                The ten user flows in a browser
  isolation/          Cross-tenant and role-scope suite
tooling/checks/       Build checks: portability, RLS, PHI in logs, boundaries
deploy/
  compose/            Local stack: Postgres, MinIO, Mailpit, Valhalla
  k8s/base/<app>/     Manifests per app
  k8s/platform/       Caddy, the OpenTelemetry collector, Valhalla, NetworkPolicies
  k8s/overlays/       dev, staging, prod
  opentofu/           bootstrap/ and azure/: cluster, database, vault, storage (D-28)
brand/                Tendline's own brand files
docs/                 This specification
```

Tooling: pnpm workspaces, Turborepo, TypeScript, Node 24.

## Why eight apps and not one

The [architecture](architecture.md) draws one Next.js container for web and API. This layout splits them, for reasons that matter most when the repo splits:

- **The API is the contract.** Five front ends call it. A standalone `api` (framework chosen in sprint 0) keeps that contract in one place and lets the front ends move to another repo freely.
- **The console never sees client data.** Its own app, on its own domain, with no route that could return a client, is easier to prove than a guarded section of a shared app.
- **The consultant app is offline-first.** Its service worker and cache are simplest to reason about when nothing else shares its origin.
- **The site is public.** It caches differently and must never load staff code.
- **Tendline's own website is not an agency's.** `www` has no tenant, no database of its own and no sign-in (its one form goes to the API, MKT-07), so it can never show one agency's data or another agency's brand (D-39).

If memory is short on the nonprod cluster, `staff`, `portal` and `console` can be served by one container in early development. The folders stay separate.

## Rules that keep the split cheap

1. **Import by package name only.** `@tendline/domain`, never `../../packages/domain`. A relative import across workspaces fails the `workspace-boundaries` check.
2. **Arrows point one way.** apps → packages → `domain`. Packages never import apps. `domain` imports nothing.
3. **Every workspace stands alone:** its own `package.json`, scripts, tests and README. Root files hold only shared config.
4. **Vendor SDKs live only in `packages/adapters/*`.** The rest of the code sees interfaces (PLAT-10).
5. **Nothing tenant-specific in code.** Agencies are rows and files under `tenants/`, loaded by the same settings import the console uses.
6. **Each app owns its image.** A `Dockerfile` in the app folder and manifests in `deploy/k8s/base/<app>`, so an app and its deploy files move together.
7. **Versions are real.** Packages carry semver from the first release, so they can be published to a private registry under `@tendline` when the repo splits.

## Likely future repositories

| Repository | Takes |
| --- | --- |
| `tendline-platform` | `packages/*`, `tooling/*`, published as `@tendline/*` |
| `tendline-api` | `apps/api`, `apps/worker`, `tests/isolation` |
| `tendline-web` | `apps/staff`, `apps/field`, `apps/portal`, `apps/site`, `apps/console`, `tests/e2e` |
| `tendline-deploy` | `deploy/*` for the owner's cloud |
| `tendline-docs` | `docs/`, `brand/` |
| One per agency (optional) | `tenants/<agency>/`, owned by that agency |

Who owns which repository follows the ownership option: T&K chose Option A (D-88), so T&K owns the code.
