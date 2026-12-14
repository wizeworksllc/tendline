# 032 — Mateo's plan listed his behaviors, but Rosalía's visit would have had no counters, and nothing told Delphine why

**Status:** fixed
**Severity:** major
**Found by:** P04 · Sierra Foothill Behavior Partners · act 5 (before P05 act 3)
**Surface:** Staff app › Settings › Plan templates; Today (setup list)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran as Delphine — Today read "Finish setting up Sierra Foothill Behavior Partners: 4 of 5 done · Next: a plan table that holds the client's target behaviors"; Settings › Plan templates showed "Visits have no behavior counters yet". She added a "Target behaviors" table section, ticked "This table holds the client's target behaviors", removed the old list, and both messages went away. Kwame's version 2 started on the new template, and Rosalía's visit counted from it (P05 act 3).
**Blocked on:** —

## What happened

In P01 Delphine made her crisis plan template with "Behaviors of concern" as a List, the natural choice. The consultant app counts and times behaviors only from a section of kind Table marked as the client's target behaviors. Kwame wrote Elopement, Aggression and Tantrum into the list, the plan was signed, and the visit screen would have said "The client's plan has no target behaviors yet … Ask the BCBA to add them" to a consultant whose BCBA had added them. Nothing on the owner's side said the template lacked it.

## Where it lives

`targetBehaviors()` in apps/api/src/session-notes.ts reads only `rows` sections with `targets`. The template editor offers the tick box, but neither the template page nor the setup list said it was missing.

## The fix

- Settings › Plan templates shows a warning while no template holds target behaviors, with what to do.
- Today's setup list for whoever sets the agency up gains a step once the agency has a plan template: "a plan table that holds the client's target behaviors". English and Spanish.

A used section's kind cannot change (plans hold answers in it), so the fix for an existing agency is a new section, as the warning says.

## Rating effect

Staff › Settings › Plan templates: Ease 7 → 8.
