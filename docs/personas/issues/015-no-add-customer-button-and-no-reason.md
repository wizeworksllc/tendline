# 015 — Customers said "Add a facility" with no button and no reason

**Status:** fixed
**Severity:** major
**Found by:** P02 · Golden Hour Group Home Training Co. · act 4
**Surface:** Staff app › Billing › Private pay › Customers; Settings › Regional Centers (empty)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P02 act 4 — Bea's Today › Continue opened Regional Centers, whose empty page now offers "Private-pay customers"; Customers now says "People with the Billing or Operations role add customers and invoices. To do it yourself, add the Billing role to your own account." with "Open Users and roles" (1440 and 360 px). What she found there is #016.
**Blocked on:** —

## What happened

Bea's agency bills homes directly. Today's setup step, "a Regional Center with a service, or a private-pay customer", opened Settings: Regional Centers, whose empty page spoke only of centers. In Billing › Private pay › Customers she read "No customers yet. Add a facility or agency that pays for consulting or training itself." There was no button, and nothing said why.

## What should have happened

The page says who adds customers, and how she can. The empty Regional Centers page points an agency without centers to private pay.

## Where it lives

apps/staff/app/billing/private-pay/customers/page.tsx hid the Add button from anyone without billing write (an Owner reads billing only, by design) and kept the same sentence. apps/staff/app/settings/regional-centers/page.tsx had no way on to private pay.

## The fix

For a reader who cannot add, the empty Customers page adds who can and offers "Open Users and roles". The empty Regional Centers page says an agency that bills homes or programs adds them as private-pay customers, with a link. Words in English and Spanish.

## Rating effect

Staff › Customers: Ease 2 → 5 (still blocked for a sole Owner by #016).
