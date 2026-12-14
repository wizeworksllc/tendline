# Ernesto's Visits page scrolled sideways on his phone

**Status:** fixed
**Severity:** design
**Found by:** P09 · Puentes Conductuales del Valle · scoring Visits after the run
**Surface:** Staff app › Visits › Día and Lista
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-opened Visits › Día and Lista as Ernesto at 360 px in Spanish — the page is 360 px wide; "Semana Día Lista Mapa" and the download button sit on one row
**Blocked on:** —

## What the person saw

At 360 px in Spanish the row "Semana · Día · Lista · Mapa" and the download button were 381 px wide, so the whole page slid sideways under his thumb. In English the words are short enough that it fit, which is why no English run saw it.

## Where it lives

`apps/staff/app/visits/layout-switch.tsx` gave each view button an equal share (`flex-1`) with full side padding, and the wrapper in `visits-bar.tsx` could not shrink below its content.

## The fix

On phones each button takes the width of its word with less side padding (`flex-auto`, `px-2`), and the wrapper may shrink (`min-w-0`). Week and Map were checked too.
