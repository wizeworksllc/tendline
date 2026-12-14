# A refused file was explained in English

**Status:** fixed
**Severity:** major
**Found by:** P09 · Puentes Conductuales del Valle · act 3 (wrong move 1)
**Surface:** Staff app › Referrals › Add referral › Fill from the referral's PDF (and every other file box in the staff and consultant apps)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 act 3 by keyboard — Ernesto chose `jose-angel-foto.jpg`; the box said "jose-angel-foto.jpg no se puede agregar aquí. Revise los tipos de archivo arriba." Enter on the same box opened the picker again, and the Kern RC PDF filled 12 fields.
**Blocked on:** —

## What the person saw

Ernesto's agency runs in Spanish. He chose a photo where the referral PDF goes, and the only line in English on the whole screen appeared in red: "jose-angel-foto.jpg — unsupported type". Staff who read Spanish first would not know what was wrong.

## Where it lives

Silica's `FileUpload` writes its own note for a refused file, in English only ("unsupported type", "too large"). The agency website already turned it off and said its own words; the staff and consultant apps did not, in five places: the referral PDF, client documents, library media, website images and the receipt on check-out.

## The fix

`packages/ui/src/components/file-drop/file-drop.tsx`: `FileDrop` is `FileUpload` with Silica's note off and the reason said in the reader's language (`packages/i18n/src/file-drop.ts`). All five boxes use it. `docs/07-standards/components.md` says to use it.

Still English, and not ours to change: the remove button's screen-reader name ("Remove kern-rc-referral….pdf") is written inside Silica with no way to set it. It needs a label prop in Silica.
