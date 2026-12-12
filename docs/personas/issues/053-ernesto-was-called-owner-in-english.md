# Ernesto was called "Owner" in English, and "Propietario" or "Dueño" by turns

**Status:** fixed
**Severity:** copy
**Found by:** P09 · Puentes Conductuales del Valle · act 4
**Surface:** Staff app › Settings › Users and roles › Add staff (Supervisor list); sidebar; every sentence that names the Owner role
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 act 4 — the sidebar under Ernesto's name reads "Dueño", as do the role boxes and every sentence that names the role. API test "TEN-07 the first Owner's job title is in the agency's language" gives a Spanish agency's first Owner the title "Dueño".
**Blocked on:** —

## What the person saw

In a Spanish agency, the Supervisor list offered "Ernesto Villaseñor, Owner". His role was "Propietario" in the role boxes and the sidebar, but the sentences around them said "Dé el rol de Dueño", "Pídalo a otro Dueño".

## Where it lives

- `apps/api/src/platform.ts`: the console's Invite the first Owner saved the job title "Owner" in English for every agency.
- `packages/i18n/src/terms.ts`: the role was "Propietario"; `staff/settings.ts`, `staff/visits.ts` and `terms.ts` (contentAudience) said "Dueño".

## The fix

The first Owner's title is the role's name in the agency's language. The role is "Dueño" everywhere in Spanish. Ernesto's own title, saved before the fix, he can change in Staff › Edit.
