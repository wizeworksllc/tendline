# Yesenia's "sign the note" dialog was in English

**Status:** fixed
**Severity:** major
**Found by:** P09 · Puentes Conductuales del Valle · act 4
**Surface:** Consultant app › Session note › Sign and send
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 act 4 at 360 px on the sent-back visit — the dialog read "La nota se bloquea · Reemplaza la nota que la oficina devolvió… · 4 verificaciones están marcadas · Tarjeta no escaneada: registro manual; … Su supervisor las revisa antes de aprobar · 12.6 mi se pagan · Nada más cambia". Yesenia's phone has no language cookie and no saved choice, so this is the agency's Spanish default reaching the API.
**Second confirmation:** P05 act 8 re-sign — the dialog first read "14.0 mi se pagan · 9.80." with no dollar sign (a slip in this fix) and "…mapa; Millas…": both fixed with the reader's money format and flags as sentences; it now reads "$9.80." and "La dirección no está en el mapa. Millas cambiadas a mano."
**Blocked on:** —

## What the person saw

The title was Spanish ("¿Firmar la nota de José Ángel P.?"), then every line was English: "The note locks", "4 checks are flagged", "Card not scanned: manual check-in; …", "12.6 mi go in for pay", "Nothing else changes". This is the one dialog that says what signing will do.

## Where it lives

- `apps/api/src/session-notes.ts` (`/visits/:id/note/impact`) wrote the lines in English, with the flags from `terms("en")`.
- `readerLang()` (issue 055) read the agency's default language from `platform.tenants`, which the app's database role can't see, so it always fell back to English.

## The fix

- The lines are in `packages/i18n/src/sign-impact.ts`, English and Spanish, with the flags from `terms(lang)`.
- Each tenant request keeps the address it came to (`c.var.host`); `readerLang()` reads the agency's default language through `getPublicBranding()`, as the apps do.
- The two other API-written consequence lists (`documents.ts`, `client-people.ts`) are on issue 056's list.
