# Bea was told no agency uses her address while her agency was paused

**Status:** fixed
**Severity:** major
**Found by:** P10 · Golden Hour Group Home Training Co. · act 3
**Surface:** Staff app, consultant app and portal › every page while the agency is suspended
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P10 act 3 — with Golden Hour suspended, Bea (staff app, 360 px) and Lwazi (consultant app) read "Golden Hour Group Home Training Co. is paused … Nothing has been deleted. An Owner of Golden Hour Group Home Training Co. can contact Tendline to resume it. In a crisis, call 911." An address no agency owns still reads "No agency uses this address". After the resume, Bea's Today opened again.
**Blocked on:** —

## What the person saw

After Inés suspended Golden Hour and Avery approved it, Bea opened her app and read "No agency uses this address. app.golden-hour.localhost is not linked to an agency. Check the address, or ask your agency for the right one." That is false. The address is hers, and the agency is paused, not gone. She would think her agency was deleted.

## Where it lives

`platform.public_branding` answers only for onboarding and active agencies, so every app drew its "unknown address" page for a suspended one.

## The fix

- `packages/db/migrations/0098_paused_agency.sql`: `platform.paused_agency(host)` gives a suspended agency's name and language, and nothing else.
- `GET /branding` answers 423 `AGENCY_PAUSED` with that name when the agency is suspended (`apps/api/src/app.ts`).
- `packages/ui/src/components/paused-agency/` and `packages/i18n/src/paused-agency.ts`: one paused page, in English and Spanish, shown by the staff, consultant and portal layouts.
