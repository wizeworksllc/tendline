# P03 — Teodora "Teddy" Nguyen · Sierra Foothill Behavior Partners

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** done
**Run:** 2026-12-12, 1:20 AM to 1:45 AM PST (machine in America/Los_Angeles)
**Role and door:** Operations manager, from the invitation email; and the Service Coordinator who sends her a referral through the agency's website

## Account

| Field | Value |
| --- | --- |
| Email | `p03.teddy@sierra-foothill.test` |
| Password | `persona-run-password-2026` |
| Agency | Sierra Foothill Behavior Partners (made in P01) |
| Coordinator (no login) | Gwendolyn O'Shaughnessy-Paredes, `gwen.oshaughnessy@cvrc.test` |

## The person

Teodora "Teddy" Nguyen, 36, she/her. Eight years as an intake coordinator at a Fresno home health agency, then operations at Sierra Foothill from day one. She owns intake, authorizations and the schedule.

**Technical level.** Fast on a keyboard, lives in spreadsheets, knows every Regional Center's quirks. Hates retyping.

**What she is nervous about.** A referral that sits unanswered past the 24 hours because nobody saw it, and the coordinator sending the next one to another vendor.

**What made her look today.** Delphine's invitation, and a referral from Gwen already waiting.

## The business

Sierra Foothill (P01). Teddy handles 6 to 10 new referrals a month; she answers each within one business day; about 1 in 4 is declined or waitlisted.

- **Inconvenient for the software:** a referral arrives at **4:52 PM on a Friday**, so its 24 business hours run into Monday; and one client, Mateo, was referred last year and comes back with the same UCI.

## Why she is here today

1. "Every referral in one list with how long I have left."
2. "Accepting it should make the client, not make me type it again."
3. "When the authorization comes, I want the units on the client, and a warning before they run out."

## The data

### Referral 1 — sent by Gwen on the website

| Field | Value |
| --- | --- |
| Person | `Mateo Ybarra-Quiñónez` |
| Date of birth | `2014-02-28` |
| UCI | `7734190` |
| Regional Center | Central Valley Regional Center |
| Service | Behavior Management Consultant |
| City | Madera |
| Parent or guardian | Graciela Ybarra, `+1 (559) 555-0186`, `p06.graciela@familia-ybarra.test`, Spanish |
| Interpreter | Yes, Spanish |
| Last 90 days | Elopement; aggression toward others |
| Behaviors | `Leaves the house through the back gate when the TV is turned off; has hit his younger sister twice since October when told "no" at dinner. Mom says it is worse on days after school assemblies.` |
| Diagnosis | Autism spectrum disorder, level 2 |
| School | Madera Unified — Lincoln Elementary, 4th grade, SDC |
| File | a one-page PDF referral packet |

### Referral 2 — declined

`Hannah Lindqvist-Oyelaran`, UCI `7781022`, Kern Regional Center, Crisis Intervention Services, Bakersfield — outside the agency's counties. Decline reason: "Outside our service area (Kern County crisis). Referred back to Kern RC intake."

### Authorization for Mateo

| Field | Value |
| --- | --- |
| Number | `CV-2026-118734` |
| Service | Behavior Management Consultant (048) |
| Units | 40 hours |
| From – to | Dec 1, 2026 – May 31, 2027 |
| Change of terms | Jan 15, 2027: 52 hours (RC approved more) |

### Team

BCBA: Dr. Kwame Asante-Lindqvist (P04). Consultant: Rosalía Méndez (P05).

### First visit

Tuesday next week, 3:30 PM – 5:00 PM, at home: `2207 Pecan Ave, Madera, CA 93637`.

---

## What must exist at the end

| Item | What it must have |
| --- | --- |
| Referral 1 | Accepted inside its clock; the client made from it with the PDF attached |
| Referral 2 | Declined with the reason |
| Mateo's record | Demographics, Graciela as guardian with Spanish and portal invite, the authorization (version 2 after the change), BCBA and consultant on the team |
| The card | Issued and printable, no name on it |
| The first visit | Booked for Rosalía at the home address |
| The coordinator's side | Gwen's confirmation email with a reference and no client name |

**Working end to end:** a coordinator's web referral becomes a client with a team, units and a first visit, without anything typed twice.

