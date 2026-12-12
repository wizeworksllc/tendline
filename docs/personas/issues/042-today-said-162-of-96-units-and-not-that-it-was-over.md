# Today said "162 of 96 units" and not that it was over

**Status:** fixed
**Severity:** minor
**Found by:** P08 · T&K Innovators · act 1
**Surface:** Staff app › Today › Authorizations ending; every units bar
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 1 — Lucía Cabrera's row read "162 of 96 units · 66 units over" in red with a red bar
**Blocked on:** —

## What the person saw

"162 of 96 units" with a full brown bar, the same colour as an authorization at 90%. Nothing said 66 units were past what the Regional Center allowed.

## Where it lives

`apps/staff/components/units-bar.tsx` showed used of authorized and capped the bar.

## The fix

Past the authorization the bar is red and the words add "66 units over" (`unitsOver`, English and Spanish, in `@tendline/i18n` and `apps/staff/lib/format.ts`). The over-billing behind it was #039.
