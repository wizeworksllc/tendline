# Tendline — screen ratings

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-18

Every screen in Tendline, scored on **Design** and **Ease** as the personas open
them. How and when to score is RULE #6 in [CLAUDE.md](CLAUDE.md); this file is
where the numbers live.

**Scored so far: 89 of 198 screens.** Update that line as rows fill in —
it is the denominator, and a rating file that does not show what it has not looked
at is the same lie as an empty issue list.

## The two axes

| Axis | The question |
| --- | --- |
| **Design** | Is it on-system and well-composed? Real components and tokens, real color doing real work (not a grey screen), hierarchy from scale and weight, holds at 360px, and the waiting / empty / error states all present and right |
| **Ease** | Could this person do the job without help? Findable, one home per concern, the data they need already on screen, no dead ends, words they use, an obvious next step — and reachable by keyboard and by thumb |

Both are reported. A beautiful screen nobody can operate is not an 8; a plain
screen that gets the job done in two taps is not a 4. Where one number is wanted,
quote the lower.

**Score it in the product's one theme (light) at 1440 px and at 360px, or do not score it.** A number taken in one
theme at one width is a guess about the other three.

| Score | Means |
| --- | --- |
| 9–10 | Nothing to fix. A 10 needs a reason written in the gap column |
| 7–8 | Right, with named nits |
| 5–6 | Works; they needed a second look or a second attempt |
| 3–4 | They got there by persistence, or it looks unfinished |
| 1–2 | They would stop, ask somebody, or leave |

