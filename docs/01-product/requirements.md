# Functional requirements

Status: **Draft**

Each requirement has an ID used in tickets, tests and release notes. Priority: **M** = must ship March 1; **S** = should ship March 1, can follow within 30 days if a sprint slips; **A** = add-on (separately priced); **P4** = Phase 4; **B** = from T&K's scope brief, built ahead of a scope and price decision (D-68).

Acceptance criteria are written so T&K testers can check them in a sprint review.

---

## REF: Referral intake

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| REF-01 | M | Public online referral form on tkinnovators.com | A Service Coordinator can submit without an account; required fields enforced; file upload for IPP and supporting documents; confirmation page and email |
| REF-02 | M | Referral fields match T&K's current crisis referral form | Field list confirmed against the PDF form in discovery. Built as a working list (D-48) |
| REF-03 | M | Emailed referrals captured | Referrals sent to intake@ can be logged as a referral record with the attachment, in under a minute |
| REF-04 | M | 24-business-hour response clock | Clock starts at receipt, skips weekends and T&K holidays, shows time left, turns amber under 4 hours, red when overdue |
| REF-05 | M | Referral status | New → Contacted → Accepted / Declined / Waitlisted, with timestamp per change. Only a talk with the coordinator stops the clock. Every open referral has a next step with a day; a waitlist and a decline have a reason from a list (D-117) |
| REF-06 | M | Accept creates a client | Accepting a referral creates the client record and links the referral documents, without retyping |
| REF-07 | M | Eligibility notes | Age 10+ for crisis services; under 10 flagged "case-by-case review" |
| REF-08 | A | AI referral reading | Uploaded PDF referral is converted to text and drafted into referral fields for staff to confirm (AI pack) |

## AUTH: Authorizations

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| AUTH-01 | M | Record an authorization | Fields: Regional Center, vendor number, service code, sub-code, authorization number, start and end dates, units authorized, unit type. The units are for each month, or for all the dates together, as the Regional Center is set (D-177). Approved units, at most the units authorized, are what staff may use (D-178). A community partner's service can be authorized too; its units are for each month (D-179) |
| AUTH-02 | M | Validate on entry | Warn when vendor number, service code or dates don't match the client's Regional Center setup. A service is one of the client's own Regional Center or of a community partner (D-179) |
| AUTH-03 | M | Burn-down | Units used (approved visits), scheduled and left, per authorization, updated on approval. For units for each month, this month's (D-177). Left counts from the approved units (D-178) |
| AUTH-04 | M | Alerts | Operations and the client's BCBA are alerted when units left fall under a set threshold or 30 days before end date. For units for each month, the threshold is this month's, so the alert can come once a month (D-177). A community partner's page lists the authorizations on its services (D-179) |
| AUTH-05 | M | Block over-scheduling | Scheduling beyond remaining units or outside dates shows a warning that must be acknowledged. Remaining units count from the approved units (D-178) |
| AUTH-06 | M | Renewal tracking | "Renewal requested" status with date and who requested it. Each renewal request (units, dates, why) is kept on the authorization as draft, sent or answered, and downloaded as a PDF that staff send themselves (D-54) |
| AUTH-07 | M | History | Authorizations are never overwritten; changes create a new version |
| AUTH-08 | M | One list of every authorization | Owner, Operations, Billing and BCBA open Authorizations from the sidebar; a BCBA sees their own individuals. It starts on the open ones, what ends first on top, with filters for ending soon, low units, renewal requested and ended. One opens beside the list with what is left, its visits and, for Owner and Operations, the next step. The sidebar counts those that end within 30 days or have under a fifth left and no renewal request; Billing gets no count (D-171) |

