# 021 — The Team page said names would be hidden "when sign-in is turned on"

**Status:** fixed
**Severity:** major
**Found by:** P03 · Sierra Foothill Behavior Partners · act 6
**Surface:** Staff app › Client › Team › Who sees the client's full name
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P03 act 6 — Mateo's Team tab reads "… Everyone else sees initials. A change to the team counts from their next page." (Spanish changed the same way).
**Blocked on:** —

## What happened

Teddy opened Mateo's Team tab to add Rosalía. The box "Who sees the client's full name" ended: "This takes effect when sign-in is turned on". Teddy signed in with a password and two-step a few minutes earlier. The sentence says the privacy rule is not working yet, which is false, and would worry an operations manager who must keep names private.

## Where it lives

packages/i18n/src/staff/clients.ts, `team.whoSeesText`, English and Spanish: words from before sign-in existed.

## The fix

The false clause is gone in both languages. No other sentence in the apps says sign-in is not on yet (searched).

## Rating effect

Staff › Client › Team: Ease 6 → 8.
