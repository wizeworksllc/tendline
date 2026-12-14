# 006 — Delphine could not see how to add the January rate

**Status:** fixed
**Severity:** major
**Found by:** P01 · Sierra Foothill Behavior Partners · act 5
**Surface:** Staff app › Settings › Regional Centers › a center › Vendored services
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 5 — the service names show as underlined links at rest at 1440 and 360 px; the note under the table says "To add a new rate, open the service by its name…"; Delphine opened Behavior Management Consultant and Crisis Intervention Services and added $96.11 and $121.95 from Jan 1, 2027. Both show "from Jan 1, 2027" in the table.
**Blocked on:** —

## What happened

After adding the two CVRC services, Delphine needed their Jan 1, 2027 rates. The table showed each service name in plain bold text. The note under it said "A new rate is added with its start date", and nothing said where. No button, no column. The name was a button styled `link link-hover`: it looked like a link only while a mouse was over it, and never on a phone.

## What should have happened

The way in is visible at rest, and the note says where it is.

## Where it lives

`apps/staff/app/settings/regional-centers/dialogs.tsx`, `RatesDialog` trigger; `rateNote` in `packages/i18n/src/staff/settings.ts`.

## The fix

The trigger is `link` (underlined at rest). The note: "To add a new rate, open the service by its name and give the date the rate starts." English and Spanish. screens.md says the name opens the rates.

## Rating effect

Staff › Settings › Regional Centers: Ease 5 → 8.
