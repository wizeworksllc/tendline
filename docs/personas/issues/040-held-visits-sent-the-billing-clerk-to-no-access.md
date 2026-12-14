# Held visits sent the billing clerk to "No access"

**Status:** fixed
**Severity:** major
**Found by:** P08 · T&K Innovators · act 2
**Surface:** Staff app › Billing (held visits, center rows) and Worksheet
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 2 as Priya (Billing) — the 10 held November visits read "Waiting for review. It bills once it is approved. The consultant's supervisor reviews it." with no link; the ended authorization says "Open client"; ELARC and KRC say "Needs a sample invoice" with "Open worksheet", not "Set up"
**Blocked on:** —

## What the person saw

Priya pressed "Review visit" on a held visit and got "No access · Your role can't open this page". "Fix authorization" and "Set up" opened pages she may read but not change. A center still missing its sample invoice said "Open and enter".

## Where it lives

`apps/staff/lib/billing.ts`, `heldDetail`, linked every held visit to the page that fixes it whatever the reader's role. `apps/staff/app/billing/page.tsx` sent everyone to Settings to set a center up, and offered "Open and enter" before the sample invoice was checked.

## The fix

`heldDetail` takes what the reader may do (`HeldMay`: approve, visits, authorizations, settings, from `rights()`). It links to Approvals only for someone who approves, says who reviews otherwise, says "Open client" to someone who reads authorizations, and says who sets rates to someone who reads settings. A new `settings` right in `apps/staff/lib/rights.ts`. The billing page sends only someone who may change settings to Set up, and says "Open and enter" only once the sample invoice is checked.
