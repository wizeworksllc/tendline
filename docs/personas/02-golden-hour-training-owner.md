# P02 — Beatriz "Bea" Calloway · Golden Hour Group Home Training Co.

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-11

**Status:** not started
**Run:** —
**Role and door:** Owner of an agency with **no Regional Center and no clients** — it trains group home staff and bills the homes directly (the negative space)

## Account

| Field | Value |
| --- | --- |
| Email | `p02.bea@golden-hour.test` |
| Password | `persona-run-password-2026` |
| Agency slug | — |
| Staff app | — |
| Website | — |
| House manager (portal) | `p02.thomas@golden-hour.test` |

## The person

Beatriz "Bea" Calloway, 47, she/her. Ran a six-bed adult residential home in Visalia for 12 years, then started teaching other homes' staff how to handle behavior safely. Three trainers, 14 group homes as customers.

**Technical level.** Runs her business from QuickBooks and Google Calendar. Comfortable, impatient with screens that ask for things she does not have.

**What she is nervous about.** That the software assumes she bills a Regional Center and forces her to invent a client to send an invoice.

**What made her look today.** A home she trains, a T&K customer, showed her the facility portal with its staff training bars.

## The business

**Golden Hour Group Home Training Co.** — on-site staff training and consulting for adult residential facilities and day programs in Tulare and Kings counties.

- 14 facilities, each billed monthly on **Net 30**, at $145.00 an hour for training and $165.00 an hour for consulting; Sequoia Pines bills on **Net 15**.
- About 22 sessions a month, 1.5 to 3 hours each, no client present.
- **Inconvenient for the software:** **no Regional Center, no clients, no authorizations.** Every invoice is private pay, and her trainers check in at a facility, never at a home.

## Why she is here today

1. "I want my trainers to check in at the home so I can show the home they were there."
2. "One invoice per home per month, from the sessions that happened."
3. "The house manager should see which of her staff finished the course."

## Onboarding answers

| Question | Answer |
| --- | --- |
| Agency | `Golden Hour Group Home Training Co.` (slug: record which) |
| Legal name | `Golden Hour Training & Consulting, Inc.` |
| Main phone | `(559) 555-0231` |
| Mailing address | `402 W Main St, Visalia, CA 93291` |
| Crisis line | none — she has no crisis service (record what the screens ask) |
| Default language | English |
| Primary colour | `#B4432E` (terracotta) |

## The data

### Facilities (the customers)

| Facility | Kind | Address | Phone | Customer days to pay |
| --- | --- | --- | --- | --- |
| Sequoia Pines Adult Residential Facility | Adult residential | 1188 N Akers St, Visalia, CA 93291 | (559) 555-0310 | 15 |
| Casa de la Esperanza Day Program | Day program | 720 E Tulare Ave, Tulare, CA 93274 | (559) 555-0322 | 30 |
| Hanford Oaks Supported Living Services — North Douty Street Residence | Supported living | 315 N Douty St, Hanford, CA 93230 | (559) 555-0344 | 30 |

(The third name is 72 characters, on purpose.)

### Rates

Training $145.00 an hour, consulting $165.00 an hour, from Dec 1, 2026. Training rises to $152.50 from Feb 1, 2027.

### Sessions to book

| Facility | Service | Topic | Day | Time |
| --- | --- | --- | --- | --- |
| Sequoia Pines | Training | De-escalation for night staff | Tomorrow | 6:00 PM – 8:30 PM |
| Casa de la Esperanza | Consulting | Reviewing the lunch-room incident plan | Tomorrow | 10:00 AM – 11:45 AM |
| Hanford Oaks | Training | Safe physical guidance refresher | Next Monday | 9:00 AM – 12:00 PM |

### People

