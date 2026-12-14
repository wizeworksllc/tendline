# The AI pack answered Spanish-reading staff in English

**Status:** fixed
**Severity:** major
**Found by:** P09 · Puentes Conductuales del Valle · act 4 (wrong move 3)
**Surface:** Consultant app › Session note › Dictate; Staff app › Referrals › Fill from PDF; Staff app › Visit › Check the note with AI
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** API test "REF-08 reads a referral PDF…": a photo sent with the device's Spanish choice is refused "Elija un PDF"; with no choice, in the demo agency, "Choose a PDF". Screen proof of the note check in Spanish: P09 act 4, below.
**Blocked on:** —

## What the person saw

Not seen by Yesenia, because the test speech driver always hears words. Found while trying "dictate with nothing said": the refusal is "No words were heard. Try again, closer to the phone." and the consultant app shows it as the API wrote it. The note check's findings had the same gap.

## Where it lives

- The staff and consultant apps never send the reader's language to the API (`x-tendline-lang`); only the portal does. So `langOf()` in `apps/api/src/ai.ts` was always English for staff, and the note check (CLIENT-08) wrote its findings in English.
- The AI pack's refusals were English strings in `apps/api/src/ai.ts` and `apps/api/src/session-notes.ts`.

## The fix

`readerLang()` in `apps/api/src/ai.ts` works out the language the way the apps do: the header, else the device's `tl_lang` cookie (forwarded with every call), else the person's saved choice, else the agency's default. The note check and every AI pack refusal use it; the words are in `packages/i18n/src/ai-pack.ts`.

The test model (`MODEL_DRIVER=test`) writes its note-check finding in English whatever the language; a real model is told the language in its instructions. The same gap for the rest of the API's refusals is issue 056.
