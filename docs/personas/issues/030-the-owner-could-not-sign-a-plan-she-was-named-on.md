# 030 — Delphine could only be added as a "Consultant" signer, and then could not sign at all

**Status:** fixed
**Severity:** major
**Found by:** P04 · Sierra Foothill Behavior Partners · act 4
**Surface:** Staff app › Plans › Plan › Who signs; Today
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P04 act 4 — Kwame added Delphine as "Clinical supervisor"; the plan reads "Delphine Arriaga · Clinical supervisor · Signs in the app". Delphine's Today showed "… is waiting for your signature · Sign"; her line had a Record signature button (in the app only), and the plan read "Clinical supervisor · Signed in the app, Dec 12". The portal shows her as "Supervisor clínico".
**Blocked on:** —

## What happened

Kwame needed Delphine, the clinical director, to sign. The signer roles were BCBA, Guardian, Facility, Consultant and Other; the only way to pick her was as "Consultant", which the signed plan would print. Once named, she still could not sign: Owners do not have the right to record signatures, so her line had no button and her Today said nothing.

## Where it lives

- `SIGNER_ROLES` in @tendline/contracts and the two check constraints from migration 0010.
- apps/api/src/access.ts sent every signing route through `signatures: write`.
- apps/staff: the plan page and Today showed signing only to holders of that right.

## The fix

- Migration 0097 adds the `supervisor` signer role ("Clinical supervisor", "Supervisor clínico"), signed by staff in the app.
- `POST /plans/:id/signers/:signerId/sign` needs `plans: read`; without `signatures: write` the API takes only the reader's own line, in the app (403 otherwise).
- The plan page shows the reader's own Record signature button, in-app only; Today lists plans waiting for the reader's signature for anyone who reads plans.

## Rating effect

Staff › Plans › Plan: Ease 6 → 8.
