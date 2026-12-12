# Ernesto could not change his own job title from "Owner"

**Status:** fixed
**Severity:** major
**Found by:** P09 · Puentes Conductuales del Valle · act 7
**Surface:** Staff app › Staff › a person › Role and team
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 at 1440 and 360 px — Ernesto opened his own record, Role and team, typed "Dueño y director clínico" and saved: the record reads "Dueño y director clínico." with his roles unchanged. API test "NAV-05 NAV-08 …" saves an Owner's own title with the same roles, and still refuses adding a role to oneself.
**Blocked on:** —

## What the person saw

His job title was the English "Owner" the console saved before issue 053 was fixed. He opened Role and team, changed only the title, and pressed Guardar. It refused, in English: "You can't change your own roles. Ask another Owner or Operations manager". He had not touched his roles, and he is the only Owner: nobody could ever fix it for him.

## Where it lives

`apps/api/src/staff.ts` (`PATCH /staff/:id`) refused any request from a person about themself that carried `roles`. The Role and team dialog always sends the roles with the title.

## The fix

The rule refuses only roles that differ from the ones the person has. Granting oneself a role is still refused.
