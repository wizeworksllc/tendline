# 019 — The parent named in the referral was not on the new client

**Status:** fixed
**Severity:** major
**Found by:** P03 · Sierra Foothill Behavior Partners · act 3
**Surface:** Staff app › Referrals › Accept and create client; Clients › Contacts
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P03 act 3 on the next open referral — Teddy accepted Joaquín D'Souza-Pérez; his Contacts tab shows "Lucía Pérez · Parent · (559) 555-0182 · Spanish · Calls · Speaks for the client".
**Blocked on:** —

## What happened

Gwen's referral for Mateo named his mother: "Graciela Ybarra · Parent · +1 (559) 555-0186", Spanish at home. Teddy pressed Accept and create client. The client record had the name, birth date, UCI, language, Regional Center, coordinator and the PDF. Contacts said "No contacts yet. Add the guardian or parent first". Teddy had to type Graciela again.

The accept dialog promises "nothing is typed twice" in spirit, and Teddy's second reason for buying is "Accepting it should make the client, not make me type it again."

## Where it lives

apps/api/src/referrals.ts, `POST /referrals/:id/accept`, copied every referral field to the client except the parent or guardian.

## The fix

Accepting a referral into a new client also adds its parent or guardian as the first contact: the name, the relationship (parent, conservator, guardian or other), the phone with "Calls" ticked, and the home language. Audited as a contact made from the referral. A referral for someone already on file adds no contact: the record already has its people. Test: `REF-06 accepting creates the client from the referral` in apps/api/test/app.test.ts.

Mateo was accepted before the fix, so Teddy adds Graciela by hand in act 6.

## Rating effect

Staff › Client › Contacts: Ease 6 → 8 for a client made from a referral.
