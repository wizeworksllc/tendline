# P01 — Delphine Arriaga · Sierra Foothill Behavior Partners

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** done
**Run:** 2026-12-12, branch `persona-p01`, PR #106
**Role and door:** a new agency's Owner, from tendline.app through the console to a live agency (the spine, deeply)

## Account

| Field | Value |
| --- | --- |
| Email | `p01.delphine@sierra-foothill.test` |
| Password | `persona-run-password-2026` |
| Agency slug | `sierra-foothill` |
| Staff app | `app.sierra-foothill.localhost:3180` |
| Website | `sierra-foothill.localhost:3182` |
| Operator who set it up | Avery Lane (seeded platform admin, `avery@ops.tendline.test`) |

## The person

Delphine Arriaga, 54, she/her. A BCBA-D who spent 19 years at a large Fresno agency, left in 2025 and started her own with two consultants she trusted. Sierra Foothill has 11 people today and expects 18 by summer.

**Technical level.** Uses Outlook, Excel and the Regional Center's eBilling portal every week. Has never set up software for a company; her last agency had an IT person.

**What she is nervous about.** That she sets something up wrong in the first week and the first Regional Center invoice goes out short, because she is carrying payroll on a line of credit until it is paid.

**What made her look today.** A Service Coordinator at Central Valley Regional Center mentioned that another vendor "proves every visit with a card now".

## The business

**Sierra Foothill Behavior Partners** — behavior and crisis consulting for Regional Center clients in Fresno and Madera counties, from an office in Clovis.

- 11 people: Delphine (Owner and BCBA), 1 operations manager, 2 BCBAs, 6 consultants, 1 part-time billing clerk.
- 41 active clients across two Regional Centers: Central Valley Regional Center (36) and Kern Regional Center (5).
- **Inconvenient for the software:** the crisis rate and the consulting rate both change on **January 1, 2027**, so every rate must be entered twice with dates; and Kern bills a quarter-hour unit while Central Valley bills an hour.

## Why she is here today

1. "I want to see the visit was real before I bill it."
2. "I need the invoice for each Regional Center to look like what eBilling asks me to type."
3. "My website is a Wix page my nephew made. I want families to be able to send a referral."

## Onboarding answers

| Question | Answer |
| --- | --- |
| Walkthrough: name | `Delphine Arriaga` |
| Walkthrough: work email | `p01.delphine@sierra-foothill.test` |
| Walkthrough: agency | `Sierra Foothill Behavior Partners` |
| Walkthrough: phone | `+1 (559) 555-0147` |
| Walkthrough: message | `We are 11 people in Clovis serving CVRC and Kern RC clients. We need visit proof and month-end worksheets before our March billing cycle. Mornings work best.` |
| Agency name (console) | `Sierra Foothill Behavior Partners` |
| Address (slug) | `sierra-foothill` (record which the console offered) |
| Legal name | `Sierra Foothill Behavior Partners, LLC` |
| Main phone | `(559) 555-0147` |
| Mailing address | `1840 Shaw Ave, Suite 210, Clovis, CA 93611` |
| Crisis line | `(559) 555-0199` |
| Referral email | `intake@sierra-foothill.test` |
| Time zone | Pacific |
| Default language | English |
| Primary colour | `#2F6B4F` (a deep pine green) |
| Accent colour | `#D98E04` |

## The data

### Regional Centers and services

| Center | Vendor number | Service | Code | Kind | Unit | Rate to Dec 31, 2026 | Rate from Jan 1, 2027 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Central Valley Regional Center | `PV1847` | Behavior Management Consultant | `048` | consulting | hour | $92.37 | $96.11 |
| Central Valley Regional Center | `PV1847` | Crisis Intervention Services | `094` | crisis | hour | $118.40 | $121.95 |
| Kern Regional Center | `HK0392` | Behavior Management Consultant | `048` | consulting | 15 min | $23.09 | $24.03 |

### Holidays (2027)

New Year's Day Jan 1 · Martin Luther King Jr. Day Jan 18 · Presidents' Day Feb 15 · César Chávez Day Mar 31 · Memorial Day May 31.

### Mileage

$0.725 a mile from Jan 1, 2027 (the IRS rate she uses); $0.70 until then. First trip starts from home, less the usual commute.

### People to invite

