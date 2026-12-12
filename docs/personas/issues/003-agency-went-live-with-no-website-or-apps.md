# 003 — Sierra Foothill went live with no website, no consultant app and no family portal

**Status:** fixed
**Severity:** major
**Found by:** P01 · Sierra Foothill Behavior Partners · act 2
**Surface:** Console › Tenants › Tenant detail › Finish setting up
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran in P02 act 1 — Avery made Golden Hour through the same dialog; it came with its four addresses, and Go live was refused until it had an Owner ("Setup is not finished · It needs a staff app address and an Owner first")
**Blocked on:** —

## What happened

Avery followed "Finish setting up" to the letter: "Add the staff app address" (done), "Invite the first Owner" (done), "Go live". The agency went live. Then:

- `sierra-foothill.localhost:3182` said "No agency uses this address".
- `field.sierra-foothill.localhost:3181` said "No agency uses this address … ask your agency for the right one".
- `portal.sierra-foothill.localhost:3183` said "… is not an agency's family portal".

So the referral form, the consultants' app and the families' portal did not exist, and nothing on the console said so.

## What should have happened

Every agency gets its four addresses under Tendline's name (TEN-02, "platform subdomain"), as the seeded agencies do on import (`suffixDomains`). An operator should not need to know the pattern and type four addresses.

## How to reproduce

1. Console › New tenant, any name.
2. Add the staff app address, invite the Owner, Go live.
3. Open `<slug>.localhost:3182`. Every time.

## Why it matters

Delphine's first job is a referral through her own website. Her consultants cannot sign in. Families cannot get their code. The checklist says done.

## Where it lives

`apps/api/src/platform.ts`, `POST /platform/tenants`.

## The fix

When an agency is made, the API adds `app.`, `field.`, `portal.` and the website address under the console's own name without `console.` (`console.localhost` → `localhost`, `console.dev.tendline.app` → `dev.tendline.app`), each main and verified, with the same `suffixDomains` the import uses. The "Added the agency" log row covers them. Custom domains are still added one by one. [screens.md](../../07-standards/screens.md) says so. Tests: `platform.test.ts` (the four addresses; going live still needs a staff app address) and `operator-audit.test.ts`.

Sierra Foothill was made before the fix, so Avery added its three missing addresses by hand in the console; all four now answer.

## Confirmed by

> (P02 act 1 fills this in.)

## Rating effect

Console › Tenant detail: Ease 5 → 8 once confirmed.
