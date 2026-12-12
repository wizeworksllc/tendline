# 025 — The audit log said "Changed Client M.Y." but not what changed

**Status:** fixed
**Severity:** minor
**Found by:** P03 · Sierra Foothill Behavior Partners · act 8
**Surface:** Staff app › Settings › Audit log
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P03 act 8 — Teddy typed the UCI as 7734910, saved, then fixed it to 7734190; Audit log › Changed shows two rows "Client M.Y. · UCI". The two rows from before the fix still list every field of the form, as they were stored.
**Blocked on:** —

## What happened

Teddy corrected a mistyped UCI. The audit log showed "Changed · Client M.Y." with nothing about which detail. Underneath, the row listed every field of the profile form, because the form sends them all: a corrected UCI and a saved-without-changes form looked the same.

## Where it lives

apps/api/src: the update routes for clients, facilities, staff, private-pay customers and job openings stored `Object.keys(input)`. The audit page drew no field names for a client.

## The fix

`changedFields(was, input)` in apps/api/src/audit.ts keeps only the fields whose value changed; the five update routes use it. The audit page adds the changed client details to the row in the reader's words ("Client M.Y. · UCI", Spanish too).

## Rating effect

Staff › Settings › Audit log: one deduction gone.
