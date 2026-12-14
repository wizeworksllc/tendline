# Deactivating Jamal did not say his crisis shifts would ring nobody

**Status:** fixed
**Severity:** major
**Found by:** P10 · Sierra Foothill Behavior Partners · act 4
**Surface:** Staff app › Staff › person › Change status › Deactivate
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 4 — the dialog for Jamal Whitaker-Bey now reads "Their 3 on-call shifts stay on their name, and nobody covers them until you give them to someone else. During those shifts the crisis line rings nobody." Spanish words added.
**Blocked on:** —

## What the person saw

Delphine opened Deactivate for Jamal. The dialog said only "They can no longer sign in. Their records and notes are kept." Jamal had 3 on-call shifts ahead. The crisis line only rings active staff, so those hours would ring nobody, and nothing told her.

## Where it lives

`StaffDetail` had no count of booked work. `apps/staff/app/staff/dialogs.tsx` said only what happens to clients and reports.

## The fix

`StaffDetail.upcoming` (`packages/contracts`) counts scheduled visits ahead and on-call shifts not yet ended (`apps/api/src/staff.ts`). The dialog says they stay on the person's name, and that the crisis line rings nobody during those shifts.
