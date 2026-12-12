# 027 — Every Edit button on a plan was called just "Edit"

**Status:** fixed
**Severity:** minor
**Found by:** P04 · Sierra Foothill Behavior Partners · act 2
**Surface:** Staff app › Plans › Plan
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P04 act 2 — the five buttons read "Edit Behaviors of concern", "Edit Triggers and early signs", "Edit H.E.L.P. steps", "Edit After a crisis", "Edit Who signs" to a screen reader, and Kwame filled each section by its button's name.
**Blocked on:** —

## What happened

A plan has five Edit buttons, one per section and one for who signs. A screen reader or voice control heard five buttons all named "Edit", with nothing to tell them apart.

## Where it lives

apps/staff/app/plans/section-editor.tsx and dialogs.tsx (the signers dialog): the trigger had only the visible word.

## The fix

`t.common.editNamed(what)` ("Edit H.E.L.P. steps", "Editar …") is the trigger's accessible name; the visible word stays "Edit".

## Rating effect

Staff › Plans › Plan: one keyboard and screen-reader deduction gone.
