# The tantrum timer was lost when the page reloaded

**Status:** fixed
**Severity:** major
**Found by:** P05 · Sierra Foothill Behavior Partners · act 3
**Surface:** Consultant app › Visit in progress › Conductas
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P05 act 3 — Rosalía started the tantrum timer at 2:44:17 AM; the page reloaded at 3 minutes and read "Parar · 3 min 03 s"; she stopped it at 2:51:19 AM: "Tiempo: 7 min 00 s", still there after another reload
**Blocked on:** —

## What the person saw

Rosalía started "Medir tiempo" on Tantrum over 5 minutes. When she came back to stop it, the button read "Medir tiempo" again and the tantrum had no time. Seven minutes of timing were gone, with no word. The counts she had tapped (2 and 1) were kept.

## Where it lives

`apps/field/app/visits/[id]/behavior-card.tsx`. The running timer lived only in the screen's memory. Here a code change reloaded the page; on a phone, the system closing a background tab does the same, and the "leave this page?" warning never shows.

## The fix

The running timer is kept on the phone (`localStorage`, key per visit, the behavior's place in the list and the start time, not its name) and picked up again when the screen opens. Stopping it clears the key.
