# Page review: tracker

Status: **Living**. Every page in every app, reviewed one at a time by Claude and Brandon until both rate it 9 out of 10 or better. How each page is tested: [page review guide](page-review-guide.md).

**Done: 5 of 140 pages, 0 of 8 emails.** Update this line when a row is done.

Status values: `todo`, `review` (Claude is driving it), `fixing` (a PR is open), `ready` (Claude checked the fix on dev at 9 or better; Brandon's score next), `later`, `done`. Scores are Design / Ease, first pass → final. A page is done only with Claude's and Brandon's final scores both at 9 or better.

## Now

Overnight 2026-12-14: Claude reviewed S07 to S72 (Owner login), the agency site and the Tendline site, and started a fix for each group. Field app, portal and console pages past sign-in need Brandon to sign in. Round 2 checks on dev: Visits, Billing, Staff, Settings and the agency site; pages at 9 are `ready`.

## Staff web app (`apps/staff`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S01 | Sign in | `/sign-in` | none | done 2026-12-13 | 8 → 9 | 8 → 9 | #121, #122, #123 | Round 1: split frame, logo height, language switch, error text linked. Round 2: logo centred above the form (56 px default), panel content grouped in the middle, panel text colour worked out from the primary, Tab skips the forgot link. Round 3: the panel opens with what the app is for (each app its own words), the agency's line under it. Dev contact made up: (559) 555-0142, office@tk.example.org. Panel colour left until T&K sends its real colours |
| S02 | Two-step setup | `/two-step` | any staff | later | | | | Skipped for now: needs someone to type the dev password (Brandon, 2026-12-13) |
| S03 | Forgot password | `/forgot-password` | none | done 2026-12-13 | 8 → 9 | 8 → good enough | #124 | Reset answer time showed whether an account exists (733 ms vs 87 ms); the sent state had no way to send again or change the email |
| S04 | Set password | `/set-password` | link from email | done 2026-12-13 | 7 → 9 | 7 → 9 | #125 | A used or expired link still showed the form; no account named; the 12-character rule said twice; an empty second box said "don't match" |
| S05 | Today | `/today` | Owner, BCBA, Ops, Billing | done 2026-12-14 | 7 → 8 → 8 → 9 | 5 → 8 → 8 → 9 | #127 #128 #129 #130 | Round 4: visits card rows at top, narrow badges stack, on-call name wraps, tiles look clickable. Round 3: layout A from the design study (D-63): day strip, Needs you beside Today's visits, panels in even rows, one row per panel on a phone. Round 2: badge places, one referral link, See all on authorizations; layout after the design study. Round 1: Badges were sentences; Today ran 3 screens on a phone; "See notes" only scrolled to "And 16 more"; Needs you repeated the side panels; hours past 48 read "120 h"; units said neither used nor left; clients as initials on some panels. Fix (D-62): short badges app-wide, every panel 3 rows + count + See all to a real page (new Notes overdue page, late-referral filter), Needs you drops lines a panel shows and folds past 5, full names, days past 48 h, "units used", two columns from 1280 px, one-line dock label |
| S06 | Approvals | `/approvals` | BCBA | fixing | 7 → 8 | 7 → 8 | #132 #135 #139 | Initials only; cramped rows (5 at 1440); heading wrapped; no waiting time; rules looked like text; phone tabs cut off; empty send-back comment stayed as a pink box. Fixed: full names (CLIENT-01), compact rows with the whole row as the link, a Waiting column (longest first) and "Waiting N days" in the panel, "units used", one-line counts, plain rules button (under the list on a phone), short phone tabs, comment error under the field. Round 2 (8): the Service column cut every name to "Crisis…" at 1024; on a phone the reason sat beside the time on some rows; at 1440 the two decision buttons took two lines. Fixed: short service names (terms.service), the reason always on its own line when stacked, "Send back" without "to consultant" when the panel is narrow (container query). |
| S07 | Referrals | `/referrals` | Operations | fixing | 6 | | #144 | Phone cards broken, tabs cut, initials, status mixed badge/bold, summary at the bottom. Not like the Approvals list+panel. |
| S08 | Clients | `/clients` | Operations | fixing | 7 | | #143 | Tall rows, wrapping headers, long summary, phone filters push the first client below the fold. |
| S09 | Client: Overview | `/clients/[id]` | Operations | fixing | 6 | | #142 | Lopsided columns, authorizations table scrolls sideways at 1440, huge section headings, wrong renewal words. |
| S10 | Client: Visits | `/clients/[id]/visits` | BCBA | fixing | 7 | | #146 | Client tabs reviewed together. |
| S11 | Client: Plans | `/clients/[id]/plans` | BCBA | fixing | 8 | | #146 | Mixed badge styles. |
| S12 | Client: Authorizations | `/clients/[id]/authorizations` | Operations | fixing | 8 | | #146 |  |
| S13 | Client: Documents | `/clients/[id]/documents` | Operations | fixing | 6 | | #146 | Tab count 4 vs chips All 6; "723 bytes"; Remove had no confirm. |
| S14 | Client: Crisis calls | `/clients/[id]/crisis-calls` | BCBA | fixing | 8 | | #146 |  |
| S15 | Client: Team | `/clients/[id]/team` | Operations | fixing | 7 | | #146 | Mixed button styles. |
| S16 | Client: Contacts | `/clients/[id]/contacts` | Operations | fixing | 6 | | #146 | Wrapping headers, sentence badges, long paragraph. |
| S17 | Client card | `/clients/[id]/card` | Operations | fixing | 6 | | #146 | Crisis line placeholder on the card, small buttons, Overview tab shown selected. |
| S18 | Plans | `/plans` | BCBA | ready | 7 → 9 | | #145 | Full names, short badges, outline Draft and In review, no Continue column. |
| S19 | Plan editor | `/plans/[id]` | BCBA | ready | 8 → 9 | | #145 | Stepper and sections nav clean. |
| S20 | Visits: Week | `/visits/week` | Operations | ready | 7 → 9 | | #149 | One line per visit: time and name. Full names for the Owner. |
| S21 | Visits: Day | `/visits` | Operations | fixing | 5 → 6 | | #149 + round 2 | Still starts at 12 AM: the seed has a visit at 12:01 AM. Blocks still cut ("Zep…"). Round 2: seed hours, labels that fit. |
| S22 | Visits: List | `/visits/list` | Operations | ready | 8 → 9 | | #149 | Compact rows; whole row opens the visit. |
| S23 | Visits: Map | `/visits/map` | Operations | ready | 8 → 9 | | #149 | Side list count in the heading. |
| S24 | Visit detail | `/visits/[id]` | BCBA | fixing | 6 → 7 | | #149 + round 2 | Old dev visits still say Location Passed at 13.1 km, note place Home for a community visit. Round 2 repairs dev data. Also a past visit still says Scheduled. |
| S25 | Crisis line | `/crisis` | Consultant on call | fixing | 7 | | helper | Initials; follow-up badges are sentences that wrap; "Needs someone" wraps in the roster card. |
| S26 | Log a crisis call | `/crisis/new` | Consultant on call | later |  | |  | Needs a consultant on call to sign in. Owner sees No access (correct). |
| S27 | Crisis calls | `/crisis/calls` | BCBA | fixing | 7 | | helper | Initials; tall rows; follow-up badges wrap; long line under the title. |
| S28 | Billing | `/billing` | Billing | ready | 7 → 9 | | #152 | Sidebar and page both say 40 held. Short badges, one link per row. |
| S29 | Billing worksheet | `/billing/[centerId]` | Billing | fixing | 8 | | helper | "Day: units" shows "7: 8". |
| S30 | Private pay | `/billing/private-pay` | Billing | ready | 8 → 9 | | #152 | Badges 1–2 words with a small date or amount beside them. |
| S31 | Private-pay invoice | `/billing/private-pay/[id]` | Billing | fixing |  | | helper | Standards check in the billing PR. |
| S32 | Customers | `/billing/private-pay/customers` | Billing | fixing |  | | helper | Standards check in the billing PR. |
| S33 | Customer | `/billing/private-pay/customers/[id]` | Billing | fixing |  | | helper | Standards check in the billing PR. |
| S34 | Payroll | `/billing/payroll` | Billing | fixing | 8 | | #152 + round 2 | Still 0 miles: old dev visits have no trips. Round 2 repairs dev data. |
| S35 | Pay period | `/billing/payroll/[id]` | Billing | fixing |  | | helper | Standards check in the billing PR. |
| S36 | Staff | `/staff` | Operations | fixing | 6 → 8 | | #153 + round 2 | Clients column fixed. Rows still 1 to 3 lines tall (title, roles, languages, credential note wrap). |
| S37 | Staff member | `/staff/[id]` | Operations | fixing | 7 → 8 | | #153 + round 2 | Good. "All 1 required credentials are current." needs plural words. |
| S38 | Training | `/training` | Operations | ready | 7 → 9 | | #153 | One short line; compact table. |
| S39 | Course | `/training/[id]` | Operations | fixing |  | | helper | Standards check in the staff PR. |
| S40 | My training | `/my-training` | Consultant | fixing | 8 | | helper | Opens the only course player straight away; fine. |
| S41 | Lesson player | `/my-training/[id]` | Consultant | fixing | 8 | | helper |  |
| S42 | Notices | `/notifications` | BCBA | done 2026-12-14 | 4 → 9 | 1 → 9 | #131 | Opening a notice showed "The Tendline API did not answer": the firewall refused every server action called with plain values (text/plain, rule 920420), so marking the notice read failed and blocked the page. Fix: firewall rule 900230 lets server actions through as JSON (tested in CI), and opening a notice no longer waits on the read mark. Clients by initials only; old warnings stayed unread; every row a full date. Fix: names by the CLIENT-01 rule, kind word on the second line, day headings, replaced warnings marked read, empty state and row skeleton |
| S43 | Reports | `/reports` | Owner | fixing | 7 | | helper | Reports reviewed together. |
| S44 | Report | `/reports/[report]` | Owner | fixing | 7 | | helper | Tables squeezed by the report list: sideways scroll, wrapped names and headers; empty months; sentence badges. |
| S45 | News and library | `/library` | Owner | fixing | 7 | | helper | "Who sees it" lists every audience; status mixes text and badges; "7/10 confirmed" wraps. |
| S46 | Article | `/library/[id]` | Consultant | fixing | 8 | | helper | "Take down" needs a confirm. |
| S47 | Editor: new | `/library/new` | Owner | fixing | 7 | | helper | Text blocks edited as raw ** markdown. |
| S48 | Editor: edit | `/library/[id]/edit` | Owner | fixing | 7 | | helper | Long title "Edit: …". |
| S49 | Who has confirmed | `/library/[id]/confirmations` | Owner | fixing | 8 | | helper | Badges "Opened Dec 9, 4:08 AM"; tiles and tabs disagree in words. |
| S50 | Settings (index) | `/settings` | Owner | fixing | 7 | | helper | Settings reviewed together: frame shifts per page, huge section headings, wrapping badges, mixed status and link styles. |
| S51 | Settings: General | `/settings/general` | Owner | ready | 7 → 9 | | #156 | Crisis line (559) 555-0199, main phone (559) 555-0130. Clear. |
| S52 | Settings: Branding | `/settings/branding` | Owner | fixing | 7 | | helper |  |
| S53 | Settings: Website | `/settings/website` | Owner | fixing | 7 | | helper |  |
| S54 | Settings: Users and roles | `/settings/users` | Owner | fixing | 7 → 8 | | #156 + round 2 | Sign-in note wraps to 3 lines; "Last active" header wraps. |
| S55 | Settings: Regional Centers | `/settings/regional-centers` | Owner | fixing | 7 | | helper |  |
| S56 | Settings: Regional Center | `/settings/regional-centers/[id]` | Owner | fixing | 7 | | helper |  |
| S57 | Settings: Holidays | `/settings/holidays` | Owner | fixing | 7 | | helper |  |
| S58 | Settings: Mileage | `/settings/mileage` | Owner | fixing | 7 | | helper |  |
| S59 | Settings: Payroll file | `/settings/payroll-file` | Owner | fixing | 7 | | helper |  |
| S60 | Settings: Note templates | `/settings/note-templates` | Owner | fixing | 7 | | helper |  |
| S61 | Settings: Plan templates | `/settings/plan-templates` | Owner | fixing | 7 | | helper |  |
| S62 | Settings: Visit verification | `/settings/visit-verification` | Owner | fixing | 7 | | helper |  |
| S63 | Settings: Facilities | `/settings/facilities` | Owner | ready | 7 → 9 | | #156 | Compact rows, one badge, panel below. |
| S64 | Settings: Facility | `/settings/facilities/[id]` | Owner | fixing | 7 | | helper |  |
| S65 | Settings: Audit log | `/settings/audit-log` | Owner | fixing | 7 | | helper |  |
| S66 | Settings: Data export | `/settings/data-export` | Owner | fixing | 7 | | helper |  |
| S67 | Settings: Record retention | `/settings/record-retention` | Owner | fixing | 7 | | helper |  |
| S68 | Settings: Sidebar | `/settings/sidebar` | any staff | fixing | 7 | | helper |  |
| S69 | Settings: Language | `/settings/language` | any staff | fixing | 7 | | helper |  |
| S70 | Settings: other pages | `/settings/[page]` | Owner | todo | | | | Find what this route serves |
| S71 | Support access | `/support` | operator ticket | later |  | |  | Needs an operator ticket. |
| S72 | No access | `/no-access` | Consultant | review | 8 | |  | Clear words and a way back. Fine. |

## Consultant app (`apps/field`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | Sign in | `/sign-in` | none | review | 9 | |  | Same frame as S01. Fine. |
| F02 | Two-step setup | `/two-step` | Consultant | todo | | | | |
| F03 | Forgot password | `/forgot-password` | none | todo | | | | |
| F04 | Set password | `/set-password` | link from email | todo | | | | |
| F05 | Today | `/` | Consultant | todo | | | | |
| F06 | Check in: scan card | `/visits/[id]/check-in` | Consultant | todo | | | | |
| F07 | Check in by hand | `/visits/[id]/check-in/manual` | Consultant | todo | | | | |
| F08 | Visit in progress | `/visits/[id]` | Consultant | todo | | | | |
| F09 | Session note | `/visits/[id]/note` | Consultant | todo | | | | |
| F10 | Check out and mileage | `/visits/[id]/check-out` | Consultant | todo | | | | |
| F11 | Session at a facility | `/sessions/[id]` | Consultant | todo | | | | |
| F12 | Waiting to send | `/outbox` | Consultant | todo | | | | |
| F13 | Clients | `/clients` | Consultant | todo | | | | |
| F14 | Client | `/clients/[id]` | Consultant | todo | | | | |
| F15 | Full plan | `/plans/[id]` | Consultant | todo | | | | |
| F16 | Crisis line | `/crisis` | Consultant on call | todo | | | | |
| F17 | Log a crisis call | `/crisis/new` | Consultant on call | todo | | | | |
| F18 | Notices | `/notifications` | Consultant | todo | | | | |
| F19 | My training | `/training` | Consultant | todo | | | | |
| F20 | Lesson player | `/training/[id]` | Consultant | todo | | | | |
| F21 | Library | `/library` | Consultant | todo | | | | |
| F22 | Article | `/library/[id]` | Consultant | todo | | | | |
| F23 | Me | `/me` | Consultant | todo | | | | |

## Family and facility portal (`apps/portal`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P01 | Sign in with a code | `/sign-in` | none | todo | | | | |
| P02 | Home (family) | `/` | Family | todo | | | | |
| P03 | Home (facility) | `/` | House manager | todo | | | | |
| P04 | Documents | `/documents` | Family | todo | | | | |
| P05 | Plan | `/plans/[id]` | Family | todo | | | | |
| P06 | Sign | `/plans/[id]/sign` | Family | todo | | | | |
| P07 | Ask for a change | `/plans/[id]/change` | Family | todo | | | | |
| P08 | Shift roster | `/shifts` | House manager | todo | | | | |
| P09 | Add a shift | `/shifts/new` | House manager | todo | | | | |
| P10 | Training | `/training` | House manager | todo | | | | |
| P11 | Lesson player | `/training/[id]` | House manager | todo | | | | |
| P12 | Article | `/library/[id]` | Family | todo | | | | |
| P13 | Help | `/help` | Family | todo | | | | |

## The agency's website (`apps/site`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W01 | Home | `/` | none | ready | 7 → 9 | | #155 | Real crisis number, service cards, phone dock with Refer at the top. 1440 and 390 checked. |
| W02 | Make a referral | `/referral` | none | ready | 8 → 9 | | #155 | Interpreter box on its own row. |
| W03 | Referral sent | `/referral/sent` | none | todo | | | | |
| W04 | Card page | `/c/[token]` | none | todo | | | | |
| W05 | Resources | `/resources` | none | ready | 7 → 9 | | #155 | Full-width rows; whole row opens. |
| W06 | Resource | `/resources/[id]` | none | todo | | | | |
| W07 | Careers | `/careers` | none | todo | | | | |
| W08 | Job | `/careers/[id]` | none | todo | | | | |
| W09 | Privacy | `/privacy` | none | todo | | | | |
| W10 | Terms | `/terms` | none | todo | | | | |
| W11 | Accessibility | `/accessibility` | none | todo | | | | |
| W12 | Nondiscrimination | `/nondiscrimination` | none | todo | | | | |

## Tendline's own site (`apps/www`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T01 | Home | `/` | none | fixing | 8 | | #148 | Picture of authorization pace used sentence badges. Otherwise strong at 1440 and 390. |
| T02 | How it works | `/how-it-works` | none | review | 8 | |  | Looked fine at 1440. |
| T03 | For your agency | `/for-agencies` | none | review | 8 | |  | Looked fine at 1440. |
| T04 | Apps | `/apps` | none | review | 8 | |  | Looked fine at 1440. |
| T05 | Security | `/security` | none | review | 8 | |  | Looked fine at 1440. |
| T06 | Questions | `/questions` | none | review | 8 | |  | Looked fine at 1440. |
| T07 | Contact | `/contact` | none | review | 8 | |  | Looked fine at 1440. |
| T08 | Privacy | `/privacy` | none | todo | | | | |
| T09 | Accessibility | `/accessibility` | none | todo | | | | |
| T10 | Photo credits | `/photo-credits` | none | todo | | | | |

## Operator console (`apps/console`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Sign in | `/sign-in` | none | review | 9 | |  | Tendline logo above the form, no panel. Fine. |
| C02 | Two-step setup | `/two-step` | Platform admin | todo | | | | |
| C03 | Forgot password | `/forgot-password` | none | todo | | | | |
| C04 | Set password | `/set-password` | link from email | todo | | | | |
| C05 | Tenants | `/tenants` | Platform admin | todo | | | | |
| C06 | Tenant detail | `/tenants/[slug]` | Platform admin | todo | | | | |
| C07 | Usage | `/usage` | Platform admin | todo | | | | |
| C08 | Walkthroughs | `/walkthroughs` | Platform admin | todo | | | | |
| C09 | Break-glass | `/break-glass` | Platform admin | todo | | | | |
| C10 | Audit log | `/audit-log` | Platform admin | todo | | | | |

## Emails

Emails are pages too. Each is reviewed in the dev test inbox after the page that sends it is done. Brandon, 2026-12-13: the emails are very basic overall; review them as one set and raise the design of all of them together.

| # | Email | Sent by | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E01 | Set your password | Console, Settings: Users | todo | | | | |
| E02 | Reset your password | Forgot password | todo | | | | |
| E03 | Portal sign-in code | Portal sign in | todo | | | | |
| E04 | Plan to sign | Plan editor | todo | | | | |
| E05 | Referral received | Make a referral | todo | | | | |
| E06 | Private-pay invoice | Private-pay invoice | todo | | | | |
| E07 | Walkthrough request | www Contact | todo | | | | |
| E08 | New notices | Worker, every 15 minutes | fixing | | | | Brandon, 2026-12-14: "this email for notifications is useless", give context without private details. Now: the notice's own line as subject and heading, what to do, a button that opens it; several get a line a kind with how many. |

## Carried

Fixes larger than one page, agreed to leave the page open or done without them.

| From | What | What it would take | Status |
| --- | --- | --- | --- |
| S01 | Reset a person's two-step when they lose their phone | The Owner resets it on Settings: Users; the person sets it up again at next sign-in | Built on S54 |
| S05 | More than one person on call at a time | Today one person is on call (a database rule); phone routing and the crisis log depend on it. Pick a model (primary + backup, split by area, or ring all), then change the roster, routing, crisis log and the Today tile. Brandon, 2026-12-14: keep one for now | Later |
