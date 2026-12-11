# End-to-end tests

`@tendline/tests-e2e` · Status: **Started**. Accessibility of every main screen (PLAT-08, WEB-05) and speed on 4G (PLAT-09) are built. The ten [user flows](../../docs/01-product/user-flows.md) are next.

Playwright, in the installed Chrome (no browser download), against the local dev servers. Synthetic data only.

## Run

```bash
pnpm stack:up
pnpm dev                                  # every app, in another terminal
pnpm --filter @tendline/auth dev-logins   # once: logins for the seed people
node G:/code/@wizeworks/agent-queue/run.mjs pnpm --filter @tendline/tests-e2e e2e
```

The script is `e2e`, not `test`, so the repository's checks do not need running servers.

## What runs

| File | Checks |
| --- | --- |
| `test/auth.setup.ts` | Signs in each test login once and saves its cookies in `.auth/` (git-ignored). A saved sign-in that still works is reused |
| `test/a11y.spec.ts` | Every main screen of the staff app, consultant app, portal, website and console passes axe's WCAG 2.1 AA rules at 1440 px and on a 390 px phone. A list also opens its first row |
| `test/referral-file.spec.ts` | The referral form's file box opens the picker by mouse and by keyboard |
| `test/speed.spec.ts` | PLAT-09: each main screen of the staff app, consultant app and portal shows its content in under 2 s on 4G. Skipped unless a production build is named (below) |
| `test/check-in-speed.spec.ts` | PLAT-09: a card scan checks a visit in within 3 s on 4G. Checks in one of today's visits, then books it again. Local database only |

## Speed (PLAT-09)

A dev server compiles each page on demand, so speed is measured on a production build. Build an app into its own folder, so the dev server keeps working, and start it on a spare port:

```bash
cd apps/staff
NEXT_DIST_DIR=.next-perf node G:/code/@wizeworks/agent-queue/run.mjs pnpm exec next build
NEXT_DIST_DIR=.next-perf pnpm exec next start --port 3100 --hostname 127.0.0.1
```

Do the same for `apps/field` on 3101 and `apps/portal` on 3103. Then name the builds and run the speed tests:

```bash
SPEED_STAFF_ORIGIN=http://app.demo.localhost:3100 SPEED_FIELD_ORIGIN=http://field.demo.localhost:3101 \
SPEED_PORTAL_ORIGIN=http://portal.tk.localhost:3103 \
node G:/code/@wizeworks/agent-queue/run.mjs pnpm --filter @tendline/tests-e2e e2e speed
```

4G here is 9 Mbit/s down, 1.5 Mbit/s up and a 150 ms round trip, with an empty cache. On the phone the CPU also runs 4 times slower. "Content" is the largest contentful paint. The camera for the scan test is a canvas showing the client's card, so a real camera's start-up time is not counted.

Results on 10 December 2026, local machine:

| Check | Budget | Desktop | Phone |
| --- | --- | --- | --- |
| Staff app, 10 screens | 2 s | 0.7 to 0.9 s | 0.6 to 1.1 s |
| Consultant app, 5 screens | 2 s | 0.5 to 0.6 s | 0.6 to 0.8 s |
| Portal, 5 screens | 2 s | 0.5 to 0.8 s | 0.6 to 1.0 s |
| Card scan to checked in | 3 s | 0.75 s | 0.8 s |
| Check-in screen opened to checked in | (none) | 1.7 s | 2.1 s |

The local server is close to the database. Staging adds the distance to Azure, so run the same tests against staging before go-live.

## Logins

The second agency (`demo`) is used for staff and the consultant app, so the screens are also checked in a second brand. Only T&K has portal contacts in the seed, so the portal uses T&K.

| Login | App | Person |
| --- | --- | --- |
| owner | Staff app | Renata Alvarez, Harbor Behavioral Demo |
| consultant | Consultant app | Nhia Vue, Harbor Behavioral Demo |
| family | Portal | The Alvarado family, T&K (email code read from Mailpit) |
| operator | Console | Casey Moss, kept for the tests so nobody's own two-step key is reset |

Two-step sign-in uses a key the tests keep in `.auth/keys.json`. When a key is missing, setup turns that login's two-step off in the local database and sets it up again. It refuses any database that is not on localhost.

## Not covered by axe

Axe finds about a third of WCAG failures. A keyboard and screen-reader pass by a person is still needed before go-live ([testing](../../docs/05-delivery/testing-and-acceptance.md)).
