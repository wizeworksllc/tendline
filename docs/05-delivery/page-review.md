# Page review: tracker

Status: **Living**. Every page in every app, reviewed one at a time by Claude and Brandon until both rate it 9 out of 10 or better. How each page is tested: [page review guide](page-review-guide.md).

**Done: 5 of 140 pages, 0 of 8 emails.** Update this line when a row is done.

Status values: `todo`, `review` (Claude is driving it), `fixing` (a PR is open), `done`. Scores are Design / Ease, first pass → final. A page is done only with Claude's and Brandon's final scores both at 9 or better.

## Now

The page under review: Staff, Approvals.

## Staff web app (`apps/staff`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S01 | Sign in | `/sign-in` | none | done 2026-12-13 | 8 → 9 | 8 → 9 | #121, #122, #123 | Round 1: split frame, logo height, language switch, error text linked. Round 2: logo centred above the form (56 px default), panel content grouped in the middle, panel text colour worked out from the primary, Tab skips the forgot link. Round 3: the panel opens with what the app is for (each app its own words), the agency's line under it. Dev contact made up: (559) 555-0142, office@tk.example.org. Panel colour left until T&K sends its real colours |
| S02 | Two-step setup | `/two-step` | any staff | later | | | | Skipped for now: needs someone to type the dev password (Brandon, 2026-12-13) |
| S03 | Forgot password | `/forgot-password` | none | done 2026-12-13 | 8 → 9 | 8 → good enough | #124 | Reset answer time showed whether an account exists (733 ms vs 87 ms); the sent state had no way to send again or change the email |
| S04 | Set password | `/set-password` | link from email | done 2026-12-13 | 7 → 9 | 7 → 9 | #125 | A used or expired link still showed the form; no account named; the 12-character rule said twice; an empty second box said "don't match" |
| S05 | Today | `/today` | Owner, BCBA, Ops, Billing | done 2026-12-14 | 7 → 8 → 8 → 9 | 5 → 8 → 8 → 9 | #127 #128 #129 #130 | Round 4: visits card rows at top, narrow badges stack, on-call name wraps, tiles look clickable. Round 3: layout A from the design study (D-63): day strip, Needs you beside Today's visits, panels in even rows, one row per panel on a phone. Round 2: badge places, one referral link, See all on authorizations; layout after the design study. Round 1: Badges were sentences; Today ran 3 screens on a phone; "See notes" only scrolled to "And 16 more"; Needs you repeated the side panels; hours past 48 read "120 h"; units said neither used nor left; clients as initials on some panels. Fix (D-62): short badges app-wide, every panel 3 rows + count + See all to a real page (new Notes overdue page, late-referral filter), Needs you drops lines a panel shows and folds past 5, full names, days past 48 h, "units used", two columns from 1280 px, one-line dock label |
| S06 | Approvals | `/approvals` | BCBA | fixing | 7 → 8 | 7 → 8 | #132 #135 PR_NUM | Initials only; cramped rows (5 at 1440); heading wrapped; no waiting time; rules looked like text; phone tabs cut off; empty send-back comment stayed as a pink box. Fixed: full names (CLIENT-01), compact rows with the whole row as the link, a Waiting column (longest first) and "Waiting N days" in the panel, "units used", one-line counts, plain rules button (under the list on a phone), short phone tabs, comment error under the field. Round 2 (8): the Service column cut every name to "Crisis…" at 1024; on a phone the reason sat beside the time on some rows; at 1440 the two decision buttons took two lines. Fixed: short service names (terms.service), the reason always on its own line when stacked, "Send back" without "to consultant" when the panel is narrow (container query). |
| S07 | Referrals | `/referrals` | Operations | todo | | | | |
| S08 | Clients | `/clients` | Operations | todo | | | | |
| S09 | Client: Overview | `/clients/[id]` | Operations | todo | | | | |
| S10 | Client: Visits | `/clients/[id]/visits` | BCBA | todo | | | | |
| S11 | Client: Plans | `/clients/[id]/plans` | BCBA | todo | | | | |
| S12 | Client: Authorizations | `/clients/[id]/authorizations` | Operations | todo | | | | |
| S13 | Client: Documents | `/clients/[id]/documents` | Operations | todo | | | | |
| S14 | Client: Crisis calls | `/clients/[id]/crisis-calls` | BCBA | todo | | | | |
| S15 | Client: Team | `/clients/[id]/team` | Operations | todo | | | | |
| S16 | Client: Contacts | `/clients/[id]/contacts` | Operations | todo | | | | |
| S17 | Client card | `/clients/[id]/card` | Operations | todo | | | | |
| S18 | Plans | `/plans` | BCBA | todo | | | | |
| S19 | Plan editor | `/plans/[id]` | BCBA | todo | | | | |
| S20 | Visits: Week | `/visits/week` | Operations | todo | | | | |
| S21 | Visits: Day | `/visits` | Operations | todo | | | | |
| S22 | Visits: List | `/visits/list` | Operations | todo | | | | |
| S23 | Visits: Map | `/visits/map` | Operations | todo | | | | |
| S24 | Visit detail | `/visits/[id]` | BCBA | todo | | | | |
| S25 | Crisis line | `/crisis` | Consultant on call | todo | | | | |
| S26 | Log a crisis call | `/crisis/new` | Consultant on call | todo | | | | |
| S27 | Crisis calls | `/crisis/calls` | BCBA | todo | | | | |
| S28 | Billing | `/billing` | Billing | todo | | | | |
| S29 | Billing worksheet | `/billing/[centerId]` | Billing | todo | | | | |
| S30 | Private pay | `/billing/private-pay` | Billing | todo | | | | |
| S31 | Private-pay invoice | `/billing/private-pay/[id]` | Billing | todo | | | | |
| S32 | Customers | `/billing/private-pay/customers` | Billing | todo | | | | |
| S33 | Customer | `/billing/private-pay/customers/[id]` | Billing | todo | | | | |
| S34 | Payroll | `/billing/payroll` | Billing | todo | | | | |
| S35 | Pay period | `/billing/payroll/[id]` | Billing | todo | | | | |
| S36 | Staff | `/staff` | Operations | todo | | | | |
| S37 | Staff member | `/staff/[id]` | Operations | todo | | | | |
| S38 | Training | `/training` | Operations | todo | | | | |
| S39 | Course | `/training/[id]` | Operations | todo | | | | |
| S40 | My training | `/my-training` | Consultant | todo | | | | |
| S41 | Lesson player | `/my-training/[id]` | Consultant | todo | | | | |
| S42 | Notices | `/notifications` | BCBA | done 2026-12-14 | 4 → 9 | 1 → 9 | #131 | Opening a notice showed "The Tendline API did not answer": the firewall refused every server action called with plain values (text/plain, rule 920420), so marking the notice read failed and blocked the page. Fix: firewall rule 900230 lets server actions through as JSON (tested in CI), and opening a notice no longer waits on the read mark. Clients by initials only; old warnings stayed unread; every row a full date. Fix: names by the CLIENT-01 rule, kind word on the second line, day headings, replaced warnings marked read, empty state and row skeleton |
| S43 | Reports | `/reports` | Owner | todo | | | | |
| S44 | Report | `/reports/[report]` | Owner | todo | | | | |
| S45 | News and library | `/library` | Owner | todo | | | | |
| S46 | Article | `/library/[id]` | Consultant | todo | | | | |
| S47 | Editor: new | `/library/new` | Owner | todo | | | | |
| S48 | Editor: edit | `/library/[id]/edit` | Owner | todo | | | | |
| S49 | Who has confirmed | `/library/[id]/confirmations` | Owner | todo | | | | |
| S50 | Settings (index) | `/settings` | Owner | todo | | | | |
| S51 | Settings: General | `/settings/general` | Owner | todo | | | | |
| S52 | Settings: Branding | `/settings/branding` | Owner | todo | | | | |
| S53 | Settings: Website | `/settings/website` | Owner | todo | | | | |
| S54 | Settings: Users and roles | `/settings/users` | Owner | todo | | | | |
| S55 | Settings: Regional Centers | `/settings/regional-centers` | Owner | todo | | | | |
| S56 | Settings: Regional Center | `/settings/regional-centers/[id]` | Owner | todo | | | | |
| S57 | Settings: Holidays | `/settings/holidays` | Owner | todo | | | | |
| S58 | Settings: Mileage | `/settings/mileage` | Owner | todo | | | | |
| S59 | Settings: Payroll file | `/settings/payroll-file` | Owner | todo | | | | |
| S60 | Settings: Note templates | `/settings/note-templates` | Owner | todo | | | | |
| S61 | Settings: Plan templates | `/settings/plan-templates` | Owner | todo | | | | |
| S62 | Settings: Visit verification | `/settings/visit-verification` | Owner | todo | | | | |
| S63 | Settings: Facilities | `/settings/facilities` | Owner | todo | | | | |
| S64 | Settings: Facility | `/settings/facilities/[id]` | Owner | todo | | | | |
| S65 | Settings: Audit log | `/settings/audit-log` | Owner | todo | | | | |
| S66 | Settings: Data export | `/settings/data-export` | Owner | todo | | | | |
| S67 | Settings: Record retention | `/settings/record-retention` | Owner | todo | | | | |
| S68 | Settings: Sidebar | `/settings/sidebar` | any staff | todo | | | | |
| S69 | Settings: Language | `/settings/language` | any staff | todo | | | | |
| S70 | Settings: other pages | `/settings/[page]` | Owner | todo | | | | Find what this route serves |
| S71 | Support access | `/support` | operator ticket | todo | | | | |
| S72 | No access | `/no-access` | Consultant | todo | | | | |

## Consultant app (`apps/field`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | Sign in | `/sign-in` | none | todo | | | | |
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
| W01 | Home | `/` | none | todo | | | | |
| W02 | Make a referral | `/referral` | none | todo | | | | |
| W03 | Referral sent | `/referral/sent` | none | todo | | | | |
| W04 | Card page | `/c/[token]` | none | todo | | | | |
| W05 | Resources | `/resources` | none | todo | | | | |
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
| T01 | Home | `/` | none | todo | | | | |
| T02 | How it works | `/how-it-works` | none | todo | | | | |
| T03 | For your agency | `/for-agencies` | none | todo | | | | |
| T04 | Apps | `/apps` | none | todo | | | | |
| T05 | Security | `/security` | none | todo | | | | |
| T06 | Questions | `/questions` | none | todo | | | | |
| T07 | Contact | `/contact` | none | todo | | | | |
| T08 | Privacy | `/privacy` | none | todo | | | | |
| T09 | Accessibility | `/accessibility` | none | todo | | | | |
| T10 | Photo credits | `/photo-credits` | none | todo | | | | |

## Operator console (`apps/console`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Sign in | `/sign-in` | none | todo | | | | |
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
