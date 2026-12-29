# End-to-end tests

`@tendline/tests-e2e` · Status: **Started**. Accessibility of every main screen (PLAT-08, WEB-05) and speed on 4G (PLAT-09) are built. All ten [user flows](../../docs/01-product/user-flows.md) are built.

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
| `test/check-in-speed.spec.ts` | PLAT-09: a visit code scan checks a visit in within 3 s on 4G. Checks in one of today's visits, then books it again. Local database only |
| `test/flows/01-referral-to-first-visit.spec.ts` | Flow 1: a coordinator sends the website referral form with a file; the office finds it with its response clock, logs the contact, accepts it; the client record has the referral's file; an authorization, a BCBA and a consultant are added; the visit code page is ready to print, and the H.E.L.P. card has no QR code; the first visit is booked. Adds a referral and client "Flow Test <mark>" each run |
| `test/flows/02-field-visit.spec.ts` | Flow 2: Nhia Vue opens Today, scans the visit code in and out, sees the miles filled in, writes and signs the note; the visit is flagged, so it waits in her BCBA's Service logs with the reason. Binder missing: a check-in by hand with a reason is always flagged, and the Operations person's notice opens the client's visit code page to print it again. Behavior data, on T&K (only T&K's seed has FBS plans with target behaviors): Harpreet Mann scans Tou Yang's visit code, counts the plan's behaviors, signs the note, and the counts are on the visit's note, which the BCBA opens from the visit. Today shows the units left on the visit's authorization at phone, tablet and laptop widths (the visit is then cancelled). |
| `test/flows/03-supervisor-review.spec.ts` | Flow 3: the BCBA finds a visit checked in by hand in Service logs with its reason, sends it back with a comment, Nhia fixes and signs the note again, the BCBA approves it. Then the Auto-approved tab, opened read-only |
| `test/flows/04-month-end-billing.spec.ts` | Flow 4: a billing clerk, invited and signed in for the first time, opens October 2026 for a Regional Center the test makes, sees the line ($80.00) and the held visit with its reason, marks it entered and records the payment. The Owner sees the worksheet with its Mark entered button (D-57). Each run makes its own center, client, two staff members and two visits (written to the local database), then discharges the client and turns the center and staff off |
| `test/flows/05-payroll.spec.ts` | Flow 5: the pay period that has ended is reviewed, exported and locked, and its CSV downloads. Exporting can't be undone, so it runs only on a freshly seeded stack of your own (`E2E_PAYROLL_EXPORT=1`, below). Skipped otherwise |
| `test/flows/06-crisis-call.spec.ts` | Flow 6: Nhia takes a crisis call about one of their own clients with a signed plan: the plan's steps and the 911 line are on the screen, the call goes on while another page is open, then it is ended and saved; the call, its concerns and the step tried show on the client's record in the staff app |
| `test/flows/07-authorization-running-out.spec.ts` | Flow 7: an authorization ending in 20 days shows as needing renewal; the renewal request is written, downloaded as a PDF and marked sent; Change terms adds version 2 and version 1 stays as it was. Adds a client "Flow Test <mark>" each run |
| `test/flows/08-lost-card.spec.ts` | Flow 8: the office replaces a lost visit code in one action; a scan of the old one checks in flagged `CARD_INACTIVE`, a scan of the new one passes the check |
| `test/flows/09-family-signs-plan.spec.ts` | Flow 9 (T&K): Tomás Herrera starts a new version of Ashwin Alvarado's crisis plan, chooses Jasmine Alvarado from the contacts as a signer, signs and sends it; she signs in the portal, drawn once and typed once on the next version; the final version, its PDF and the portal's Documents hold the signed copy |
| `test/flows/15-one-record-open.spec.ts` | D-172: in the consultant's month and week and the office's day and week, a click on another visit takes the place of the open one, and one Close goes back to the page; a note opened inside a visit goes back to the visit |
| `test/flows/10-staff-member-leaves.spec.ts` | Flow 10: the Owner adds a BCBA and invites them; they set a password, turn on two-step and sign in; the Owner deactivates them; their session ends, signing in again is refused, and their client shows "No BCBA yet" until another BCBA is assigned. Adds an inactive staff member and a client each run |
| `test/flows/11-add-service-log.spec.ts` | Flow 11 (D-146): the Owner adds an optional question to the Focus Based Services log, adds a log for a visit nobody booked from an individual's page (typed times, a community outing), and saves it. Nhia cannot submit it until Services performed is written, then submits it; it waits for review and is approved. Adds a client "Flow Test <mark>" each run and the question once |

