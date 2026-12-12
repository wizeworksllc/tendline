# Jamal was told to use another address when his account was switched off

**Status:** fixed
**Severity:** major
**Found by:** P10 · Sierra Foothill Behavior Partners · act 4
**Surface:** Staff app › Sign in
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 4 — Jamal signed in with his right password and read "Your account at Sierra Foothill Behavior Partners is switched off. If you still work there, ask your office to turn it back on."
**Blocked on:** —

## What the person saw

"This account can't sign in to Sierra Foothill Behavior Partners. Use the address your agency gave you." He did use it. The words send him looking for a different address that does not exist.

## Where it lives

One 403 from the session hook in `packages/auth/src/index.ts` covered two causes: a person from another agency, and a person this agency switched off.

## The fix

The hook checks, only after the password matched, whether the person is on this agency's staff and inactive (`staffSwitchedOff` in `packages/db/src/tenant.ts`), and answers `ACCOUNT_OFF`. The sign-in form shows `switchedOff` in English or Spanish.
