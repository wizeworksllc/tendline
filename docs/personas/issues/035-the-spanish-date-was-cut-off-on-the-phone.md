# The Spanish date was cut off on the phone

**Status:** fixed
**Severity:** design
**Found by:** P05 · Sierra Foothill Behavior Partners · act 1
**Surface:** Consultant app › Today
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P07 act 1 at 360 px — the header read "Sat, Dec 12" beside "Synced", not cut off
**Blocked on:** —

## What the person saw

Rosalía's Today header at 360 px read "Sábado, 12 de dicie…" beside "Sincronizado".

## Where it lives

`apps/field/app/page.tsx` put the long day in the app bar at every width.

## The fix

Under 640 px the bar shows the short day; the long day comes back from 640 px.
