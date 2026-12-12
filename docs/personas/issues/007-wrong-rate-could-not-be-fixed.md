# 007 — Delphine typed $230.90 for Kern and could not fix it

**Status:** fixed
**Severity:** blocker
**Found by:** P01 · Sierra Foothill Behavior Partners · act 7 (wrong move 1)
**Surface:** Staff app › Settings › Regional Centers › Kern Regional Center › Behavior Management Consultant rates
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 7 — the rates dialog showed Remove beside "Jul 1, 2026 · $230.90 · In effect"; Delphine removed it, added $23.09 from Jul 1, 2026 and $24.03 from Jan 1, 2027. The table shows "$23.09 · 15 min · $24.03 from Jan 1, 2027"; no rate of 23090 cents is left in `tendline_persona`.
**Blocked on:** —

## What happened

Delphine typed the Kern rate as $230.90 a quarter hour instead of $23.09, starting Jul 1, 2026, and saw it in the table. In the rates dialog the rate said "In effect" with no action. She tried the natural fix, the right rate with the same start date, and got "That already exists for this agency". The only way left was a new rate from tomorrow, which would leave Jul 1 to today at $230.90 a quarter hour: every visit in that window would bill ten times over.

## What should have happened

A typing mistake can be fixed until money has moved on it. Invoice lines keep the rate they were billed at, so the only rate that must be kept is one a month was invoiced at.

## Why it matters

Wrong money on the first invoice, which is exactly what this Owner is afraid of.

## Where it lives

`app.protect_rate()` (migration 0003) refused to delete any rate whose start date had passed. The API mapped a same-date insert to the generic "That already exists for this agency".

## The fix

- Migration 0096: `app.rate_invoiced(service, starts)` and a vendor-rate trigger `app.protect_vendor_rate()` that allows a delete until a month entered on or after the start billed the service. Mileage rates keep `app.protect_rate()`.
- API: each `VendorRate` carries `invoiced`; the delete error is `RATE_INVOICED` and says what to do; a second rate on the same start date says "This service already has a rate that starts on that date. Remove that rate first, or choose another date."
- Screen: Remove shows on every rate no month was invoiced at; the dialog says a wrong rate can be removed until then.
- Tests: `app.test.ts` removes a started, uninvoiced rate, refuses the same date twice, and keeps the rate a month was entered at (`RATE_INVOICED`).
- Docs: data-model.md (VendorServiceRate), screens.md (Regional Centers).

Siblings not changed: mileage rates and private-pay customer rates still refuse to remove a started rate. Each is checked when a persona reaches it (P01 act 6 for mileage).

## Rating effect

Staff › Settings › Regional Centers: Ease 3 → 8.
