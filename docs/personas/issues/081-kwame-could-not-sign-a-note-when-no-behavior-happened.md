# Kwame could not sign a note when no target behavior happened

**Status:** fixed
**Severity:** major
**Found by:** P04 · Sierra Foothill Behavior Partners · act 7
**Surface:** Consultant app › Visit › Session note › Target behaviors seen
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P04 act 7 at 390 px — ticked "None of these happened", the note read "3 of 3 done", signed once; the signed note reads "Target behaviors seen · None of these happened"
**Blocked on:** —

## What the person saw

Kwame's 30-minute supervision visit was quiet: Mateo took a break once and none of the plan's three target behaviors happened. The note read "2 of 3 done", and Sign and submit said "Answer this before you sign" under Target behaviors seen. The only way to sign was to tick a behavior that did not happen, which puts false clinical data in Mateo's record and on the Regional Center's worksheet.

## Where it lives

`packages/domain/src/session-notes.ts` dropped an empty pick from a plan list as "no answer", and the form had no way to say "none". The same held for the plan-steps field ("Interventions used").

## The fix

A behaviors or plan-steps field now has a separate box under a line, "None of these happened" (or "No step was used"; Spanish "No pasó ninguna", "No se usó ningún paso"). Ticking it saves an empty list, which the shared rule keeps as an answer; ticking a behavior clears it. The signed note, the office's visit record and Approvals print the words, not a blank. Test: `packages/domain/test/session-notes.test.ts`.
