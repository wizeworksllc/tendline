# Mark entered did not say it could not be undone

**Status:** fixed
**Severity:** minor
**Found by:** P08 · T&K Innovators · act 6
**Surface:** Staff app › Billing › Worksheet › Mark entered
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 6 — Priya opened KRC instead of ELARC and pressed Mark entered; the dialog read "… This can't be undone: check the Regional Center and the month first." at 1440 and 360 px; Escape closed it and KRC still read "Ready, 2 held"
**Blocked on:** —

## What the person saw

The Mark entered dialog said the visits would lock. It did not say there is no way back. Once pressed on the wrong Regional Center, nothing on any screen undoes it.

## Where it lives

`packages/i18n` `office.billing.enter.text`, English and Spanish. There is no un-enter action in the API by design: the lines are in eBilling once entered.

## The fix

The dialog says it can't be undone and what to check first, in English and Spanish.
