# 013 — Golden Hour's website offered Regional Center referrals and a crisis line it does not have

**Status:** fixed
**Severity:** major
**Found by:** P02 · Golden Hour Group Home Training Co. · act 2
**Surface:** Agency website › Home, header, footer, Make a referral, Not found
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P02 act 2 — golden-hour.localhost:3182 at 1440 and 360 px: heading "Behavior support and staff training for homes, programs and schools", no "Make a referral" link anywhere, /referral is "Page not found", the Who are you section shows only the program view without its crisis step, and the contact card reads "Call us". No word "crisis" or "referr" on the page. Second confirmation: Sierra Foothill's website (P01) still has its four referral links, the coordinator view and a working /referral form.
**Blocked on:** —

## What happened

Bea's agency bills group homes directly and has no Regional Center. Her new website said "Behavior and crisis support for people served by Regional Centers", had "Make a referral" in the header, the top of the page, the footer and a "How referrals work" section, and a coordinator view: "Send a referral in five minutes". The referral form asked for a Regional Center from an empty list, so nobody could send it. The program view promised "The crisis line covers every person we serve"; the contact card said "Intake and referrals".

## What should have happened

An agency with no Regional Center takes no coordinator referral, so its website offers none. Its default words fit a training and consulting company, and nothing promises a crisis line it does not have.

## Why it matters

A house manager reading this site would think Golden Hour is a clinic for Regional Center clients. A coordinator would fill a form that cannot be sent. Copy that is false is a major defect (RULE #3).

## Where it lives

apps/site: the referral links in site-header.tsx, home-blocks.tsx (Hero, Audiences, How), site-footer.tsx and not-found.tsx were unconditional; the program view's third step is about the crisis line.

## The fix

`takesReferrals(site)` in apps/site/lib/referral.ts: a website takes referrals when the agency has a Regional Center. Without one: no referral links, How referrals work is off, /referral is not found, Who are you shows only the program view, the heading defaults to "Behavior support and staff training for homes, programs and schools" (and Spanish), and the contact card says "Call us". A step marked `crisis` in the words shows only when the agency has a crisis line. The agency can still write its own words in Settings: Website.

## Rating effect

Agency public website › Home: Ease 3 → 8 for an agency with no center.
