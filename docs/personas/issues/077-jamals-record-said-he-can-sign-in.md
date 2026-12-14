# Jamal's record said "Can sign in" after he was deactivated

**Status:** fixed
**Severity:** major
**Found by:** P10 · Sierra Foothill Behavior Partners · act 4
**Surface:** Staff app › Staff › person › Role and team › Sign-in
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 4 — Jamal's record reads "Sign-in: Can't sign in: deactivated"; Delphine's still reads "Can sign in · Two-step sign-in on".
**Blocked on:** —

## What the person saw

The header said "Inactive", and the Sign-in row said "Can sign in · Two-step sign-in on". Both cannot be true; the second is false.

## Where it lives

`apps/staff/components/sign-in-state.tsx` read only whether a password and two-step exist, which stay after deactivation.

## The fix

A deactivated person with a password reads "Can't sign in: deactivated" (`switchedOff`, English and Spanish, `packages/i18n/src/staff/shared.ts`).
