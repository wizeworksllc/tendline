# The payment note ended in two dots

**Status:** fixed
**Severity:** copy
**Found by:** P08 · T&K Innovators · act 5
**Surface:** Staff app › Billing › Worksheet (paid)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 5 — the CVRC worksheet read "… (42 × $28.75 = $1,207.50). Entered in eBilling on Dec 4 by Marcus Bell." with one dot
**Blocked on:** —

## What the person saw

Priya's note ended in a full stop, and the worksheet added another: "…$1,207.50).."

## Where it lives

`apps/staff/app/billing/[centerId]/page.tsx` always added ". " after the note.

## The fix

The dot is added only when the note does not already end in one.
