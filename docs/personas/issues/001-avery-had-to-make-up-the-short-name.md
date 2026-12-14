# 001 — Avery had to make up the agency's short name by hand

**Status:** fixed
**Severity:** minor
**Found by:** P01 · Sierra Foothill Behavior Partners · act 2
**Surface:** Console › Tenants › New tenant
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 2 — typed "Sierra Foothill Behavior Partners", the short name filled in as `sierra-foothill-behavior`; changed it to `sierra-foothill`, kept typing the name, and their own short name stayed
**Blocked on:** —

## What happened

Avery typed "Sierra Foothill Behavior Partners" in Agency name. "Short name" stayed empty. They had to invent `sierra-foothill` themselves, with only the hint "Lowercase letters, numbers and dashes" to go on.

## What should have happened

The short name is the agency's name in address form. The dialog should offer it, and let them change it.

## How to reproduce

1. Console › Tenants › New tenant.
2. Type `Sierra Foothill Behavior Partners` in Agency name.
3. Short name stays empty. Every time.

## Why it matters

Small, but it is the first thing an operator does for every agency, and a short name can never change later. A guessed one with a typo lives forever in every address.

## Where it lives

`apps/console/app/tenants/new-tenant.tsx`; the field in `apps/console/components/form-dialog.tsx`.

## The fix

`suggestTenantSlug(name)` in `@tendline/contracts` (next to `isReservedSlug`): accents dropped, anything else a dash, cut at the last whole word within 31, never a reserved name. The dialog fills Short name from the agency's name as it is typed, until the operator edits Short name; `TextField` now takes `value` and `onChange` for this. The hint says it was filled in. Sibling: no other console form asks for a short name.

## Confirmed by

> Re-ran P01 act 2 in the console at 1440 and 360 px. "Sierra Foothill Behavior Partners" offered `sierra-foothill-behavior`. Editing it to `sierra-foothill` and typing " LLC" on the name kept `sierra-foothill`. Cancelled, so no second agency was made.

## Rating effect

Console › New tenant (part of Tenants): Ease 6 → 8.
