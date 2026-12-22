# Consultant app (PWA)

`@tendline/field` · Status: **Started**. Today, the visit screen, check-in (visit code scan and by hand), check-out, Service logs and the individual note, sign-in (PLAT-01) and Me are built. Mileage, the crisis call log and offline sync are not yet.

Run it with `pnpm dev` at the root; it serves http://field.tk.localhost:3001. Sign in as a synthetic consultant: every one has the password in `DEV_STAFF_PASSWORD` (see `pnpm --filter @tendline/auth dev-logins`), and `pnpm --silent --filter @tendline/auth dev-code <email>` prints the current two-step code. The sign-in screens are shared with the staff app from `@tendline/ui/auth`.

Check-in needs the camera and the location, which browsers give only on HTTPS or `localhost`. On a desktop without a camera, use "Check in by hand". The QR reader is jsQR, a plain library with no service behind it.

## What it does

The installable, offline-first app consultants use at every visit: Today, QR check-in and check-out, individual notes, behavior counters, mileage, crisis call log. Encrypted IndexedDB cache and an ordered outbound sync queue (`POST /sync/batch`).

| | |
| --- | --- |
| Requirements | VISIT, EXP, CRISIS-02, CRISIS-03 |
| Specified in | [Visit verification](../../docs/03-architecture/visit-verification.md), [Architecture: offline sync](../../docs/03-architecture/architecture.md#offline-sync-consultant-app) |
| Depends on | contracts, domain, ui, i18n |
| Future repository | tendline-web |

Ships as its own container image (`Dockerfile` in this folder) with its own manifests in `deploy/k8s/base/field`.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
