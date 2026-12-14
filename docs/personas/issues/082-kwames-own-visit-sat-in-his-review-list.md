# Kwame's own visit sat in his review list, and the refusal named nobody who could approve it

**Status:** fixed
**Severity:** major
**Found by:** P04 · Sierra Foothill Behavior Partners · act 7
**Surface:** Staff app › Approvals (list, badge and review pane)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P04 act 7 — Kwame's Approvals reads "No visit is waiting for your review" and "Nothing waits for you. Your own visit waits for another BCBA or an Owner."; no badge; no Approve button even by the visit's own link. Delphine's Approvals reads "1 visit needs your review" with his 5:35–6:05 visit.
**Blocked on:** —

## What the person saw

After his 5:35–6:05 visit, Kwame's Approvals said "1 visit needs your review" with a badge, and listed his own visit with an Approve visit button. Pressing it said "You cannot approve your own visit. Ask another BCBA". Sierra Foothill has no other BCBA; the Owner approves it (roles-and-permissions: "another BCBA or the Owner"). So the list asked him for something he may not do, and the refusal sent him to a person the agency does not have.

## Where it lives

`apps/api/src/approvals.ts` listed and counted every submitted visit for the reader, and the badge in `apps/api/src/staff.ts` counted the same. The refusal's words named only a BCBA.

## The fix

A reader's own submitted visits leave their review list, its count and their badge; the list says `ownWaiting` of them wait for someone else, and the empty state says so ("Your own visit waits for another BCBA or an Owner.", Spanish too). The top line reads "No visit is waiting for your review." The review pane also shows that sentence in place of Approve and Send back if it is ever given the reader's own visit. The API refusal reads "You cannot approve your own visit. Another BCBA or an Owner approves it." Test: APPR-02 in `apps/api/test/app.test.ts`.
