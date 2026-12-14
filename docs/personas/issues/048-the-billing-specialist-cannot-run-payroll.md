# The billing specialist cannot run payroll

**Status:** fixed
**Severity:** major
**Found by:** P08 · T&K Innovators · act 8
**Surface:** Staff app › Billing › Payroll
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 8 as Priya on Dec 12, 6:07 PM: Billing links to Payroll; "Payroll" lists Nov 26 – Dec 9 (7, 125, 169.91, Exported Dec 12) with "New pay period"; the period shows "Download CSV".
**Blocked on:** —

## What the person saw

Priya does month-end for T&K, payroll included. Billing has no "Payroll export" link, and `/billing/payroll` says "No access · Your role can't open this page". Renata (Owner) exported the period instead: Nov 26 – Dec 9, 7 people, 125 visits, 2 facility sessions, 169.91 hours. The CSV matched the screen line for line.

## Where it lives

`ROLE_ACCESS.payroll_export` in `@tendline/contracts` grants Owner and Operations only, and screens.md says the same. That was a choice, not a slip, so it is Brandon's to change.

## Options

1. **Billing reads and exports payroll** (`payroll_export: read, write` for billing). Matches how a small agency's month-end works: one person does worksheets, invoices and payroll. Pay rates are not in Tendline, so Billing sees hours and miles, not wages.
2. **Billing reads payroll, Owner or Operations exports.** Priya checks the period; somebody else locks it.
3. **Keep it.** T&K gives Priya the Operations role as well, which also opens referrals, staff and settings.

Recommended: **1**. Q-09 (T&K's payroll format) is still open, so T&K Billing should confirm who runs payroll at the same time.

## Decision and fix

Brandon chose option 1 on 2026-12-12 (D-58): the Billing role reads and exports payroll. `ROLE_ACCESS.payroll_export` grants Billing read and write, so the Billing page shows "Payroll export" and `/billing/payroll` opens. The roles doc and the API doc match. Q-09 (T&K's payroll format) is still open. Tests: PAY-01 (Billing opens payroll) and PLAT-01 access.