| Name | Email | Roles |
| --- | --- | --- |
| Bea Calloway | `p02.bea@golden-hour.test` | Owner |
| Lwazi Dlamini-Ortiz | `lwazi@golden-hour.test` | Consultant (trainer) |
| Thomas Ferreira-Nakamura | `p02.thomas@golden-hour.test` | House manager at Sequoia Pines (portal) |

---

## What must exist at the end

| Item | What it must have |
| --- | --- |
| The agency | Live, made by the operator, Bea signed in with two-step |
| Facilities | The three above, with addresses found on the map |
| Private-pay customers | One per facility, with rates and days to pay |
| Sessions | Three booked; one changed, one cancelled with a reason |
| An invoice | Issued to Sequoia Pines from a finished session, due 15 days later, emailed as a PDF |
| A payment | Recorded short, with the shortfall noted |
| The house manager | Thomas reaches the portal and sees his staff's training, or the run records exactly why he cannot |
| The website | Her name, colours and services, and no crisis line or referral wording that does not apply to her |

**Working end to end:** a facility receives an invoice it can pay, for a session that happened at its address.

**The look.** Terracotta and practical: a training company, not a clinic.

---

## The run

### Act 1 — Walkthrough and agency (spine at speed)

Book a walkthrough on tendline.app; Avery makes the agency; Bea signs in. Report only what differs from P01.

**Done when:** Bea is on Today, and Today does not tell her to do Regional Center work she does not have.

### Act 2 — Settings for an agency with no Regional Center

General and Branding. Skip Regional Centers. Read what every page says about a missing center.

**Done when:** every settings page she needs saves, and none refuses because no center exists.

### Act 3 — Facilities

Add the three facilities.

**Done when:** each is on the map, and the long name reads in full somewhere.

### Act 4 — Customers and rates

Add a private-pay customer per facility with its rates and days to pay; add the Feb 1 rate.

**Done when:** each customer shows today's rate and the upcoming one.

### Act 5 — Book the sessions

Book the three sessions at the facilities.

**Done when:** each shows on the facility with its time on Pacific time.

### Act 6 — Casa cancels

Casa de la Esperanza calls to cancel tomorrow's consulting. Cancel it with the reason "Facility rescheduled: state licensing visit".

**Done when:** it shows cancelled with the reason and will not be billed.

### Act 7 — A session happens and is invoiced

Lwazi checks in at Sequoia Pines on the consultant app and ends the session. Bea bills it.

**Done when:** an invoice for Sequoia Pines holds that session's hours at $145.00, due 15 days from issue.

### Act 8 — The home pays short

Sequoia Pines pays $300.00 of the invoice.

**Done when:** the invoice shows paid in part, with the amount still owed.

### Act 9 — The house manager

Bea gives Thomas portal access as house manager at Sequoia Pines and a course for his staff.

**Done when:** Thomas signs in with an emailed code and sees Staff training — or the run records exactly where an agency with no clients cannot give a house manager access.

---

## What only this persona proves

That Tendline works for an agency that does not bill a Regional Center and has no clients: facilities, sessions and private pay alone.

---

## Standing checks

**Wrong moves.** (1) Try to delete Sequoia Pines after its session is invoiced. (2) Issue the same invoice twice by pressing Issue twice. (3) Record the $300.00 payment a second time.

**Reload and deep link.** Reload the invoice page; open the invoice's address signed out.

**Dates.** The 6:00–8:30 PM session ends after 8 PM; Net 15 from an invoice issued Dec 31 is Jan 15; the Feb 1 rate.

**Money and units at the edges.** 2.5 h × $145.00 = $362.50; paid $300.00; owed $62.50.

**The other side.** Thomas in the portal; the invoice email as the home receives it.

**Without a mouse.** Book the Hanford Oaks session by keyboard.

**Somebody else's data.** Search customers for "Alvarado" and open a T&K facility id under Golden Hour's Settings: Facilities.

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
| Session hours billed against hours checked in | |
| Invoice total against hand sum | |
| Due date against Net 15 by hand | |

---

## Run log
