# 008 — Re-running the dev seed filled Sierra Foothill with made-up referrals, invoices and news

**Status:** fixed
**Severity:** major
**Found by:** P01 · Sierra Foothill Behavior Partners · act 6
**Surface:** Staff app › Notices, Settings › Facilities, Settings › Mileage, News and library (any agency made in the console, in dev)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** `node docs/personas/stack.mjs setup` on the rebuilt database prints "sierra-foothill: made in the console, left as is"; P01 acts 1 to 8 were walked again on a clean agency and Mileage, Facilities, News and library and Notices showed only what Delphine made. Second confirmation: pending on the next `setup` after P02 makes Golden Hour.
**Blocked on:** —

## What happened

Mid-run, the persona database was migrated again with `stack.mjs setup`, which also runs the dev seed. Afterwards Delphine had two notices, "Referral is past its answer time · B.U." and "· N.A.", for referrals she never received. Her agency also held 9 referrals, 3 private-pay customers with 6 invoices, 4 facilities, 7 news items, a course, 3 pay periods and two mileage rates she never typed. Much of it cannot be removed on any screen, by design (sent invoices, referral history).

## What should have happened

The seed fills the agencies that come from `tenants/` (demo and T&K). An agency someone made by hand in the console is theirs, in dev as in production.

## Why it matters

In dev, Brandon makes an agency in the console to try something, a teammate runs `pnpm --filter @tendline/db seed-dev`, and the agency fills with fiction. Everything the person set up by hand is buried.

## Where it lives

`packages/db/src/dev-seed/seed.ts`, `seedDev`: it looped over every row of `platform.tenants` and used 24 clients for any slug it did not know.

## The fix

`seedDev` seeds only the slugs named in `sizes` (the CLI passes `{ tk: 64, demo: 28 }`), and says "made in the console, left as is" for the rest. The persona run's own fault, re-running setup on a live run, is covered by a new `node docs/personas/stack.mjs reset`, which drops and remakes only `tendline_persona`.

The P01 agency was rebuilt from nothing and acts 1 to 8 walked again, which also re-proved issues 001, 003, 004, 006 and 007 on a fresh agency.

## Rating effect

None directly.
