# Payroll would have paid Yesenia's 12.6 miles at $0.00

**Status:** fixed
**Severity:** blocker
**Found by:** P09 · Puentes Conductuales del Valle · act 6
**Surface:** Staff app › Billing › Payroll › Pay period
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 act 6 at 1440 px — the 1–15 Dec period showed "12.6 millas no tienen tarifa por milla", "Sin tarifa" in the Mileage cells, and no Export button. Ernesto followed "Fijar la tarifa por milla", set $0.70 from 1 Dec, and the period showed $8.82 for Yesenia's line and the total (12.6 × $0.70 = $8.82 by hand), with the warning gone.
**Blocked on:** —

## What the person saw

Puentes had never set a mileage rate: nothing in setup asked for one. Yesenia claimed 12.6 miles. The pay period showed them with "Millaje $0.00", which reads like a measured amount. Exported, the payroll file would have paid her nothing for them, and the earnings layout leaves out a $0 mileage row entirely, so nobody would notice.

Setting the rate afterwards would not have helped: the rate is kept on the trip at check-in, so a rate set after the visit never reached it.

## Where it lives

`apps/api/src/payroll.ts`: `round(t.claimed_miles * coalesce(t.rate_mills, 0) / 10.0)` in both the visit and the facility-session query: no rate became $0.

## The fix

- Payroll uses the rate kept at check-in, else the agency's rate in effect on the visit's day (so a rate set later applies to miles not yet exported).
- Miles with no rate at all are counted apart (`unratedMiles` on each line and on the period). The pages show "Sin tarifa" / "No rate", never $0.00, and the period says how many miles have no rate, with a link to Settings › Mileage.
- Export is refused while any miles have no rate, and the Export button is not offered.
