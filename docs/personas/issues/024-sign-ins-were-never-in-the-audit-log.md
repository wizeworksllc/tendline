# 024 — The audit log promised "every sign-in", and had none

**Status:** fixed
**Severity:** major
**Found by:** P03 · Sierra Foothill Behavior Partners · act 8
**Surface:** Staff app › Settings › Audit log › Sign-ins
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P03 act 8 — Teddy signed in again (password, then two-step code) and Audit log › Sign-ins shows "Today 1:39 AM · Teodora "Teddy" Nguyen · Signed in · Staff app"; the count went up by exactly one for one sign-in.
**Blocked on:** —

## What happened

The audit log says: "Every view and change of client data, and every sign-in and export, kept for at least 6 years." Teddy and Delphine had both signed in. The Sign-ins tab said 0. Only the demo seed ever made sign-in rows; no real sign-in wrote one. For a HIPAA product the sign-in record is the first thing an auditor asks for.

## Where it lives

packages/auth/src/index.ts made the session and wrote nothing to app.audit_events.

## The fix

A Better Auth `session.create.after` hook calls `recordSignIn` (packages/db/src/sign-in-audit.ts): one `sign_in` row in the agency the session was made on. Staff are named by their staff record; the consultant app's rows say so; a portal contact's row is a portal row. With two-step on, the password step's session is deleted at once by the two-factor plugin, so only the code step counts. A console session belongs to no agency and writes nothing here. Test: `PLAT-01 keeps staff out until two-step sign-in is on` in apps/api/test/auth.test.ts counts exactly one row per sign-in.

The consultant app and portal sign-ins are re-proved in P05 and P06.

## Rating effect

Staff › Settings › Audit log: Ease 5 → 7.
