# The note said "it can't change now" when there was no note form at all

**Status:** fixed
**Severity:** major
**Found by:** P09 · Puentes Conductuales del Valle · act 4
**Surface:** Consultant app › Visit › Session note; Staff app › Schedule a visit
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 act 4 — Ernesto's Schedule a visit for José showed under the authorization "Focus Based Services aún no tiene plantilla de nota, así que el consultor no podrá escribir la nota de esta visita…" at 1440 and 360 px. After he added "Nota de sesión FBS", Yesenia's note opened with its three fields. API test "VISIT-01 CLIENT-01 books a visit…" checks `noteForm`.
**Blocked on:** —

## What the person saw

Yesenia checked in to José's first visit and tapped "Escribir nota". The screen said "Esta nota ya no se puede cambiar" (this note can't change now), over a note she had never started. The real reason was under it: Puentes had no note template for FBS yet. Nothing had told Ernesto when he booked the visit.

## Where it lives

- `apps/field/app/visits/[id]/note/note-form.tsx`: one heading for every lock reason.
- `apps/staff/app/visits/dialogs.tsx`: the booking dialog warned about a missing home address but not a missing note form.

## The fix

- A note that can't be written yet ("no kind", "no template", "not started") is headed "Aún no hay nota que escribir" / "No note to write yet". "Can't change now" is kept for a signed or closed note.
- `/visits/options` says for each authorization whether its service has a note template (`noteForm`), and the booking dialog warns under the authorization when it has none.
