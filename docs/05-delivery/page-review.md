# Page review: tracker

Status: **Living**. Every page in every app, reviewed one at a time by Claude and Brandon until both rate it 9 out of 10 or better. How each page is tested: [page review guide](page-review-guide.md).

**Done: 138 of 141 pages, 16 of 16 emails. Parked: 3 (F02, C02, S71).** Update this line when a row is done.

Status values: `todo`, `review` (Claude is driving it), `fixing` (a PR is open), `ready` (Claude checked the fix on dev at 9 or better; Brandon's score next), `later`, `parked` (left for the user testers; no Claude review yet), `done`. Scores are Design / Ease, first pass → final. A page is done only with Claude's and Brandon's final scores both at 9 or better.

## Now

2026-12-17: Claude's page review is closed. 138 pages and all 16 emails are done. F02, C02 and S71 are `parked`: they need a person to sign in with a new account, and testers will check them in the next few weeks. What to check is in each row's notes. The brand colour on dev is the proper blue (Brandon changed it on purpose; the dark navy was a short step).

2026-12-15: Brandon agreed with Claude's scores on every `ready` row; all are done. Left: the two-step pages (S02, F02, C02), S26 Log a crisis call and S71 Support access.

Overnight 2026-12-14: Claude reviewed S07 to S72 (Owner login), the agency site and the Tendline site, and started a fix for each group. Field app, portal and console pages past sign-in need Brandon to sign in. Round 2 checks on dev: Visits, Billing, Staff, Settings and the agency site; pages at 9 are `ready`. Round 3 checks on dev: clients, client tabs, crisis, reports, library, staff, payroll and the Tendline site. Round 4 checks on dev: client overview and authorizations, crisis line, visits day, billing details, training, library and all of Settings. Round 5: phone lists, date pickers, shared More menu. Round 6: public site and Tendline legal pages. Round 7: staff member, facility, Tendline home.

## Staff web app (`apps/staff`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S01 | Sign in | `/sign-in` | none | done 2026-12-13 | 8 → 9 | 8 → 9 | #121, #122, #123 | Round 1: split frame, logo height, language switch, error text linked. Round 2: logo centred above the form (56 px default), panel content grouped in the middle, panel text colour worked out from the primary, Tab skips the forgot link. Round 3: the panel opens with what the app is for (each app its own words), the agency's line under it. Dev contact made up: (559) 555-0142, office@tk.example.org. Panel colour left until T&K sends its real colours |
| S02 | Two-step setup | `/two-step` | any staff | done 2026-12-15 | 8 → 9 | 9 | #284 | Checked with an invited Billing user (Tess Albright, made up). One component with F02 and C02: on a phone "Add to app" opens the authenticator app (a phone cannot scan its own screen); Copy key; the steps no longer scroll. Step 3 (backup codes: copy, download, finish) not yet seen by Claude; testers check it with F02 and C02. |
| S03 | Forgot password | `/forgot-password` | none | done 2026-12-13 | 8 → 9 | 8 → good enough | #124 | Reset answer time showed whether an account exists (733 ms vs 87 ms); the sent state had no way to send again or change the email |
| S04 | Set password | `/set-password` | link from email | done 2026-12-13 | 7 → 9 | 7 → 9 | #125 | A used or expired link still showed the form; no account named; the 12-character rule said twice; an empty second box said "don't match" |
| S05 | Today | `/today` | Owner, BCBA, Ops, Billing | done 2026-12-14 | 7 → 8 → 8 → 9 | 5 → 8 → 8 → 9 | #127 #128 #129 #130 | Round 4: visits card rows at top, narrow badges stack, on-call name wraps, tiles look clickable. Round 3: layout A from the design study (D-63): day strip, Needs you beside Today's visits, panels in even rows, one row per panel on a phone. Round 2: badge places, one referral link, See all on authorizations; layout after the design study. Round 1: Badges were sentences; Today ran 3 screens on a phone; "See notes" only scrolled to "And 16 more"; Needs you repeated the side panels; hours past 48 read "120 h"; units said neither used nor left; clients as initials on some panels. Fix (D-62): short badges app-wide, every panel 3 rows + count + See all to a real page (new Notes overdue page, late-referral filter), Needs you drops lines a panel shows and folds past 5, full names, days past 48 h, "units used", two columns from 1280 px, one-line dock label |
| S06 | Approvals | `/approvals` | BCBA | done 2026-12-15 | 7 → 9 | 9 | #132 #135 #139 | Initials only; cramped rows (5 at 1440); heading wrapped; no waiting time; rules looked like text; phone tabs cut off; empty send-back comment stayed as a pink box. Fixed: full names (CLIENT-01), compact rows with the whole row as the link, a Waiting column (longest first) and "Waiting N days" in the panel, "units used", one-line counts, plain rules button (under the list on a phone), short phone tabs, comment error under the field. Round 2 (8): the Service column cut every name to "Crisis…" at 1024; on a phone the reason sat beside the time on some rows; at 1440 the two decision buttons took two lines. Fixed: short service names (terms.service), the reason always on its own line when stacked, "Send back" without "to consultant" when the panel is narrow (container query). Round 3 (2026-12-15): checked on dev at 1024, 1440 and 390; short service names, one-line decision buttons, phone rows with the reason on its own line. |
| S07 | Referrals | `/referrals` | Operations | done | 6 → 9 | 9 | #144 #158 #256 #259 | List and panel like Approvals; panel fills the window; one decision row (Accept · Log contact · More). Round 2: answer time wraps whole ("1 h 10 min"), never cut. |
| S08 | Clients | `/clients` | Operations | done 2026-12-15 | 7 → 9 | 9 | #143 #263 | Compact rows, short summary, one-row filter pills; phone Filters sheet. Round 2 (2026-12-15): the summary counts use the pills' words and link to them; the Intake pill is now No plan. Rows still show an Intake stage badge. |
| S09 | Client: Overview | `/clients/[id]` | Operations | done 2026-12-15 | 6 → 9 | 9 | #146 #172 | Section header buttons match; one label-over-value style; hint under None. |
| S10 | Client: Visits | `/clients/[id]/visits` | BCBA | done 2026-12-15 | 7 → 9 | 9 | #146 #164 | Compact table; past unchecked visit says Missed; no-length shows a dash. |
| S11 | Client: Plans | `/clients/[id]/plans` | BCBA | done 2026-12-15 | 8 → 9 | 9 | #146 | Badges, compact table. |
| S12 | Client: Authorizations | `/clients/[id]/authorizations` | Operations | done 2026-12-15 | 8 → 9 | 9 | #146 #172 | Change terms in its own last column. |
| S13 | Client: Documents | `/clients/[id]/documents` | Operations | done 2026-12-15 | 6 → 9 | 9 | #146 #164 #166 | Count matches; KB sizes; Edit and Remove are the same small buttons. |
| S14 | Client: Crisis calls | `/clients/[id]/crisis-calls` | BCBA | done 2026-12-15 | 8 → 9 | 9 | #146 | Empty state checked. |
| S15 | Client: Team | `/clients/[id]/team` | Operations | done 2026-12-15 | 7 → 9 | 9 | #146 #164 | Edit and Take off team are the same small button. |
| S16 | Client: Contacts | `/clients/[id]/contacts` | Operations | done 2026-12-15 | 6 → 9 | 9 | #146 #164 #166 | Short headers, 1–2 word sharing badges, one-line note, same row buttons. |
| S17 | Client card | `/clients/[id]/card` | Operations | done 2026-12-15 | 6 → 9 | 9 | #146 | Real crisis number on the card; normal buttons; no tab selected. |
| S18 | Plans | `/plans` | BCBA | done 2026-12-15 | 7 → 9 | 9 | #145 | Full names, short badges, outline Draft and In review, no Continue column. |
| S19 | Plan editor | `/plans/[id]` | BCBA | done 2026-12-15 | 8 → 9 | 9 | #145 | Stepper and sections nav clean. |
| S20 | Visits: Week | `/visits/week` | Operations | done 2026-12-15 | 7 → 9 | 9 | #149 #267 | One line per visit: time and name. Full names for the Owner. Round 2: 9 short names were cut at 1424; a name now moves whole under the time when it does not fit beside it. |
| S21 | Visits: Day | `/visits` | Operations | done 2026-12-15 | 5 → 9 | 9 | #149 #162 #167 | Names inside blocks; close visits on a second lane; 7 AM to 8 PM. |
| S22 | Visits: List | `/visits/list` | Operations | done 2026-12-15 | 8 → 9 | 9 | #149 | Compact rows; whole row opens the visit. |
| S23 | Visits: Map | `/visits/map` | Operations | done 2026-12-15 | 8 → 9 | 9 | #149 | Side list count in the heading. |
| S24 | Visit detail | `/visits/[id]` | BCBA | done 2026-12-15 | 6 → 9 | 9 | #149 #162 | Distance 50 m, place matches the note. Past visits show Missed. |
| S25 | Crisis line | `/crisis` | Consultant on call | done 2026-12-15 | 7 → 9 | 9 | #151 #165 #169 #180 | Phone: shift now and next, then See the whole week. |
| S26 | Log a crisis call | `/crisis/new` | Consultant on call | done 2026-12-15 | 7 → 9 | 9 | #275 #276 #279 | Checked as Gabriel Sotelo on call, 1440 and 390. Missing fields show their own error under them (What's happening too), the first takes the focus clear of the call bar; typed text stays when an error clears (all staff text fields); the bar sticks flush; "Caller: …"; a blank length saves the clock's minutes. |
| S27 | Crisis calls | `/crisis/calls` | BCBA | done 2026-12-15 | 7 → 9 | 9 | #151 | Compact table, full names, short follow-up badges. |
| S28 | Billing | `/billing` | Billing | done 2026-12-15 | 7 → 9 | 9 | #152 | Sidebar and page both say 40 held. Short badges, one link per row. |
| S29 | Billing worksheet | `/billing/[centerId]` | Billing | done 2026-12-15 | 8 → 9 | 9 | #152 #160 | Worksheet: totals add up; stat strip matches private pay. |
| S30 | Private pay | `/billing/private-pay` | Billing | done 2026-12-15 | 8 → 9 | 9 | #176 #178 #182 #183 | Finish draft and Record payment are buttons; phone rows: name + badge, then customer · amount. |
| S31 | Private-pay invoice | `/billing/private-pay/[id]` | Billing | done 2026-12-15 | 7 → 9 | 9 | #175 | Void in the More menu; Lines heading lines up with the table; phone checked. |
| S32 | Customers | `/billing/private-pay/customers` | Billing | done 2026-12-15 | 8 → 9 | 9 | | Customers list checked. |
| S33 | Customer | `/billing/private-pay/customers/[id]` | Billing | done 2026-12-15 | 7 → 9 | 9 | #175 | Make inactive in the More menu; phone checked. |
| S34 | Payroll | `/billing/payroll` | Billing | done 2026-12-15 | 8 → 9 | 9 | #152 #160 | Miles and mileage show for each period. |
| S35 | Pay period | `/billing/payroll/[id]` | Billing | done 2026-12-15 | 7 → 9 | 9 | #160 #175 | Ready badge green; Delete in More; 10 lines then Show all 91. |
| S36 | Staff | `/staff` | Operations | done 2026-12-15 | 6 → 9 | 9 | #153 #161 #268 #270 | Rows at most two lines; language codes; credential note one line. Round 2: "+1 more" was cut; the note stays one line and "+1 more" never cuts. |
| S37 | Staff member | `/staff/[id]` | Operations | done 2026-12-15 | 7 → 9 | 9 | #153 | One credential: "The required credential is current." Checked at 1440. |
| S38 | Training | `/training` | Operations | done 2026-12-15 | 7 → 9 | 9 | #153 | One short line; compact table. |
| S39 | Course | `/training/[id]` | Operations | done 2026-12-15 | 7 → 9 | 9 | #173 | Take back in its own column; title lines up; EN, ES captions. |
| S40 | My training | `/my-training` | Consultant | done 2026-12-15 | 8 → 9 | 9 | | My training opens the course player. |
| S41 | Lesson player | `/my-training/[id]` | Consultant | done 2026-12-15 | 8 → 9 | 9 | | Lesson player checked. |
| S42 | Notices | `/notifications` | BCBA | done 2026-12-14 | 4 → 9 | 1 → 9 | #131 | Opening a notice showed "The Tendline API did not answer": the firewall refused every server action called with plain values (text/plain, rule 920420), so marking the notice read failed and blocked the page. Fix: firewall rule 900230 lets server actions through as JSON (tested in CI), and opening a notice no longer waits on the read mark. Clients by initials only; old warnings stayed unread; every row a full date. Fix: names by the CLIENT-01 rule, kind word on the second line, day headings, replaced warnings marked read, empty state and row skeleton |
| S43 | Reports | `/reports` | Owner | done 2026-12-15 | 7 → 9 | 9 | #157 | Report tabs above, full width. |
| S44 | Report | `/reports/[report]` | Owner | done 2026-12-15 | 7 → 9 | 9 | #157 | Compact tables, short headers, empty months in one line, notes under the table. |
| S45 | News and library | `/library` | Owner | done 2026-12-15 | 7 → 9 | 9 | #154 | Who sees it on one line; short status badges. |
| S46 | Article | `/library/[id]` | Consultant | done 2026-12-15 | 8 → 9 | 9 | #174 #181 | Shared More menu; header buttons normal size. |
| S47 | Editor: new | `/library/new` | Owner | done 2026-12-15 | 7 → 9 | 9 | #174 #177 | Bold shows as bold; Last day uses the date picker. |
| S48 | Editor: edit | `/library/[id]/edit` | Owner | done 2026-12-15 | 7 → 9 | 9 | #174 #177 | Same editor as S47. |
| S49 | Who has confirmed | `/library/[id]/confirmations` | Owner | done 2026-12-15 | 8 → 9 | 9 | #174 | Opened is a grey badge. |
| S50 | Settings (index) | `/settings` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Opens General. |
| S51 | Settings: General | `/settings/general` | Owner | done 2026-12-15 | 7 → 9 | 9 | #156 | Crisis line (559) 555-0199, main phone (559) 555-0130. Clear. |
| S52 | Settings: Branding | `/settings/branding` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S52b | Settings: Domains | `/settings/domains` | Owner | done | 9 | 9 | #249 #251 #253 | New (guided domain setup). Owner could remove Tendline's own addresses (lock-out); dialog said nothing else changes; status did not name the wrong record |
| S53 | Settings: Website | `/settings/website` | Owner | done 2026-12-15 | 7 → 9 | 9 | #164 | Replace and Remove match. |
| S54 | Settings: Users and roles | `/settings/users` | Owner | done 2026-12-15 | 7 → 9 | 9 | #163 | Rows two lines; sign-in badge with last active under it. |
| S55 | Settings: Regional Centers | `/settings/regional-centers` | Owner | done 2026-12-15 | 7 → 9 | 9 | #171 #269 | Badges never wrap; Counties column narrower. Round 2: counties wrap to a second line instead of cutting. |
| S56 | Settings: Regional Center | `/settings/regional-centers/[id]` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked under the list. |
| S57 | Settings: Holidays | `/settings/holidays` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S58 | Settings: Mileage | `/settings/mileage` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S59 | Settings: Payroll file | `/settings/payroll-file` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S60 | Settings: Note templates | `/settings/note-templates` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S61 | Settings: Plan templates | `/settings/plan-templates` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S62 | Settings: Visit verification | `/settings/visit-verification` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S63 | Settings: Facilities | `/settings/facilities` | Owner | done 2026-12-15 | 7 → 9 | 9 | #156 | Compact rows, one badge, panel below. |
| S64 | Settings: Facility | `/settings/facilities/[id]` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Facility detail checked at 1440. |
| S65 | Settings: Audit log | `/settings/audit-log` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Tabs scroll with arrows. |
| S66 | Settings: Data export | `/settings/data-export` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S67 | Settings: Record retention | `/settings/record-retention` | Owner | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S68 | Settings: Sidebar | `/settings/sidebar` | any staff | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S69 | Settings: Language | `/settings/language` | any staff | done 2026-12-15 | 7 → 9 | 9 | | Checked. |
| S70 | Settings: other pages | `/settings/[page]` | Owner | done | | | | No page: all 17 settings pages are built; the catch-all only shows Not found. |
| S71 | Support access | `/support` | operator ticket | parked |  | |  | Parked 2026-12-17 for the testers. Needs a second operator: the seeded request by Riley Chen waits for one. Approve it as a different platform admin (Jordan Pike or Avery Lane, synthetic dev operators). Check the waiting list, approve, the access end time and the audit entry. |
| S72 | No access | `/no-access` | Consultant | done 2026-12-15 | 8 → 9 | 9 |  | Clear words and a way back, at 1440 and 390. |

## Consultant app (`apps/field`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | Sign in | `/sign-in` | none | done 2026-12-14 | 9 | 9 | #121–#123 | Same sign-in frame as S01; marked done with S01 (Brandon, 2026-12-14) |
| F02 | Two-step setup | `/two-step` | Consultant | parked | | | #284 | Parked 2026-12-17 for the testers. Same component as S02 (done). Test as Marco Reyes (made-up Consultant, invited). At 390 px: "Add to app" opens the authenticator, Copy key works, the steps do not scroll. Step 3 backup codes: copy, download, finish. |
| F03 | Forgot password | `/forgot-password` | none | done 2026-12-14 | 9 | 9 | #124 | Same frame as S03; words read on dev, help line adds backup codes. Marked done with S03 (Brandon, 2026-12-14) |
| F04 | Set password | `/set-password` | link from email | done 2026-12-14 | 9 | 9 | #125 | Same frame as S04; marked done with S04 (Brandon, 2026-12-14) |
| F05 | Today | `/` | Consultant | done | 9 | 9 | #190 | Round 2: day order on phone, No units badge, hours written out, Sent back badge first, notes above news, body-font times and row arrows. |
| F06 | Check in: scan card | `/visits/[id]/check-in` | Consultant | done | 9 | 9 | #204 #207 | Round 2: real camera and location reasons, Late line as Today, shorter phone camera box, "Can’t scan the card?" line beside a plain "Check in by hand" button, one "Try again". #207: wide-screen button label centred + guard test |
| F07 | Check in by hand | `/visits/[id]/check-in/manual` | Consultant | done | 9 | 9 | #204 | Round 2: location line and Late line, body-font clock, curly apostrophes. Left: "(optional)" not yet the shared OptionalMark |
| F08 | Visit in progress | `/visits/[id]` | Consultant | done | 9 | 9 | #206 | Round 2: "Here 21 min" timer, "Checked in 76.4 km from the address", Late line, computer two columns (note left, client and steps right, no inner scroll), no "v1" |
| F09 | Session note | `/visits/[id]/note` | Consultant | done | 9 | 9 | #206 | Round 2: "End visit" with "Sign after you end the visit." while running, no orphan hint, no "v1", shared OptionalMark. Autosave works |
| F10 | Check out and mileage | `/visits/[id]/check-out` | Consultant | done | 9 | 9 | | Old flag words; "Bills 2 units" unclear; "27 min" vs "Here 27 min"; Up next misses Late; computer Up next far down; mileage editor buttons and Escape. Check-out works, but a failed POST (409 during a release) left "Checking out…" stuck with no message |
| F11 | Session at a facility | `/sessions/[id]` | Consultant | done | 9 | 9 | #211 | "On time" 51 min early; button is a sentence ("Check in at Harbor Lane…"); no address or directions; teal card border; title only "Session" |
| F12 | Waiting to send | `/outbox` | Consultant | done | 9 | 9 | #211 | Preview `?preview=1`. "supervisor" vs "the office"; Remove deletes with no question; phone dock gone |
| F13 | Clients | `/clients` | Consultant | done | 9 | 9 | #192 #194 #200 | Round 2: day-first dates, one list, clear button, No plan badge, search above card |
| F14 | Client | `/clients/[id]` | Consultant | done | 9 | 9 | #193 | Round 2: today's late visit first, units in hours, status colours, Version 1 badge |
| F15 | Full plan | `/plans/[id]` | Consultant | done | 9 | 9 | #195 | Round 2: Call for help card (crisis line, 911), named contacts with call buttons, pale step circles |
| F16 | Crisis line | `/crisis` | Consultant on call | done | 9 | 9 | #196 #200 | Round 2: Call Lena button, your shifts and week roster, off-call line, one list, search above card |
| F17 | Log a crisis call | `/crisis/new` | Consultant on call | done | 9 | 9 | #199 | Round 2: phone bar words, length from timer, who-called buttons, body font, no cut-off caller |
| F18 | Notices | `/notifications` | Consultant | done | 9 | 9 | #197 | Round 2: day headings, count-only top line ("Me" lit kept: linked from Me) |
| F19 | My training | `/training` | Consultant | done | 9 | 9 | #201 | Empty state 9; with seeded courses (in progress, not started, finished) 9. Small: "Watch each lesson" but some are PDFs |
| F20 | Lesson player | `/training/[id]` | Consultant | done | 9 | 9 | #208 #209 | Round 2: real length ("1 min"), "Check answer" for 1 question, normal-size "I read it", intro "watch it or read it". Quiz works. Stale-page crash handled in #209 |
| F21 | Library | `/library` | Consultant | done | 9 | 9 | #198 | Round 2: named News and library, pinned first |
| F22 | Article | `/library/[id]` | Consultant | done | 9 | 9 | #202 | Round 2: plain confirm note, dock stays, bar in article column, article title in tab. Seed roster text says "swap them" (swaps not built) |
| F23 | Me | `/me` | Consultant | done | 9 | 9 | #203 | Round 2: one column in groups, one choice style, My training row, change lock code, Sign out on its own, counts once |

## Family and facility portal (`apps/portal`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P01 | Sign in with a code | `/sign-in` | none | done 2026-12-14 | 9 | 9 | #218 | Codes were emailed to addresses with no account (fixed: sent only to real accounts, same answer either way); cursor back to the field after an error |
| P02 | Home (family) | `/` | Family | done | 9 | 9 | #220 | Round 2: full child name for family (D-67); Review and sign button; Call the office button; office card on phones; "3 h 52 min"; one section order. Tab title fix in #225 |
| P03 | Home (facility) | `/` | House manager | done | 9 | 9 | #228 #231 | Round 2: Hi Imani + home name; plan column only plans in use; initials everywhere; Shifts in nav |
| P04 | Documents | `/documents` | Family | done | 9 | 9 | #220 | Round 2: lone news item full width; no "—" status; "PDF"; download at the right at every width |
| P05 | Plan | `/plans/[id]` | Family | done | 9 | 9 | #221 | Round 2: Call for help card (crisis line, 911); "Guardian · you", "Tomás Herrera · BCBA"; side panel in full; "Version 1" |
| P06 | Sign | `/plans/[id]/sign` | Family | done | 9 | 9 | #222 | Round 2: "I read the whole plan" + Open plan; Clear / Type instead buttons; focus on first error; Sign in view. Signed the FBS plan as Jasmine on dev: OK |
| P07 | Ask for a change | `/plans/[id]/change` | Family | done | 9 | 9 | #223 #224 | Round 2: 640 px form; focus after error; dock kept on phones; "The app was updated. Reload to go on." for stale pages in all apps. Not re-seen on screen: no plan left to sign on dev |
| P08 | Shift roster | `/shifts` | House manager | done | 9 | 9 | #230 #235 #237 #239 #240 #241 | Round 3: Month, Week, Day, List switch (chosen view shown); Day shows the night shift from the day before and the whole 24 hours; short week times with a moon for next day; month first names, quiet empty days |
| P09 | Add a shift | `/shifts/new` | House manager | done | 9 | 9 | #239 | Round 2: Who starts empty with a red error and focus; live "Ends Wed, Dec 23, 7:00 AM (next day)"; top line names the home; Español link |
| P10 | Training | `/training` | House manager | done | 9 | 9 | #234 | Round 2: house manager has only the staff course; Your staff table on Training (Home keeps a short summary); same second sentence in portal, field and staff |
| P11 | Lesson player | `/training/[id]` | House manager | done | 9 | 9 | #232 #236 | Round 2: PDF questions show and the lesson finishes; list hint "Read, then 1 question" |
| P12 | Article | `/library/[id]` | Family | done | 9 | 9 | #238 #239 | Round 2: Back to Help, Guide label, More guides; guide text matches the new form and views |
| P13 | Help | `/help` | Family | done | 9 | 9 | #229 #231 | Round 2: shared call card with 911; Common questions (3 guides); even cards; one office button style |

## The agency's website (`apps/site`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W01 | Home | `/` | none | done 2026-12-15 | 7 → 9 | 9 | #155 | Real crisis number, service cards, phone dock with Refer at the top. 1440 and 390 checked. |
| W02 | Make a referral | `/referral` | none | done 2026-12-15 | 8 → 9 | 9 | #155 | Interpreter box on its own row. |
| W03 | Referral sent | `/referral/sent` | none | done 2026-12-15 | 9 | 9 | | Test referral R-C604-E6DD sent 2026-12-14 (made-up). Reference, reply-by time and reply email shown; reload keeps the page; Spanish reads well; phone fine. Referral shows in staff Referrals with 23 h left. |
| W04 | Card page | `/c/[token]` | none | done 2026-12-15 | 8 → 9 | 9 | #264 | Crisis call first, 911, card code, staff note, noindex. An unknown or retired card no longer says "This person gets behavior support from us": it says "Someone may need help". Staff note names the consultant app. |
| W05 | Resources | `/resources` | none | done 2026-12-15 | 7 → 9 | 9 | #155 | Full-width rows; whole row opens. |
| W06 | Resource | `/resources/[id]` | none | done 2026-12-15 | 9 | 9 | | Checked at 1440. |
| W07 | Careers | `/careers` | none | done 2026-12-15 | 9 | 9 | #265 | No open jobs: clear empty state. Checked at 1440. With one role the arrow sat mid-card; one role now fills the card. |
| W08 | Job | `/careers/[id]` | none | done 2026-12-15 | 8 → 9 | 9 | #265 | Checked with a made-up Behavior technician role on dev. How to apply is a button ("Call to apply" or "Email your resume") with the number or address beside it. |
| W09 | Privacy | `/privacy` | none | done 2026-12-15 | 9 | 9 | | In short box and On this page. Checked at 1440. |
| W10 | Terms | `/terms` | none | done 2026-12-15 | 9 | 9 | #185 | Double period after Inc. fixed. |
| W11 | Accessibility | `/accessibility` | none | done 2026-12-15 | 9 | 9 | | Checked at 1440. |
| W12 | Nondiscrimination | `/nondiscrimination` | none | done 2026-12-15 | 9 | 9 | | Checked at 1440. |

## Tendline's own site (`apps/www`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T01 | Home | `/` | none | done 2026-12-15 | 8 → 9 | 9 | #148 | Authorization pace badges are short (On pace). |
| T02 | How it works | `/how-it-works` | none | done 2026-12-15 | 8 → 9 | 9 | | Checked at 1440 and phone width. |
| T03 | For your agency | `/for-agencies` | none | done 2026-12-15 | 8 → 9 | 9 | | Checked at 1440 and phone width. |
| T04 | Apps | `/apps` | none | done 2026-12-15 | 8 → 9 | 9 | | Checked at 1440 and phone width. |
| T05 | Security | `/security` | none | done 2026-12-15 | 8 → 9 | 9 | | Checked at 1440 and phone width. |
| T06 | Questions | `/questions` | none | done 2026-12-15 | 8 → 9 | 9 | | Checked at 1440. |
| T07 | Contact | `/contact` | none | done 2026-12-15 | 8 → 9 | 9 | | Checked at 1440. |
| T08 | Privacy | `/privacy` | none | done 2026-12-15 | 9 | 9 | | Checked at 1440. |
| T09 | Accessibility | `/accessibility` | none | done 2026-12-15 | 9 | 9 | | Checked at 1440. |
| T10 | Photo credits | `/photo-credits` | none | done 2026-12-15 | 9 | 9 | | Checked at 1440. |

## Operator console (`apps/console`)

| # | Page | Route | Login | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Sign in | `/sign-in` | none | done | 9 | 9 |  | Same sign-in parts as S01/S03/S04 (scored 9); marked done with them |
| C02 | Two-step setup | `/two-step` | Platform admin | parked |  |  | #284 | Parked 2026-12-17 for the testers. Same component as S02 and F02. Test as Jordan Pike (synthetic dev operator, no second factor yet). Then do S71 while still signed in. |
| C03 | Forgot password | `/forgot-password` | none | done | 9 | 9 | | Same sign-in parts as S01/S03/S04 (scored 9); marked done with them |
| C04 | Set password | `/set-password` | link from email | done | 9 | 9 | | Same sign-in parts as S01/S03/S04 (scored 9); marked done with them |
| C05 | Tenants | `/tenants` | Platform admin | done | 9 | 9 | #246 #247 #248 | Break-glass tile says 0 but the menu says 1 waiting; stat numbers in code font; address takes 3 lines; "Data: Shared" unclear; footer line repeats the top line; phone card label/value pairs misaligned |
| C06 | Tenant detail | `/tenants/[slug]` | Platform admin | done | 9 | 9 | #249 #251 | Created Dec 11 but live since Sep 27; feature switches apply at once with no ask (Facility portal off signs people out); 3 big beige "not set up" boxes with awkward words; "Phase 4." roadmap jargon; "Field app" vs "consultant app"; brand colour 3.0:1 with white shown with no warning |
| C07 | Usage | `/usage` | Platform admin | done | 9 | 9 | #252 | Past months show today's Files stored (Oct = Dec numbers); "(D-16)" decision ID in the help text; says "use it for invoices" but no download; long column help on phone |
| C08 | Walkthroughs | `/walkthroughs` | Platform admin | done | 9 | 9 | #250 | Mark answered button stacked under the badge in State; no Email button (only a mailto link); phone card label/value ragged, "4 days ago" floats with no label |
| C09 | Break-glass | `/break-glass` | Platform admin | done 2026-12-15 | 7 → 9 | 9 | #254 #258 #260 #262 | Own waiting request cannot be withdrawn and a 1 h request has waited 4 days (no expiry); Tenant select starts on the first agency (easy to pick the wrong one); field hints 16px dark, bigger than the muted approver line; "Tenant" label on an "agency" page Round 2 (checked on dev 2026-12-15): withdraw tested end to end; empty form shows its own errors; Why keeps its words; history is a compact phone card. |
| C10 | Audit log | `/audit-log` | Platform admin | done 2026-12-15 | 7 → 9 | 9 | #257 #261 | Phone card label/value ragged (What and Tenant side by side, operator floating); only a Tenant filter (no What/Operator filter) as the log grows; Detail empty for Invited an Owner, Took the agency live, Marked a walkthrough answered; footer "No client data is shown here." again (removed on Tenants) |

## Emails

Emails are pages too. Each is reviewed in the dev test inbox after the page that sends it is done. Brandon, 2026-12-13: the emails are very basic overall; review them as one set and raise the design of all of them together.

| # | Email | Sent by | Status | Claude | Brandon | PRs | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E01 | Set your password | Console, Settings: Users | done 2026-12-15 | 9 | 9 | #266 | Reviewed as one set in the previews, dark and light (2026-12-15): step numbers read in dark mode, one "Didn't expect this email?" line, real reference format. |
| E02 | Reset your password | Forgot password | done 2026-12-15 | 9 | 9 | #266 | Reviewed as one set in the previews, dark and light (2026-12-15): step numbers read in dark mode, one "Didn't expect this email?" line, real reference format. |
| E03 | Portal sign-in code | Portal sign in | done 2026-12-15 | 9 | 9 | #266 | Reviewed as one set in the previews, dark and light (2026-12-15): step numbers read in dark mode, one "Didn't expect this email?" line, real reference format. |
| E04 | Plan to sign | Plan editor | done 2026-12-15 | 9 | 9 | #266 | Reviewed as one set in the previews, dark and light (2026-12-15): step numbers read in dark mode, one "Didn't expect this email?" line, real reference format. |
| E05 | Referral received | Make a referral | done 2026-12-15 | 9 | 9 | #266 | Reviewed as one set in the previews, dark and light (2026-12-15): step numbers read in dark mode, one "Didn't expect this email?" line, real reference format. |
| E06 | Private-pay invoice | Private-pay invoice | done 2026-12-15 | 9 | 9 | #266 | Reviewed as one set in the previews, dark and light (2026-12-15): step numbers read in dark mode, one "Didn't expect this email?" line, real reference format. |
| E07 | Walkthrough request | www Contact | done 2026-12-15 | 9 | 9 | #266 | Reviewed as one set in the previews, dark and light (2026-12-15): step numbers read in dark mode, one "Didn't expect this email?" line, real reference format. Has an Open Walkthroughs button. |
| E08 | New notices | Worker, every 15 minutes | done 2026-12-15 | 9 | 9 | | Brandon, 2026-12-14: "this email for notifications is useless", give context without private details. Now: the notice's own line as subject and heading, what to do, a button that opens it; several get a line a kind with how many. Checked in the preview 2026-12-15: "Visit sent back to you", what to do, Open the visit. |
| E09 | Portal invite | Client contacts | done 2026-12-15 | 9 | 9 | #266 | Reviewed with the set, 2026-12-15. |
| E10 | Course for families | Training | done 2026-12-15 | 9 | 9 | #266 | Reviewed with the set, 2026-12-15. |
| E11 | Course for staff | Training | done 2026-12-15 | 9 | 9 | #266 | Reviewed with the set, 2026-12-15. |
| E12 | New referral | Make a referral | done 2026-12-15 | 9 | 9 | #266 | Reviewed with the set, 2026-12-15. |
| E13 | Support access | Console, Break-glass | done 2026-12-15 | 9 | 9 | #266 | Reviewed with the set, 2026-12-15. |
| E14 | New in the library | News and library | done 2026-12-15 | 9 | 9 | #266 | Reviewed with the set, 2026-12-15. |
| E15 | Report ready | Reports, weekly email | done 2026-12-15 | 9 | 9 | #266 | Gained a line: it's on the Reports page. |
| E16 | Send to IT | Settings: Domains | done 2026-12-15 | 9 | 9 | #266 #271 | One numbered block a record, each value copies whole; the words follow the record count. |

## Carried

Fixes larger than one page, agreed to leave the page open or done without them.

| From | What | What it would take | Status |
| --- | --- | --- | --- |
| S01 | Reset a person's two-step when they lose their phone | The Owner resets it on Settings: Users; the person sets it up again at next sign-in | Built on S54 |
| S05 | More than one person on call at a time | Today one person is on call (a database rule); phone routing and the crisis log depend on it. Pick a model (primary + backup, split by area, or ring all), then change the roster, routing, crisis log and the Today tile. Brandon, 2026-12-14: keep one for now | Later |
