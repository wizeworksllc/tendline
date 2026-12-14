# The crisis page said Jamal was on call after he was deactivated

**Status:** fixed
**Severity:** blocker
**Found by:** P10 · Sierra Foothill Behavior Partners · act 4
**Surface:** Staff app › Crisis line (and Today's on-call line, the consultant app's crisis page)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 4 — with Jamal deactivated, the crisis page read "Nobody is on call now · Calls to the crisis line have nobody to answer them", and each of his 3 shifts read "Nobody on call · Was Jamal Whitaker-Bey, who is deactivated · Needs someone". In Edit roster his rows read "Choose who" with the same line. Delphine gave the current shift to Kwame and the two Sunday shifts to Rosalía; the page then read "Dr. Kwame Asante-Lindqvist is on call until Sat 8 AM".
**Blocked on:** —

## What the person saw

Right after Delphine deactivated Jamal, the crisis page said "Jamal Whitaker-Bey is on call until Sat 8 AM" with an "On call now" badge. The phone line rings only active staff, so at that moment a family's crisis call rang nobody, and the one page meant to warn her said it was covered.

## Where it lives

`apps/api/src/crisis.ts` built the roster, its gaps and "on call now" from every shift, without asking whether the person was still active. The phone side (`apps/api/src/telephony.ts`) already skipped inactive staff, so the two disagreed.

## The fix

`OnCallShift.active` (`packages/contracts`). The roster's gaps and "on call now" count only active people's shifts, so the page, Today and the consultant app all say nobody is on call. The roster shows an inactive person's shift as a gap naming who held it, and Edit roster asks who takes it.