---

## The run

### Act 1 — Gwen sends the referral (the other side first)

As Gwen, on `sierra-foothill.localhost:3182`, open Make a referral on a phone and send referral 1 with the PDF.

**Done when:** the sent page shows a reference and reply-by time; Gwen's email has the reference and no client name.

**Outcome: done.** At 390 px Gwen filled every field and attached a synthetic one-page packet. Sent page: reference R-BD48-C979, "We reply by the end of Monday, December 14". Her email "Referral received: R-BD48-C979" says "We reply by: the end of Monday, December 14 (PST)" and names nobody; the intake email the same. This is #010's second confirmation in the emails.

### Act 2 — Teddy signs in from her invitation (spine at speed)

**Done when:** Teddy is on Today and sees the referral in "Needs you" with its clock.

**Outcome: done.** Set password from Delphine's invitation, two-step, Today: "2 new referrals to answer · The first is due by the end of Mon, Dec 14", and Referrals on the clock lists Mateo with 70 h left. Spine matched P01.

### Act 3 — Work the referral

Open it, log a call to Gwen ("Spoke with Gwen 10:40 AM: family available after 3 PM weekdays"), accept it.

**Done when:** the client exists with every referral detail and the PDF under Documents.

**Outcome: done, with two fixes.** Log contact: "Answered in 1 min". Accept with a double-click made one client (database: 1 row for UCI 7734190). Name, birth date, UCI, Spanish, CVRC, coordinator and the PDF (Documents, "Referral", staff only) came over. Graciela, named in the referral, did not: #019, fixed, so the parent or guardian is now the first contact; the city did not either: fixed in #019 (test only: no new website referral was accepted after that part of the fix). Re-proved on Joaquín D'Souza-Pérez's referral: Lucía Pérez came over as Parent, Spanish, Calls.

### Act 4 — Decline the other one

Add referral 2 by hand (as if it came by email), then decline it.

**Done when:** it is declined with the reason and leaves the open list.

**Outcome: done, by keyboard only.** 81 Tab presses in all; the focus ring showed on every field. The form refused my first time, 9:05 AM, as "in the future" (it was 1:26 AM): right. With Fri Dec 11 4:10 PM it showed "Respond by Mon, Dec 14, 4:10 PM" (by hand: 24 working hours from Friday 4:10 PM is Monday 4:10 PM). Declined with "Outside our service area (Kern County crisis). Referred back to Kern RC intake."; Open 0, Declined 1. Hannah's birth date (Jul 19, 2009) and Kern coordinator (Marcus Delacroix-Whitaker) are not in this file: made up for the form.

### Act 5 — The authorization

Enter `CV-2026-118734`.

**Done when:** the client shows 40 hours authorized, 0 used, 40 left.

**Outcome: done.** "0 of 40 h · In effect", and Schedule visit lists it as "40 h left". At 360 the tab row hid the open tab: #020, fixed.

### Act 6 — Team, guardian, card

Add the BCBA and consultant, add Graciela as guardian with Spanish and invite her to the portal, issue the card.

**Done when:** the team shows both, Graciela's invitation is in Mailpit, and the card prints with no name.

**Outcome: done, with two fixes.** Team: Dr. Kwame (BCBA supervisor) and Rosalía (Behavior consultant, since December 2026). The Team page said privacy "takes effect when sign-in is turned on": #021, fixed. Add contact started at English for a Spanish family: #022, fixed. Graciela added as Guardian, Spanish, invited; her invitation in Mailpit is in Spanish and names nobody. Card SIER-A4YM issued; print media shows only the card, with no name.

### Act 7 — Book the first visit

**Done when:** the visit is on Rosalía's week and on the client.

