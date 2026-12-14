# 010 — "We reply by Tuesday at 12:00 AM" reads as Tuesday; it means the end of Monday

**Status:** fixed
**Severity:** copy
**Found by:** P01 · Sierra Foothill Behavior Partners · act 9
**Surface:** Agency website › Referral sent; the coordinator's "Referral received" email; the intake "New referral" email; Staff app › Referrals › referral panel and Today
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P01 act 9 — the Referral sent page for R-AB31-990C now reads "We reply by the end of Monday, December 14"; Delphine's referral panel reads "Respond by the end of Mon, Dec 14". Second confirmation (P03 act 1): Gwen's "Referral received: R-BD48-C979" reads "We reply by: the end of Monday, December 14 (PST)", and the intake email "Reply due by: the end of Monday, December 14 (PST)"; neither names Mateo.
**Blocked on:** —

## What happened

Marisol sent a referral at 12:47 AM on Saturday. The 24-hour clock skips the weekend and ends at midnight between Monday and Tuesday. Every place showed that moment as "Tuesday, December 15 at 12:00 AM". A coordinator reads that as "some time Tuesday" and waits a day longer than the promise.

## What should have happened

A deadline at exactly midnight is shown as the end of the day before: "the end of Monday, December 14".

## Where it lives

The rule `respondBy` (packages/domain) is right: midnight is the start of the next day. Three formatters showed it raw: `dueText` in apps/site/lib/format.ts, `when` in packages/i18n/src/mail.ts (used by both referral emails and the support-access email), and `dueText` in apps/staff/lib/referrals.ts.

## The fix

All three show a midnight as "the end of <day before>" (Spanish "final del …"), with new words in packages/i18n. Spanish preheaders reworded so both forms read well.

## Rating effect

Agency website › Referral sent: Ease 7 → 8.
