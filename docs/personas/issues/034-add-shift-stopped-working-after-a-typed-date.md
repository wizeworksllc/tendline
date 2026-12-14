# Add shift stopped working after a typed date

**Status:** fixed
**Severity:** minor
**Found by:** P07 · Sierra Foothill Behavior Partners · act 6 (roster set up before act 1)
**Surface:** Staff app › Crisis line › Edit roster
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran the roster as Teddy — three shifts (Jamal Fri 5 PM–Sat 8 AM, Kwame Sat 8 AM–Sun 2 AM, Jamal Sun 6 AM–Mon 8 AM) saved; the page showed "Sun 2 AM to Sun 6 AM · Nobody on call · Needs someone"
**Blocked on:** —

## What the person saw

Teddy typed the first shift's dates into the date boxes and pressed Add shift. Nothing happened. Every later press did nothing too, so the roster could hold only one shift.

## Where it lives

`apps/staff/app/crisis/dialogs.tsx`, `add`. A new shift starts where the last one ends. Typing digits into a date box left a five-digit year in it for a moment, and the date maths threw "Invalid time value", so the click handler died.

## The fix

`add` uses the last shift's end only when it is a whole date and time; otherwise the new shift starts at the week's first gap.
