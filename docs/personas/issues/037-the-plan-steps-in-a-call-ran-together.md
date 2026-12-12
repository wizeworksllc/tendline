# The plan steps in a call ran together

**Status:** fixed
**Severity:** minor
**Found by:** P07 · Sierra Foothill Behavior Partners · act 7
**Surface:** Staff app › Clients › Client record › Crisis calls
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P07 act 7 as Kwame — "Plan steps used" listed "Lower your voice, give space", "Offer the blue blanket" and "If he leaves, follow and call" on three lines; "What was done" read "Not entered"
**Blocked on:** —

## What the person saw

Kwame read "Plan steps used: Lower your voice, give space, Offer the blue blanket, If he leaves, follow and call". The step names have commas of their own, so he could not tell where one step ended. "What was done" showed a label over nothing, because Jamal left that box empty.

## Where it lives

`apps/staff/app/clients/[id]/crisis-calls/page.tsx`, `CallDetail`: the steps were joined with ", ", and an empty `actions` drew an empty value.

## The fix

The steps are a list, one a line. An empty "What was done" reads "Not entered" (`notEntered`, English and Spanish).
