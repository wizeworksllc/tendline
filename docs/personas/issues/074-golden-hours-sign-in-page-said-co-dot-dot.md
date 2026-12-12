# Golden Hour's sign-in page said "Training Co.."

**Status:** fixed
**Severity:** copy
**Found by:** P10 · Golden Hour Group Home Training Co. · act 3
**Surface:** Staff and consultant apps › Sign in and two-step code
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 3 at 360 px — the sign-in page reads "Staff sign-in for Golden Hour Group Home Training Co." with one dot.
**Blocked on:** —

## What the person saw

"Staff sign-in for Golden Hour Group Home Training Co.." The agency's name ends in a dot, and the sentence added one more.

## Where it lives

`packages/i18n/src/auth.ts`: `signInLede` and `codeLede`, English and Spanish, ended with `${agency}.`.

## The fix

An `ending()` helper adds the dot only when the name does not already end in one. These four were the only sentences in the word files that end with the agency's name.
