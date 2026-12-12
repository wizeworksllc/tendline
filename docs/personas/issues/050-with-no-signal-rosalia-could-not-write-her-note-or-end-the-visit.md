# With no signal, Rosalía could not write her note or end the visit

**Status:** fixed
**Severity:** major
**Found by:** P05 · Sierra Foothill Behavior Partners · act 4
**Surface:** Consultant app › Visit in progress › Write note, End visit
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P05 act 4 on the production build (port 3191) at 360 px with the network off — "Escribir nota" stayed on the visit and opened the note under the behaviors with the cursor in it; the sentence she typed showed "Guardado" and reached the office when the signal came back (session note v1, checked read-only). "Terminar visita" asked "¿Terminar la visita con Mateo Y. sin señal?" and "Seguir con la visita" closed it with nothing changed.
**Blocked on:** —

## What the person saw

In a dead zone, on her phone, Rosalía tapped "Escribir nota". The app showed the outbox, "Todo está enviado. Nada espera…", and not her note. "Terminar visita" did the same. She could count behaviors with no signal, but she could not write the note or end the visit until the signal came back (VISIT-06 says both work offline).

Seen on the production build of the consultant app (port 3191), with the phone's network off.

## Where it lives

`apps/field/app/visits/[id]/page.tsx`. Both buttons were links to their own pages (`/note`, `/check-out`). Those pages hold client details, so the service worker never keeps them (HIPAA: no client data in the cache) and serves the outbox for them offline. The visit page itself was already open, and it already holds the note form: from 1024 px it shows beside the visit, under 1024 px it is hidden.

## The fix

`apps/field/app/visits/[id]/running-actions.tsx`. With a signal nothing changes: both buttons open their own pages. With no signal:

- "Escribir nota" opens the note that is already on the visit page, under the behaviors, and puts the cursor in it. It saves on the phone as it does on a wide screen ("Guardado en este dispositivo").
- "Terminar visita" asks once (what is kept, what is sent later, what is not changed), then puts the check-out in the outbox with the time it was pressed, and opens the outbox.

The note header also lets the save state go under the title on a narrow card.
