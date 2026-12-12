# 022 — Adding Mateo's mother, the language started at English

**Status:** fixed
**Severity:** minor
**Found by:** P03 · Sierra Foothill Behavior Partners · act 6
**Surface:** Staff app › Client › Contacts › Add contact
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P03 act 6 — Add contact on Mateo (home language Spanish) opened with Language "Spanish"; Teddy added Graciela Ybarra and invited her, and the invitation in Mailpit is in Spanish ("Su portal familiar está listo").
**Blocked on:** —

## What happened

Mateo's record says Spanish at home, and the referral asked for an interpreter. Add contact opened with Language "English". A rushed person adds the mother, leaves the box, and every portal email and code goes to her in English.

## Where it lives

apps/staff/app/clients/[id]/people-dialogs.tsx, `ContactDialog`: a new contact's language fell back to English.

## The fix

A new contact starts in the client's home language. Changing a contact keeps the contact's own language.

## Rating effect

Staff › Client › Contacts: no change to the score; one deduction gone.
