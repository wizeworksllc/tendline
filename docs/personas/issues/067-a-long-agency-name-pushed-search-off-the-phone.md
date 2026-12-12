# A long agency name pushed search off the phone screen

**Status:** fixed
**Severity:** design
**Found by:** P02 · Golden Hour Group Home Training Co. · act 8
**Surface:** Staff app, portal and console › phone top bar
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P02 act 8 at 360 px — Invoice 1001 reads "Golden Hour Group Home Tr…" with search at the right edge; the page is 360 px wide (it was wider, and scrolled sideways).
**Blocked on:** —

## What the person saw

At 360 px, "Golden Hour Group Home Training Co." did not shorten. The top bar was wider than the phone: search was off the right edge and the whole page could slide sideways.

## Where it lives

`packages/ui/src/components/app-sidebar/phone-nav.tsx`. Silica's `navbar-start` and `navbar-end` each take half the bar (`flex: 1`), and the start slot could not shrink below the name's width.

## The fix

The start slot may shrink (`min-w-0`), the name ends in "…" (it already had `truncate`), and the end slot is only as wide as its button (`flex-none`). Shared by every app that uses the phone bar.
