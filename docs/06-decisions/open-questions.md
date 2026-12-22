# Open questions

Status: **Living**. Most are answered in the discovery workshop (week of December 14). Each answer moves to the [Decision log](decision-log.md) or the relevant doc.

| # | Question | Why it matters | Owner | Needed by |
| --- | --- | --- | --- | --- |
| Q-01 | ~~Which ownership option: A ($95K own) or B ($72K license)?~~ Answered by D-88: Option A, own | | | |
| Q-02 | Essential or Plus plan? | Support levels from go-live | T&K | Signing |
| Q-03 | Which add-ons, if any (AI pack, phone, direct payroll)? | Sprint planning, BAAs | T&K | Jan 8 |
| Q-04 | Which Regional Centers does T&K bill, and under which vendor numbers and service codes? | Settings, billing worksheets | T&K Billing | Dec 18 |
| Q-05 | What does each center's eBilling invoice screen look like? | Worksheet layout | T&K Billing | Dec 18 |
| Q-06 | How are units counted for each service (hours, 15-minute increments, rounding)? | Unit math, billing | T&K Billing | Dec 18 |
| Q-07 | What does the session note contain today, and does it differ by service? | Note templates | BCBA | Dec 18 |
| Q-08 | How is the crisis line answered today (personal phones, forwarding, service)? | Crisis module; phone add-on | Ops | Dec 18 |
| Q-09 | Who is the payroll provider, and what import format does it take? | Payroll export. Built until answered: D-44, two layouts the agency picks on Settings: Payroll file, with each person's payroll ID and the agency's earning codes | Ops | Jan 8 |
| Q-10 | What is the mileage policy (rate, start point, commute deduction)? | Mileage rules. Built until answered: the rate, start point and commute rule are settings; the commute comes off the first trip from home only | Ops | Jan 8 |
| Q-11 | What SharePoint lists and libraries are in use, and how much history matters? | Migration scope | Ops | Dec 18 |
| Q-12 | Do consultants use personal or company phones? Which models? | PWA support, device policy | Ops | Jan 8 |
| Q-13 | Is T&K a covered entity or a business associate of the Regional Centers? | HIPAA posture, BAAs | T&K counsel | Jan 8 |
| Q-14 | Record retention period T&K wants (Title 17 and policy)? | Retention jobs. Built until answered: D-43, the Owner sets the period (7 years after discharge, a minor's records until 19) and nothing is deleted on its own | T&K counsel | Feb 1 |
| Q-15 | Which private-pay customers exist and how are they invoiced? | Private pay module. Built until answered: D-45 | Billing | Jan 8 |
| Q-16 | Website: keep the current domain and host? Who approves copy? | Website rework | Owner | Jan 8 |
| Q-17 | Spanish: which screens and documents need Spanish at go-live? | Translation work. Working answer until T&K confirms: D-40 | Ops | Jan 8 |
| Q-18 | Are there consultants who work outside the listed counties? | Region settings | Ops | Jan 8 |
| Q-19 | Any other systems in use (EHR, scheduling, texting tools) we should replace or connect? | Scope | Ops | Dec 18 |
| Q-20 | Which cloud account hosts the platform: T&K's own (Option A) or WizeWorks'? | Account setup, billing, BAA party | T&K | Dec 18 |
| Q-21 | Which domains does T&K want for app, portal, website and cards? | Branding, certificates | T&K | Jan 8 |
| Q-22 | ~~Geocoding: a provider that signs a BAA, or self-hosted Nominatim?~~ Answered by D-27: self-hosted Nominatim | | | |
| Q-23 | If T&K resells, who supports other agencies' users: T&K or WizeWorks under a plan? | Support model, platform roles | T&K | Before second tenant |
| Q-24 | Trademark search for "Tendline" and register `tendline.app` / `tendline.care`. `tendline.app` registered at Cloudflare Dec 10, 2026. Trademark search done Dec 11, 2026 (Brandon): no conflicting mark found. Only `tendline.care` is still open | Clear the name before public use | Brandon | Before launch |
| Q-25 | ~~Where does the pilot's real data live?~~ Answered by D-28: the production cluster, in the account Q-20 picks. Q-20 must be answered by Jan 8 so production exists before the pilot | | | |
| Q-26 | Map tiles for the staff Visits map: a paid tile service (for example MapTiler or Stadia; a monthly fee) or self-hosted tiles? | The Visits: Map view; tile requests carry no client data either way. Built until answered: D-47, MapLibre GL behind the map adapter; production uses our own PMTiles file, dev and staging use OpenFreeMap; `MAP_STYLE_URL` changes the tiles with no release | WizeWorks / Owner | Before the map view |
| Q-27 | ~~Production web application firewall?~~ Answered by D-30: Coraza with the OWASP Core Rule Set in Caddy | | | |
| Q-28 | ~~Which Azure subscription holds the nonprod cluster?~~ Answered by D-29: the existing WizeWorks subscription, in Tendline's own resource groups; production gets its own | | | |
| Q-29 | Is the drive to and from a facility session paid as mileage, and does the next visit's trip start at the facility? | Mileage for facility sessions (VISIT-10). Built until answered: D-46, the drive to a session is paid and the next trip starts at the facility; Settings: Mileage turns it off | Ops | Jan 8 |
| Q-30 | Which email provider replaces Azure Communication Services before it retires on Sep 30, 2028? Amazon SES (AWS BAA; can show each agency's name as the sender) is the first choice | ACS Email gets security fixes only, and Microsoft may stop new setups at any time (D-34) | Brandon | After go-live (D-125), no later than mid-2028 |
| Q-31 | ~~Announcements and library: an add-on, or traded for something in the March 1 scope?~~ Answered Dec 11, 2026 (Brandon): in scope, not a paid add-on. Built as D-49 | | | |
| Q-32 | Can T&K send the *Platform Master Feature List and Functional Requirements* document its scope brief names as the real specification? | The brief says it does not replace that document | T&K | Jan 8 |
| Q-33 | What are "internally approved" and "consultant assigned" hours, who sets each, and per what? | The largest gap in the brief; staff performance is measured on them | T&K Ops | Jan 8 |
| Q-34 | Which clinical reports have deadlines, and 60 and 30 days before what? | Report deadlines. Built until answered: D-69 | T&K BCBA | Jan 8 |
| Q-35 | Which behavior and goal measures does T&K use, and who reads the charts? | Goals and charts. Built until answered: D-72; families read the charts in the portal, D-87 | T&K BCBA | Jan 8 |
| Q-36 | Besides visits, what work is paid by the hour? | Paid time outside visits. Built until answered: D-70 | T&K Ops | Jan 8 |
| Q-37 | Does time off need balances and accruals in Tendline? | Time off. Built until answered: D-74 | T&K Ops | Jan 8 |
| Q-38 | ~~When a part-time staff member takes a whole day off, how many hours does it pay?~~ Answered by D-112: the hours they are scheduled to work that day | | | |
| Q-39 | Does a voicemail count as the first answer to a referral? | The 24-hour clock (REF-04). Built until answered: D-117, a message does not stop the clock, only a talk or an answered email does | T&K Ops | Jan 8 |
