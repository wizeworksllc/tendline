# 023 — Teddy booked a visit "at home" for a client with no home address, and nothing said so

**Status:** fixed
**Severity:** major
**Found by:** P03 · Sierra Foothill Behavior Partners · act 7
**Surface:** Staff app › Schedule visit; Client › Overview › Profile
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P03 act 7 — Schedule visit on Mateo, Location Home, shows "No home address is on file, so the location check cannot run. Add it on the client's Overview, under Profile." Teddy added 2207 Pecan Ave, Madera, CA 93637 on the profile; the warning is gone.
**Blocked on:** —

## What happened

Teddy booked Rosalía's first visit: Tuesday Dec 15, 3:30 to 5:00 PM, Location "Home". It saved with no remark. The visit page then lists a Location check, "Was the phone near the address on file?", but Mateo had no address on file: a client made from a referral has a city at most. On Tuesday the check could only fail, and nobody would know why until the visit was held from billing.

## Where it lives

`GET /visits/options` did not say whether a client had a home address, so the Schedule visit dialog (apps/staff/app/visits/dialogs.tsx) could not warn.

## The fix

`VisitOptions.clients[].homeOnFile`, and under Location the dialog says, for a home visit, that no home address is on file and where to add it. English and Spanish. It does not block the booking: the office may book first and add the address after.

Dev has no geocoder (D-27), so the address shows "Not found on the map" even once typed; that is the environment, not this issue.

## Rating effect

Staff › Schedule visit: Ease 6 → 8.
