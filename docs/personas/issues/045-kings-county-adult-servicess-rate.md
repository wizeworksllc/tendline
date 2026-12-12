# "Kings County Adult Services's rate"

**Status:** fixed
**Severity:** copy
**Found by:** P08 · T&K Innovators · act 7
**Surface:** Staff app › Billing › Private pay › Draft › Add line (and nine other sentences built from a name)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P08 act 7 — Add line read "Priced at Kings County Adult Services' rate on the date of the work."; Cedar Grove's draft still read "Cedar Grove Day Program's facilities"
**Blocked on:** —

## What the person saw

"Priced at Kings County Adult Services's rate". Every customer, facility and person whose name ends in s got "s's".

## Where it lives

Ten English sentences in `packages/i18n` built `${name}'s` by hand.

## The fix

One `possessive()` in `packages/i18n/src/possessive.ts` (exported), used by all ten. Test `test/possessive.test.ts`.
