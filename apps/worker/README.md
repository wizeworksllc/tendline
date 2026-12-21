# Worker

`@tendline/worker` · Status: **Built** for notices (PLAT-04). One pass every 15 minutes, and one at start (D-31).

## What it does

Each pass visits every onboarding or active agency, one at a time, in its own transaction under row-level security. A pass:

1. Makes notices (`src/alerts.ts`): authorizations ending or low on units, credentials expiring, referrals near or past their answer time. Each is an insert that does nothing if the notice is already there, so a pass can run twice.
2. Sends the emails (`src/digest.ts`): one per person with new notices, saying how many and linking to `/notifications` in the staff app. It names no client.

3. Brings Tendline's own courses to every agency, gives them to new staff, and deletes course files nobody uses (`src/videos.ts`, LMS-10).

Every 10 seconds it looks for a course video a person sent, and makes the copy that plays everywhere (LMS-06). It needs the `ffmpeg` program: the image has it; on a laptop, install it.

`pg_try_advisory_xact_lock` keeps two workers off the same agency. The log gives counts and agency slugs only.

| | |
| --- | --- |
| Requirements | PLAT-04. Still to come here: retention purge, card-token deactivation |
| Specified in | [Data model: Notification](../../docs/03-architecture/data-model.md), [D-31](../../docs/06-decisions/decision-log.md) |
| Depends on | contracts, db, adapters/email, adapters/storage, adapters/video |
| Settings | `DATABASE_URL` (the app role), the email settings of `@tendline/adapter-email`, the same storage settings as the API, `STAFF_APP_ORIGIN` and `FIELD_APP_ORIGIN` (default `https://{host}`; `{host}` is the agency's staff or consultant app address). A person whose only role is Consultant gets the consultant app's link |

Run it with `pnpm --filter @tendline/worker dev`. The container image and manifests come with the API's (`deploy/k8s/base/worker`).

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
