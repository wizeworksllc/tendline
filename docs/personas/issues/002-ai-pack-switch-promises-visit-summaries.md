# 002 — The AI pack switch promises visit summaries that Tendline does not make

**Status:** fixed
**Severity:** major
**Found by:** P01 · Sierra Foothill Behavior Partners · act 2
**Surface:** Console › Tenants › Tenant detail › Features
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 2 — the AI pack row on Sierra Foothill's page now reads "Consultants dictate session notes, reviewers check a note for gaps, and a referral PDF fills the referral form. A paid add-on."
**Blocked on:** —

## What happened

Under Features, the AI pack switch said: "Note drafting help and visit summaries. A paid add-on."

## What should have happened

The AI pack is three things ([product vision](../../01-product/product-vision.md), [screens](../../07-standards/screens.md)): voice-to-note (VISIT-13), a note check for gaps (CLIENT-08) and referral reading (REF-08). Nothing in Tendline writes a visit summary.

## How to reproduce

1. Console › Tenants › any agency.
2. Read the AI pack row under Features.

## Why it matters

An operator turns on a paid add-on from this sentence and tells the agency what it buys. The agency then looks for visit summaries that do not exist. A false sentence about what money buys.

## Where it lives

`packages/i18n/src/console.ts`, `tenantFlag.ai_pack.about`.

## The fix

The sentence now names the three things the pack does. Checked the other four flags: phone integration, payroll, NFC ("Phase 4") and facility portal say what they do. Searched `apps/www/content` and `packages/i18n` for "summar": no other claim.

## Confirmed by

> Re-ran P01 act 2: opened `console.localhost:3184/tenants/sierra-foothill`, Features, AI pack — the new sentence shows.

## Rating effect

Console › Tenant detail: no score change on its own (scored after act 2).
