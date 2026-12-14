# Settings offer edit buttons to a role that only reads them

**Status:** open
**Severity:** minor
**Found by:** P08 · T&K Innovators · act 2
**Surface:** Staff app › Settings (every page Billing can open)
**Filed:** 2026-12-12
**Fixed:** —
**Confirmed by:** —
**Blocked on:** scope

## What the person saw

Priya (Billing, settings read only) opened Settings › Regional Centers and saw "Add Regional Center" and "Edit details". The API refuses the change (settings write is Owner and Operations), so the button can only fail.

## Where it lives

The settings pages under `apps/staff/app/settings/` draw their add and edit dialogs for every reader. `rights()` now has `settings` (#040), but no settings page reads it.

## What it would take

Each settings page's actions and inline edit controls take `can.settings`, about 18 pages. Larger than the billing surface under test; #040 stopped billing sending her there.
