# 011 — Today said "Nothing needs you" while a new referral waited

**Status:** fixed
**Severity:** major
**Found by:** P01 · Sierra Foothill Behavior Partners · act 9
**Surface:** Staff app › Today › Needs you
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 9 — Delphine's Today at 1440 and 360 px now reads "1 new referral to answer · The first is due by the end of Mon, Dec 14" with Answer, which opens Referrals; Joaquín D'Souza-Pérez is first in the list.
**Blocked on:** —

## What happened

The agency's first referral arrived on Saturday at 12:47 AM. Delphine opened Today: "Nothing needs you now. Late check-ins, referrals on the clock … show here." Lower on the same page, "Referrals on the clock" listed Joaquín with 71 h left.

## What should have happened

A new referral needs someone from the moment it arrives. Needs you says so, with when it is due.

## Why it matters

Needs you is the one list an Owner or Operations manager reads first. A referral that arrives on a Friday afternoon would not show there until Monday, and the sentence under "Nothing needs you" is false while it waits.

## Where it lives

apps/staff/app/today/page.tsx: the referral tasks counted only referrals past due or with under 24 wall-clock hours left.

## The fix

A third task, "N new referrals to answer", for referrals on the clock with more than a day left, naming the first one's due time. It shows only when the "within a day" warning does not. Words in English and Spanish.

## Rating effect

Staff › Today: Ease 6 → 8.