## VISIT: Field visits (consultant app)

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| VISIT-01 | M | Today view | Shows today's visits and facility sessions in one time line, each with its service, place, drive time, when to leave and authorization units left; the stop to act on comes first, with its address and crisis plan, and while it is under way the time so far and what is recorded; a mark on a visit whose address changed since the last visit; the next visit when today has none left; this week's hours against those booked, and miles (D-92) |
| VISIT-02 | M | QR check-in | Scanning the visit code (a QR code in the binder at the client's home, D-113) checks in the visit, recording time and GPS (see [Visit verification](../03-architecture/visit-verification.md)) |
| VISIT-03 | M | QR check-out | Second scan checks out and computes duration |
| VISIT-04 | M | Verification result | Each visit gets Verified, or Flagged with the failed check named (visit code mismatch, outside distance, outside authorized time, no scan) |
| VISIT-05 | M | Manual fallback | When a card is missing, the consultant can check in with a stated reason; the visit is always flagged |
| VISIT-06 | M | Offline | Check-in, check-out, notes and data entry work with no signal and sync later with original timestamps and locations |
| VISIT-07 | M | Clinical note | Structured note per service type (fields confirmed in discovery) about one individual, with or without a visit. It saves as a draft by itself and with Save draft, and can be changed later until it is submitted (D-128) |
| VISIT-08 | M | Behavior data | Quick counters and timers for target behaviors defined in the client's plan |
| VISIT-09 | M | Submit note and visit | The writer submits the note and it locks for good; a correction is an addendum (VISIT-25). A note is never reviewed or approved. The visit's service log is submitted on its own with Submit log and goes to approval (D-128) |
| VISIT-10 | M | Visits without a card | Training sessions and facility consults can be logged without a client card, verified by GPS against the facility address. The office fixes a session whose day passed with no check-in or check-out: it took place, it did not, or it moved (D-111). A facility has open hours; booking a visit or session there when it is closed asks first, and the booking forms show the hours (D-127) |
| VISIT-11 | M | Bilingual | Every consultant screen in English and Spanish |
| VISIT-12 | M | Installable | Installs from the browser to the home screen on iPhone and Android; camera access for scanning |
| VISIT-13 | A | Voice-to-note | Dictation drafts the clinical note in T&K's format, English or Spanish; consultant edits and confirms (AI pack) |
| VISIT-14 | P4 | NFC tap check-in | Signed NFC card tap as an alternative to QR |
| VISIT-15 | M | My clients | A Clients tab lists the consultant's own clients (on the team, or a visit in the last 30 days). One client shows the address, who to call (only people who speak for the client or have a current release), the plan steps with a link to the whole final plan, units left and the visits (VISIT-23). The age, never the birth date, and no authorization numbers |

## EXP: Mileage and expenses

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| EXP-01 | M | Automatic mileage | Distance between consecutive verified visit locations by road, starting from the consultant's set start location |
| EXP-02 | M | Change the miles | The consultant and the office can add, change and delete a visit's miles until they are paid. A reason is needed only when other miles were worked out; a consultant's edits over a threshold flag the visit (D-164). The same holds for a facility session, by the person who drove, and for a visit already on an invoice, because miles are not on it. An agency that does not pay for miles works none out and takes none (D-175) |
| EXP-03 | M | Other expenses | Optional expense lines with category, amount and receipt photo, to add, change and delete on a service log until they are paid (D-164) |
| EXP-04 | M | Reimbursement rate | Rate per mile set by T&K in settings, effective-dated |
| EXP-05 | B | My mileage and expenses | In the consultant app a person sees a month of their own miles, what they pay, and their expenses with receipts, and the totals. The office sees the same month for everyone whose time it approves, with changes still to check (D-103) |

## APPR: Approvals

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| APPR-01 | M | Auto-approval | Submitted visits that pass all checks (verified, within authorization, no flagged edits) are approved automatically, if T&K turns it on. The note is not one of the checks (D-128) |
| APPR-02 | M | Review queue | Flagged visits listed with the reason; approve or send back with a comment |
| APPR-03 | M | Send back | Consultant gets the comment, fixes, resubmits; history kept |
| APPR-04 | M | Bulk view of auto-approved | Supervisors can review and reverse any auto-approval before month-end lock |
| APPR-05 | M | No self-approval | A BCBA cannot approve their own visit |
| APPR-06 | M | Month lock | After billing is prepared, approved visits in that month lock; changes after lock need Owner/Ops and are logged |

## CLIENT: Client record and documents

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| CLIENT-01 | M | Client profile | Name, UCI number, date of birth, Regional Center, Service Coordinator, address(es), contacts, language, facility |
| CLIENT-02 | M | Plans | Crisis Prevention & Intervention Plan, de-escalation guide, FBS plan, assessments, progress reports; each versioned with author and date |
| CLIENT-03 | M | Templates | T&K's plan templates rebuilt as structured forms (from samples in discovery) |
| CLIENT-04 | M | H.E.L.P. card and visit code | The H.E.L.P. card is for police and emergency crews, if they are called: made from the plan, printable, no name and no QR code. The visit code is a separate printed page for the binder at the home (D-113, see Visit verification) |
| CLIENT-05 | M | Team | Assigned BCBA, consultants and facility; changes logged |
| CLIENT-06 | M | Discharge | Closing a client ends authorizations, deactivates their visit code and retains the record per retention rules |
| CLIENT-07 | M | Documents | Upload and view files on the record; share to portal explicitly |
| CLIENT-08 | A | AI note checks | Notes checked for documentation gaps before billing (AI pack) |
| CLIENT-09 | M | Profile | One tab holds all the record knows about the person (D-89): names, birth date, UCI, language, home, community partner and places, Regional Center, services, BCBA, Service Coordinator, and their diagnoses (name, ICD-10 code, date). A diagnosis can be added, edited and removed; it is on a record once; an accepted referral's diagnosis carries over; Billing and the crisis line never see one; every read and change is audited without its text. More fields when T&K lists them |

## BILL: Billing

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| BILL-01 | M | Month-end worksheet per Regional Center | Lines grouped by client and authorization, laid out to match that center's eBilling invoice screen (confirmed per center in discovery) |
| BILL-02 | M | Traceability | Every line links to the approved visits that make it up |
| BILL-03 | M | Held lines | Lines that can't be billed are held with a reason (authorization ended, visit unapproved, units exceeded) |
| BILL-04 | M | Billing checks | Built-in rules flag unusual lines (units above authorization, dates outside authorization, duplicates) |
| BILL-05 | M | Entered status | Billing staff mark each center's invoice entered in eBilling, with date and who |
| BILL-06 | M | Payment reconciliation | Record payment received per center and month; show unpaid |
| BILL-07 | M | Private-pay invoices | Invoices for facility consulting and training, with rates per customer, PDF and email |
| BILL-08 | M | Export | Download worksheet as Excel and PDF |

## PAY: Payroll export

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| PAY-01 | M | Pay period export | Approved hours by staff, pay code and date, plus mileage and expenses, in the format T&K's payroll system imports (confirmed in discovery) |
| PAY-02 | M | Locked periods | An exported pay period locks; later corrections go to the next period |
| PAY-03 | A | Direct payroll integration | Push to the payroll provider's API instead of a file |

## CRISIS: Crisis line log

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| CRISIS-01 | M | On-call roster | Weekly roster with handoffs; "on call now" shown to supervisors |
| CRISIS-02 | M | Call log | On-call consultant logs each call to the client record in under a minute: time, caller, what is happening (one or more of elopement, aggression toward others, self-injury, property destruction, something else, so reports can count calls by kind), situation, actions, outcome. The call screen shows "Danger to life: tell the caller to call 911" beside the plan steps. In the consultant app the call runs until it is ended: leaving the screen keeps it, and "Mark called" keeps the time 911 was called (D-97) |
| CRISIS-03 | M | Plan at hand | On-call consultant can open any crisis client's plan and H.E.L.P. card from the log screen. Beside it: who to ring and where the individual is (D-97) |
| CRISIS-04 | M | Follow-ups | A call can create a follow-up visit or task, assigned and tracked |
| CRISIS-05 | M | Supervisor visibility | BCBA sees calls for their clients the next morning |
| CRISIS-06 | A | Phone integration | Calls route to the on-call consultant and log automatically (phone add-on) |
| CRISIS-07 | M | Crisis call from anywhere | A red Crisis call button is on every page of the office and consultant apps. Its box has the crisis line's number, who is on call, and the individuals a call can be logged about. An open call is one press away, with its time (D-162) |

## DASH: Dashboards

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| DASH-01 | M | Owner | Active clients, hours against target (by month and region), referrals and response time, authorizations ending, billing status by Regional Center, items needing attention |
| DASH-02 | M | Operations | Referral queue with clock, authorizations ending, month-end readiness, staff compliance due |
| DASH-03 | M | BCBA supervisor | Team hours against target, service logs not submitted in time, flagged visits, crisis calls and on-call status |
| DASH-04 | M | Targets | Hour targets set per consultant and region, effective-dated |
| DASH-05 | S | Monthly report | Owner report downloadable as PDF |

## STAFF: Staff and compliance

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| STAFF-01 | M | Staff records | Role, region, supervisor, languages, start date, pay codes |
| STAFF-02 | M | Credentials | Certifications and checks with expiry dates (for example BCBA, Safety-Care, CPR, background check); list confirmed in discovery |
| STAFF-03 | M | Expiry alerts | 60 and 30 days before expiry to the staff member and Operations |
| STAFF-04 | S | Assignment guard | Warn when assigning a client to someone with an expired required credential |

## PORTAL: Family and facility portal

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| PORTAL-01 | M | Invite and sign in | Invite by email or text; passwordless sign-in with a code; multi-factor |
| PORTAL-02 | M | Shared documents | See only documents shared with them, for their client(s) only |
| PORTAL-03 | M | E-signature | Sign plans and consents; signed copy stored on the client record |
| PORTAL-04 | M | Training | Watch assigned training; completion recorded |
| PORTAL-05 | M | Bilingual | English and Spanish |

## LMS: Training courses

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| LMS-01 | M | Course library | Courses made of videos, documents and short quizzes |
| LMS-02 | M | Assign | Assign courses to staff, facilities or families; track completion |
| LMS-03 | M | Certificates | Completion certificate PDF |
| LMS-04 | M | Content | T&K supplies course content; the platform ships with the library ready to load |
| LMS-05 | M | Build courses | Owner and Operations make a course in the office app, empty or as a copy of another: its name, what it is about, and up to 50 lessons they add, order, change and remove. An agency can let its BCBAs build too. A course is a draft nobody else sees until it is published |
| LMS-06 | M | Videos | A lesson can be a video of up to 1 GB, as a phone films it. It is sent in parts, so a dropped connection does not start it again, and one copy is made that plays on every phone and computer. While it uploads, a toast on every page of the app shows how far it is. An upload that stopped (a sign-out, a closed tab) goes on from where it stopped when the person chooses the same video again; what arrived is kept 7 days from the last part, and the person sees it again after sign-in (D-119). A tick says no client is in it, or that they agreed in writing. Captions in English and Spanish from a .vtt or .srt file |
| LMS-07 | M | Written pages, PDFs and questions | A lesson can be a written page (headings, text, lists, pictures, links) or a PDF. Any lesson can have up to 10 questions with 2 to 5 choices and one right answer |
| LMS-08 | M | Preview and publish | The builder says what must be done before publishing and what can wait. A preview shows the course as people see it. Changes to a published course stay a draft until they are published, and the publish step says who gets what. Someone who finished keeps their certificate. A course can be retired and put back |
| LMS-09 | M | Both languages | Every part of a course can be written in English and Spanish. A lesson with no Spanish shows in English with a note, and the builder says so |
| LMS-10 | M | Courses from Tendline | A platform admin builds courses in the console the same way and sends them to every agency, or to some. They show in the agency's Training page, kept up to date by Tendline; the agency can give them to people and cannot change them |
| LMS-11 | M | Who takes a Tendline course | The admin picks the staff roles that get it right away, new staff included, or leaves it to the agency. The console shows how many finished in each agency, never a person's name or answers |

## CONTENT: Announcements and library

In scope, not an add-on (Q-31, answered Dec 11, 2026; D-49). Agencies share news and reference material with the people who use their apps, in place of a SharePoint site. Built so far: everything below except narrowing by service or facility (CONTENT-02; region works), and keeping items offline in the consultant app (CONTENT-08). Mockups: [Screens](../07-standards/screens.md#content-news-and-library).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| CONTENT-01 | S | Two kinds of content | An **announcement** is time-bound and has an end date; a **library article** is evergreen and lives in the Library. Either can be pinned |
| CONTENT-02 | S | Audience by role and scope | Each item goes to one or more audiences: a role (owner, operations, billing, BCBA, consultant, crisis line, family, facility staff, public) narrowed by region, service or facility. People outside the audience never receive it, and the API filters by audience, not the screen |
| CONTENT-03 | S | On Today | Unread announcements show on each person's Today, at most two at a time, newest pinned first; the rest are in News. A changed library article shows "Updated" once. Read state is per person |
| CONTENT-04 | S | Read and confirm | An item can require confirmation. It stays on Today as a required card until the person confirms; the confirmation records the version they read, written to the audit log. Authors see who has and hasn't confirmed, and can send one reminder |
| CONTENT-05 | S | Editor | Block editor: headings, text, lists, images, attached files, links. Drafts, scheduled publish, end date, version history. No raw HTML |
| CONTENT-06 | S | English and Spanish | Each item has both languages. People see their own language; a missing translation is flagged in the editor and the item shows in the other language with a note |
| CONTENT-07 | S | No client data | Content is agency-wide. The editor warns when text looks like a client name or ID; client-specific material belongs in plans and documents. Notifications say only "New announcement from {agency}" |
| CONTENT-08 | S | Who publishes | Owner and operations by default; the agency can grant BCBAs. Required items and the Library are kept offline in the consultant app. Items for "Public" also appear on the agency website's resources page (WEB-01) |

## WEB: Public website

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| WEB-01 | M | Rework per mockup | Home, services, referrals, about, team, testimonials, careers, contact, resources |
| WEB-02 | M | Fix known issues | No placeholder text, working navigation, real Terms & Conditions and Privacy pages |
| WEB-03 | M | Referral form | REF-01 embedded |
| WEB-04 | M | Staff and portal sign-in links | In header or footer |
| WEB-05 | M | Accessible | WCAG 2.1 AA |
| WEB-06 | M | Public QR landing page | Scanning a visit code with a phone camera shows the crisis line and next steps, with no client information |
| WEB-07 | M | Footer that shows the agency is real | Every way to reach the agency (the crisis line first, the intake phone and its hours, the public email, the office), the Regional Centers it is vendored with and its vendor numbers, its BCBA's certificate number, the privacy policy, a nondiscrimination notice with free language help, and an accessibility statement. The agency sets the footer's own details in Settings: Website, in English and Spanish together. A detail not set is left off. The crisis line and the notices cannot be turned off |
| WEB-08 | M | The agency's own images on its website | The agency uploads its logo, a logo for dark backgrounds, its icon, its wordmark and a wordmark for dark backgrounds, a home page photo and a photo beside each service, in Settings: Website. The header and the footer show the best brand image for where they sit, and fall back to the icon with the name, then to initials, so nothing shows empty. The same images show in every app (TEN-03): the sign-in pages, the office, consultant and family apps' menus and top bars, the browser tab and the installed app's icon, the header of the agency's emails (PLAT-10), the top of every PDF it makes (invoice, billing worksheet, plan, renewal request, monthly report, certificate), the printed client card and the printed day's schedule. Paper takes the images for light backgrounds; a PDF takes the PNG copy kept for email, since it holds no SVG or WebP. A PDF's title takes the agency's primary colour when it reads on white paper (4.5:1), near-black when it is too light; a band with no words on it, as the certificate's stripe, takes the colour as it is. A photo is described in English and Spanish, and the uploader confirms it shows no client without written consent. Pictures are resized at upload and their camera data dropped; a drawing with scripts or links is refused ([D-50](../06-decisions/decision-log.md)) |
| WEB-09 | M | The team on the website | The agency picks which active staff members its website shows, in its own order, each with a public title in English and Spanish and a square portrait, in Settings: Website. The uploader confirms the person agreed to show their photo and name. A person with no portrait shows as initials. A person made inactive drops off the website; taking someone off deletes their portrait ([D-50](../06-decisions/decision-log.md)) |
| WEB-10 | M | Home page sections | The agency's home page is built from a fixed set of sections: the top of the page (always first and always on), a strip of up to 4 short facts, "Who are you" with one view each for service coordinators, families and programs (each view has its own address), services, team, how referrals work, where we work, and the newest articles. In Settings: Website the agency turns each section on or off, moves it up or down, and writes its own heading and text in English and Spanish; a blank field shows the default words. A section with nothing to show leaves itself off the page. The crisis line and the footer are not sections and cannot be hidden ([D-52](../06-decisions/decision-log.md)) |
| WEB-11 | M | Careers | The agency keeps its open roles in Settings: Website: a job title, the area and a description in English and Spanish, full time, part time or per diem, a place in the list, and how to apply (an email, a link to its own hiring site, or neither, which falls back to the public email, then the main phone). A role can be closed and kept for next time. Open roles show on /careers, each on its own page, in a careers section on the home page (up to three) and as a footer link. Tendline keeps no applications ([D-53](../06-decisions/decision-log.md)) |
| WEB-12 | S | "Do we come to you?" | The agency lists the ZIP codes it serves in Settings: Website, each a 5-digit ZIP or the first 3 digits for every ZIP that starts with them (400 at most). Where we work then shows a ZIP check: the visitor types a ZIP and sees yes, or no with the intake phone to call. The check runs in the visitor's browser against the published list, so the ZIP typed is never sent or stored. With no list, the section shows the counties as before |
| WEB-13 | M | Services page | The website has a services page with one section per service the agency offers, each at its own address (`/services#crisis`). The header, the phone dock, the footer and the home page cards link to it. Each section shows who the service is for, more about it, who pays (the Regional Center with its service codes, or the home, program or family), how it works in up to 6 steps, and how to start: the referral form for a Regional Center service, the phone and email for a private one. In Settings: Website the agency writes each service's words in English and Spanish together; a blank field shows the default words. It can offer consulting and training privately, so they show though no Regional Center vendors it for them. The referral form lists only the Regional Center services |
| WEB-14 | M | About page | The website has an about page (`/about`): a line under the heading, the agency's story, its mission, what it believes (up to 6 values) and how it is different (up to 6 points), then its team (WEB-09). The agency writes each part in Settings: Website in English and Spanish together. A part left empty is left off the page, and with nothing to show there is no page and no link. The header, the phone dock and the footer link to it; the home page team section links to it too |
| WEB-15 | M | Testimonials | The website has a testimonials page (`/testimonials`) with what families, caregivers, homes, staff and coordinators say about the agency, each with who said it (a name only as the person agreed, else the role alone) and the service it is about. The agency adds each quote in Settings: Website in English and Spanish together, and only after confirming the person agreed in writing: Tendline keeps who confirmed it and when. Never a client's name. A quote can be hidden or deleted. The home page shows up to 3 in its own section with a link to all, the services page shows up to 2 under each service, and the header and footer link to the page. With no quote shown there is no page, no section and no link |
| WEB-16 | M | Contact page | The website has a contact page (`/contact`) with a message form: name, an email or a phone number, what it is about (services, paying privately, working here, something else) and the message, with a hint to leave out health details. Beside it, the referral form for coordinators and the crisis line. The message is kept in the staff app under Messages, for the people who answer referrals (Owner, Ops); the email to the agency's intake inbox (or its public email) says only that a message came in, never who sent it or what it says. Staff open a message beside the list (D-160), answer by email or phone, mark it done or back, and can delete it; one that has waited 3 days shows in the page's alert. What the visitor sent never changes. 10 messages an hour per sender, a hidden field for robots, and the same form sent twice is kept once. The header, the phone dock and the footer link to the page |

## MKT: Tendline's own website

Tendline's site for agencies thinking of using it (`apps/www`): `tendline.app` in production, `dev.tendline.app` and `staging.tendline.app` before it, with `www.` forwarding to each. Each agency's own public site is WEB. Decision: [D-39](../06-decisions/decision-log.md).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| MKT-01 | M | Pages per mockup | Home, How it works, For your agency, Security, Apps, Questions, Contact, Privacy, Accessibility, Photo credits; one primary button, "Book a walkthrough", which opens Contact; phones get the bottom dock. No sign-in page: each agency signs in at its own address (TEN-02) |
| MKT-02 | M | Photographs of the work | Openly licensed (CC0 or public domain) documentary photos, each with alt text and a credit on /photo-credits; never AI-generated, never shown as an agency's clients |
| MKT-03 | M | Search metadata | Unique title and a description of 160 characters or less per page, canonical links to `https://tendline.app`, a share image per page, a sitemap with images, schema.org data (Organization, WebSite, SoftwareApplication, WebPage, BreadcrumbList, ImageObject with licence, HowTo, FAQPage) |
| MKT-04 | M | AI answer engines | `/llms.txt` and `/llms-full.txt` made from the page words; robots.txt names and lets in the search and AI crawlers; every FAQ answer visible on the page, never behind a click |
| MKT-05 | M | Nonprod never indexed | Outside prod, every response, photos included, carries `X-Robots-Tag: noindex`. robots.txt disallows nothing and names no sitemap, so crawlers fetch a page and read that header (a disallowed page can still be listed as a bare address); decided per request from `TENDLINE_ENV`, so one image serves every environment |
| MKT-06 | M | Fast and accessible | WCAG 2.1 AA; fonts and images served from the site (no third-party requests, no cookies, no analytics); images sized per screen |
| MKT-07 | M | Walkthrough requests | /contact asks for name, work email and agency, with phone and a message optional, and no client information. The site passes it server-side to the API, which saves it in `platform.walkthrough_requests` (no tenant), emails `WALKTHROUGH_EMAIL` with reply-to set to the sender and without the message, and shows it in the console under Walkthroughs, where an operator marks it answered once. A filled hidden field is answered as sent and nothing is kept; 5 sends per address per hour. The form sends a key made once per visit, so the same request sent twice (a double click, or a retry after a lost answer) is kept and emailed once |
| MKT-08 | S | What's new | /whats-new lists what changed in each release, newest first, from the same notes as the apps (REL-17): only those marked for the website, never an internal one. The footer links to it, and `llms-full.txt` carries the same words |

## PLAT: Platform-wide

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| PLAT-01 | M | Single sign-on for staff | Each tenant can connect its identity provider over OIDC or SAML (T&K: Microsoft 365); tenants without one use email and password; MFA enforced for all staff |
| PLAT-02 | M | Bilingual UI | English and Spanish across staff app, portal and website; per-user language |
| PLAT-03 | M | Audit log | Every view, create, change, export and share of client data recorded, with every change to money, every sign-in, failed sign-in and sign-out (idle ones too), and every change to two-step sign-in (D-165, D-166) |
| PLAT-04 | M | Notifications | In-app and email; text messages carry no client information |
| PLAT-05 | M | Search | Find clients, staff and visits by name, initials or UCI (scope-limited), and pages, settings and actions by name or other words for them |
| PLAT-06 | M | Data export | Each tenant can export all of its data at any time in open formats |
| PLAT-07 | M | Settings | Per tenant: Regional Centers, vendor numbers, service codes, rates, holidays, targets, mileage rate, note and document templates, verification thresholds. What the consultant app shows: drive times, and whether miles are paid (D-175) |
| PLAT-08 | M | Accessibility | WCAG 2.1 AA for staff app and portal |
| PLAT-09 | M | Performance | Main screens load in under 2 seconds on 4G; scan-to-check-in under 3 seconds online |
| PLAT-10 | M | Cloud portability | No cloud vendor SDK outside the adapters package; full test suite passes on Docker Compose with no cloud services |
| PLAT-11 | M | Observability | OpenTelemetry traces, metrics and errors exported to WizeLens with client data stripped |

## TEN: Tenancy and white-label

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| TEN-01 | M | Tenant isolation | Every tenant-owned table has `tenant_id` and row-level security; automated tests prove no role can read or write across tenants |
| TEN-02 | M | Tenant from domain | Each request is matched to its tenant by custom domain or platform subdomain; unknown domains return 404; sessions don't carry across tenants |
| TEN-03 | M | Branding | Per tenant: name, logos, colors (also the phone browser bar and the PWA theme colour), fonts, PWA name and icons, email sender domain, SMS sender, card templates, legal pages, support contact |
| TEN-04 | M | Terminology | Per-tenant labels for key terms (for example "consultant") in English and Spanish |
| TEN-05 | M | Tenant website | Each tenant's public site, referral form and card page served from its own domain using the website module |
| TEN-06 | M | Platform console | Platform admins create, configure and suspend tenants; set domains, branding, plans and add-on flags; see usage; never see client data. Every change an operator makes is recorded in the console's own audit log, which every operator can read and nobody can change |
| TEN-07 | M | Onboarding without deployment | A new tenant goes live through the console and settings import, with no code change or release. Short names Tendline uses for its own addresses (`www`, `console`, `dev`, `staging` and the others in `RESERVED_TENANT_SLUGS`) are refused |
| TEN-08 | M | Per-tenant flags | Add-ons and Phase 4 features switch on per tenant |
| TEN-09 | M | Placement | A tenant can be moved from the shared database to a dedicated database without code changes |
| TEN-10 | M | Break-glass | Operator access to a tenant requires a reason, expires in 24 hours, is logged, and is shown to that tenant's Owner |
| TEN-11 | S | Tenant usage | Active users, clients and visits per tenant, for plan billing by the operator |

## From T&K's scope brief

T&K's Statement of Work brief (36 sections, describing what they expected of their old app) is their view of the work, not this specification. Brandon chose the items below from it on Dec 17, 2026, to build ahead of a scope and price decision with T&K ([D-68](../06-decisions/decision-log.md)). Priority **B** marks them. Where T&K has not answered a question yet, a working answer in the decision log says what is built until they do. Each module follows the same rules as the rest: tenant-owned tables with row-level security, no client data in notices, emails or URLs, English and Spanish words in `@tendline/i18n`, Silica components.

### SCHED: Recurring visits and availability

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| SCHED-01 | B | Recurring visits | Booking a visit can repeat it weekly on chosen days, every 1 to 4 weeks, until a date or for a number of visits, up to 26 weeks ahead. Each visit made is an ordinary visit that can be changed or cancelled on its own; "this and later visits" changes or cancels the rest of the series |
| SCHED-02 | B | Checks on every repeat | Each repeat runs the same checks as one booking: the authorization's dates and units (AUTH-05), holidays, the person's other bookings and approved time off (PTO-03). Before saving, the office sees which dates would be skipped and why, and saves the rest |
| SCHED-03 | B | Staff availability | Each person who delivers visits has weekly hours they can work, set by the office or by themselves; booking outside them asks first, and a paid day off pays them (PTO-05) |
| SCHED-04 | B | Client availability | A client has times that suit them (days and hours) and times that do not; booking outside them asks first. The Clients profile shows them, and so does every booking form once the client is chosen |
| SCHED-05 | B | My schedule | In the consultant app a person sees their own visits and facility sessions by week, month or list, with the agency's holidays and events and their own days off |
| SCHED-06 | M | Consultant plans their month | In the consultant app a person who delivers visits books their own visits for their own individuals (on their team, with an open authorization): one visit, or a weekly series (SCHED-01) with the same checks and the list of skipped dates first (SCHED-02, AUTH-05). Before a visit starts they move it (day, time, place) or cancel it with a reason, alone or with its later repeats. A consultant books, changes and cancels only their own visits; Owner, Operations and a BCBA (for their own individuals) still book anyone in the office app ([D-126](../06-decisions/decision-log.md)). Every booking, change and cancel writes an audit event naming who made it |

### PTO: Time off

Working answer to brief section 10 ([D-74](../06-decisions/decision-log.md)): requests and approvals, no balances. Paid hours a day: [D-112](../06-decisions/decision-log.md).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| PTO-01 | B | Ask for time off | Staff ask in the staff or consultant app: kind (from the agency's list, each paid or unpaid), first and last day, whole days or hours, and a note. They can take back a request not yet decided |
| PTO-02 | B | Approve or decline | The person's supervisor, Operations or the Owner approves or declines with a reason; nobody decides their own. The asker gets a notice (no other details) |
| PTO-03 | B | Effects | Approved time off shows on the Visits board and the time-off calendar; booking a visit then asks first; visits already booked in it are listed for the office to move |
| PTO-04 | B | Calendar and history | A month calendar of who is off, for the office and supervisors; each person sees their own requests and history |
| PTO-05 | B | Payroll | Approved paid time off goes into the pay period as hours under the kind's earning code (PAY-01). A whole day off pays the hours the person is scheduled to work that day (SCHED-03), kept as they were when it was approved |

### TIME: Paid time outside visits

Working answer to brief sections 9 and 15 ([D-70](../06-decisions/decision-log.md)).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| TIME-01 | B | Log other work | Staff log work that is not a visit or a facility session: day, start and end, kind (from the agency's list: program planning, report writing, admin, training, meeting at first), optionally the client it was for, and a note |
| TIME-02 | B | No overlaps | A time entry may not overlap the person's visits, facility sessions or other entries; the refusal names the clashing item and its times |
| TIME-03 | B | Approval | The person's supervisor (or Operations, or the Owner) approves or sends back; nobody approves their own. Several waiting entries approve at once (D-103) |
| TIME-04 | B | Payroll | Approved entries go into the pay period under the kind's earning code; an exported period locks them (PAY-02) |

### TASK: Tasks

Working answer ([D-77](../06-decisions/decision-log.md)).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| TASK-01 | B | Create and assign | Any staff member makes a task with a title, notes, a due date, one assignee and optionally a client; the assignee gets a notice that names no client. When somebody else sets a new due day, the person who gave the task gets a notice (D-98) |
| TASK-02 | B | Repeat | A task can repeat daily, weekly or monthly; finishing one makes the next. Whoever marked a task done can undo it for 10 minutes (D-98) |
| TASK-03 | B | Track and escalate | Tasks show open, due soon, overdue and done; an overdue task tells the assignee's supervisor once (Owner when none). Crisis call follow-up tasks (CRISIS-04) are tasks here |
| TASK-04 | B | Where they show | "My tasks" for each person (staff app and consultant app), and "All tasks" for Owner and Operations, with filters by person, client and state. Today counts the person's overdue and due today |

### MSG: Staff messages

Working answer ([D-75](../06-decisions/decision-log.md), [D-84](../06-decisions/decision-log.md)).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| MSG-01 | B | Conversations | Staff send messages one to one or to a named group of staff, in the staff and consultant apps. Families and facility contacts are not in it |
| MSG-02 | B | Client talk stays inside | Messages may name a client: they are client data, kept in Tendline, audited when read. The notice and email, sent in the agency's name, say only "You have a new message": never who sent it or the words |
| MSG-03 | B | Unread and history | Unread counts in the sidebar and dock; each conversation keeps its whole history. A sender can delete a message for 5 minutes after sending; after that it stays |
| MSG-04 | B | Leavers | A person made inactive leaves every conversation; what they wrote stays |

### QA: Incidents and corrective actions

Working answer ([D-76](../06-decisions/decision-log.md), [D-81](../06-decisions/decision-log.md)).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| QA-01 | B | Report an incident | Any staff member reports an incident: when and where, kind (from the agency's list: injury, restraint, police called, hospital, property damage, medication, complaint, other), the client if any, staff involved, what happened, injuries, and what was done |
| QA-02 | B | Review | Owner, Operations and the reporter's supervisor see it and mark it reviewed, with a note. A client's incidents show on the client's record to those who see the client |
| QA-03 | B | Corrective actions | An incident can have corrective actions: what, who, due date, done with a note. Overdue actions show on Today for Owner and Operations |
| QA-04 | B | Report | An Incidents report counts incidents by kind and month and lists open corrective actions, with initials only in its CSV |
| QA-05 | B | Special incident flag | An incident report asks whether police, a hospital, treatment, a medicine error, a missing individual or possible abuse were involved; such an answer starts a special incident report that Owner or Operations confirm or mark not needed with a reason (D-102) |
| QA-06 | B | Special incident record | For a confirmed special incident the office records the first report (24 hours) and the written report (48 hours) to each Regional Center involved, other agencies told and later updates, with how, when and by whom; a report made stays as recorded and is withdrawn only with a reason. The written report is filled in here and given as a PDF to fax or upload, or as answers to copy into a center's online form (D-102) |

### STAFF (scope brief additions)

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| STAFF-05 | B | Staff documents | Each staff record has documents (offer letter, ID, training certificates, and so on): upload a PDF or photo, a kind, an optional expiry date. Owner and Operations see them, and the person sees their own. Uploads follow CLIENT-07's rules (bytes checked, opened through the app) |
| STAFF-06 | B | Onboarding checklist | The agency keeps a list of onboarding steps; a new staff member gets a copy to tick off, with who ticked each step and when. Offboarding has its own list, started with the last day (D-59) |
| STAFF-07 | B | Staff directory | Every staff member can see a directory of active staff: name, title, region, work phone, work email and photo. No home address, pay or credential details |

### CONTENT (scope brief additions)

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| CONTENT-09 | B | Company calendar | A month calendar for all staff: agency holidays, events the office adds (title, day, time, place, who it is for, English and Spanish), and who is off (PTO-04, names only, no reason) |
| CONTENT-10 | B | Questions to the office | Staff send a question to the office from News and library. Owner and Operations answer it; the asker gets a notice. An answer can become a library guide with one action, without the asker's name. Working answer: [D-79](../06-decisions/decision-log.md) |

### PLAT (scope brief additions)

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| PLAT-12 | B | Profile photos | A staff member, a client and a facility can have a photo. Staff upload their own; Owner and Operations upload any; a client's photo is uploaded by those who edit the client, only with consent on file: who agreed (the individual, a parent, a guardian or a conservator) and the day (D-131). A photo is never required. Photos are resized and their camera data dropped (as D-50); a client's photo never shows in the portal to a facility contact, in a URL, an email or a notice. No photo shows initials |
| PLAT-13 | B | Import existing data | Settings: Import (Owner and Operations) takes a CSV of clients, client contacts, staff, authorizations or private-pay customers, shows every row with its problems before anything is saved, and saves all rows or none. Each import is audited; the file is not kept. Template files list the columns; a file with its own column names is matched to them, column by column (D-176) |

### VISIT (scope brief additions)

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| VISIT-16 | B | Service log PDF | A submitted visit downloads as one PDF in the agency's look (WEB-08): agency, client name and UCI, service, date, check-in and check-out times and how each was verified, units, services performed and additional details (VISIT-27), who submitted it and when, and who approved. It holds no clinical note (D-128), no behaviors and no goal data (D-140). The file name and PDF title carry no client name. Opening it is audited |
| VISIT-17 | M | Community partners | One page lists every group home, day program, supported living site and private-pay customer (D-89), filtered by kind; a place billed to a customer shows once. A place opens its page, a customer with no place opens its billing page. The list and each page say first what to act on: sessions to fix, work nobody pays for, an address the map can't find (D-111). A place's page has tabs: Overview, Individuals, Service logs, Notes, Incidents, Training and consulting (D-161) |
| VISIT-18 | B | Assigned places | Owner and Operations assign a staff member to a Regional Center or community partner, and end it. In the consultant app a person sees the places they are assigned to and the places of the individuals they work with now, only while either lasts. At a place they see their own individuals in full and everyone else by initials (D-91) |
| VISIT-19 | B | Service logs list | In the consultant app a person sees their own service logs by where each stands: to submit, sent back, in review, approved. It starts on all of them, what is owed first, and shows what was done under each service, as the office's list does (D-148). The sidebar counts the ones to submit or fix (D-128) |
| VISIT-20 | M | Team's clinical notes | Everyone on an individual's team reads every submitted note about them, and everyone the office assigned to a facility reads every submitted note about the people there now, whoever wrote it (D-93). In the consultant app the notes are on the individual's page and the facility's page, each with its whole list; in the office app on the individual's Notes tab and the facility's page, for the roles that read notes (D-130). A note with no visit is listed with the rest. A draft stays its writer's. At a facility, someone the reader does not work with shows by initials. Billing reads no notes (D-128) |
| VISIT-21 | M | Visit screen | In the consultant app one screen carries a visit from start to end. Before: when to leave, what to work on and what it came to last time. During: the time, everything to record in one card, the clinical note, the plan's steps. After: the service log to write and submit (Submit log), the note to finish or submit with what was recorded beside it (D-140), miles and expenses, the next stop. Before and during, it shows the last submitted note by anyone on the team (VISIT-20) and who to call (D-94) |
| VISIT-22 | M | Check-in and check-out screens | Before check-in the consultant sees what will be checked: the place, the time and the units left, worked out on the phone so it is right with no signal. At check-out they see what the visit bills, what is not recorded yet, the miles and expenses, and each check with the number behind a flag. A check that does not pass never stops the step; the screen says the supervisor reviews it (D-95). An agency can turn off drive times and the time to leave, and then no part of the consultant app shows them (D-175) |
| VISIT-23 | M | Individual's page | In the consultant app an individual has seven tabs (D-161). Overview: the next visits, the newest service logs, notes, goals and incidents, who to call, hours left and where they are. Service logs: the reader's own. Notes: the team's submitted notes. Goals, Plans and Incidents: each a list. Profile: diagnoses, the age, language, home, Regional Center and services, read only. The crisis line is one tap away on every tab (D-96) |
| VISIT-24 | B | Clinical notes list | In the consultant app a person sees their own clinical notes: drafts first, then the submitted ones. Write note starts one from an individual's page, for someone on their team, on one of the agency's note templates; a visit's note starts from the visit (D-128) |
| VISIT-25 | B | Addendum | The writer of a submitted note adds a dated addendum under it to correct or add to it. The note itself never changes. An addendum is submitted when it is saved and never changes either (D-128) |
| VISIT-26 | M | Service log location | After check-in and until the visit is submitted, the consultant chooses on the service log where the service took place: one of the agency's active facilities, or On-Site, Community Outing, Telephone, Telehealth, Office or Other. A visit booked at a facility starts with that facility. A visit cannot be submitted without it. The office sees it on the visit and in review, and the service log PDF prints it (D-129) |
| VISIT-27 | M | Service log details | After check-in and until the visit is submitted, the consultant writes on the service log what was done, on the service's own form (VISIT-28). Services performed is on every form and always required: a visit cannot be submitted without it. The words save as the consultant types, and Submit log saves the last ones first, then marks what is still empty. Every list of service logs shows Services performed as one line under the service. The office reads them all on the log and the visit, and the service log PDF prints them. They are not the clinical note, which is optional (D-138, D-146) |
| VISIT-28 | M | Service log templates | Each service has one service log form, changed in Settings on a page like a note template's (D-145). A service nobody changed has the standard one: Services performed and Additional details. The office adds its own fields, but not behaviors or plan steps, which belong to the note. Services performed cannot be removed, renamed or made optional. Saving makes a new version; a submitted log keeps the version it was submitted on (D-146) |
| VISIT-29 | M | Where in the community | When the service log's location is Community Outing or Other, the log also asks where, in up to 120 characters. The visit cannot be submitted without it. The place never changes which services can be chosen (D-146) |
| VISIT-30 | M | Add a service log | The office, or a consultant for their own visits, adds a service log for a booked visit whose time passed with no check-in, or for a visit nobody booked, which this also makes. The person types the day and the times. Such a log is always flagged and always goes to review, and passes no card or location check. It can be saved and submitted later (D-146). Adding, opening and changing a log happen in a side panel over the page, in both apps (D-148) |
| VISIT-31 | M | Usage by month | Service logs shows, for a month and year, what is authorized, scheduled, completed, used (its log is submitted) and approved: in total, for consultants and for supervisors, with what is short and what is over. View: Usage lists each authorization in the month, the short ones first; one opens beside the list with every month so far and how its target is worked out. The office sees everyone it may see; a consultant sees their own individuals, with the visits of everyone who works with them. Units only, never money. For units written for all the dates, the authorization form shows what each month gets; for units for each month, every month gets all of them, a part month too. Booking past it asks first (D-153, D-177) |
| VISIT-32 | M | One place to filter service logs | One bar on Service logs sets the month, service, status, consultant (in the office) and individual for the numbers and the list together, and shows what is on. Every filter has All. The list starts on this month. Logs that are not submitted or were sent back show in a notice over the page that opens each one in place; dismissed, it returns only when there is a new one. A name typed never goes into the address (D-154) |
| VISIT-33 | M | Sort and page the service logs | A column's name sorts Service logs, Logs and Usage alike; a second click turns the order around, and a phone sorts from the search bar's menu. A page has 10 rows, or 25, 50 or 100. Sorting and paging work over the whole list and never change the numbers on top (D-155) |
| VISIT-34 | S | The template named on a log | Adding, opening or changing a service log names the template it is on: "Log template:", then the kind of service and the version, in small grey words that do not draw the eye. The consultant app shows it too, with no link to change it. It says when the log keeps an older version than the newest, and "standard form" when nobody changed the template (D-163) |
| VISIT-35 | M | One page of visits | In the office and in the consultant app, Visits lists every visit from booked to billed, with the individual, what was done, the consultant and one badge for where it stands. All hides none. List has the month's hours on top (VISIT-31); Week and, in the office, Day and Map, in the consultant app Month, show the same visits with the same person and filters. A visit opens beside the page with its steps, its service log, its miles and expenses, the facts of the visit and a link to its clinical note. Add visit books one, or writes down one that happened (VISIT-30). A week names the agency's holidays (D-169) |
| VISIT-36 | M | Clinical notes in the office | The office reads the clinical notes of the individuals it may see on one page: a list to search, filter, sort and page, a note beside it with its template, its counts of goals and behaviors and its visit, and a form to write one, with a visit or none. A note is Draft or Submitted. A draft opens only for the person who writes it (D-169) |
| VISIT-37 | M | One visit form | Adding and editing a visit is one form in the office and the consultant app, to come or over, always with its service log on the service's template. The log may be empty when a visit is booked, can be written before, during or after it, and is submitted from the visit once it is over. A visit that is booked already is named before a second one is added |
| VISIT-38 | M | A day of visits at one location | The office and a consultant book several individuals at one facility at once, one visit each, back to back, and change the whole day later. Each visit keeps its own service log and authorization. Only the first visit of the day has a drive, and one check-in at the place covers the day (D-180) |
### RPT: Clinical report deadlines

Working answer to brief sections 17 and 18 ([D-69](../06-decisions/decision-log.md)).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| RPT-01 | B | Report schedule | A client can have report schedules: the kind of report (a plan template, such as a progress report or an assessment), who writes it, the first due date, and how often it repeats (every 1 to 12 months, or once) |
| RPT-02 | B | Due reports | Each due report starts as "Not started" and is met when a plan of that kind for the client is made final; finishing one makes the next |
| RPT-03 | B | Alerts | The writer and their supervisor get a notice 60 and 30 days before the due date, plus any extra days the agency sets (Settings: Report deadlines), and on the day it is late |
| RPT-04 | B | Tracking | A Reports due page for Owner, Operations and supervisors (their team) lists due and late reports; Today shows the person's next ones; the staff Reports tab has an on-time rate by writer and month |

### SUP: Supervision

Working answer ([D-71](../06-decisions/decision-log.md)).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| SUP-01 | B | Log supervision | A supervisor logs a supervision: who was supervised (one person, or several for a group), day, minutes, individual or group, in person or remote, optionally the client observed, and notes |
| SUP-02 | B | Monthly target | The agency sets the target: supervised minutes as a share of the person's delivered hours (5% at first) and the fewest meetings a month (2 at first) |
| SUP-03 | B | Compliance | Each supervisee's month shows delivered hours, supervised minutes, share and meetings against the target; supervisors see their team on Today and Owner and Operations see everyone in a Supervision report; each consultant sees their own month and the supervision they were in under My supervision on Me in the consultant app (D-85) |

### GOAL: Goals and clinical data

Working answer to brief section 16 ([D-72](../06-decisions/decision-log.md)); families see the charts in the portal ([D-87](../06-decisions/decision-log.md)).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| GOAL-01 | B | Goals | A client's BCBA (and Owner, Operations) adds goals: a name, what is measured, the method (count, rate per hour, duration, or percent of trials correct), a target and when it counts as met, and the service it belongs to. A goal can be paused or met; history is kept |
| GOAL-02 | B | Data during a visit | The consultant app shows the client's active goals for the visit's service: a counter for count and rate, a timer for duration, correct and incorrect taps for trials. Data saves as it is taken and works offline (VISIT-06) |
| GOAL-03 | B | Calculations | Each visit's value per goal is worked out from the data: count, count per hour of the visit, total minutes, or percent correct |
| GOAL-04 | B | Charts | A client's Goals tab draws each goal's values over time as a line chart, with the target as a line and a mark where the goal changed. Hover shows the visit and value |
| GOAL-05 | B | Export | Chosen goals for a chosen period download as a PDF of their charts and a CSV of the values, named without the client's name |
| GOAL-06 | B | Goals for families | A portal user who is family for a client (not a facility contact) has a Goals page: each of the client's active and met goals with its name, what is measured, the target and the same chart as the staff app (values by visit day over the last six months, the target line, a mark where the goal changed), with a one-line note on how to read it, in English and Spanish. A paused goal is not shown. The BCBA (and Owner, Operations) turns "Family" off on the staff Goals tab to keep one goal from the family; it is on for a new goal. A hidden or paused goal, another client's goal and anything for a facility contact never reach the portal: row-level security holds the same line as the API. Families see values and visit days only, never a note, a visit or a staff name, and cannot export. Each read is audited |

### CAL: Calendar sync

Event content confirmed by Brandon; the rest is a working answer ([D-86](../06-decisions/decision-log.md)). Built with a test calendar; Google and Microsoft 365 wait for a provider agreement.

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| CAL-01 | B | Switch | Calendar sync is an add-on the operator turns on per agency (`calendar_sync`, off by default; TEN-08). Then Owner and Operations turn it on in Settings: Calendar sync and choose the providers (Google, Microsoft 365). The page shows an example event exactly as it is sent, and says plainly when no provider is set up on the server |
| CAL-02 | B | Connect | Each staff member connects one calendar of their own, from Settings: My calendar in the staff app or Settings: My calendar in the consultant app, through the provider's own sign-in. The page shows connected, needs attention or not connected, the account, when it last updated and how many events it holds. Disconnecting removes the events Tendline made; a person made inactive is disconnected the same way |
| CAL-03 | B | What goes | One way only, Tendline to the calendar: the person's own visits, facility sessions, supervision they are in, approved time off and company events meant for them, from 7 days back to 60 days ahead. Changes follow within a few minutes. Only what changed is sent. A calendar that refuses marks the connection Needs attention with a plain reason and is tried again later; it never stops anything in Tendline |
| CAL-04 | B | No client data | An event holds the kind of event in the person's language (Visit, Facility session, Supervision, Time off), its times and a link back to Tendline with an opaque ID. Never a client's name, initials, UCI, address, service details, notes or goal data. A company event keeps its own title and place |
| CAL-05 | B | Providers | Every calendar provider sits behind one adapter (`@tendline/adapter-calendar`); its SDK stays in that package. Access tokens are never stored in the database: a real provider keeps them in the vault and the database holds only a reference. A provider is used for PHI-free events only, so it needs no BAA |

## NAV: Navigation

Specified in full in [Navigation: the sidebar](../07-standards/navigation.md).

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| NAV-01 | M | Sidebar structure | Header, search, primary, Caseload, Operations, pinned clients, footer, in that order; empty sections hidden |
| NAV-02 | M | Role-filtered items | Only items the user may open are rendered, from the shared permission map |
| NAV-03 | M | Collapsible | A button toggles between 264 px and a 68 px icon rail |
| NAV-04 | M | Keyboard toggle | Ctrl + [ toggles, except while typing |
| NAV-05 | M | Remembered per user | The preference persists across sessions and devices with no layout shift on load |
| NAV-06 | M | Counts | Approvals, billing holds and expiring credentials counts, scoped, refreshed at most every 60 s |
| NAV-07 | M | On-call status | Shown on Crisis line only during the user's current shift |
| NAV-08 | S | Pinned clients | Up to 5 per user; initials and service only; can be hidden |
| NAV-09 | M | Pins respect scope | Pins never expose a client outside the user's tenant or scope |
| NAV-10 | M | Accessible | WCAG 2.1 AA in both states; keyboard and screen reader complete |
| NAV-11 | M | Responsive | Rail at 1024–1279 px by default; drawer under 1024 px |
| NAV-12 | M | Bilingual | English and Spanish with terminology overrides; long labels truncate with a tooltip |
| NAV-13 | M | White-label | Tenant colour, tint, logo and name at runtime; Tendline credit in Tendline colours |
| NAV-14 | M | No PHI | Nav responses and logs carry no client data beyond pinned initials |
| NAV-15 | B | Consultant app places | The consultant app has every place it opens in the sidebar, the dock or More, with no page that is only a list of links; search finds places, the person's individuals and colleagues; the visit under way shows on Today's row (D-91) |
| NAV-16 | M | Crisis call button | First in the sidebar and in the top bar under 1024 px, in the office and consultant apps; it never scrolls away (CRISIS-07) |
