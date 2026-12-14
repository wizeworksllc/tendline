# 014 — A long agency name made the website wider than a phone

**Status:** fixed
**Severity:** design
**Found by:** P02 · Golden Hour Group Home Training Co. · act 2
**Surface:** Agency website › footer (every page)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P02 act 2 — at 360 px the page is 360 px wide on golden-hour.localhost:3182 /, /privacy and /terms, and on sierra-foothill.localhost:3182 the same three; the footer name wraps to two lines.
**Blocked on:** —

## What happened

At 360 px, Golden Hour's home page was 494 px wide: the footer's large "Golden Hour Group Home Training Co." ran off the right edge, and the whole page scrolled sideways.

## Where it lives

apps/site/components/agency-lockup.tsx. The name has `truncate`, but the lockup sat in a column with `items-start`, so nothing limited its width.

## The fix

The lockup is never wider than its box (`max-w-full`). The header keeps the name on one line with an ellipsis; the footer, which has room, lets it wrap.

## Rating effect

Agency public website › Home: Design 5 → 8 at 360 px.
