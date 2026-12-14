# P10 — Inés Halvorsen-Duarte · Tendline operations, and Sierra Foothill's hard days

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** done
**Run:** 2026-12-12, 4:50 to 5:55 AM PST, persona stack (machine clock Pacific)
**Role and door:** a Tendline platform admin and the conditions around a mature agency: custom domain, suspension, break-glass support, a staff member who leaves, a forgotten password, a data export, record retention

## Account

| Field | Value |
| --- | --- |
| Email | Seeded Jordan Pike, `jordan@ops.tendline.test`: the console cannot add an operator (it is an engineer tool, `add-operator`) |
| Password | the seeded dev password; two-step on |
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

**Outcome: done.** She added `care.sierrafoothillbehavior.test` for the family portal. The first DNS check said "EDGE_HOST is not set", because the persona stack did not set it; `stack.mjs` now sets it. Then it said "does not point at edge.dev.tendline.app yet. Add a CNAME record for it, then check again. DNS can take an hour to update". Removing it left the four `.localhost` addresses; the portal address is still main.

### Act 2 — Break-glass

**Done when:** Avery approved, Inés read the page read-only, Leave ended it, Delphine's audit log shows it.

**Outcome: done, by keyboard.** She asked for read only on Sierra Foothill with the reason and ticket SF-2026-0042. The form offers 1, 4 or 24 hours, so she chose 1, not 2. Her own request has no Approve button. Avery approved from his console; Delphine got the email "Tendline support has access to your agency" naming Jordan Pike and the ticket. Inside, a banner said "read only until 6:04 AM"; saving General settings was refused with "Your support access to this agency is read only". Leave ended her browser's access (a deep link then went to sign-in), and she ended the grant itself from the console. Delphine's audit log: "Tendline support used break-glass access 3 times in the last 30 days… Show them", with each page Inés opened.

### Act 3 — Suspend and resume Golden Hour

**Done when:** Bea is refused while suspended with words that say why, and can sign in after resume.

**Outcome: done after fixes #068, #074.** Inés asked to suspend with a reason; Avery approved. Bea's app said "No agency uses this address", which is false (#068, fixed): it now says "Golden Hour Group Home Training Co. is paused… Nothing has been deleted. An Owner… can contact Tendline to resume it. In a crisis, call 911." Lwazi's consultant app says the same. After the resume (asked by Inés, approved by Avery) Bea signed in and reached Today. Her sign-in page said "Training Co.." (#074, fixed).

### Act 4 — Jamal leaves

As Delphine: deactivate Jamal.

**Done when:** his session ends within 5 minutes; his shifts and clients say what changes.

**Outcome: done after fixes #069, #070, #071, #075, #077; #076 decided and fixed after the run (D-59).** The dialog said nothing about his 3 on-call shifts (#069, fixed: it now says they ring nobody). His session ended at once (0 sessions), but his Today page still drew (#070, fixed). Signing in again told him to use another address (#071, fixed: "Your account at Sierra Foothill Behavior Partners is switched off…"). The crisis page then said he was on call (#075, fixed), and his record said "Can sign in" (#077, fixed). Delphine gave his shifts to Kwame and Rosalía. Deactivating Delphine herself, the last Owner, was refused: "The agency needs at least one active Owner. Give someone else the Owner role first". There is no way to set his last day, Dec 31 (#076, open, decision). He had no clients of his own, so no client line changed.

### Act 5 — Delphine forgets her password

**Done when:** the reset email arrives, the new password works, two-step still asked.

**Outcome: done after fix #072.** On a 360 px phone: Forgot your password → "If … has an account here, a link is on its way. It works for 24 hours." The email said she had just been given an account (#072, fixed: now "Reset your password · Someone asked to reset your password…"). The link set a new password; the old one was refused; the new one asked for the two-step code, then opened Today. Her other sessions ended, as they should.

### Act 6 — Export and retention

**Done when:** the ZIP downloads and is listed; the retention rules read in her words.

**Outcome: done.** `agency-data-2026-12-12.zip`, 525 KB, 76 files, in 2 s; listed under Past downloads as "Dec 12, 5:21 AM · Delphine Arriaga". Every row's `tenant_id` is Sierra Foothill's; accents kept ("Joaquín", "Ybarra-Quiñónez"). Retention reads "7 years" after discharge and "Until age 19" for a minor, "Nothing is deleted on its own".

### Act 7 — Usage

**Done when:** each agency's counts match what the runs did.

**Outcome: done after fix #073.** Active staff came from sessions, which end; Sierra Foothill read 4 and Golden Hour 0 (#073, fixed: it counts sign-ins in the audit log). Now, against the runs: Sierra Foothill 5 people (Delphine, Teddy, Kwame, Rosalía, Jamal), 3 notes signed this month at the time (Rosalía's two, one earlier), 2 route lookups (Rosalía's two trips). Golden Hour 1 (Bea; the stack's dev tool made the others' sessions without a sign-in). Puentes 2 (Ernesto, Yesenia). "Visits" said "in any state" but leaves cancelled out; the words now say so.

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
| Acts completed | 7 of 7 |
| Issues filed | #068 to #077 (10) |
| Issues fixed and confirmed | 10: #068, #069, #070, #071, #072, #073, #074, #075, #076 (D-59, after the run), #077 |
| Issues blocked, and on what | none |
| Screens scored | 10: console Tenants, Break-glass, Usage; staff Staff, Staff record, Data export, Record retention, Forgot password, Support, Crisis line |
| **Not checked** | Break-glass expiry at its end time (she ended it by hand at 5:05); a 2-hour grant (not offered); "Suspend without a second operator" (there is no such button: every suspend waits for a second operator); the reset email in Spanish; Golden Hour's portal while paused |

---

## Run log

- 2026-12-12 4:50 AM: started as Jordan Pike. Act 1 domain; EDGE_HOST added to the persona stack.
- 5:04: act 2 break-glass by keyboard; Avery approved; read-only refused a save; Leave; ended.
- 5:06: act 3 suspend; #068 paused page; resume; Bea back in; #074.
- 5:10: act 4 Jamal; #069, #070, #071, #075, #077 fixed; #076 open; last Owner refused.
- 5:18: act 5 password reset on a phone; #072.
- 5:21: act 6 export and retention.
- 5:22: act 7 usage; #073.
- 5:55: persona file and ratings written.
- Dec 12, 6:05 PM: #076 decided (D-59). Re-ran act 4: Delphine reactivated Jamal and set Last day Dec 31, 2026. His record, the staff list and the Dec 28 roster say so. Time after the end of Dec 31, and his Jan 2 shift, show as "Needs someone". The 360 px roster badge no longer cuts off "Needs someone".
