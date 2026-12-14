# P02 — Beatriz "Bea" Calloway · Golden Hour Group Home Training Co.

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-11

**Status:** done
**Run:** 2026-12-12, 12:55 to 1:22 AM and 4:54 to 4:59 AM PST, persona stack (machine clock Pacific). Lwazi's session ran 1:20 to 3:50 AM between them.
**Role and door:** Owner of an agency with **no Regional Center and no clients** — it trains group home staff and bills the homes directly (the negative space)

## Account

| Field | Value |
| --- | --- |
| Email | `p02.bea@golden-hour.test` |
| Password | `persona-run-password-2026` (the stack `setup` at 2:03 AM reset every staff password to the dev password, so later sign-ins used that) |
| Agency slug | `golden-hour` (the console offered `golden-hour-group-home-training`; Avery typed the shorter one) |
| Staff app | `app.golden-hour.localhost:3180` |
| Website | `golden-hour.localhost:3182` |
| House manager (portal) | not made: a facility contact cannot be invited (#017). `p02.thomas@golden-hour.test` was never used |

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

**Outcome: done, with fixes #012 and #018.** Bea asked for a walkthrough on tendline.localhost:3185 with "No Regional Center, no clients. I bill each home monthly. Can your app do that without me making up a client?" Avery marked it answered and made the tenant. The New tenant dialog said "add its staff app address", which it already had (#012, fixed). Go live before an Owner was refused: "Setup is not finished · It needs a staff app address and an Owner first." After the invite it read "Live since Dec 12, 2026". Bea set her password from "Set your password", turned on two-step and reached Today: "Finish setting up Golden Hour Group Home Training Co.: 0 of 3 done · Next: the agency's legal name, main phone and mailing address". Today also showed a red "Nobody is on call now" to an agency with no crisis line (#018, fixed: the card is gone for her). A setup step for note templates could never be done without a Regional Center; it now shows only when there are center services (a regression from an earlier fix, no issue filed).

### Act 2 — Settings for an agency with no Regional Center

General and Branding. Skip Regional Centers. Read what every page says about a missing center.

**Done when:** every settings page she needs saves, and none refuses because no center exists.

**Outcome: done, with fixes #013 and #014.** General saved the legal name, phone and address; "Crisis line … Leave it blank if the agency has no crisis line", so she left it blank. Branding saved primary `#B4432E`; "Button text on the primary color is 5.6:1". Nothing refused for want of a center. Her website said "Behavior and crisis support for people served by Regional Centers", with "Make a referral" links (#013, fixed: now "Behavior support and staff training for homes, programs and schools", no referral link, /referral is "Page not found", no word "crisis"). At 360 px the long name in the footer made the page wider than the phone (#014, fixed: 360 px wide on /, /privacy and /terms). Sierra Foothill's website still has its four referral links.

### Act 3 — Facilities

Add the three facilities.

**Done when:** each is on the map, and the long name reads in full somewhere.

**Outcome: done, except the map.** All three facilities saved; the 72-character Hanford Oaks name reads in full in the list. Every address shows "Address not found": the dev stack has no geocoder (D-27), so "on the map" was not checked.

### Act 4 — Customers and rates

Add a private-pay customer per facility with its rates and days to pay; add the Feb 1 rate.

**Done when:** each customer shows today's rate and the upcoming one.

**Outcome: done by a second person; #015 fixed; #016 decided and fixed after the run (D-57).** Customers said "Add a facility…" with no button and no reason: an Owner only reads billing (#015, fixed: the page now says "People with the Billing or Operations role add customers and invoices…" with "Open Users and roles", and the Regional Centers page links to Private-pay customers). She ticked Billing on herself: "You can't change your own roles. Ask another Owner or Operations manager" (#016, open, decision). So Bea added Marisela Okafor-Lindgren (Billing) and Lwazi Dlamini-Ortiz (Consultant); both got "Set your password". Marisela added the three customers (Sequoia Pines 15 days, the other two 30) and the rates. Each shows "Training $145.00 / hour · In effect", "Consulting $165.00 / hour · In effect" and "Training $152.50 / hour · Starts Feb 1, 2027".

### Act 5 — Book the sessions

Book the three sessions at the facilities.

**Done when:** each shows on the facility with its time on Pacific time.

**Outcome: done, one by keyboard.** Bea set "Billed for training as" on each facility and booked: Sequoia Pines "Sun, Dec 13 · 6:00–8:30 PM", Training, De-escalation for night staff; Casa "Sun, Dec 13 · 10:00–11:45 AM", Consulting; Hanford Oaks "Mon, Dec 14 · 9:00 AM–12:00 PM" by keyboard: 44 Tabs to Schedule session. The picture showed the focus ring on Start; the script's own check had missed it on the date and time boxes. Times read in Pacific ("Your time").

### Act 6 — Casa cancels

Casa de la Esperanza calls to cancel tomorrow's consulting. Cancel it with the reason "Facility rescheduled: state licensing visit".

**Done when:** it shows cancelled with the reason and will not be billed.

**Outcome: done.** The dialog read "The session stays on the record as cancelled, with your reason. Nothing is billed." The row reads "Cancelled · Facility rescheduled: state licensing visit".

### Act 7 — A session happens and is invoiced

Lwazi checks in at Sequoia Pines on the consultant app and ends the session. Bea bills it.

**Done when:** an invoice for Sequoia Pines holds that session's hours at $145.00, due 15 days from issue.

**Outcome: done by Marisela; #066 fixed.** So a session could happen tonight, Bea changed the Sequoia session to Sat Dec 12, 1:20–3:50 AM (the "one changed" session). Lwazi set a password and opened the consultant app on a phone: "At a facility · 1:20 AM · Sequoia Pines…". Check-in took about 3.0 s: "Session in progress … checked in 1:20 AM · The facility's address isn't on the map yet, so the office reviews the session." At 3:50 AM: "Done · 2 h 30 min, ended 3:50 AM". Bea's Private pay said "Start a draft for a customer" with no button (#066, fixed: an Owner now reads "Invoices show here once someone in Billing or Operations starts one…"). Marisela started a draft "December staff training"; it offered "1 facility session is done and not billed"; the line read "2.5 hours · Training · $145.00 / hour · $362.50". Wrong move 2: she double-clicked Issue invoice. One invoice: "Invoice 1001 · Due Dec 27 · Issued as invoice 1001 and emailed"; "Due Dec 27, 2026 (15 days)". The database has one invoice, 1001, issued, due 2026-12-27; Mailpit has one email "Invoice 1001 from Golden Hour Training & Consulting, Inc." with one attachment.

### Act 8 — The home pays short

Sequoia Pines pays $300.00 of the invoice.

**Done when:** the invoice shows paid in part, with the amount still owed.

**Outcome: done; #067 fixed.** Marisela recorded $300.00 with the note "Check 4471. They paid $300.00 now and will send the rest with January." The invoice reads "Paid in part Dec 12, $62.50 still owed", "Paid Dec 12 −$300.00 · Still owed $62.50". Wrong move 3: the second dialog asks "Total paid, all payments together"; typing 300.00 again left $62.50 owed. At 360 px the long agency name pushed search off the top bar and the page scrolled sideways (#067, fixed: "Golden Hour Group Home Tr…", page 360 px wide).

### Act 9 — The house manager

Bea gives Thomas portal access as house manager at Sequoia Pines and a course for his staff.

**Done when:** Thomas signs in with an emailed code and sees Staff training — or the run records exactly where an agency with no clients cannot give a house manager access.

**Outcome: blocked, #017 (scope).** The facility page has no contacts and no invitation. Users and roles › Portal users says "Invite a family member or facility contact from a client's Contacts tab", and Golden Hour has no clients by design. Training says "No courses yet … Once it is loaded for this agency, it shows here", and Bea cannot add one. Thomas was never invited.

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
| Acts completed | 8 of 9; act 9 blocked on #017 |
| Issues filed | 9: #012, #013, #014, #015, #016, #017, #018, #066, #067 |
| Issues fixed and confirmed | 8: #012, #013, #014, #015, #016 (D-57, after the run), #018, #066, #067 |
| Issues blocked, and on what | #017 a house manager with no client, and an agency's own course: scope |
| Screens scored | 5 under P02: staff Customers, Customer, Settings: Facilities (list and one facility), Training. Other screens Bea opened carry P01's or P08's score |
| **Not checked** | Wrong move 1 (delete Sequoia Pines after it is invoiced); the invoice opened signed out; Net 15 from Dec 31 (only Dec 12 → Dec 27); the facilities on a map (no geocoder in dev); a check-out after 8 PM (the 6:00–8:30 PM session was moved to 1:20–3:50 AM before it ran); the PDF's own pages (the email and its one attachment were found, the PDF was not opened); Thomas in the portal (#017); the consultant app's Today and Session at a facility were not scored, and its dark check was not done in P02 |

Other standing checks, done: reload (the invoice page was opened again and held $62.50 owed); without a mouse (Hanford Oaks booked by keyboard); somebody else's data (search "Alvarado" → "No matches. Try a last name or a UCI."; a T&K facility id and a T&K customer id under Golden Hour → "We couldn't find that page · The link may be old, or the record is not in this agency."); the Feb 1 rate ("Starts Feb 1, 2027").

### The numbers

| Record | Result |
| --- | --- |
| Session hours billed against hours checked in | checked in 1:20 AM, ended 3:50 AM = 2 h 30 min; billed 2.5 hours. Match |
| Invoice total against hand sum | 2.5 × $145.00 = $362.50; screen $362.50. Paid $300.00; owed $62.50 by hand and on screen |
| Due date against Net 15 by hand | Dec 12 + 15 = Dec 27; screen "Due Dec 27, 2026 (15 days)"; database 2026-12-27 |

---

## Run log

- 2026-12-12 12:55 AM PST: started. Act 1: walkthrough booked; Avery made `golden-hour` (#012); Go live refused before an Owner; live.
- 12:57: Bea set her password, two-step, Today "0 of 3 done"; "Nobody is on call now" (#018).
- 12:58: act 2, General and Branding saved, crisis line blank.
- 12:59–1:02: website fixes #013 and #014; #018 fixed.
- 1:02: act 3, three facilities, "Address not found" in dev.
- 1:04–1:08: act 4, #015 fixed, #016 refused own roles (decision); Marisela and Lwazi invited; customers and rates.
- 1:08–1:10: act 5, three sessions, Hanford Oaks by keyboard.
- 1:10: act 6, Casa cancelled with the reason.
- 1:11: act 7, Lwazi in the consultant app; Sequoia moved to 1:20–3:50 AM. 1:20: Lwazi checked in.
- 1:20: act 9 blocked (#017). 1:21: somebody else's data, nothing found.
- 1:22: part 1 PR #107 opened (merged).
- 3:50: Lwazi's session ended, 2 h 30 min.
- 4:54: Bea's Private pay (#066). 4:55–4:56: Marisela, invoice 1001, double-click, one invoice, one email.
- 4:57: act 8, $300.00 paid, $62.50 owed; the second record did not double it.
- 4:58–4:59: #067 fixed at 360 px.
- (5:06–5:10, in P10: Golden Hour suspended and resumed, #068 and #074. Not a P02 act.)
- Dec 12, 6:08 PM: #016 decided (D-57, the Owner changes billing). Re-ran act 4 as Bea: "Add customer" and "New invoice" are hers; she started a draft for Hanford Oaks and deleted it.
