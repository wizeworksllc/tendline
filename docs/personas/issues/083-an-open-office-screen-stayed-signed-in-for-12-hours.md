# An office screen left open stayed signed in for 12 hours

**Status:** fixed
**Severity:** major
**Found by:** Brandon's review of the persona sign-ins · all apps
**Surface:** Staff app, consultant app, family portal and console › every signed-in page
**Filed:** 2026-12-12
**Fixed:** 2026-12-13
**Confirmed by:** P01 (Delphine, office app): at 14 minutes without use, "Are you still there? For privacy, you will be signed out in 40 seconds." "Stay signed in" closed it; a minute later at 15 minutes she was on sign-in with "You were signed out after 15 minutes without use. Sign in again to go on." P04 (Kwame, consultant app at 390 and 360 px): after sign-in, "Choose a lock code"; 123456 was refused; 204913 opened Today; 5 minutes later "The app is locked … Signed in as Dr. Kwame Asante-Lindqvist"; one wrong code read "That code is wrong. 4 tries left."; the right code opened it; after 6 more minutes a reload showed the lock before the page drew; 5 wrong codes put him on sign-in with "You were signed out after 5 wrong lock codes." P06 (Graciela, portal in Spanish): "¿Sigue ahí? … su sesión se cerrará en 41 segundos", then sign-in with the idle note.
**Blocked on:** —

## What happened

Brandon asked whether sign-ins shared between people at one agency could leak client data. They do not: each sign-in cookie belongs to one address only, and the API checks the agency on every request. While checking, the HIPAA page said "Automatic logoff | Web: 15 minutes idle. Mobile: app lock after 5 minutes, re-auth after 12 hours". Nothing did that. A sign-in lasted 12 hours, and each hour of use stretched it. An office computer left on Today stayed signed in with every client in reach.

## What should have happened

What docs/04-security/hipaa-compliance.md promises: a web sign-out after 15 minutes without use, a phone app lock after 5, and a new sign-in after 12 hours.

## How to reproduce

1. Sign in to the office app as Delphine.
2. Leave the page open for 20 minutes.
3. Every time: it was still signed in.

## Why it matters

An unattended screen shows client names, plans and visit notes to whoever walks past. HIPAA lists automatic logoff as a safeguard, and our own page said it was there.

## Where it lives

`packages/auth/src/index.ts` (session lifetime), `apps/api/src/app.ts`, `portal.ts`, `platform.ts` (the session checks), and no idle code in any app.

## The fix

- Every session ends 12 hours after sign-in; use no longer stretches it (`disableSessionRefresh`).
- Migration 0100 adds `auth.session.last_seen_at`. On the staff app's address, the portal and the console, the API ends a session unused for 15 minutes and answers 401 `SIGNED_OUT_IDLE` (`packages/db/src/idle.ts`). The consultant app's address is not timed, because the phone locks.
- `IdleSignOut` (`@tendline/ui/auth`) in the staff app, portal and console: one clock across tabs, a "still here" call while the person works, a warning a minute before, and sign-out 10 seconds before the server would. The sign-in page says why.
- `AppLock` in the consultant app: a 6-digit lock code chosen on the phone (a salted hash, never sent), a lock after 5 minutes that also shows before the page draws, 5 wrong codes sign out.
- Also: the public site's `referral_sent` cookie (it holds the coordinator's email) and its language cookie are marked Secure in production.

Support access in the staff app is timed too (Brandon asked, Dec 12, 2026): migration 0101 adds `platform.support_sessions.last_seen_at`. After 15 minutes without use the operator's browser leaves the agency and the support page says "Your support access to … ended" and to open the agency again from the console. The API refuses an idle support cookie with 401 `SIGNED_OUT_IDLE` on its own. Read-only support may still say it is there.

## Rating effect

None scored: the warning and the lock are new screens, not a change to a scored one.
