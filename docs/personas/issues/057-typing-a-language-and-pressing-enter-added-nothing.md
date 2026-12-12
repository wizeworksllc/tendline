# Typing "Esp" and pressing Enter added nothing to Yesenia's languages

**Status:** open
**Severity:** minor
**Found by:** P09 · Puentes Conductuales del Valle · act 5
**Surface:** Staff app › Staff › Contact and languages (and every type-to-pick list of several values)
**Filed:** 2026-12-12
**Fixed:** — (the English "No results." part: 2026-12-12)
**Confirmed by:** re-ran P09 act 5 — typing "Zapoteco" in Idiomas now says "Nada coincide. Revise cómo lo escribió."; Ernesto opened the list, picked Español, clicked the dialog's title to close the list and saved: the record reads "Inglés, Español".
**Blocked on:** scope (a Silica change)

## What the person saw

Ernesto typed "Esp" in Idiomas. The list showed one line, "Español". He pressed Enter. Nothing was added, and nothing said why. He had to open the list again and click Español with the mouse. Typing a language the list does not have said "No results." in English.

After a pick, the list stays open over the dialog's Save button, so he had to click somewhere else first.

## Where it lives

- Silica's `MultiSelect` (`@wizeworks/silicaui-react`, `multi-select.js`) builds a Base UI combobox with no `autoHighlight`, so after typing nothing is highlighted and Enter has nothing to pick. No prop reaches the setting.
- `apps/staff/components/form-dialog.tsx` `MultiSelectField` did not pass `emptyMessage`, so Silica's English default showed.

## The fix

- Fixed here: `MultiSelectField` passes `emptyMessage` from the staff app's words (`common.noOptionMatch`, English and Spanish).
- Needs Silica: `MultiSelect` should set `autoHighlight` (first match highlighted while typing), and close the list after a pick made with Enter. That is a change in `G:/code/@wizeworks/silicaui`, then a new version here.
