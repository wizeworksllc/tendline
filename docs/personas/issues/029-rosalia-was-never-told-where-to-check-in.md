# 029 — Rosalía's invitation opened the office app, and nothing told her where to check in to visits

**Status:** fixed
**Severity:** major
**Found by:** P05 · Sierra Foothill Behavior Partners · act 1
**Surface:** Staff app › Today (consultant)
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P05 act 1 on a 360 px phone — after setting her password and two-step, Rosalía's Today showed "Check in to your visits on your phone … field.sierra-foothill.localhost:3181"; she tapped it, signed in there and saw Mateo's 2:30 AM visit.
**Blocked on:** —

## What happened

The invitation email links to the staff app, as every staff invitation does. Rosalía set her password there and landed on the office's Today: "Print schedule", "Schedule visit", "Nothing needs you". The app she checks in with, scans cards in and writes notes in is at another address, and no screen or email named it. She would have phoned the office.

## Where it lives

`GET /me` did not know the agency's consultant app address; the staff app had no way to link to it.

## The fix

`GET /me` returns `visitApp`, the agency's main consultant-app address written with `FIELD_APP_ORIGIN` (the same setting the worker uses for digest links). Today shows a consultant an info alert with that link: "Check in to your visits on your phone". English and Spanish.

## Rating effect

Staff › Today: Ease for a consultant 3 → 7.
