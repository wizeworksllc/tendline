# Approvals said Rosalía gave no explanation, though she gave two reasons

**Status:** fixed
**Severity:** major
**Found by:** P05 · Sierra Foothill Behavior Partners · act 7 (seen while scoring)
**Surface:** Staff app › Approvals › review panel; Visits › visit record
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-opened Approvals as Delphine on Rosalía's 4:43 visit — "Rosalía Méndez added no other note. The reasons given are under Checks."
**Blocked on:** —

## What the person saw

Rosalía checked in by hand ("El código no se puede escanear") and changed her miles with a reason ("Fue en la misma casa…"). Under "Consultant's explanation" the review panel said "Rosalía Méndez did not add one." Kwame or Delphine would read that as "she gave no reason", which is false.

## Where it lives

`apps/staff/app/approvals/review-panel.tsx` and `apps/staff/app/visits/visit-record.tsx` looked only at the optional free note (`explanation`), not at the manual check-in reason or the miles reason.

## The fix

When there is no free note but a manual check-in or a miles change came with a reason, both say "{name} added no other note. The reasons given are under Checks." (`reasonsUnderChecks`, English and Spanish).
