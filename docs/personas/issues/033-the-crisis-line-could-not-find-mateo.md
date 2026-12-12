# The crisis line could not find Mateo

**Status:** fixed
**Severity:** major
**Found by:** P07 · Sierra Foothill Behavior Partners · act 1
**Surface:** Consultant app › Crisis line; Staff app › Clients › Client record
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P07 act 1 — Jamal's phone said "No clients on the crisis line yet"; Teddy opened Mateo, read "The crisis line can't find Mateo", ticked Crisis behavior management in Edit profile; Jamal's Crisis line then listed "Mateo Y. · UCI 7734190"
**Blocked on:** —

## What the person saw

Jamal opened Crisis on his phone at 2:23 AM, on call until 8 AM. Mateo has a final crisis plan and a H.E.L.P. card that gives his mother the crisis line number. The list was empty, and it said "No client matches · Check the spelling" before Jamal had typed anything. At 11:40 PM with Graciela on the phone, he would have had no plan in front of him.

## Where it lives

The on-call person only sees clients whose services include `crisis` (`packages/db/src/tenant.ts`, `visibleClients`). P03 made Mateo a client from a referral for behavior consulting, so his services were only `consulting`. Nothing told the office that a client with a card was off the crisis line. The phone's picker had one empty state for "no match" and "no clients at all".

## The fix

- The client record shows a warning while a client has an active card and no crisis service: "The crisis line can't find Mateo", with where to add it (`apps/staff/app/clients/client-record.tsx`, words in `packages/i18n/src/staff/clients.ts`).
- The phone picker says "No clients on the crisis line yet" and what to do when the list is empty, and keeps "No client matches" for a search that finds nothing (`apps/field/app/crisis/pick-client.tsx`).
- The access rule is unchanged: on-call staff still see crisis-service clients only.
