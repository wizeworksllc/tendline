# Bea was told to start an invoice she cannot make

**Status:** fixed
**Severity:** copy
**Found by:** P02 · Golden Hour Group Home Training Co. · act 7
**Surface:** Staff app › Billing › Private pay
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P02 act 7 — Marisela (Billing) has New invoice and the old words; for an Owner the page reads "Invoices show here once someone in Billing or Operations starts one. You can read them; making them is for those roles."
**Blocked on:** —

## What the person saw

Bea, the Owner, opened Private pay to bill Sequoia Pines. The page said "Start a draft for a customer, add the work done, then issue it", with no button to do it. An Owner has read-only billing (`billing_worksheets: { owner: read }`, docs/01-product/roles-and-permissions.md), so New invoice is hidden from her. The persona script said "Bea bills it"; in this product Golden Hour's billing person, Marisela, bills it.

## Where it lives

`apps/staff/app/billing/private-pay/page.tsx` showed the same empty-state words whether or not the reader could bill.

## The fix

A reader who cannot bill gets `emptyTextRead`, which says who makes invoices.
