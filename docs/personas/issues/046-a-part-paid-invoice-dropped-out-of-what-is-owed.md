# A part-paid invoice dropped out of what is owed

**Status:** fixed
**Severity:** blocker
**Found by:** P08 · T&K Innovators · act 7
**Surface:** Staff app › Billing › Private pay (list, invoice, customers)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 7 — after Cedar Grove paid $410.00 of invoice 1006 ($488.70), Private pay showed it under Open as "Paid in part Dec 12, $78.70 still owed"; Awaiting payment read $1,354.95 (= $420.00 + $150.00 + $78.70 + $706.25 by hand) and Overdue $570.00; "Record payment" opened "Record the rest of the payment: $410.00 is paid so far and $78.70 is still owed", asking for the total paid. API test "BILL-07 prices lines…" now pays an invoice in part and in full.
**Blocked on:** —

## What the person saw

Priya recorded $410.00 against a $488.70 invoice. The invoice moved to the Paid tab, and "Awaiting payment" did not include the $78.70 still owed. Nothing anywhere counted it. The seeded invoice 1002 (Kings County, $150.00 short since Nov 21) had already vanished the same way. Money owed that no screen totals is money nobody chases.

## Where it lives

`apps/api/src/private-pay.ts`: `balances()` summed only `issued` invoices, and the Open view held only drafts and `issued`. A payment of any amount set `paid` and closed the invoice.

## The fix

Each invoice now carries `owedCents` (all of it while issued, the rest when paid in part). Open holds anything still owed; Paid holds invoices paid in full; balances, overdue and each customer's totals sum what is owed. A part-paid invoice's payment dialog asks for the total paid and starts at the full amount. The words are "Paid in part …, … still owed" (English and Spanish). Regional Center worksheets keep "short": a Regional Center's shortfall is final.
