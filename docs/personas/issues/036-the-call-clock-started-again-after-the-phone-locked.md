# The call clock started again after the phone locked

**Status:** fixed
**Severity:** minor
**Found by:** P07 · Sierra Foothill Behavior Partners · act 4
**Surface:** Consultant app › Crisis line › Log a crisis call
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P07 act 4 — opened Mateo's log at 2:29:08 AM (clock 00:03), closed the browser, reopened at 2:30:15 AM: the clock read 01:10, "Call running for 1 minute", and the caller and steps were back
**Blocked on:** —

## What the person saw

Jamal's phone locked mid-call. He opened Mateo's log again. Everything he typed came back, but the call clock read 00:01, as if the call had just started. Used for the length of the call, it would have been short by the minutes before the lock.

## Where it lives

`apps/field/app/crisis/new/call-form.tsx`. The clock counted from when the form opened, and that time was not in the draft kept on the device.

## The fix

The draft keeps `openedAt`, and a reopened log counts from it. "Start over" starts a new clock. A draft saved before the fix has no `openedAt` and starts the clock on reopen, as before.
