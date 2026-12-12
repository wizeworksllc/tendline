# Jamal still saw a Today page after his account was switched off

**Status:** fixed
**Severity:** minor
**Found by:** P10 · Sierra Foothill Behavior Partners · act 4
**Surface:** Staff app › Today, after the session ended
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 4 — after Delphine deactivated him, Jamal's reload of /today went to /sign-in?next=%2Ftoday (his sessions in the database: 0). /sign-in itself still opens.
**Blocked on:** —

## What the person saw

Delphine deactivated Jamal. His session ended at once (0 sessions left), and /clients sent him to sign in. But /today showed an empty "Nothing needs you" page with no sidebar. He could think he was still in.

## Where it lives

`apps/staff/proxy.ts` lets any page through when a session cookie is present, and the API refuses a dead one. Today asks only for what the person's roles allow, so with no person it asked for almost nothing, got no 401, and drew an empty page.

## The fix

`apps/staff/app/layout.tsx`: a page that is not a sign-in page, with nobody signed in, goes to sign-in. One place, every page.
