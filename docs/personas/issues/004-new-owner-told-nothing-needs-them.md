# 004 — A brand-new Owner is told "Nothing needs you" when nothing is set up

**Status:** fixed
**Severity:** major
**Found by:** P01 · Sierra Foothill Behavior Partners · act 3
**Surface:** Staff app › Today
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 3 — Delphine reopened Today at 1440 and 360 px and read "Finish setting up Sierra Foothill Behavior Partners: 0 of 3 done. Next: the agency's legal name, main phone and mailing address, for invoices and emails." with Continue to General. After acts 4 to 6, on the rebuilt agency, it read "3 of 4 done. Next: invite your staff." and Continue opened Users and roles.
**Blocked on:** —

## What happened

Delphine set her password, turned on two-step and landed on Today. The page said "No visits booked today. Nothing needs you." The agency had no legal name, no phone, no Regional Center, no rate and no staff. Nothing on the page said where to start.

## What should have happened

The person who sets the agency up sees what is left to set up, and one click opens the page for the next step.

## How to reproduce

1. Make a new agency in the console, invite the Owner.
2. Sign in as the Owner. Every time.

## Why it matters

The statement is false. A new Owner reads it as "you are done" and has to guess that Settings is where the work is.

## Where it lives

`apps/staff/app/today/page.tsx` built tasks only from work (visits, referrals, notes). Nothing looked at setup.

## The fix

Today now adds a "Finish setting up" task for anyone who may change settings. Four steps, each checked from data that already exists: the agency's details (legal name, main phone, mailing address), something to bill (a Regional Center with a service, or a private-pay customer), a session note template for every kind of service the centers offer (act 6 found consultants cannot write a note without one; the centers list now carries `serviceKinds`), and staff beyond the Owner. It shows "N of 4 done" and links to the next step's page. It goes away when all three are done. Words in `packages/i18n/src/staff/visits.ts`, English and Spanish.

## Rating effect

Staff › Today: Ease 4 → 8.
