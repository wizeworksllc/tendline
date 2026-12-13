# Delphine could not set Jamal's last day

**Status:** fixed
**Severity:** minor
**Found by:** P10 · Sierra Foothill Behavior Partners · act 4
**Surface:** Staff app › Staff › person › Change status
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 4 as Delphine on Dec 12, 6:05 PM: she reactivated Jamal and deactivated him with Last day Dec 31, 2026. The record says "Active · Last day Dec 31, 2026 … Switched off when Dec 31, 2026 ends.", the staff list says "Last day Dec 31, 2026", and the menu offers "Take back last day". On the Dec 28 roster, his Dec 31 night shift reads "Last day Dec 31, 2026"; Fri 12 AM to 8 AM and his Jan 2 shift read "Nobody on call · Was Jamal Whitaker-Bey, whose last day is Dec 31, 2026 · Needs someone".
**Blocked on:** —

## What the person saw

Jamal leaves on Dec 31. Deactivate works only now, so Delphine must remember to come back on Dec 31, or switch him off early and lose his last weeks of visits and on-call shifts.

## Where it lives

`StaffStatusMenu` in `apps/staff/app/staff/dialogs.tsx` and `PATCH /staff/:id` take `active` only.

## Options

1. **A "last day" date on Deactivate** (recommended). The worker switches the person off at the end of that day. Until then the record and the crisis roster say "Leaves Dec 31", and shifts after that date show as needing someone now.
2. **Leave it as now-only**, and add a reminder notice Delphine sets for herself.
3. **Leave it.** Offices deactivate on the last day by hand.

For this run Delphine deactivated him on Dec 12.

## Decision and fix

Brandon chose option 1 on 2026-12-12 (D-59).

- Migration 0099 adds `staff.leaves_on`. It is allowed only while the person is active.
- The Deactivate dialog has a "Last day" date. Empty switches the person off now. With a date, `PATCH /staff/:id` keeps them active with `leavesOn` set.
- The record shows a "Last day Dec 31" badge and the sentence "Last day Dec 31: switched off when it ends." The staff list shows the date too.
- Change status > Take back last day clears the date.
- The crisis roster shows the last day on their shifts. A shift that starts after it is a gap, named as "Was Jamal Whitaker, whose last day is …". The time past midnight on their last day is a gap too. The phone line does not ring them after that day.
- Each worker pass switches off anyone whose last day has passed, on the agency's calendar. It does the same work as deactivating now: clients and reports become unassigned, the action is audited as the system, and sign-ins end. The last active Owner is never switched off this way.
- Tests: the worker's PLAT-01 last-day test, and CRISIS-01 PLAT-01 in the API.
