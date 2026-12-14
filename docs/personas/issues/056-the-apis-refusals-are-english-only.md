# The office's own error messages are English only

**Status:** open
**Severity:** major
**Found by:** P09 · Puentes Conductuales del Valle · act 4
**Surface:** Every staff and consultant screen that shows an error the API wrote (about 495 sentences)
**Filed:** 2026-12-12
**Fixed:** —
**Confirmed by:** —
**Blocked on:** scope

## What the person saw

A Spanish-first agency's staff see the screens in Spanish until the API refuses something: then the reason is English ("Check out of the visit before you sign the note", "Enter the Owner's email address"). Ernesto's first fear was "staff seeing English they cannot read".

## Where it lives

`apps/api/src`: about 495 `throw new Invalid("…")` and `fail(c, …, "…")` sentences, written in English. The apps show `error.message` as it comes.

## What it would take

1. A catalogue of refusals in `packages/i18n` (the AI pack's are the first: `ai-pack.ts`), each with its English and Spanish words.
2. Each `Invalid` names its catalogue key; `app.onError` says it in `readerLang()` (issue 055).
3. A lint rule that refuses a bare English string in `Invalid(...)`.

Two consequence lists the API writes are English only too: `apps/api/src/documents.ts` and `apps/api/src/client-people.ts` (the sign-note one is fixed, issue 060).

It touches every route file, so it is its own change, not part of this run.
