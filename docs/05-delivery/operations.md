# Operations

Status: **Draft**. How the platform is run after go-live, under the Essential or Plus management plan.

## Environments and releases

- Code in a private Git repository; T&K owns it under Option A, WizeWorks under Option B.
- Infrastructure defined in OpenTofu in `deploy/opentofu`, one module per cloud; the Azure module is built first. See [Hosting](../03-architecture/hosting.md).
- How a change gets from a pull request to production is in [Release](release.md).
- Releases are standard container images, so the same build runs on any cloud.
- Every change goes through a pull request, automated tests and a deploy to staging before production.
- Production releases: weekly during hypercare, then every two weeks, outside business hours (Pacific).
- Database changes are backward-compatible so a release can be rolled back.
- Emergency fixes may ship any time; T&K's project lead is told the same day.

## Monitoring

| What | Tool | Alert |
| --- | --- | --- |
| Availability of web, API, portal, per tenant domain | External uptime checks from two regions, reported in WizeLens | Down 5 min |
| Errors and traces | OpenTelemetry → WizeLens (client data stripped) | Error rate spike |
| Performance | Response times vs targets in [Architecture](../03-architecture/architecture.md) | Sustained breach for 15 min |
| Sync health | Queued offline items older than 24 h | Any |
| Database | CPU, storage, connections, backup status | Thresholds |
| Security | Failed sign-ins, break-glass use, firewall blocks, the cloud's security findings | Any high finding |
| Tenant isolation | Any row-level security denial in production logs | Any |
| Certificates and secrets | Expiry | 30 days before |

## Support

| | Essential ($2,500/mo) | Plus ($4,500/mo) |
| --- | --- | --- |
| Hosting management, monitoring, patching | Yes | Yes |
| HIPAA program (access reviews, risk assessment upkeep, BAA tracking) | Yes | Yes |
| WizeWorks cyber and professional liability insurance | Yes | Yes |
| Bug fixes | Yes | Yes |
| Critical issue response | 4 business hours | 1 hour, 7 days |
| Small enhancements | Hourly at $175 | Included hours (per plan) |
| Monthly review | Report | Meeting and roadmap |

Cloud usage is billed to the account the platform runs in and is separate from the plan. Exact plan terms live in the agreement; this table mirrors the pricing deck.

## Backups and recovery

- Database point-in-time restore for 35 days; geo-redundant backups.
- Object storage with versioning and soft delete.
- Nightly encrypted portable backup (`pg_dump` plus object storage copy) kept in a separate account; it restores to any Postgres on any cloud.
- Recovery targets: service back within 4 hours; at most 15 minutes of data lost.
- Restore test each quarter, logged in the console (Usage › Health › Log a restore test). Health warns when none is logged, the last one failed, or it is older than 92 days.

## Routine tasks

| Cadence | Task |
| --- | --- |
| Weekly | Review alerts and flagged security events |
| Monthly | Dependency patching; check that AKS applied its automatic patch and node image updates; usage and cost report to T&K |
| Quarterly | Access review with T&K; restore test; review flags and thresholds |
| Yearly | Risk assessment update; penetration test; BAA review; disaster recovery exercise, restoring the portable backup to a different cloud |

## Move an agency's data

TEN-09. Moves an agency between the shared database and a dedicated one, either way. Plan it with the agency for a quiet time: changes are paused for a few minutes; reading still works.

1. Make the database: `create database tendline_<env>_<ref> owner tendline_owner` on the server. Put its two addresses in the vault and the environment's Secret: `TENANT_DATABASE_URL_<REF>` (the app login) and `TENANT_DATABASE_OWNER_URL_<REF>` (the owner). `<REF>` is the short name, such as `TK_OWN`.
2. Release, or run the migration Job. It makes the app login on the new database and gives it the schema. The API and the worker now know the address.
3. From a machine that can reach the server, with `DATABASE_OWNER_URL` and the owner address set:

   ```bash
   pnpm --filter @tendline/db move-tenant move <slug> --to <ref>
   ```

   It pauses changes, waits 11 seconds so every service sees the pause, copies every table, compares each one, and switches the route. It prints only table names and row counts. If anything fails, the route stays as it was and changes resume in the old place.
4. Check the agency in the console: "Where the data lives" shows the new database. Open the agency's staff app.
5. When the agency is happy (a day later is fine), remove the old copy, at a quiet time:

   ```bash
   pnpm --filter @tendline/db move-tenant purge <slug> --from shared
   ```

   It refuses the database the agency lives in now. It clears every table, the audit log included, because the live audit log moved with the agency.

To move back, run `move <slug> --to shared`, then `purge <slug> --from <ref>`. A move into a database that still holds a copy of the agency is refused; purge that copy first.

## Offboarding and exit

- Each tenant can export all of its data in open formats at any time (`/exports/full`).
- Moving the whole platform to another cloud means writing that cloud's OpenTofu module and restoring the portable backup; no code changes.
- Under Option A, T&K holds the code and can move management to another provider; WizeWorks hands over runbooks and access within 30 days of notice.
- Under Option B, the license terms set the exit path; data export is always available.
