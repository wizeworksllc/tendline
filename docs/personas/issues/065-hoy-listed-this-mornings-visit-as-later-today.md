# Hoy listed this morning's sent-back visit under "Más tarde hoy"

**Status:** fixed
**Severity:** minor
**Found by:** P05 · Sierra Foothill Behavior Partners · act 8
**Surface:** Consultant app › Hoy
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P05 act 8 — at 4:47 AM, in visit 2, Hoy shows the 2:30 AM visit under "Más temprano hoy" with "Mateo Y." and "Pendiente de usted" under the name at 360 px; at 1440 px the state sits on the right.
**Blocked on:** —

## What the person saw

During her second visit, Hoy put the 2:30 AM visit (sent back by Kwame) under "Más tarde hoy" (later today). At 360 px the row's "Pendiente de usted" label took the width: the service broke one word to a line and "Mateo Y." disappeared.

## Where it lives

`apps/field/app/page.tsx` put every visit but the current one under one heading, "Later today" whenever there was a current visit. `VisitRow` put the state label in a third column whatever the width.

## The fix

Visits booked before the current one go under "Earlier today / Más temprano hoy". The list card is a container: below its `@sm` width the state goes under the name.