The flows write to the shared dev database: only new rows, each named with a run mark (`Flow Test ABCD`), with emails at example.test. They never change seeded rows, so each passes when run twice in a row. Helpers are in `src/flows.ts`. Setup a flow does not test goes straight to the API (`staffApi`): the apps pass only `/api/v1/auth` on to it, so the call names the login's app host in `X-Forwarded-Host` and carries its saved cookie, as the apps' servers do. Flows 2, 3, 6, 8 and 9 on one device add 5 clients (one with a second card), 7 visits (one cancelled) in free 5-minute slots of Nhia Vue's and Harpreet Mann's day, a crisis call on one of Nhia Vue's clients and two versions of Ashwin Alvarado's crisis plan. Run the consultant and portal flows on the phone too: `--project=phone`.

## A stack of your own

To try a branch's API or app before it merges, or to run the payroll flow, run your own servers against a throwaway database and point the tests at them:

```bash
# first: create database tendline_<you> owner tendline_owner
pnpm --filter @tendline/db migrate && pnpm --filter @tendline/db import-tenants --local
pnpm --filter @tendline/db seed-dev && pnpm --filter @tendline/auth dev-logins
```

Run those, the API (`API_PORT`, `INTERNAL_PORT`, `STORAGE_DRIVER=` for files in memory) and the apps (`TENDLINE_API_URL`, `next dev --port`) with `DATABASE_URL` and `DATABASE_OWNER_URL` naming that database. Then:

| Variable | Use |
| --- | --- |
| `E2E_STAFF_ORIGIN`, `E2E_SITE_ORIGIN`, ... | The apps to test, for example `http://app.demo.localhost:3081`. T&K's are `E2E_STAFF_TK_ORIGIN` and `E2E_FIELD_TK_ORIGIN`. Cookies do not depend on the port, so the shared sign-ins also work on one app of your own run against the shared API |
| `FLOW_API_URL` | The API the flows set data up through, for example `http://127.0.0.1:4081/api/v1`. Sign-in setup asks it too whether a saved sign-in has gone idle |
| `E2E_AUTH_DIR` | Where the sign-ins are saved, for example `.auth/mine`, so the shared ones stay as they are |
| `E2E_LOGINS` | Which test logins to sign in, for example `owner` when only the staff app runs |
| `E2E_PAYROLL_EXPORT=1` | Runs the payroll flow. Once per fresh database: the export locks the only period that has ended |

Drop the database and stop the servers when done.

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

4G here is 9 Mbit/s down, 1.5 Mbit/s up and a 150 ms round trip, with an empty cache. On the phone the CPU also runs 4 times slower. "Content" is the largest contentful paint. The camera for the scan test is a canvas showing the client's visit code, so a real camera's start-up time is not counted.

Results on 10 December 2026, local machine:

| Check | Budget | Desktop | Phone |
| --- | --- | --- | --- |
| Staff app, 10 screens | 2 s | 0.7 to 0.9 s | 0.6 to 1.1 s |
| Consultant app, 5 screens | 2 s | 0.5 to 0.6 s | 0.6 to 0.8 s |
| Portal, 5 screens | 2 s | 0.5 to 0.8 s | 0.6 to 1.0 s |
| Code scan to checked in | 3 s | 0.75 s | 0.8 s |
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
| operations | Staff app | Daniela Ortiz, Harbor Behavioral Demo, Operations: gets the reprint notice (flow 2) |
| bcba | Staff app | Priya Natarajan, Harbor Behavioral Demo, Nhia Vue's BCBA (flows 2 and 3) |
| tkBcba | Staff app, T&K (`app.tk.localhost`) | Tomás Herrera, T&K, the BCBA of the Alvarado family's client (flow 9) and of Tou Yang (flow 2) |
| tkConsultant | Consultant app, T&K (`field.tk.localhost`) | Harpreet Mann, T&K, on Tou Yang's team; counts behaviors at a visit (flow 2) |

Two-step sign-in uses a key the tests keep in `.auth/keys.json`. When a key is missing, setup turns that login's two-step off in the local database and sets it up again. It refuses any database that is not on localhost.

## Not covered by axe

Axe finds about a third of WCAG failures. A keyboard and screen-reader pass by a person is still needed before go-live ([testing](../../docs/05-delivery/testing-and-acceptance.md)).
