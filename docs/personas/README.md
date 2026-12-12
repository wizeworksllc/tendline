# Tendline — the persona test roster

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

10 people, 4 agencies, 10 full runs from "never heard of it" to a job done that the person on the other side can see. How to run one is in [CLAUDE.md](CLAUDE.md); what the roster is allocated from is in [discovery.md](discovery.md).

**A run produces four things, and none of them is a report at the end:**

| Artifact | What it holds |
| --- | --- |
| the persona file | the script, the log written into it act by act, and its standing-check results |
| [issues/](issues/) | one file per defect — **filed, fixed, and re-proved from the screen, inside the run** |
| [rating.md](rating.md) | a Design and an Ease score, 1–10, for **every screen opened**, at 1440 px and 360 px, with its gap to 10 |
| **a real job in a working agency** | complete and working for that person — the inventory in each persona file is its definition of done |

It is a repair pass judged by the person, not a survey judged by a developer. The question is never "is this implemented" — it is _could Delphine finish this job, and would she come back tomorrow?_

**Every run also carries the standing checks** (CLAUDE.md): the wrong moves, a reload and a deep link, the date boundaries, money and units at the edges, the other side of the transaction, one job without a mouse, and one deliberate attempt to see somebody else's data.

## Why 10, and why these 10

The count is not the point — the **allocation** is. Tendline's real axes are the **role** (nine tenant roles in three apps, plus platform roles), the **add-ons** (five tenant flags), the **billing path** (Regional Center worksheet or private pay), **where a visit happens** (home, community, facility session), and the **language** (English or Spanish). Each persona opens a branch of code no other persona opens:

- Four agencies, each made from nothing by an operator: **Sierra Foothill** (English, two Regional Centers — six of the people live here, because a client's life crosses all of them), **Golden Hour** (no Regional Center, no clients), **Puentes** (Spanish default, every add-on), and **T&K** (seeded, real volume) for month-end.
- Each role that has its own screens gets one person: Owner, Operations, BCBA, Consultant, Crisis line, Billing, Family, House manager, Platform admin.

## The roster

| # | Persona | Agency | Role and branch | Status |
| --- | --- | --- | --- | --- |
| P01 | [Delphine Arriaga](01-sierra-foothill-owner.md) | Sierra Foothill | Owner of a new agency: the spine | not started |
| P02 | [Bea Calloway](02-golden-hour-training-owner.md) | Golden Hour | Owner, no Regional Center, facility sessions, private pay, house manager | not started |
| P03 | [Teddy Nguyen](03-sierra-foothill-operations.md) | Sierra Foothill | Operations: referral to first visit; the coordinator's side | not started |
| P04 | [Dr. Kwame Asante-Lindqvist](04-sierra-foothill-bcba.md) | Sierra Foothill | BCBA: plan life, review, approvals | not started |
| P05 | [Rosalía Méndez](05-sierra-foothill-consultant.md) | Sierra Foothill | Consultant on a phone in Spanish, offline | not started |
| P06 | [Graciela Ybarra](06-ybarra-family.md) | Sierra Foothill portal | Family member in Spanish: sign, ask for a change | not started |
| P07 | [Jamal Whitaker-Bey](07-sierra-foothill-crisis-line.md) | Sierra Foothill | Crisis line on call at night | not started |
| P08 | [Priya Raghunathan](08-tk-billing-month-end.md) | T&K | Billing: month-end at real volume, payroll | not started |
| P09 | [Ernesto Villaseñor](09-puentes-spanish-addons.md) | Puentes | Spanish-first Owner, every add-on | not started |
| P10 | [Inés Halvorsen-Duarte](10-operator-conditions.md) | Tendline | Platform admin: domain, suspension, break-glass, leaving, recovery | not started |

## What each one is the only proof of

| # | Nothing else in the roster covers this |
| --- | --- |
| P01 | **The spine, deeply.** Walkthrough → console → invitation → two-step → settings → website → first referral, verified in the data |
| P02 | **The negative space.** An agency with no Regional Center and no clients: facilities, sessions, private pay, a house manager |
| P03 | A web referral becomes a client with units, team, card and first visit; the coordinator's side |
| P04 | A plan's whole life: template, review, signatures, a change request, version 2, the card |
| P05 | A real visit on a phone in Spanish with the signal dropping: scan, count, note, miles, sent back |
| P06 | The family's side in Spanish: code sign-in, change request, typed signature |
| P07 | The crisis line at night: roster, plan on screen, a call kept through a closed tab |
| P08 | Month-end at real volume in tenant #1's brand, every total checked by hand |
| P09 | A Spanish-default agency and every add-on, then one turned off |
| P10 | **The conditions.** Domain, suspension, break-glass, a leaver, a reset, an export |

## Run order

**P01 first, P10 last.** The files are numbered in run order:

`P01 → P02 → P03 → P04 → P05 → P06 → P07 → P08 → P09 → P10`

P02 runs second because it is the negative space: learning early that a screen assumes a Regional Center is cheaper than learning it after six runs typed one in. P03 to P07 follow one client's life in order (referral, plan, visit, family, crisis), so each run stands on the one before. P08 needs a closed month (T&K's November). P09 walks the spine again in another language with the add-ons. P10 needs mature agencies underneath it.

Because defects are fixed inside the run that finds them, **the order also decides who pays for what.** P01 and P02 will absorb most spine repairs; by P05 a run should be about its own surface. **If a late persona is still finding sign-in defects, the earlier runs did not fix what they found.**

## Screen coverage

Tendline ships **141 rateable screens** in six apps, none excluded. Every one is a row in [rating.md](rating.md), made from the code by [screens.mjs](screens.mjs).

10 runs will not open all 141. **Those rows stay `—`, deliberately.** When the runs are done, the remaining `—` rows are the answer to "what has nobody ever looked at?"

## Coverage this roster deliberately does not have

- **A real camera, a real phone line, real texts, a real AI model, a real payroll provider.** The add-ons run on test drivers (D-55 pending vendors with a BAA); the card scan uses a picture of the card.
- **Road miles.** No routing container in the persona stack; mileage is the marked straight-line estimate.
- **Single sign-on with Microsoft 365.** Not built for local runs.
- **NFC cards** (Phase 4): the flag exists, no screen uses it.
- **Load.** 10 people is a correctness exercise, not a performance one; PLAT-09 speed is measured in `tests/e2e`.
- **A Service Coordinator account.** There is none by design; the coordinator is the public form and an email.
- **eBilling itself.** Tendline prepares the worksheet; entering it at DDS is outside the product.
