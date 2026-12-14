# 009 — Every new staff member was made a Consultant, and nobody was invited

**Status:** fixed
**Severity:** major
**Found by:** P01 · Sierra Foothill Behavior Partners · act 8
**Surface:** Staff app › Settings › Users and roles › Add staff (also Staff › Add staff)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 8 — the Add staff dialog at 1440 and 360 px shows every role clear and "Email them an invitation to set a password now" ticked. Delphine removed the extra Consultant role from Teddy, Kwame and Siobhan with Change roles and sent the five invitations; all five "Set your password" emails from Sierra Foothill Behavior Partners are in Mailpit. Second confirmation (P02 act 4): Bea added Marisela (Billing) and Lwazi (Consultant) with the box ticked; both rows read "Invited" and both "Set your password" emails from Golden Hour are in Mailpit.
**Blocked on:** —

## What happened

Delphine added Teddy (Operations), Kwame (BCBA) and Siobhan (Billing), ticking each person's role. The list then showed "Operations, Consultant", "BCBA, Consultant" and "Billing, Consultant". The Roles group opens with Consultant already ticked, so ticking another role adds to it. Separately, after Add staff nobody was invited: each row read "Not invited" with an Invite button, and the dialog had said only "Credentials are added on their page after this."

## What should have happened

No role is assumed: each one opens records and screens, so each is a choice. The invitation goes with the new person unless the Owner says not yet.

## Why it matters

A billing specialist became a consultant: in the field app, in consultant pickers, and with a consultant's access, without anyone choosing it. And five people waited for an email that was never sent.

## Where it lives

`apps/staff/app/staff/dialogs.tsx` (`checked={… : ["consultant"]}`) and `apps/staff/app/staff/actions.ts` (`createStaff`).

## The fix

No role is ticked when the dialog opens; the API already refuses no role ("Choose at least one role"). A new "Sign-in" box, "Email them an invitation to set a password now", ticked by default; `createStaff` sends the invitation after the person is made, and their page still offers Invite if it fails. Words in English and Spanish.

## Rating effect

Staff › Settings › Users and roles: Ease 5 → 8.
