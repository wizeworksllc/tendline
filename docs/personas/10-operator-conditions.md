# P10 — Inés Halvorsen-Duarte · Tendline operations, and Sierra Foothill's hard days

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** not started
**Run:** —
**Role and door:** a Tendline platform admin and the conditions around a mature agency: custom domain, suspension, break-glass support, a staff member who leaves, a forgotten password, a data export, record retention

## Account

| Field | Value |
| --- | --- |
| Email | `p10.ines@ops.tendline.test` (or the seeded Jordan Pike if the console cannot add an operator — record which) |
| Password | `persona-run-password-2026` |
| Second operator | Avery Lane (seeded) |

## The person

Inés Halvorsen-Duarte, 40, she/her. Tendline's support lead; six years of SaaS support at a payroll company.

**Technical level.** High. Knows DNS, reads logs, never wants to see a client's name.

**What she is nervous about.** Seeing client data she has no right to, and a support session that does not end.

**What made her look today.** Delphine asked for help with a settings page, wants her own domain, and Jamal is leaving.

## The data

- Custom domain: `care.sierrafoothillbehavior.test` (DNS will not verify locally: record what the screen says).
- Break-glass reason: `Delphine asked for help: Kern RC rate shows twice on the worksheet (ticket SF-2026-0042)`, read only, 2 hours.
- Suspension: Golden Hour (P02) suspended for non-payment, then resumed.
- Jamal leaves Sierra Foothill on Dec 31.
- Delphine forgets her password on her phone.

---

## What must exist at the end

| Item | What it must have |
| --- | --- |
| Domain | Added, its DNS state explained in words, removed |
| Break-glass | Asked, approved by Avery, used read-only, left; Delphine sees it in her audit log |
| Suspension | Golden Hour suspended (staff cannot sign in) and resumed (they can) |
| Jamal | Deactivated; his session ends; the roster and his clients say who replaces him |
| Password | Delphine resets hers from her phone and signs in |
| Data export | Delphine downloads all data; the download is in the list |
| Usage | This month's counts for every agency the runs made |

**Working end to end:** every hard day for a real agency handled without anyone seeing data they should not.

---

## The run

### Act 1 — Domain

**Done when:** the DNS check explains what to set, and removal leaves the main address.

### Act 2 — Break-glass

**Done when:** Avery approved, Inés read the page read-only, Leave ended it, Delphine's audit log shows it.

### Act 3 — Suspend and resume Golden Hour

**Done when:** Bea is refused while suspended with words that say why, and can sign in after resume.

### Act 4 — Jamal leaves

As Delphine: deactivate Jamal.

**Done when:** his session ends within 5 minutes; his shifts and clients say what changes.

### Act 5 — Delphine forgets her password

**Done when:** the reset email arrives, the new password works, two-step still asked.

### Act 6 — Export and retention

**Done when:** the ZIP downloads and is listed; the retention rules read in her words.

### Act 7 — Usage

**Done when:** each agency's counts match what the runs did.

---

## What only this persona proves

The conditions: domain, suspension, break-glass, leaving, recovery, export — on agencies that are already in use.

---

## Standing checks

**Wrong moves.** (1) Approve her own break-glass request. (2) Deactivate the last Owner. (3) Suspend without a second operator.

**Reload and deep link.** Open a Sierra Foothill client link as Inés without break-glass.

**Dates.** Break-glass expiry at hour 2 and just after.

**Money and units at the edges.** Usage counts against the runs' own counts.

**The other side.** Delphine's audit log; Bea's refused sign-in.

**Without a mouse.** Act 2 by keyboard.

**Somebody else's data.** Every act: the console must never show a client name.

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
