# 018 — Today warned "Nobody is on call now" to an agency with no crisis line

**Status:** fixed
**Severity:** minor
**Found by:** P02 · Golden Hour Group Home Training Co. · act 1
**Surface:** Staff app › Today › On call now
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P02 act 3 — Bea's Today has no On call now card; Delphine's Today (P01, crisis line (559) 555-0199) still shows it.
**Blocked on:** —

## What happened

Golden Hour has no crisis service and left the crisis line blank, as General allows ("Leave it blank if the agency has no crisis line"). Bea's first Today showed "On call now · Nobody is on call now" with a red mark, as if something were wrong.

## Where it lives

apps/staff/app/today/page.tsx showed the card to anyone who may read the crisis log.

## The fix

The card shows only when the agency has a crisis line. The Crisis line menu item stays; Bea can hide it in Settings › Sidebar.

## Rating effect

Staff › Today: Design 7 → 8 for an agency with no crisis line.
