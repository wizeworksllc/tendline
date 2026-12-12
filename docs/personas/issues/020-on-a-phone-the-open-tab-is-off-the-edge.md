# 020 — On a phone, the client tab Teddy was on was off the edge of the screen

**Status:** fixed
**Severity:** design
**Found by:** P03 · Sierra Foothill Behavior Partners · act 5
**Surface:** Staff app › Client › tab row at 360 px; also Reports and every status tab row
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P03 act 5 at 360 px — on Mateo's Authorizations the open tab sits in the middle of the row (148 → 112 px from the left, fully in view); on Contacts, the last tab, it shows in full with its underline (it was cut to "C" under the right arrow). Second confirmation: Settings › Holidays (Delphine's P01 path) and Reports › Credentials still center their open tab.
**Blocked on:** —

## What happened

Teddy added Mateo's authorization on a phone. The tab row showed "Overview · Visits · Plans". The tab she was on, Authorizations, was past the right edge, so nothing on screen said where she was. On Contacts, the last tab, only a "C" showed under the right arrow.

## Where it lives

The settings menu had already fixed this with its own code. The client tabs used a different way that stopped short, and Reports and the status tab rows had nothing. The settings fix also ran once, before the row's scroll arrows appeared and took 72 px, which is what pushed the last tab under the arrow.

## The fix

One helper, `useCenteredTab` in apps/staff/components/centered-tab.ts, used by all four tab rows: the client tabs, the settings menu, the reports menu and the status tabs. It centers the open tab and centers it again whenever the row changes width.

## Rating effect

Staff › Client record tabs at 360 px: Design 6 → 8.
