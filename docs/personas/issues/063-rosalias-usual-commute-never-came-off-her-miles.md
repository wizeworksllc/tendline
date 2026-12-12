# Rosalía's usual commute never came off her miles

**Status:** fixed
**Severity:** blocker
**Found by:** P05 · Sierra Foothill Behavior Partners · act 5
**Surface:** Consultant app › Check out › Miles · Staff app › Staff › a person · Settings › Mileage
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P05 act 5 at 360 px — Delphine opened Rosalía's record, Role and team, typed 12 in "Usual commute, miles" and saved: the record reads "Usual commute 12.0 mi". Rosalía typed 26 miles for her first trip from home: the card reads "De su casa a Mateo Y. 26.0 mi · Menos su trayecto habitual − 12.0 mi · Reclamadas 14.0 mi · $9.80", the hand total (26 − 12) × $0.70. Kwame's review pane reads "Typed 26.0 mi, less the 12.0 mi usual commute".
**Blocked on:** —

## What the person saw

Sierra Foothill has "Take off the usual commute" on. Rosalía drives 12 miles to work on a normal day. She typed the 26 miles from home to Madera, and the card paid all 26: $18.20 where the agency owes $9.80. Every consultant's first trip of the day was overpaid the same way.

Settings › Mileage also said "The first and last trips of the day subtract the person's usual commute". The code takes it off the first trip only. That sentence was false.

## Where it lives

- `app.staff.commute_miles` existed, but no screen set it, so it was 0 for everybody. The rule had nothing to take off.
- `commuteOff()` in `packages/domain/src/mileage.ts` takes the commute off only a worked-out road distance. With no geocoder on dev and staging, and no screen to set a person's start point, every trip has no road distance and the miles are typed. Typed miles never had the commute taken off.

## The fix

- `StaffDetail` and `StaffInput` carry `commuteMiles`. The Role and team dialog has "Usual commute, miles", and the record shows it.
- `PUT /visits/:id/mileage`: miles typed for a first trip from home with no road distance are the whole drive, so the person's usual commute comes off them when the agency's rule is on. The card shows what was typed, the commute and what is paid; Change opens with the typed total.
- Settings › Mileage now says what the code does: the day's first trip from home.

Q-10 (how the commute is set) is still open with Ops; this follows what it already says until answered. A screen to set each person's start point is not part of this fix.
