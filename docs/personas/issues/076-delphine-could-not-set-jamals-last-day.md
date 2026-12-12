# Delphine could not set Jamal's last day

**Status:** open
**Severity:** minor
**Found by:** P10 · Sierra Foothill Behavior Partners · act 4
**Surface:** Staff app › Staff › person › Change status
**Filed:** 2026-12-12
**Fixed:** —
**Confirmed by:** —
**Blocked on:** decision

## What the person saw

Jamal leaves on Dec 31. Deactivate works only now, so Delphine must remember to come back on Dec 31, or switch him off early and lose his last weeks of visits and on-call shifts.

## Where it lives

`StaffStatusMenu` in `apps/staff/app/staff/dialogs.tsx` and `PATCH /staff/:id` take `active` only.

## Options

1. **A "last day" date on Deactivate** (recommended). The worker switches the person off at the end of that day. Until then the record and the crisis roster say "Leaves Dec 31", and shifts after that date show as needing someone now.
2. **Leave it as now-only**, and add a reminder notice Delphine sets for herself.
3. **Leave it.** Offices deactivate on the last day by hand.

For this run Delphine deactivated him on Dec 12.
