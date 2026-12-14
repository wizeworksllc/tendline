# P08 — Priya Raghunathan · T&K Innovators

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** done
**Run:** 2026-12-12, 2:10–3:13 AM PST (America/Los_Angeles)
**Role and door:** a new billing clerk at the agency with real volume (T&K, tenant #1), invited by its Owner: her first month-end, a private-pay invoice and payroll

## Account

| Field | Value |
| --- | --- |
| Email | `p08.priya@tkinnovators.test` (two-step on) |
| Password | `persona-run-password-2026` |
| Agency | T&K Innovators (seeded, 805 visits) |
| Invited by | T&K's seeded Owner, through Settings: Users and roles |

## The person

Priya Raghunathan, 51, she/her. Twenty years of medical billing, the last ten at a skilled nursing facility; new to Regional Center billing this month.

**Technical level.** Expert in Excel, careful, checks every total by hand before she trusts it.

**What she is nervous about.** Entering a line into eBilling that Tendline got wrong, because the Regional Center pays what she enters.

**What made her look today.** T&K hired her for month-end; November closed two weeks ago.

## The data

- Month: **November 2026**, every Regional Center T&K bills.
- Private-pay: one invoice to an existing T&K facility customer for two facility sessions; payment $410.00 against what it totals.
- Payroll: the pay period that has ended, reviewed and exported (record which period).

---

## What must exist at the end

| Item | What it must have |
| --- | --- |
| November worksheets | Each center opened, held lines read with reasons, one worksheet downloaded as Excel and PDF, marked entered |
| A payment | Recorded on one entered worksheet |
| A private-pay invoice | Issued from sessions, emailed, paid short |
| A pay period | Exported and locked, CSV downloaded, or recorded why not |

**Working end to end:** a month's Regional Center billing prepared from Tendline and entered, with every total checked by hand.

---

## The run

### Act 1 — The invitation (spine at speed, T&K brand)

**Done when:** she lands on Today in T&K's brand, and Today shows billing work only.

**Outcome: done.** Renata (Owner) added Priya in Settings › Users and roles: Billing, "Billing specialist", supervisor Renata, start Dec 12. The invitation arrived in Mailpit; Priya set her password and two-step and landed on Today in T&K's colours: "3 worksheets for November 2026 are not entered … 6 visits are held back". Lucía Cabrera's authorization read "162 of 96 units" with nothing saying it was over: #042, fixed ("66 units over", red).

### Act 2 — Open November

**Done when:** each center's state is clear; the held lines each have a reason and a link to the fix.

**Outcome: done, with fixes.** Four centers, each with a state: CVRC entered Dec 4, ELARC and KRC "Needs a sample invoice", NLACRC "Ready, 4 held". All 10 held visits had a reason. But their links sent a billing clerk to "No access" (Review visit) or to pages she can only read (Set up, Fix authorization), and a center not yet checked said "Open and enter": #040, fixed. Settings still shows her Add and Edit buttons: #041, open (scope).

### Act 3 — Check one worksheet by hand

Pick the center with the most lines; add 5 lines' units × rate by hand.

**Done when:** her sum matches the tile, or the difference is filed.

**Outcome: done, with a blocker fixed.** CVRC (17 lines). Five lines by hand, then all 17: 380 units, $16,118.65, same as the tile. But the hand check against the authorizations found Lucía Cabrera's crisis line billed all 66 November units although October had used 72 of 96: units before the month were always counted as 0. #039 (blocker, wrong money), fixed and tested; the December sheet now holds the extra units and fell from $5,596.80 to $4,188.05. November's CVRC sheet was entered by the seed before the fix and keeps its 66 units.

### Act 4 — Download

Excel and PDF of that worksheet.

**Done when:** the Excel has a column per day of November (30); the PDF has the privacy line on every page.

**Outcome: done.** worksheet-cvrc-2026-11.xlsx: columns 1 to 30, then Units, Rate, Amount; total 380 and 16,118.65. worksheet-cvrc-2026-11.pdf: 2 pages, "Contains client information: keep it private and shred printed copies." and "Page n of 2" on both.

### Act 5 — Mark entered, record payment

**Done when:** "Entered by" names her; the payment shows.

**Outcome: done, by keyboard.** NLACRC: 15 Tabs to Mark entered, focus ring on every stop; Enter opened the dialog with the date focused; Enter twice saved once (one invoice in the data). "Entered in eBilling on Dec 12 by Priya Raghunathan". Payment on CVRC: $14,911.15, $1,207.50 short (42 units × $28.75 that CVRC held back, by hand), then corrected to Dec 11 with the reason, all by keyboard. The note ended "..": #047, fixed.

### Act 6 — She marked the wrong center

She marks the second center entered by mistake.

**Done when:** she can undo it, or the screen told her before that it could not be undone.

**Outcome: done, with a fix.** There is no undo, and the dialog did not say so: #044, fixed. Renata confirmed KRC's sample invoice; Priya opened KRC meaning ELARC, read "This can't be undone: check the Regional Center and the month first." and pressed Escape. KRC still "Ready, 2 held".

### Act 7 — Private pay

Invoice a facility customer for its unbilled sessions, issue, email, record $410.00.

**Done when:** the invoice shows the shortfall, and its PDF and email are right.

**Outcome: done, with a blocker fixed.** Kings County Adult Services had no sessions (deleted that draft: "It was never issued, so no number is used"). Cedar Grove Day Program: "2 facility sessions are done and not billed" → Add 2 sessions, plus a typed line: $162.00 + $146.70 + $180.00 = $488.70, as by hand. Issued (double-click: one invoice, 1006), Net 15, due Dec 27. Email "Invoice 1006 from T&K Innovators, Inc.", reply goes to Priya, PDF attached and right. $410.00 recorded: "$78.70 short", but the invoice left Open and "Awaiting payment" dropped the $78.70: #046 (blocker), fixed. Now "Paid in part Dec 12, $78.70 still owed", Awaiting $1,354.95 by hand. "Services's rate": #045, fixed.

### Act 8 — Payroll

**Done when:** the period exports and locks; the CSV totals match the screen.

**Outcome: blocked on a decision, #048; decided and fixed after the run (D-58).** Billing cannot open Payroll. Renata (Owner) exported Nov 26 – Dec 9 instead: 7 people, 125 visits, 2 facility sessions, 169.91 hours. The CSV (79 lines) adds to 169.91 hours and 127 visits and sessions, and each person's hours match the screen. Miles are 0.0 everywhere: T&K's sample data has no trips.

---

## What only this persona proves

Month-end at real volume in tenant #1's brand, with every total checked by hand.

---

## Standing checks

**Wrong moves.** (1) Mark entered twice. (2) Act 6. (3) Record the same payment twice.

**Reload and deep link.** Reload the worksheet with `?view=held&q=` set; open it signed out.

**Dates.** November has 30 days; a visit at 11:30 PM on Nov 30; Net terms on the private-pay invoice.

**Money and units at the edges.** Hand sums (act 3); the private-pay shortfall; mileage in the payroll CSV against the screen.

**The other side.** The private-pay customer's email and PDF.

**Without a mouse.** Act 5 by keyboard.

**Somebody else's data.** Open a Sierra Foothill or Harbor worksheet id under T&K; search the worksheet for a Harbor client's name.

---

## Verification

| | Result |
| --- | --- |
| Acts completed | 8 of 8 (act 8 done by the Owner in the run; #048 fixed after it, and Priya then opened payroll) |
| Issues filed | #039, #040, #041, #042, #044, #045, #046, #047, #048, #049 |
| Issues fixed and confirmed | #039, #040, #042, #044, #045, #046, #047, #048 (D-58, after the run), #049 |
| Issues blocked, and on what | #041 scope |
| Screens scored | /billing, /billing/[centerId], /billing/payroll, /billing/payroll/[id], /billing/private-pay, /billing/private-pay/[id], /settings/regional-centers/[id] |
| **Not checked** | a visit at 11:30 PM on Nov 30 (none exists at T&K, and no screen makes a past visit); mileage in the payroll CSV (no trips in T&K's data, all 0.0); a phone set to dark (done once for the staff app in P01) |

### The numbers

| Record | Result |
| --- | --- |
| Worksheet tile against hand sum | CVRC Nov: 380 units, $16,118.65 both ways; but 42 units were past the authorization (#039) |
| Held lines with no reason | 0 of 10 |
| Payroll CSV hours against screen | 169.91 = 169.91; 127 visits and sessions; each person matches |
| Private pay | $488.70 − $410.00 = $78.70 still owed, on screen after #046 |
| Emails | invitation (Mailpit), invoice 1006 with PDF (Mailpit) |

---

## Run log

- 2026-12-12 2:10 AM PST — Act 1: Renata invited Priya; password, two-step, Today (#042).
- 2:20 — Act 2: held-visit links (#040, #041).
- 2:40 — Act 3: hand sums; wrong money found and fixed (#039); PR #109 merged at 3:11.
- 2:52 — Act 4: Excel and PDF.
- 2:56 — Act 5 by keyboard: NLACRC entered; CVRC payment (#047). Act 6 (#044).
- 3:00 — Standing checks: F5 on `?view=held&q=Moua` kept the view and search; signed out → sign-in with the same link in `next`; Sierra Foothill's and Harbor's center ids under T&K → "We couldn't find that page"; "Grigoryan" (Harbor only) → "No line matches your search"; /clients is "No access" for Billing.
- 3:02 — Act 7: invoice 1006 (#045, #046). 360 px: worksheet wider than the phone (#049).
- 3:10 — Act 8: No access (#048); Renata exported the period; CSV matched.
- Dec 12, 6:07 PM — #048 decided (D-58, Billing runs payroll). Re-ran act 8 as Priya: Billing links to Payroll; the list shows "New pay period"; Nov 26 – Dec 9 offers "Download CSV".
