# Discovery — Tendline

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-11

What the persona roster is allocated from. Read before changing the roster.

**Product, in the customer's words:** "One place for our visits, crisis calls and Regional Center billing. My consultants prove each visit with the client's card, my BCBAs sign off, families sign plans on their phone, and at month-end the worksheet matches what eBilling asks for."

**The promise with a number in it:**

- Referrals answered within **24 business hours**, with the clock on screen (REF-04).
- **0 approved hours left unbilled** at month-end; every held line has a reason (product vision).
- Code scan to checked in **under 3 s**; every main screen **under 2 s** on 4G (PLAT-09).
- A Regional Center worksheet prepared in **under 1 business day** (product vision).

**The customer:** a California Regional Center vendor agency of 10 to 60 people. The buyer is the owner (clinical background, not technical). The daily users are an operations manager (office software, spreadsheets), BCBAs (clinical, on a laptop and a phone), consultants (on a phone in a car, in homes, often with no signal; some read Spanish first), families (any level, often Spanish first, on a phone) and group home staff (shift workers, shared phone). What they lose when it breaks: a Regional Center invoice (the agency's money), a crisis handled without the plan, a visit that cannot be proved in an audit (Title 17), a family's trust.

## Axes of variance

| Axis | Values | What each selects in code | Unreachable values |
| --- | --- | --- | --- |
| Role (tenant) | Owner, Operations, Billing, BCBA, Consultant, Crisis line (on call), Facility contact, House manager, Family member | `ROLE_ACCESS` in `@tendline/contracts`, row-level scope (migration 0031), which app (staff, field, portal) | Service Coordinator has no login by design (public form only) |
| Role (platform) | Platform admin, Platform support, break-glass | Console pages, second-operator approval, support cookie into an agency | — |
| Add-ons (tenant flags) | `ai_pack`, `phone_integration`, `payroll_direct`, `calendar_sync`, `nfc_cards`, `facility_portal` | Dictation and note checks, referral PDF reading, calls to log, send-to-provider, staff calendars (CAL), facility contacts allowed in the portal | `nfc_cards` is Phase 4: the flag exists, no screen uses it |
| Service kind | `crisis`, `fbs`, `consulting`, `training` | Which note template a visit is written on, which plan steps show, crisis-only holidays | — |
| Billing path | Regional Center worksheet, private-pay invoice | `/billing/[centerId]` vs `/billing/private-pay` | — |
| Where a visit happens | home, community, facility (VISIT-10 sessions with no client) | Check-in screens: visit code scan vs facility check-in | — |
| Language | English, Spanish (person's choice, agency default) | `staffWords`, `fieldWords`, portal words; Spanish plan titles | — |
| Agency | T&K (tenant #1), Harbor Behavioral Demo (second brand), any new agency made in the console | Branding, words, settings; nothing tenant-specific in code | — |

## The spine

For an agency (the customer):

1. `tendline.localhost:3185/` (www) → "Book a walkthrough" → `/contact` form.
2. Operator console `console.localhost:3184` → Walkthroughs → mark answered.
3. Console → Tenants → New tenant → the agency page: address, first Owner, Go live.
4. The first Owner's invitation email (Mailpit) → staff app `app.<slug>.localhost:3180/set-password` → `/two-step` → `/today`.
5. Settings: General, Branding, Website, Regional Centers (services, rates), Holidays, Mileage, Visit verification, Note templates, Plan templates, Facilities, Users and roles (invite staff).
6. First real job: a referral arrives through the agency's site `<slug>.localhost:3182/referral`.

For a person inside an agency: an invitation email → set password (staff) or an emailed code (portal) → their home screen.

**Background jobs:** `apps/worker` sends notices and emails, runs scheduled reports, card reprint notices. A job that never ran looks like "nothing happened".

## Screens

**141 screens**, generated from `apps/*/app/**/page.tsx` by [screens.mjs](screens.mjs). Excluded: none.

Screens in the code that [screens.md](../07-standards/screens.md) does not name (found before any run; filed as one issue if a run reaches them): staff `/settings/website`, `/settings/language`, `/staff/[id]`, `/settings/regional-centers/[id]` (named only as a panel), `/library/[id]/edit`; portal `/plans/[id]/change`; site `/accessibility`, `/careers`, `/careers/[id]`, `/nondiscrimination`.

## Where it runs

A persona run uses **its own stack** ([stack.mjs](stack.mjs)), never the shared dev servers on 3000–3005:

| App | Address | Port |
| --- | --- | --- |
| API | `127.0.0.1:4180` (internal 4181) | 4180 |
| Worker | — | — |
| Staff app | `app.<slug>.localhost:3180` | 3180 |
| Consultant app | `field.<slug>.localhost:3181` | 3181 |
| Agency website | `<slug>.localhost:3182` | 3182 |
| Portal | `portal.<slug>.localhost:3183` | 3183 |
| Console | `console.localhost:3184` | 3184 |
| Tendline site | `tendline.localhost:3185` | 3185 |

Database `tendline_persona`. Postgres, MinIO and Mailpit are the shared `pnpm stack:up` containers. A run may start, stop and restart this stack (it is nobody else's).

## Accounts

- Staff and operators: `pNN.firstname@<agency-slug>.test`, password `persona-run-password-2026` set by the person on the set-password screen.
- Portal: email code, read from Mailpit.
- Two-step: the setup screen shows the key as text; codes are made with `tests/e2e/src/totp.ts`.
- Seeded operators (Avery Lane, Jordan Pike: platform admins; Riley Chen: support) sign in with `DEV_STAFF_PASSWORD` from `.env`, and set up two-step on first sign-in.
- **Email in dev:** SMTP to Mailpit, `http://localhost:8025` (API `GET /api/v1/messages`, `GET /api/v1/message/{id}`). Measured end to end in P01 act 2.

## How to verify what the UI claimed

Read-only, as the Postgres superuser, `select` only:

```
docker exec tendline-postgres-1 psql -U postgres -d tendline_persona -c "select ..."
```

## Theme

**The product has one theme (light).** Every app pins `data-theme` (`tenant` or `tendline`) and none follows the phone's dark setting. A score is taken at 1440 px and 360 px; once per app a run checks that a phone set to dark changes nothing it should not.

## Not found

- No self-serve signup: an agency exists only after an operator makes it in the console. The www site's only door is "Book a walkthrough".
- No real camera: a scan is driven with a picture of the visit code, as `tests/e2e/test/check-in-speed.spec.ts` does.
- No routing container (Valhalla) in the persona stack: mileage uses the straight-line estimate, marked as such.
- Month-end needs a month that has ended: visits can only be checked in now, so billing runs on the seeded months and on what the runs create this month.