**Outcome: done, with a fix.** Tue Dec 15, 3:30–5:00 PM, at home, with Rosalía. On the Visits week of Dec 15 under Rosalía, and "Next visit: Tue 3:30 PM" on the client Overview (the client's Visits tab shows it only once it starts). It was booked at home with no home address on file and nothing said so: #023, fixed; Teddy added 2207 Pecan Ave, Madera, CA 93637 and the warning went.

### Act 8 — She typed the wrong UCI

She notices she entered the UCI as `7734910`; fix it to `7734190`.

**Done when:** only the right UCI shows anywhere, and the audit log names the change.

**Outcome: done, with two fixes.** The referral carried the right UCI, so Teddy's mistake was made in the profile: saved 7734910, then 7734190. Only 7734190 shows; search for 7734910 finds nothing. The audit row named no field: #025, fixed, now "Client M.Y. · UCI". The Sign-ins tab said 0: no sign-in was ever logged: #024, fixed.

### Act 9 — The RC approves more

Change terms to 52 hours from Jan 15, 2027.

**Done when:** version 2 shows 52 hours; version 1 shows "Replaced by version 2".

**Outcome: done, on the second try.** First try, 52 h from Jan 15, 2027: refused, "1 visit not yet billed falls outside the new dates. Move or cancel it first." (a version replaces the whole authorization). Second try, same dates Dec 1 – May 31, 2027 and 52 h: "Version 2 · 0 of 52 h · In effect", version 1 "Replaced by version 2".

---

## What only this persona proves

A web referral becomes a working client record — accepted, authorized, staffed, carded and booked — and the coordinator's side holds up.

---

## Standing checks

**Wrong moves.** (1) Accept referral 1 twice (double-click Accept). (2) Wrong UCI (act 8). (3) Send the website form a second time with the same UCI and see what the queue does.

**Reload and deep link.** Reload Referrals with referral 1 open; open the copied client address signed out.

**Dates.** The Friday 4:52 PM clock into Monday; the authorization's May 31 end; Jan 15 change.

**Money and units at the edges.** Units left after a 1 h 30 min visit against 40 h and against 52 h.

**The other side.** Gwen's email; Graciela's invitation (P06 signs in with it).

**Without a mouse.** Act 4 by keyboard.

**Somebody else's data.** Search Clients and Referrals for "Alvarado" (T&K); try UCI search for a Harbor client's UCI.

---

## Verification

| | Result |
| --- | --- |
| Acts completed | 9 of 9 |
| Issues filed | #019 to #025 (7) |
| Issues fixed and confirmed | all 7, each re-proved on the screen that found it |
| Issues blocked, and on what | none |
| Screens scored | 11 staff screens in rating.md (Clients, Client profile, Authorizations, Card, Contacts, Documents, Team, Client Visits, Visit detail, Visits week, Audit log) |
| **Not checked** | Units after a 1 h 30 min visit (no visit can be approved before Tuesday; to P05); the referral city coming over on a website referral accepted after the fix (test only); the Friday **4:52 PM** clock (checked at 4:10 PM instead); dark mode (staff app checked once in P01) |

### The numbers

| Record | Result |
| --- | --- |
| Referral clock shown vs by hand | Mateo: received Sat 1:23 AM, "the end of Monday, December 14" (weekend skipped, 24 working hours from Monday 0:00 is Monday 24:00): agrees. Hannah: Fri 4:10 PM → Mon 4:10 PM: agrees. First response to Gwen: 1 min |
| Fields typed twice | Before the fixes: Graciela's name, role, phone and language; the city. After: Graciela's email only (the website form does not ask for it) |
| Units left after the change of terms | 52 of 52 h, 0 used; version 1 kept at 0 of 40 h |

---

## Run log

- 2026-12-12 1:20 AM PST — started. Gwen's referral at 390 px; emails read in Mailpit.
- 1:23 AM — Teddy invited earlier by Delphine (P01); set password, two-step, Today.
- 1:24 AM — accepted Mateo; filed and fixed #019; re-proved on Joaquín.
- 1:27 AM — act 4 by keyboard; act 5; #020 fixed (shared tab helper, four tab rows).
- 1:30 AM — act 6; #021 and #022 fixed.
- 1:32 AM — act 7; #023 fixed.
- 1:35 AM — act 8; #024 and #025 fixed; act 9 on the second try.
- 1:42 AM — standing checks: Gwen sent Mateo again (same UCI): the referral says "has the same UCI. Accepting adds this service to their record"; accepted: still one client, one contact. Reload keeps the open referral; a signed-out deep link goes to sign-in with the page kept as next. Searches for "Alvarado" and Harbor's UCI 9510475 in Clients, Referrals and the jump box find nothing; "Ybarra" finds Mateo.
