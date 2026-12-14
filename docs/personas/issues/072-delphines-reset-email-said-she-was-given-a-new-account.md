# Delphine's password reset email said the agency had just given her an account

**Status:** fixed
**Severity:** major
**Found by:** P10 · Sierra Foothill Behavior Partners · act 5
**Surface:** Email › password reset
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 5 on a 360 px phone — the email is now "Reset your password · Choose a new password · Someone asked to reset your password for Sierra Foothill Behavior Partners. Choose a new one to sign in. If you did not ask, ignore this email: your password stays the same." The link set a new password; the old one was refused; the new one asked for the two-step code, then opened Today.
**Blocked on:** —

## What the person saw

She asked for a reset and got "Set your password · Sierra Foothill Behavior Partners gave you an account. Choose a password to sign in." She is the Owner and has had an account for days. A person who did not ask for a reset could not tell that someone had asked for one.

## Where it lives

`packages/auth/src/index.ts` sends the invitation and the reset as one email, `setPassword` in `packages/mail`, with one set of words.

## The fix

The sender checks whether the person already has a password. If so, the template uses `resetSubject`, `resetHeading` and `resetLede` (`packages/i18n/src/mail.ts`, English and Spanish). An invitation reads as before.
