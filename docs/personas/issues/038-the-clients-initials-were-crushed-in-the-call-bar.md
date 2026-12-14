# The client's initials were crushed in the call bar

**Status:** fixed
**Severity:** design
**Found by:** P07 · Sierra Foothill Behavior Partners · act 2
**Surface:** Consultant app › Crisis line › Log a crisis call (the dark call bar)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P07 act 2 at 360 px — "00:00 MY" stood clear of the Send a consultant button; measured 26 px for the initials, was 2 px
**Blocked on:** —

## What the person saw

At 360 px the dark bar read "00:14 MY" with the "MY" pressed into the Send a consultant button's outline.

## Where it lives

`packages/ui/src/components/crisis-frame/crisis-frame.tsx`, `CrisisBand`. The clock, the initials and the two buttons needed 346 px in a 328 px row, so the initials shrank to 2 px.

## The fix

Under 384 px the row's gaps are 8 px, the icon-only button is square, and End call and save has less side padding. Wider bands are unchanged.
