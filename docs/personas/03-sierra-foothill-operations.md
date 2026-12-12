# P03 — Teodora "Teddy" Nguyen · Sierra Foothill Behavior Partners

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** not started
**Run:** —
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

### Act 2 — Teddy signs in from her invitation (spine at speed)

**Done when:** Teddy is on Today and sees the referral in "Needs you" with its clock.

### Act 3 — Work the referral

Open it, log a call to Gwen ("Spoke with Gwen 10:40 AM: family available after 3 PM weekdays"), accept it.

**Done when:** the client exists with every referral detail and the PDF under Documents.

### Act 4 — Decline the other one

Add referral 2 by hand (as if it came by email), then decline it.

**Done when:** it is declined with the reason and leaves the open list.

### Act 5 — The authorization

Enter `CV-2026-118734`.

**Done when:** the client shows 40 hours authorized, 0 used, 40 left.

### Act 6 — Team, guardian, card

Add the BCBA and consultant, add Graciela as guardian with Spanish and invite her to the portal, issue the card.

**Done when:** the team shows both, Graciela's invitation is in Mailpit, and the card prints with no name.

### Act 7 — Book the first visit

**Done when:** the visit is on Rosalía's week and on the client.

### Act 8 — She typed the wrong UCI

She notices she entered the UCI as `7734910`; fix it to `7734190`.

**Done when:** only the right UCI shows anywhere, and the audit log names the change.

### Act 9 — The RC approves more

Change terms to 52 hours from Jan 15, 2027.

**Done when:** version 2 shows 52 hours; version 1 shows "Replaced by version 2".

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
| Acts completed | |
| Issues filed | |
| Issues fixed and confirmed | |
| Issues blocked, and on what | |
| Screens scored | |
| **Not checked** | |

### The numbers

| Record | Result |
| --- | --- |
| Referral clock shown vs by hand | |
| Fields typed twice | |
| Units left after the change of terms | |

---

## Run log
