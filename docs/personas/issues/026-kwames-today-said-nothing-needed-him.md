# 026 — Kwame's Today said "Nothing needs you" while his new client had no plan, and never said when his plan came back

**Status:** fixed
**Severity:** major
**Found by:** P04 · Sierra Foothill Behavior Partners · acts 1, 3 and 5
**Surface:** Staff app › Today
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P04 acts 1, 3 and 5 — Today showed "Ybarra-Quiñónez, Mateo has no plan yet · Start a plan", which opened Mateo's Plans tab; after Delphine sent the draft back it showed "Delphine Arriaga sent Crisis Prevention and Intervention Plan back · Open draft"; after Graciela asked for a change in the portal it showed "Graciela Ybarra asked for a change to the plan · Read the request". Once the plan was out for signature the "no plan yet" line went away.
**Blocked on:** —

## What happened

Kwame came in because Mateo was on his caseload with no plan. Today said "3 visits today. Nothing needs you." Later, Delphine sent his draft back with a note; Today did not say so. Later still, the guardian asked for a change instead of signing; Today only said the plan waited for his signature, so he would have signed over her request.

## Where it lives

apps/staff/app/today/page.tsx built tasks for plans to review and plans to sign, but nothing for the BCBA's own plan work. `GET /plans` had no way to ask for "my caseload" (`bcba=me`), and a plan row did not say it had been sent back.

## The fix

- `GET /plans?bcba=me` reads the signed-in person's caseload, as `GET /clients` does.
- `PlanSummary.sentBack` names the reviewer who sent a draft back (a draft whose review ask is cleared and whose note stays).
- Today, for a BCBA who writes plans: a task for each of their plans with an open change request, each draft of theirs not out for review ("still a draft" or "sent back"), and their active clients with no plan in use and none being written or signed. English and Spanish.

## Rating effect

Staff › Today: Ease 6 → 8 for a BCBA.
