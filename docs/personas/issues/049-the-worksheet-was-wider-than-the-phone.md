# The worksheet was wider than the phone

**Status:** fixed
**Severity:** design
**Found by:** P08 · T&K Innovators · act 3
**Surface:** Staff app › Billing › Worksheet (and any page with status tabs inside another row)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 3 at 360 px — the CVRC worksheet's page width measured 360 (was 370); "By service code" scrolls inside the tab row and the page no longer moves sideways
**Blocked on:** —

## What the person saw

On a phone the whole worksheet slid 10 px sideways, and the "By service code" tab was cut off past the edge.

## Where it lives

`apps/staff/components/status-tabs.tsx`. The tab row's box was a flex item with no width limit, so inside the worksheet's own toolbar row it grew to the width of all three tabs.

## The fix

The box is never wider than its parent (`min-w-0 max-w-full`), so the tabs scroll inside it. One change, every page that uses StatusTabs.
