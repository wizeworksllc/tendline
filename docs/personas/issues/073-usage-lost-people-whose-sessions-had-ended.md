# Usage did not count people whose sessions had ended

**Status:** fixed
**Severity:** major
**Found by:** P10 · Tendline console · act 7
**Surface:** Console › Usage, Tenants and a tenant's page › Active staff
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 7 — Sierra Foothill reads 5 active staff (Delphine, Teddy, Kwame, Rosalía, Jamal; it read 4 after Jamal was deactivated). Golden Hour went from 0 to 1 after Bea signed in. "Visits" now says cancelled visits are left out, which the count already did.
**Blocked on:** —

## What the person saw

Inés uses Usage to invoice agencies. Sierra Foothill read 4 people when 5 signed in this month, and Golden Hour read 0 right after its sessions were ended by the suspension. Every sign-out, suspension, deactivation and password reset took people out of the month's count, so agencies would be under-billed by whatever happened to them.

## Where it lives

`sessionActivity` in `apps/api/src/platform.ts` counted rows in `auth.session`, which are deleted when a session ends.

## The fix

It now counts staff sign-ins in each agency's audit log (`action = 'sign_in'`), which keeps every one. The Tenants list and a tenant's page use the same count. The Visits words in `apps/console/app/usage/page.tsx` were false ("in any state") and now match the query.

## Note on Golden Hour

Golden Hour read 0 before Bea's sign-in because the persona stack's `setup` makes sessions with a dev tool, which does not write a sign-in row. That is the dev tool, not the product.