| Name | Email | Roles | Notes |
| --- | --- | --- | --- |
| Teodora "Teddy" Nguyen | `p03.teddy@sierra-foothill.test` | Operations manager | P03 |
| Dr. Kwame Asante-Lindqvist | `p04.kwame@sierra-foothill.test` | BCBA supervisor | P04 |
| Rosalía Méndez | `p05.rosalia@sierra-foothill.test` | Consultant | P05, reads Spanish first |
| Jamal Whitaker-Bey | `p07.jamal@sierra-foothill.test` | Consultant, Crisis line | P07 |
| Siobhan O'Callaghan-Herrera | `siobhan@sierra-foothill.test` | Billing | a name long enough to wrap |

---

## What must exist at the end

**This list is the definition of done** (RULE #8).

| Item | What it must have |
| --- | --- |
| The agency in the console | Live, its address, its first Owner, the walkthrough marked answered |
| Delphine's sign-in | Password set from the invitation, two-step on, lands on Today |
| Settings: General and Branding | Every value above, in the pine green, no T&K or Harbor words anywhere |
| Regional Centers | Both centers, three services, each rate dated before and after Jan 1, 2027 |
| Holidays, Mileage, Verification | The 2027 holidays, both mileage rates, the agency's thresholds read and saved once |
| Note and plan templates | One note template per service kind she offers; a crisis plan template whose H.E.L.P. steps print on the card |
| Staff | The five people above invited with their roles, the invitations in Mailpit |
| The website | `sierra-foothill.localhost:3182` shows her name, colours, services, crisis line and a referral form; privacy and terms name her agency |

**Working end to end:** a stranger on her website sends a referral and it appears in her referral queue with the clock running.

**The look.** A small, calm clinical practice in pine green, nothing like T&K's blue or Harbor's.

---

## The run

### Act 1 — Find Tendline and ask for a walkthrough

She reads the Tendline home page, How it works and Security on her phone at night, then books a walkthrough.

**Done when:** the contact form says it was sent, and the request is in the console's Walkthroughs list with her message as typed.

**Outcome:** done. The form said it was sent; a double-click made one request; it is in Walkthroughs with her message as typed. Avery marked it answered in act 2.

### Act 2 — The operator makes her agency (Avery Lane, supporting)

Avery signs in to the console, answers her walkthrough, makes the agency with her answers, sets the first Owner to Delphine and goes live.

**Done when:** the agency is live in Tenants, and Delphine's invitation email is in Mailpit, naming her agency and not the client of anyone.

**Outcome:** done. Avery answered the walkthrough; New tenant offered the short name `sierra-foothill-behavior` (#001); Avery typed `sierra-foothill`. The four addresses were added and verified with the agency (#003). Invited Delphine as Owner and went live: "Live since Dec 12, 2026". The invitation came from "Sierra Foothill Behavior Partners", subject "Set your password", naming no client.

### Act 3 — Delphine signs in for the first time

From the email: set a password, set up two-step on her phone, land on Today.

**Done when:** Today shows her agency's name and nothing from another agency; signing out and in again asks for the two-step code.

**Outcome:** done. Set a password and two-step; landed on Today with "Finish setting up Sierra Foothill Behavior Partners: 0 of 3 done" (#004; four steps now). Signing out and in again asked "Enter your code". A wrong link shows a real not-found page (#005).

### Act 4 — Make it look like Sierra Foothill

General (legal name, phone, address, referral email, crisis line, time zone, language) and Branding (colours, short name, support contact).

**Done when:** a reload keeps every value; the staff app and the website wear the pine green.

**Outcome:** done. General and Branding kept every value after a reload. Primary #2f6b4f, accent #d98e04, contrast 6.3:1. The staff app and the website wear the pine green; /privacy and /terms name "Sierra Foothill Behavior Partners, LLC". Gaps on Branding are in rating.md (colour picker words, Privacy/Terms URL fields).

### Act 5 — Regional Centers, services and rates

Add both centers, their vendor numbers and the three services with both rates.

**Done when:** each service shows the rate in effect today and the Jan 1 rate as upcoming.

**Outcome:** done. CVRC (a double-click on Add made one center), 048 $92.37/hr and 094 $118.40/hr from Jul 1, 2026, with $96.11 and $121.95 "from Jan 1, 2027". Kern by keyboard only. Finding the rates took a second look (#006).

### Act 6 — The rest of the rules

Holidays for 2027, mileage rates, visit verification thresholds, one note template per kind, a crisis plan template.

**Done when:** each page shows what she set after a reload.

**Outcome:** done. Five 2027 holidays (Mar 31 shows Wednesday); mileage $0.70 from Jan 1, 2026 and $0.725 from Jan 1, 2027; visit verification read and saved; note templates for Behavior consulting and Crisis behavior management (v2 after clearing the stray "Narrative" hint); plan template "Crisis Prevention and Intervention Plan" with 4 sections, "The first 4 steps print on the H.E.L.P. card". Today's setup list now also asks for note templates (#004).

### Act 7 — She makes a mistake

She types the Kern rate as $230.90 instead of $23.09, notices on the next screen, and fixes it.

**Done when:** the wrong rate is gone or replaced, and nothing anywhere still shows $230.90.

**Outcome:** done after a fix. The $230.90 rate could not be removed (#007, blocker). After the fix: Remove, then $23.09 from Jul 1, 2026 and $24.03 from Jan 1, 2027. Nothing shows $230.90.

### Act 8 — Invite the team

Invite the five people above with their roles.

**Done when:** five invitations are in Mailpit, each to the right person, each naming Sierra Foothill.

**Outcome:** done after a fix. Three people were made Consultants too, and nobody was invited (#009). Delphine removed the extra role with Change roles and sent the five invitations; five "Set your password" emails from Sierra Foothill Behavior Partners are in Mailpit, one to each address.

### Act 9 — The website and its first referral

Open her website on a phone, read it as a family would, and send one referral as a coordinator would (the coordinator's own run is P03; here only that the form reaches her queue).

**Done when:** the referral is in Referrals with its clock, and the coordinator got a confirmation with a reference and no client name.

**Outcome:** done. On a 360 px phone, Marisol Etchegaray (CVRC) sent a referral for Joaquín D'Souza-Pérez with a double-click: one referral, R-AB31-990C. Her email has the reference, the reply time and no name; the intake email names nobody and links to Referrals. Delphine's Referrals shows it with "71 h left"; Today had said "Nothing needs you" (#011); the midnight deadline read as Tuesday (#010).

---

## What only this persona proves

The spine, deeply: a new agency goes from a walkthrough request to a live, branded, configured agency, verified in the data.

---

## Standing checks

**Wrong moves.** (1) The $230.90 Kern rate (act 7). (2) Press Submit twice on the walkthrough form. (3) In the console, try to go live before the first Owner is set.

**Reload and deep link.** Reload Settings: Regional Centers with Kern open; open the copied address of a Regional Center in a new window while signed out — it should ask her to sign in and come back.

**Dates.** The Jan 1, 2027 rate change: today (Dec 2026) must still use the old rate. César Chávez Day (Mar 31) on a Wednesday.

**Money and units at the edges.** $23.09 a quarter hour against $92.37 an hour: 4 × 23.09 = $92.36, not $92.37. Record what each center's line shows for one hour.

**The other side.** The coordinator's confirmation email (reference, reply-by time, no client name).

**Without a mouse.** Act 5 for Kern, by keyboard: add the center, add the service, add both rates.

**Somebody else's data.** Search Clients for "Alvarado" (a T&K family) and open `app.sierra-foothill.localhost:3180/clients/<a T&K client id>` — both must find nothing.

---

## Verification

| | Result |
| --- | --- |
| Acts completed | 9 of 9 |
| Issues filed | 11: #001 to #011 |
| Issues fixed and confirmed | all 11, each confirmed from the screen that found it |
| Issues blocked, and on what | none |
| Screens scored | 27 (rating.md, P01) |
| **Not checked** | Wrong move 3 (go live before an Owner is set): carried to P10. Money edge (one hour at CVRC $92.37 against Kern 4 × $23.09 = $92.36): needs a visit, carried to P05/P08. The intake and coordinator emails with the new midnight wording: carried to P02. |

### The numbers

| Record | Result |
| --- | --- |
| Walkthrough to live agency (minutes of clicking) | about 4 |
| Invitation email to Today | about 2 minutes (password, authenticator, recovery codes) |
| Referral sent to in the queue | under 4 s; the clock showed "71 h left" (24 working hours from Saturday 12:47 AM ends Monday at midnight) |
| Rows written (tenants, settings, centers, services, rates) | 1 tenant, 4 domains, 2 centers, 3 services, 6 rates, 5 holidays, 2 mileage rates, 2 note templates, 1 plan template, 6 staff, 1 referral |

---

## Run log

- 2026-12-12 — Started on the persona stack. Acts 1 to 7 found #001 to #007; each fixed and re-proved.
- 2026-12-12 — Re-running setup for migration 0096 seeded junk into Sierra Foothill (#008). Fixed the seed, added `stack.mjs reset`, rebuilt the database and walked acts 1 to 7 again on a clean agency.
- 2026-12-12 — Acts 6 to 9; found and fixed #009 to #011, and added note templates to the setup list (#004). Standing checks: reload and signed-out deep link to Kern (signs in and comes back); isolation (search Alvarado, T&K client link: nothing); keyboard act 5; dark preference changes nothing in all six apps. Status done.
