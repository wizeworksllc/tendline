# 012 — New tenant says "add its staff app address", which it already has

**Status:** fixed
**Severity:** copy
**Found by:** P02 · Golden Hour Group Home Training Co. · act 1
**Surface:** Operator console › Tenants › New tenant
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P02 act 1 — Avery's New tenant dialog now reads "The agency starts in Setting up, with its four addresses added. Nobody can sign in until you invite its first Owner and take it live." (checked on the next tenant P09 makes as well).
**Blocked on:** —

## What happened

Avery opened New tenant for Golden Hour. The dialog said "Nobody can sign in until you add its staff app address and invite its first Owner." Since #003 the four addresses are added with the agency, and the next page showed "Add the staff app address — Done".

## What should have happened

The dialog says what Avery still has to do: invite the first Owner and take it live.

## Where it lives

apps/console/app/tenants/new-tenant.tsx, the dialog description. The fix for #003 changed the behaviour and left this sentence behind (a fix leaves its neighbour behind). The go-live refusal line in apps/console/app/tenants/[slug]/parts.tsx said "an Owner first" and now says "a first Owner"; it stays accurate when an operator removes the app address.

## Rating effect

Operator console › Tenants: Ease stays 8.