**The deductions are the point.** Every scored row carries a **gap to 10** — the
specific thing that would raise it. Anything in that column which is a real defect
becomes an issue and is fixed on the spot (RULE #3), then the row is re-scored
keeping both numbers: `5 → 8`.

A screen no persona reached stays `—`. **Never infer a score** from the code, from
a sibling screen, or from the fact that it typechecks.

## How to fill a row

| Column | What goes in it |
| --- | --- |
| Screen | as printed. A title computed from the record it holds is written "depends on what is open" |
| Key | the surface key or route — what the address bar uses |
| Design | `1`–`10`, or `4 → 8` after a fix |
| Ease | same |
| Gap to 10 | one short phrase. If it is a defect, add `#NNN` |
| Persona | who opened it — `P03`. Several may score the same screen; keep the latest and note the earlier in the gap column if it differed |

## Not a screen, and so not a row

Chrome every screen shares — a status bar, the nav menus, global search, a window
or tab title. Score each once in an issue and link to that issue from here, so the
judgment exists somewhere findable rather than not at all.

## Screens deliberately excluded

None. Every page in every app is a row, including the sign-in pages and the operator console.

They are not listed below and are not scored. **If a persona ever reaches one, that
is a `major` issue, not a rating.**

---

### Staff web app (app.<agency>) — 102 screens

| Screen | Key | Design | Ease | Gap to 10 | Persona |
| --- | --- | --- | --- | --- | --- |
| / | `/` | — | — | | |
| Approvals | `/approvals` | 8 | 5 → 8 | costs missing from the review #064, 'did not add one' when she gave two reasons #078 (both fixed); at 360 px 'Approval rules' sits alone above the tabs, and the tabs scroll sideways | P04, P05 |
| Billing | `/billing` | 8 | 5 → 8 | held visits sent Billing to No access #040 (fixed); a waiting state ('Entered Dec 12, awaiting payment') has no pill, so it reads as loose bold text | P08 |
| Billing worksheet | `/billing/[centerId]` | 6 → 8 | 3 → 8 | billed units past the authorization #039 (blocker, fixed); no word that Mark entered is final #044, note ended '..' #047, page wider than the phone #049 (all fixed); 360 px card per line is long for 17 lines | P08 |
| Payroll | `/billing/payroll` | 8 | 4 → 8 | Billing had no way in #048 (fixed, D-58); T&K sample data has no trips, so every period reads 0.0 miles | P08 |
| Pay period | `/billing/payroll/[id]` | 8 | 8 | 79 file lines under the totals make a long page at 360; CSV matched the screen | P08 |
| Private pay | `/billing/private-pay` | 8 | 4 → 8 | a part-paid invoice dropped out of what is owed #046 (blocker, fixed); New invoice does not say which customer has sessions to bill | P08 |
| Private-pay invoice | `/billing/private-pay/[id]` | 8 | 6 → 8 | 'Services's rate' #045 and the part-paid dialog #046 (fixed); a session's 1 h 38 min bills as 1.63 h with no note of the rounding | P08 |
| Customers | `/billing/private-pay/customers` | 8 | 4 → 8 | no Add button and no reason for an Owner #015 (fixed); an Owner alone could not bill #016 (fixed, D-57) | P02 |
| Customer | `/billing/private-pay/customers/[id]` | 8 | 7 | the facility's address is typed again for its customer; a rate in effect has no Remove | P02 |
| Calendar | `/calendar` | — | — | | |
| Individuals | `/individuals` | 8 | 8 | search is the box, not the address (?q= does nothing) | P03 |
| Client profile | `/individuals/[id]` | 8 | 6 → 8 | at 360 the open tab was off the edge #020, nothing said the crisis line could not find a client with a card #033 (both fixed); Visits says nothing of a booked visit until it starts | P03, P07 |
| Client: Authorizations | `/individuals/[id]/authorizations` | 8 | 7 | a change of terms from a later date is refused for a booked visit; say that version 2 covers the whole period | P03 |
| Client card | `/individuals/[id]/card` | 8 | 8 | issued with no confirm; print shows only the card, no name | P03 |
| Client: Contacts | `/individuals/[id]/contacts` | 8 | 6 → 8 | the referral's parent did not come over #019, new contact started in English #022 (both fixed) | P03 |
| Client: Crisis calls | `/individuals/[id]/crisis-calls` | 7 → 8 | 8 | steps ran together and an empty field showed blank #037 (fixed); at 360 the three numbers squeeze 'Visits sent' onto two lines | P07 |
| Client: Documents | `/individuals/[id]/documents` | 8 | 8 | the referral PDF arrives with its file name as title | P03 |
| Client: Goals | `/individuals/[id]/goals` | 7 → 9 | 7 → 9 | Export and Add goal touched, switch sat uneven, lede said the family sees every goal; seen by Claude at 360, 820 and 1440 px in English and Spanish, not by a persona | Claude |
| Client: Goal | `/individuals/[id]/goals/[goalId]` | 7 → 9 | 8 → 9 | pills took four rows on a phone, an empty Out of column, a wrapped label; seen by Claude at 360, 820 and 1440 px in English and Spanish, not by a persona | Claude |
| /clients/[id]/incidents | `/clients/[id]/incidents` | — | — | | |
| Client: Plans | `/individuals/[id]/plans` | — | — | | |
| Client: Team | `/individuals/[id]/team` | 8 | 6 → 8 | said sign-in was not on yet #021 (fixed); consultant list does not mark who is on the team | P03 |
| Client: Visits | `/individuals/[id]/visits` | 7 | 6 | a booked visit does not show here until it starts; only the Overview says Next visit | P03 |
| /conversations | `/conversations` | — | — | | |
| /conversations/[id] | `/conversations/[id]` | — | — | | |
| Crisis line | `/crisis` | 8 | 6 → 8 (P07); 3 → 8 (P10) | Add shift stopped after a typed date #034, said a deactivated person was on call #075 (both fixed); 'Needs someone' was cut off at 360 (fixed with #076); a new shift starts after the last one, not in the gap that needs filling | P07, P10 |
| Crisis calls | `/crisis/calls` | 8 | 8 | each call is a tall card at 360; the follow-up chip sits below the fold | P07 |
| Log a crisis call | `/crisis/new` | — | — | | |
| Directory | `/directory` | — | — | | |
| Sign in, Forgot password, Set password, Two-step setup | `/forgot-password` | 8 | 8 | the lede is under 16 px; the email it sends said she had a new account #072 (fixed) | P10 |
| /incidents | `/incidents` | — | — | | |
| /incidents/[id] | `/incidents/[id]` | — | — | | |
| News and library | `/library` | — | — | | |
| Article | `/library/[id]` | — | — | | |
| Who has confirmed | `/library/[id]/confirmations` | — | — | | |
| /library/[id]/edit | `/library/[id]/edit` | — | — | | |
| Editor | `/library/new` | — | — | | |
| /library/questions | `/library/questions` | — | — | | |
| /library/questions/[id] | `/library/questions/[id]` | — | — | | |
| /messages | `/messages` | — | — | | |
| My training | `/my-training` | — | — | | |
| My training | `/my-training/[id]` | — | — | | |
| No access | `/no-access` | 8 | 7 → 8 | an Owner was told to ask 'un Dueño' to change his roles, though he is the Owner; now 'otro Dueño… Nadie cambia sus propios roles' (no issue: copy, fixed in place). An Owner only reads the crisis log, by the role table | P09 |
| Notices | `/notifications` | 8 | 8 | empty state only so far | P01 |
| /notifications/[id] | `/notifications/[id]` | — | — | | |
| Plans | `/plans` | — | — | | |
| Plan editor | `/plans/[id]` | 8 | 6 → 8 | five Edit buttons had no names #027, the Owner could not sign #030 (fixed); the own-signature dialog still says 'or on the printed plan' when only the app is open | P04 |
| Referrals | `/referrals` | 8 | 7 → 8 | midnight deadline read as the next day #010 (fixed); intro says 24 hours while the row says 71 h left | P01 |
| /reports | `/reports` | — | — | | |
| Reports | `/reports/[report]` | — | — | | |
| Sign in, Forgot password, Set password, Two-step setup | `/set-password` | 8 | 8 | password rules shown only after a wrong try | P01 |
| /settings | `/settings` | — | — | | |
| /settings/[page] | `/settings/[page]` | — | — | | |
| Settings: Audit log | `/settings/audit-log` | 8 | 5 → 7 | no sign-ins were logged #024, a change did not say what changed #025 (both fixed); 'Signed in' repeats in Action and What | P03 |
| Settings: Branding | `/settings/branding` | 7 | 6 | colour picker shows oklch numbers; HEX box has no label; Privacy/Terms 'Not set' asks for a URL though the website has its own pages | P01 |
| Settings: My calendar | `/settings/calendar` | 7 → 9 | 6 → 9 | said Connected and paused at once; no real provider yet, so it opens with the test calendar only (D-86); seen by Claude at 360, 820 and 1440 px in English and Spanish, not by a persona | Claude |
| Settings: Calendar sync | `/settings/calendar-sync` | 9 | 9 | warns that no provider is set up yet (D-86); seen by Claude at 360, 820 and 1440 px in English and Spanish, not by a persona | Claude |
| Settings: Data export | `/settings/data-export` | 8 | 9 | settings sub-nav group labels sit nearer the row below than the row above | P10 |
| Settings: Domains | `/settings/domains` | — | — | | |
| Community partners | `/community-partners` | 8 | 7 | every address 'Not found on the map' in dev (no geocoder, D-27); no house-manager or portal contact on a facility #017 | P02 |
| Community partner | `/community-partners/[id]` | 8 | 7 | session booking by keyboard takes 44 Tabs; change and cancel are clear; cancel reason shows in the row | P02 |
| Settings: General | `/settings/general` | 8 | 8 | crisis line and main phone look alike; say which one families see | P01 |
| Settings: Holidays | `/settings/holidays` | 8 | 8 | no 'add next year's usual holidays' shortcut | P01 |
| Settings: Import | `/settings/import` | — | — | | |
| /settings/incident-kinds | `/settings/incident-kinds` | — | — | | |
| /settings/language | `/settings/language` | 8 | 8 | at 360 px the three Spanish title choices stack, centred, at three widths | P09 |
| Settings: Mileage | `/settings/mileage` | 8 | 7 | rule text ('less the usual commute') needs a second read | P01 |
| Settings: Note templates | `/settings/note-templates` | 7 | 6 | first field keeps the 'Narrative' hint after renaming; Delphine cleared it by hand | P01 |
| Settings: Onboarding | `/settings/onboarding` | — | — | | |
| Settings: Payroll file | `/settings/payroll-file` | 8 | 8 | the file's column names stay English ('Employee ID'), which is right for the payroll import but is not said; at 360 px the settings tabs cut 'Millaje' to 'llaje' | P09 |
| Settings: Plan templates | `/settings/plan-templates` | 8 | 7 → 8 | 'Steps on the H.E.L.P. card' shows only after choosing Steps; no word that counters need a target table #032 (fixed); a used section's kind can't change, so a new section starts empty | P01, P04 |
| Settings: Profile | `/settings/profile` | — | — | | |
| Settings: Record retention | `/settings/record-retention` | 8 | 8 | '0 discharged clients' records are kept' reads oddly; at 360 px the settings tabs cut 'Record reten…' | P10 |
| Regional Centers | `/regional-centers` | 8 | 4 → 8 | rates hidden behind the service name #006, a wrong rate could not be fixed #007 (both fixed) | P01 |
| /settings/regional-centers/[id] | `/settings/regional-centers/[id]` | 8 | 6 | Add and Edit buttons shown to a role that only reads #041 (scope); 'Needs a sample invoice' does not say who may confirm it | P08 |
| Settings: Report deadlines | `/settings/report-deadlines` | — | — | | |
| Settings: Sidebar | `/settings/sidebar` | — | — | | |
| Settings: Supervision | `/settings/supervision` | — | — | | |
| Settings: Kinds of time | `/settings/time-kinds` | — | — | | |
| Settings: Kinds of time off | `/settings/time-off-kinds` | — | — | | |
| Settings: Users and roles | `/settings/users` | 8 | 5 → 8 | every new person made a Consultant and nobody invited #009 (fixed) | P01 |
| Settings: Visit verification | `/settings/visit-verification` | 8 | 8 | nothing noted | P01 |
| /settings/website | `/settings/website` | — | — | | |
| Sign in, Forgot password, Set password, Two-step setup | `/sign-in` | 8 | 8 | nothing beyond the shared sign-in card | P01 |
| Staff | `/staff` | 7 | 8 | the 'All current' badge breaks over two lines in the table at 1440 px | P10 |
| /staff/[id] | `/staff/[id]` | 8 | 4 → 8 | Deactivate did not say his on-call shifts go uncovered #069, record said 'Can sign in' #077 (both fixed); no last day could be set #076 (fixed, D-59); the last day shows twice, as a badge and in the sentence under the name | P10 |
| Support access | `/support` | 8 | 8 | the lede is under 16 px; it does not say the grant itself still runs until its end time | P10 |
| /tasks | `/tasks` | — | — | | |
| /tasks/[id] | `/tasks/[id]` | — | — | | |
| /time | `/time` | — | — | | |
| /time-off | `/time-off` | — | — | | |
| Today | `/today` | 8 | 4 → 8 | new Owner told nothing needs them #004, new referral hidden #011, BCBA plan work missing #026, consultant not sent to the visit app #029 (all fixed); a consultant still sees the whole agency's visit count | P01, P04, P05 |
| Training | `/training` | 7 | 4 | 'No courses yet' with no way to add one and no word on who loads it #017 (scope) | P02 |
| Course | `/training/[id]` | — | — | | |
| Sign in, Forgot password, Set password, Two-step setup | `/two-step` | 8 | 8 | key as text is long to copy by hand at 360 | P01 |
| Visits: Day | `/visits` | 6 → 8 | 8 | in Spanish at 360 px the page scrolled sideways #079 (fixed); the day block names the visit 'J.P. · Ta…', cut off | P09 |
| Visit detail | `/visits/[id]` | 8 | 6 → 8 | a home visit with no address on file booked in silence #023 (fixed) | P03 |
| /visits/list | `/visits/list` | 6 → 8 | 8 | the same sideways scroll in Spanish #079 (fixed) | P09 |
| Visits: Map | `/visits/map` | — | — | | |
| Visits: Notes overdue | `/visits/notes` | — | — | | |
| Visits | `/visits/week` | 8 | 8 | week opens on today, not the week of the visit just booked | P03 |

### Consultant app (field.<agency>) — 41 screens

| Screen | Key | Design | Ease | Gap to 10 | Persona |
| --- | --- | --- | --- | --- | --- |
| Today | `/` | 8 | 8 | the Spanish date truncates at 360 ('Sábado, 12 de dicie…') beside 'Sincronizado' | P05 |
| /clients | `/clients` | — | — | | |
| /clients/[id] | `/clients/[id]` | — | — | | |
| /conversations | `/conversations` | — | — | | |
| /conversations/[id] | `/conversations/[id]` | — | — | | |
| /conversations/new | `/conversations/new` | — | — | | |
| Crisis line | `/crisis` | 8 | 3 → 8 | empty list said 'check the spelling' and Mateo was missing #033 (fixed); nothing on the page says a log is half done on this phone | P07 |
| Log a crisis call | `/crisis/new` | 7 → 8 | 7 → 9 | initials crushed at 360 #038, clock restarted after a lock #036 (both fixed); the ending choices are radios that look like buttons | P07 |
| Sign in, Forgot password, Set password, Two-step setup | `/forgot-password` | — | — | | |
| /incidents | `/incidents` | — | — | | |
| /incidents/[id] | `/incidents/[id]` | — | — | | |
| /incidents/new | `/incidents/new` | — | — | | |
| /library | `/library` | — | — | | |
| /library/[id] | `/library/[id]` | — | — | | |
| /library/questions | `/library/questions` | — | — | | |
| /library/questions/[id] | `/library/questions/[id]` | — | — | | |
| /library/questions/new | `/library/questions/new` | — | — | | |
| Settings | `/settings` | 8 | 8 | the language switch saves with no word that it saved | P05 |
| My calendar (field) | `/settings/calendar` | 7 → 9 | 6 → 9 | blamed the agency when no provider was set up, provider row out of line; seen by Claude at 360, 820 and 1440 px in English and Spanish, not by a persona | Claude |
| My hours | `/settings/hours` | — | — | | |
| My supervision | `/supervision` | — | — | | |
| Notices | `/notifications` | 8 | 8 | 'Le devolvieron una visita · Nuevo' stays new after she fixed and re-signed it | P05 |
| /notifications/[id] | `/notifications/[id]` | — | — | | |
| Waiting to send (offline) | `/outbox` | 8 | 3 → 8 | with no signal Write note and End visit both landed here #050 (fixed); 'Último envío 4:32' is the last time the outbox sent, which reads as the last time anything synced | P05 |
| Full plan | `/plans/[id]` | — | — | | |
| Session at a facility | `/sessions/[id]` | — | — | | |
| Sign in, Forgot password, Set password, Two-step setup | `/set-password` | — | — | | |
| Sign in, Forgot password, Set password, Two-step setup | `/sign-in` | 8 | 8 | no staff email points here; reached from Today's link (#029) | P05 |
| /tasks | `/tasks` | — | — | | |
| /tasks/[id] | `/tasks/[id]` | — | — | | |
| Other work | `/time` | — | — | | |
| Time off (field) | `/time-off` | — | — | | |
| Other work | `/time/[id]` | — | — | | |
| My training | `/training` | — | — | | |
| My training | `/training/[id]` | — | — | | |
| Sign in, Forgot password, Set password, Two-step setup | `/two-step` | — | — | | |
| Visit in progress | `/visits/[id]` | 8 | 8 | the timer keeps across a reload after #043 (fixed); on a phone the note is one tap away behind Write note, so nobody sees it is empty until End visit | P04, P05 |
| Check in: scan the visit code | `/visits/[id]/check-in` | — | — | | |
| Check in by hand | `/visits/[id]/check-in/manual` | — | — | | |
| Check out and mileage | `/visits/[id]/check-out` | 8 | 3 → 8 | the usual commute never came off the miles #063 (fixed); 'Home to Mateo Y. · Not known' with no screen where a person sets their own start point (Q-10) | P04, P05 |
| Session note | `/visits/[id]/note` | 8 | 6 → 8 | the sign dialog was in English and then dropped the $ #060 (fixed); the note's field names are the agency's English template on a Spanish phone | P04, P05 |

### Family and facility portal (portal.<agency>) — 18 screens

| Screen | Key | Design | Ease | Gap to 10 | Persona |
| --- | --- | --- | --- | --- | --- |
| Home (family) | `/` | 8 | 8 | the plan task and next visit read well; nothing says how to switch which child when there are two | P06 |
| Documents | `/documents` | — | — | | |
| Goals | `/goals` | 8 → 9 | 7 → 9 | Count said little and a dotted line had no name; goal names stay in the language staff wrote; seen by Claude at 360, 820 and 1440 px in English and Spanish, not by a persona | Claude |
| Help | `/help` | — | — | | |
| /library/[id] | `/library/[id]` | — | — | | |
| Plan | `/plans/[id]` | 8 | 8 | the 'request sent' banner does not say when; the plan's words stay in the language the BCBA wrote | P06 |
| /plans/[id]/change | `/plans/[id]/change` | — | — | | |
| Sign | `/plans/[id]/sign` | 8 | 9 | 'Leí el plan y los cambios' shows on a first version with no changes | P06 |
| Shift roster | `/shifts` | — | — | | |
| /shifts/[id] | `/shifts/[id]` | — | — | | |
| /shifts/[id]/change | `/shifts/[id]/change` | — | — | | |
| Shift roster | `/shifts/day` | — | — | | |
| Shift roster | `/shifts/list` | — | — | | |
| Shift roster | `/shifts/month` | — | — | | |
| Shift roster | `/shifts/new` | — | — | | |
| Sign in with a code | `/sign-in` | 8 | 8 | opens in English for a Spanish contact until she taps Español; the code email follows that screen | P06 |
| Training | `/training` | — | — | | |
| Training | `/training/[id]` | — | — | | |

### Agency public website (<agency>) — 16 screens

| Screen | Key | Design | Ease | Gap to 10 | Persona |
| --- | --- | --- | --- | --- | --- |
| Home | `/` | 8 | 8 | agency name truncates in the 360 header | P01 |
| /about | `/about` | — | — | | |
| /accessibility | `/accessibility` | — | — | | |
| /c/[token] | `/c/[token]` | — | — | | |
| /careers | `/careers` | — | — | | |
| /careers/[id] | `/careers/[id]` | — | — | | |
| /contact | `/contact` | — | — | | |
| /nondiscrimination | `/nondiscrimination` | — | — | | |
| Privacy | `/privacy` | 8 | 8 | nothing noted | P01 |
| Make a referral | `/referral` | 8 | 8 | long at 360; language list of 22 has no search | P01 |
| Referral sent | `/referral/sent` | 8 | 7 → 8 | midnight deadline read as Tuesday #010 (fixed) | P01 |
| Resources | `/resources` | — | — | | |
| Resources | `/resources/[id]` | — | — | | |
| /services | `/services` | — | — | | |
| Terms | `/terms` | 8 | 8 | nothing noted | P01 |
| /testimonials | `/testimonials` | — | — | | |

### Operator console (console.) — 11 screens

| Screen | Key | Design | Ease | Gap to 10 | Persona |
| --- | --- | --- | --- | --- | --- |
| / | `/` | 8 | 8 | the Data column's 'Shared' means nothing to a new operator; at 360 px the four counts wrap to two lines each | P10 |
| Audit log | `/audit-log` | — | — | | |
| Break-glass | `/break-glass` | 8 | 8 | time is 1, 4 or 24 hours, not the 2 the support lead wanted; the ticket also shows inside the reason when typed twice | P10 |
| Sign-in, two-step setup, password reset | `/forgot-password` | — | — | | |
| Sign-in, two-step setup, password reset | `/set-password` | — | — | | |
| Sign-in, two-step setup, password reset | `/sign-in` | 8 | 8 | nothing beyond the shared sign-in card | P01 |
| Tenants | `/tenants` | 8 | 5 → 8 | short name had to be made up #001 (fixed); AI pack text promised summaries #002 (fixed) | P01 |
| Tenant detail | `/tenants/[slug]` | 8 | 4 → 8 | went live with no addresses #003 (fixed) | P01 |
| Sign-in, two-step setup, password reset | `/two-step` | 8 | 8 | recovery codes step needs a scroll at 360 | P01 |
| Usage | `/usage` | 8 | 5 → 8 | active staff lost people whose sessions ended #073 (fixed); 'Files stored' value drops to its own line at 360 px | P10 |
| Walkthroughs | `/walkthroughs` | 8 | 8 | no way to say who answered, only that it was answered | P01 |

### Tendline's own site (tendline.) — 10 screens

| Screen | Key | Design | Ease | Gap to 10 | Persona |
| --- | --- | --- | --- | --- | --- |
| Home | `/` | 8 | 8 | hero photo crops hard at 360; first paragraph is dense | P01 |
| Privacy, Accessibility, Photo credits | `/accessibility` | — | — | | |
| Apps | `/apps` | — | — | | |
| Contact | `/contact` | 8 | 8 | after booking, the next step is one sentence; a double-click made one request | P01 |
| For your agency | `/for-agencies` | — | — | | |
| How it works | `/how-it-works` | — | — | | |
| Privacy, Accessibility, Photo credits | `/photo-credits` | — | — | | |
| Privacy, Accessibility, Photo credits | `/privacy` | — | — | | |
| Questions | `/questions` | — | — | | |
| Security | `/security` | — | — | | |


---

## How this list was built

`node docs/personas/screens.mjs` walks `apps/<app>/app/**/page.tsx` for the six apps (staff, field, portal, site, console, www), drops route groups such as `(main)` from the address, and names each screen as [screens.md](../07-standards/screens.md) does. A row whose name is its route is a screen screens.md does not list.

Regenerate it the same way after any change that adds or removes a screen, and
diff the result. A denominator that silently stops counting is worse than none.
