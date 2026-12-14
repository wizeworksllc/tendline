# 028 — The H.E.L.P. card preview marked Sierra Foothill "SI" instead of "SF"

**Status:** fixed
**Severity:** design
**Found by:** P04 · Sierra Foothill Behavior Partners · act 2
**Surface:** Staff app › Plans › Plan › H.E.L.P. card
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P04 act 2 — the card preview beside Mateo's plan shows "SF", the same letters as the sidebar tile.
**Blocked on:** —

## What happened

The sidebar shows the agency as "SF". The card preview on the plan showed "SI", the first two letters of "Sierra".

## Where it lives

apps/staff/app/plans/plan-record.tsx made its own letters from the name. The shared `initials()` in @tendline/ui already does it right (first letter of each word, or the short name).

## The fix

The card preview uses `initials(branding.shortName, branding.displayName)`.

## Rating effect

Staff › Plans › Plan: one design deduction gone.
