# 031 — Applying a migration mid-run gave every person the dev password

**Status:** fixed
**Severity:** major
**Found by:** P04 · Sierra Foothill Behavior Partners · act 4 (the run's own tools)
**Surface:** docs/personas/stack.mjs
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** Kwame, signed out by mistake, used "Forgot your password?" on the sign-in screen, got the email, set `persona-run-password-2026` again and signed in with two-step. `node docs/personas/stack.mjs migrate` runs the migrations only.
**Blocked on:** —

## What happened

The rulebook said to apply a new migration with `stack.mjs setup`. Setup ends with `dev-logins`, which gives every active staff member in every agency the dev password: the people the runs had made included. Open sessions kept working, so nothing showed until someone signed in again.

## Where it lives

docs/personas/stack.mjs and the rule in docs/personas/CLAUDE.md.

## The fix

`node docs/personas/stack.mjs migrate` runs only the migrations; the rulebook names it and says never to run `setup` mid-run. Each person whose password changed resets it from the sign-in screen when they next sign in.

## Rating effect

None (tooling).
