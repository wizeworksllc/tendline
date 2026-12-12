# P09 — Ernesto Villaseñor · Puentes Conductuales del Valle

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** not started
**Run:** —
**Role and door:** Owner of a **Spanish-first** agency with **every add-on on** (AI pack, phone integration, payroll direct)

## Account

| Field | Value |
| --- | --- |
| Email | `p09.ernesto@puentes.test` |
| Password | `persona-run-password-2026` |
| Agency slug | — |
| Default language | Spanish |

## The person

Ernesto Villaseñor, 58, he/him. Licensed clinical social worker who opened Puentes in Bakersfield to serve Spanish-speaking families; eight of his nine staff read Spanish first.

**Technical level.** Reads English well but works in Spanish; uses his phone for everything.

**What he is nervous about.** Paying for add-ons that do not do anything, and staff seeing English they cannot read.

**What made him look today.** Tendline's For your agency page showed an agency in Spanish.

## The business

**Puentes Conductuales del Valle** — FBS and crisis services for Kern Regional Center families, Bakersfield and Delano.

- 9 staff, 28 clients, 1 Regional Center (Kern RC).
- **Inconvenient for the software:** the agency's default language is Spanish, so every screen, email, PDF and notice must come out in Spanish unless a person chose English.

## The data

- Agency: `Puentes Conductuales del Valle`, legal `Puentes Conductuales del Valle, A Professional Corporation`, `(661) 555-0412`, `2101 Chester Ave, Bakersfield, CA 93301`, crisis `(661) 555-0499`, colour `#5B3F8C`.
- Kern Regional Center, vendor `HK0761`, FBS (code 062, fbs, hour, $104.50) and Crisis (094, crisis, hour, $121.00).
- A referral PDF from Kern RC for `José Ángel Pérez-Domínguez`, UCI `7790144`.
- A dictated note (spoken words read aloud): `Llegué a las tres y diez. José estaba jugando con bloques...`
- A call to the crisis number from `+1 (661) 555-0187`, 6 minutes.

---

## What must exist at the end

| Item | What it must have |
| --- | --- |
| The agency | Live, Spanish default, three add-ons on in the console |
| Staff app | In Spanish for Ernesto without choosing it |
| A referral from a PDF | Fields filled by the AI, checked, added |
| A dictated note | Filled from dictation, marked as drafted from dictation |
| A call to log | Listed under Calls to log, logged to a client |
| Payroll | An exported period sent to the provider (test driver) |
| Emails | Invitations and notices in Spanish |

**Working end to end:** an agency that runs in Spanish and gets what it pays the add-ons for.

---

## The run

### Act 1 — Walkthrough, agency, add-ons (spine at speed)

**Done when:** the console shows the three add-ons on, and Ernesto's invitation is in Spanish.

### Act 2 — Spanish by default

**Done when:** every screen he opens is Spanish without a switch; record each English word.

### Act 3 — Referral from a PDF

**Done when:** the fields are filled and he checks each before adding.

### Act 4 — The dictated note

As one of his consultants on the field app.

**Done when:** empty fields fill from the words; it says it was drafted from dictation.

### Act 5 — A call to log

**Done when:** the call shows with its number and length and is logged to José.

### Act 6 — Payroll to the provider

**Done when:** "Send to" goes once; the notice names the provider's reference.

### Act 7 — He turns the AI pack off

Asks the operator to turn ai_pack off.

**Done when:** the PDF fill and dictation disappear, and nothing breaks.

---

## What only this persona proves

A Spanish-first agency with every add-on on, and an add-on turned off again.

---

## Standing checks

**Wrong moves.** (1) Upload a JPEG where the referral PDF goes. (2) Send payroll twice. (3) Dictate with nothing said.

**Reload and deep link.** Reload mid-dictation.

**Dates.** Spanish dates ("viernes, 18 de diciembre").

**Money and units at the edges.** Money in Spanish format ($1,234.50 vs 1.234,50 — record which).

**The other side.** A Spanish family's emails and portal.

**Without a mouse.** Act 3 by keyboard.

**Somebody else's data.** Search for "Ybarra" (Sierra Foothill) under Puentes.

---

## Verification

| | Result |
| --- | --- |
| Acts completed | |
| Issues filed | |
| Issues fixed and confirmed | |
| Issues blocked, and on what | |
| Screens scored | |
| **Not checked** | |

---

## Run log
