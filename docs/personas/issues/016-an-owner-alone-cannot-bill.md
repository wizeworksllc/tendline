# 016 — An Owner on her own cannot bill anyone

**Status:** fixed
**Severity:** major
**Found by:** P02 · Golden Hour Group Home Training Co. · act 4
**Surface:** Staff app › Billing › Private pay; Settings › Users and roles › Change roles
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P02 act 4 as Bea on Dec 12, 6:08 PM: Customers shows "Add customer", Private pay shows "New invoice"; she started a draft for Hanford Oaks ("Draft for Hanford Oaks Supported Living Services — North Douty Street Residence · Draft, not issued") and deleted it ("Drafts 0").
**Blocked on:** —

## What happened

Bea is the only office person at Golden Hour. An Owner reads billing but cannot change it, so she could not add a customer or an invoice. Following the page's advice, she opened Change roles on herself, ticked Billing and saved: "You can't change your own roles. Ask another Owner or Operations manager". There is nobody else.

To go on, she added her office person with the Billing role (a separate note in the P02 run). A real owner with no second person would be stuck, or would make a second account for herself, which is worse.

## Why it matters

Small agencies are run by their Owner. Golden Hour's only income is private pay.

## Where it lives

`ROLE_ACCESS` in packages/contracts (Owner: billing read only), docs/01-product/roles-and-permissions.md, and apps/api/src/staff.ts:445 ("PLAT-01: nobody grants themselves a role").

## Options (Brandon's decision)

1. **An Owner may add a role to their own account, never remove one**, with the change in the audit log. The Owner can already give Billing to anyone, so this adds no power; it removes a step. Recommended: one rule changes, the role model stays.
2. **The Owner gets billing write** in `ROLE_ACCESS`. Simplest for people; changes what every Owner can do in Billing, payroll stays as it is.
3. **Keep it.** Every agency needs a second person for billing; the pages say so (done in #015).

## Rating effect

Staff › Customers and Users and roles: Ease capped at 5 for a sole Owner until decided.

## Decision and fix

Brandon chose option 2 on 2026-12-12 (D-57): the Owner reads and changes billing. `ROLE_ACCESS.billing_worksheets` gives the Owner write, so Regional Center worksheets and private pay open for her. The roles doc matches. Nobody still grants themselves a role. No role now reads billing without changing it, so the customers page no longer tells anyone to add the Billing role. Tests: BILL-07 (an Owner adds an invoice) and PLAT-01 access.
