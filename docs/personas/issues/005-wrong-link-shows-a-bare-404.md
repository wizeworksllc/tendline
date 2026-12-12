# 005 — A wrong link shows a bare "404 This page could not be found" with no way back

**Status:** fixed
**Severity:** design
**Found by:** P01 · Sierra Foothill Behavior Partners · act 3 (somebody else's data)
**Surface:** Staff app, consultant app and console › any address with nothing behind it
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 3 — Delphine opened a T&K client's address in her staff app at 1440 and 360 px and read "We couldn't find that page. The link may be old, or the record is not in this agency." with Go to Today; Avery opened `console.localhost:3184/tenants/no-such-agency` and read the console's own version with Go to Tenants. Consultant app: not checked from the screen yet (P05).
**Blocked on:** —

## What happened

The isolation check passed: a T&K client's address showed nothing of T&K. But what it showed was the framework's default page: "404 | This page could not be found." in small type, off-system, no next step.

## What should have happened

The same answer the portal and website already give: a plain sentence, the same for "does not exist" and "not yours" so nothing leaks, and a button home.

## Where it lives

The portal, website and www had `app/not-found.tsx`. Staff, consultant app and console did not.

## The fix

`app/not-found.tsx` in staff, field and console, each an `EmptyState` with a button home. Words in `packages/i18n` (staff `shared.missing`, field frame `missing`, console `missing`), English and Spanish where the app has Spanish.

## Rating effect

Not a scored screen on its own.
