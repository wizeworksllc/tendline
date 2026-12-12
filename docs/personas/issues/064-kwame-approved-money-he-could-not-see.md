# Kwame approved a visit without seeing the miles and parking it pays

**Status:** fixed
**Severity:** major
**Found by:** P04 · Sierra Foothill Behavior Partners · act 6
**Surface:** Staff app › Approvals › review pane
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P04 act 6 at 1440 px — Kwame opened Rosalía's visit in Approvals: "Mileage and expenses · Miles claimed 14.0 mi · $9.80 · Typed 26.0 mi, less the 12.0 mi usual commute · Changed from no worked-out distance: “Con el contador de viaje del carro…” · Parking $4.75 · Receipt · Estacionamiento en la calle Yosemite, Madera". Sent it back, then approved it.
**Blocked on:** —

## What the person saw

The pane flagged "Miles changed by hand: Claimed 14 mi where no road distance could be worked out." It did not show Rosalía's reason, and it did not show the $4.75 parking or its receipt at all. Approving the visit pays both ("Paid with the visit in the payroll export"), so Kwame approved money he could not see.

## Where it lives

`apps/staff/app/approvals/review-panel.tsx` left out the "Mileage and expenses" block that `apps/staff/app/visits/visit-record.tsx` drew. The data was already in the pane's `VisitDetail`.

## The fix

The block is one component, `apps/staff/app/visits/visit-costs.tsx`, used by the visit record and the review pane.
