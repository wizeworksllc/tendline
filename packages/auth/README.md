# Identity

`@tendline/auth` · Status: **Started**. Staff email and password with an authenticator-app second step, invites and set-password links, sessions per agency, and the portal's email codes are built. SSO and the operator organization are not yet.

## What it does

Better Auth setup: one organization per tenant, per-tenant SSO (OIDC or SAML), email and password with MFA, passwordless codes for the portal, the separate operator organization, and sessions stored in Postgres.

| | |
| --- | --- |
| Requirements | PLAT-01, PORTAL-01, TEN-02 (sessions don't cross tenants) |
| Specified in | [Architecture: identity](../../docs/03-architecture/architecture.md#identity) |
| Depends on | db, tenancy |
| Future repository | tendline-platform |

## Built now

- `createAuth` (src/index.ts): one Better Auth instance for every agency, mounted by the API at `/api/v1/auth`. Tables in the `auth` schema (migration 0030); each agency is an organization whose id is the tenant id.
- A session is stamped with the agency whose address it was made on, and only a member of that agency gets one (TEN-02). `member.role` is `staff` (staff and consultant apps) or `portal`.
- Nobody signs themselves up. `addMember` links a person to an agency; `POST /staff/:id/invite` then emails a set-password link. A forgotten password sends the same link. Links work for `SET_PASSWORD_HOURS`; passwords are at least `MIN_PASSWORD_LENGTH` (both in `@tendline/contracts`).
- Staff must turn on two-step sign-in (authenticator app, 10 backup codes) before the API answers anything else: it says 403 `MFA_REQUIRED` until they do.
- The screens are shared by the staff and consultant apps from `@tendline/ui/auth`; each app passes the calls to the API through its own `/api/v1/auth` route, so the cookie stays on the agency's address.

## Local dev tools

- `pnpm --filter @tendline/auth dev-logins`: every active synthetic staff member can sign in with the password in `DEV_STAFF_PASSWORD`. Run by `pnpm dev:setup`. Refuses to run against anything but a local database.
- `pnpm --silent --filter @tendline/auth dev-code <email>`: prints the current two-step code for a synthetic person, so nobody needs a phone to test. Local only.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
