# Worksheets billed units past the authorization

**Status:** fixed
**Severity:** blocker
**Found by:** P08 · T&K Innovators · act 3
**Surface:** Staff app › Billing › Worksheet
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 3 — CVRC's December worksheet now holds Lucía Cabrera's crisis visits (authorization 31964385) and Camila Moua's (31995761) as "Over the units on authorization … Ask the Regional Center for more units."; the sheet went from 17 lines, 132.5 units, $5,596.80 to 15 lines, 83.5 units, $4,188.05. API test "BILL-03 counts units approved in earlier months against the authorization" fails without the fix (4 units billed, expected 2) and passes with it.
**Blocked on:** —

## What the person saw

Priya's Today said Lucía Cabrera's crisis authorization was "162 of 96 units". The November worksheet, checked by hand line by line, added up — but it billed all 66 of Lucía's November units, though October had already used 72 of the 96. That is 42 units ($1,207.50 at $28.75) the Regional Center never authorized. December did the same: 24 more units on the sheet.

## Where it lives

`packages/db/src/billing.ts`, `worksheetFor`. Units approved before the month are counted in a sub-query that matched `v.authorization_id = ${authorizations.id}`. The select reads one table, so Drizzle wrote the column as a bare `"id"`, and inside the sub-query `"id"` is the visit's own id. Units before the month were always 0, so every month started the authorization afresh. The domain rule (`buildWorksheet`) was right; it was handed 0.

## The fix

The outer table is written in full (`"app"."authorizations"."id"`). The other sub-queries of this shape in the API were checked: each is in a query with a join, where Drizzle writes the table name, so they were right.

## What it touches beyond the screen

- November's CVRC worksheet in the persona database was entered by the seed with the bug, so it still shows the 66 units. It is stored as entered and not rebuilt.
- **Any worksheet entered anywhere before this fix may hold units past an authorization.** If T&K has entered worksheets outside development, check each client whose authorization ran across more than one month.
