# P04 — Dr. Kwame Asante-Lindqvist · Sierra Foothill Behavior Partners

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** done
**Run:** 2026-12-12, 1:47 AM to 6:14 AM PST (America/Los_Angeles), persona stack
**Role and door:** BCBA supervisor, from the invitation email: plans, signatures, approvals

## Account

| Field | Value |
| --- | --- |
| Email | `p04.kwame@sierra-foothill.test` |
| Password | `persona-run-password-2026` |
| Agency | Sierra Foothill Behavior Partners |

## The person

Dr. Kwame Asante-Lindqvist, 42, he/him. BCBA-D, 14 years in practice, supervises Rosalía and two other consultants, carries 9 clients of his own.

**Technical level.** Writes plans in Word with tracked changes; reviews on a laptop in the evening and on his phone between visits.

**What he is nervous about.** Approving a visit that did not happen as written, because his license is on the line in an audit.

**What made him look today.** His invitation, and Mateo on his caseload with no plan.

## The business

Sierra Foothill. Kwame writes about 3 plans a month and reviews 30 to 50 visit notes a week; most should approve themselves.

- **Inconvenient for the software:** Mateo's guardian reads Spanish and will ask for a change before signing; and one of Rosalía's notes says the session ran 1 h 52 min against a 1 h 30 min booking.

## The data

### Mateo's crisis plan (Crisis Prevention & Intervention Plan)

H.E.L.P. steps, for the card:

1. `Lower your voice and give him space — step back two arm lengths.`
2. `Offer the blue weighted blanket and say "You're safe. We'll wait together."`
3. `Remove his sister and anything breakable from the room.`
4. `If he leaves through the back gate: follow at a distance, call (559) 555-0199, then 911 if he reaches Pecan Ave.`

Target behaviors: Elopement (count), Aggression toward others (count), Tantrum over 5 minutes (duration).

Signers: Graciela Ybarra (guardian, portal), Dr. Kwame Asante-Lindqvist (BCBA), Delphine Arriaga (Owner).

### Supervisor review

He asks Delphine to review before sending; she sends it back once with "Add what to do if the blanket is not in the house."

---

## What must exist at the end

| Item | What it must have |
| --- | --- |
| Mateo's plan | Final, version 2 after Graciela's change, signed by all three |
| The card | Prints the plan's first H.E.L.P. steps |
| Approvals | Rosalía's visit approved or sent back with a reason; the long session handled |
| The family's side | Graciela sees "Changes requested" answered and the new version to sign |

**Working end to end:** a plan written, reviewed, sent, changed at the guardian's request and signed, then used on the card and in the field.

---

## The run

### Act 1 — Sign in (spine at speed) and find his clients

**Done when:** Today shows his caseload work; Clients "My caseload" shows Mateo.

**Outcome: done, with a fix.** Kwame set his password from the "Set your password" email and turned on two-step. Today read "3 visits today. Nothing needs you." Mateo was on his caseload with no plan, which is why he came: #026, fixed. Today now reads "Ybarra-Quiñónez, Mateo has no plan yet · The plan guides every visit and puts its steps on the client's card. · Start a plan", and Start a plan opens Mateo's Plans tab. Clients showed Mateo with Kwame as BCBA, "In intake", on the "All BCBAs" view. The "My caseload" filter itself was not opened.

### Act 2 — Write the plan

New plan for Mateo from the crisis template; fill the steps and behaviors above.

**Done when:** the draft saves and the card preview shows the steps.

**Outcome: done, with two fixes.** Start a plan: "The plan starts as a draft from this agency's template. Nobody sees it outside the team until it is sent for signature." Kwame picked Crisis Prevention and Intervention Plan. The five section buttons all read "Edit" to a screen reader: #027, fixed ("Edit Behaviors of concern", "Edit H.E.L.P. steps" and so on). The H.E.L.P. editor takes a Title (under 40 characters), Do and Say for each step. Kwame's four steps got the titles "Lower your voice, give space", "Offer the blue blanket", "Clear the room", "If he leaves, follow and call". Behaviors of concern: Elopement, Aggression toward others, Tantrum over 5 minutes, as plain lines (no count or duration type; see #032 in act 5). Triggers were made up, as the file gives none: "The TV is turned off", "Being told "no" at dinner", "The day after a school assembly". The draft kept everything after a reload. The card preview showed the four step titles and "Crisis line, any time: (559) 555-0199", but marked the agency "SI": #028, fixed to "SF".

### Act 3 — Supervisor review

Start review with Delphine; as Delphine, send it back with the note; as Kwame, fix it and send again; Delphine marks it reviewed.

**Done when:** the plan shows "reviewed" and each person found it on Today.

**Outcome: done, with a fix.** "Ask for a review" with Delphine as reviewer. Delphine's Today read "Ybarra-Quiñónez, Mateo: Crisis Prevention and Intervention Plan is waiting for your review · Review". She sent it back with "Add what to do if the blanket is not in the house." The plan showed "Delphine Arriaga sent it back. Note: Add what to do if the blanket is not in the house. · Ask again". Kwame's Today did not say so (#026, same fix): it now reads "Ybarra-Quiñónez, Mateo: Delphine Arriaga sent Crisis Prevention and Intervention Plan back · Open draft". Kwame changed step 2 to "Offer the blue weighted blanket. If it is not in the house, offer the grey hoodie from his backpack or a couch cushion to hold." and asked again. Delphine pressed Mark reviewed; the plan read "Supervisor review · Reviewed" with her note "Blanket fallback reads well. Good to send."

### Act 4 — Send for signatures

Send to Graciela (portal), himself and Delphine, sign by in 7 days.

**Done when:** Graciela's email names neither Mateo nor the plan (P06 opens it).

**Outcome: done, with two fixes.** In Who signs, Delphine could only be added as a "Consultant", and as Owner she could not sign at all: #030, fixed with a "Clinical supervisor" signer role (a migration). Applying that migration with the stack's setup step gave every person the dev password: #031, fixed (the stack now has `migrate`). Signers read "Dr. Kwame Asante-Lindqvist · BCBA · Signs in the app", "Graciela Ybarra · Guardian · Signs in the family portal", "Delphine Arriaga · Clinical supervisor · Signs in the app". Kwame typed sign-by 12/19/2026 (Sat Dec 12 + 7 days, across a weekend) and double-clicked Send for signature. The plan read "v1 waiting for signatures · 0 of 3 signed"; Mailpit had one email to Graciela. Subject "Tiene algo pendiente de firmar"; body "Dr. Kwame Asante-Lindqvist le pidió leer y firmar algo en el portal familiar." and "Por su privacidad, este correo nunca dice qué es el documento." It names neither Mateo nor the plan. (A word check matched only "línea de crisis", the crisis-line sentence.)

### Act 5 — The guardian asks for a change

After P06 asks for a change (or, if P06 has not run, after this run does it as Graciela), Kwame reads it, writes version 2, sends again.

**Done when:** version 1 shows the request answered; version 2 is out for signature.

**Outcome: done, with fixes, and not in the order the file expects.** Graciela asked for a change in the portal before anyone signed (P06): "En el paso 2, la cobija azul a veces está en la lavandería. ¿Qué hago si no está? Él también se calma con la música de mariachi de su abuelo." Kwame's Today showed "has no plan yet" again and no request (#026, same fix): it now reads "Ybarra-Quiñónez, Mateo: Graciela Ybarra asked for a change to the plan · Read the request". He took the plan back to draft ("No signature is recorded yet. The plan can be changed and sent again."), so it stayed version 1. Step 2 became "Offer the blue weighted blanket. If it is in the laundry or not in the house, offer the grey hoodie from his backpack, and put on his grandfather's mariachi music." He pressed Mark answered and sent it again (sign-by Dec 19). The plan read "Changes requested … Answered Sat, Dec 12 by Dr. Kwame Asante-Lindqvist" and "v1 · Waiting for signatures (this one)". Kwame signed (after a password reset, #031), Delphine signed from her Today (#030), Graciela signed in the portal with her typed name: v1 final. Then #032: the plan's behaviors were a plain list, so Rosalía's visit would have had no counters. Fixed: Delphine's template got a "Target behaviors" table. Kwame pressed Start review ("Copies v1 into a new draft, v2. v1 stays final and in use until v2 is signed."), filled the three target behaviors, sent v2 and signed. Delphine and Graciela signed v2. Graciela's portal showed "Qué cambió desde la versión 1"; Kwame's plan read "v2 final".

### Act 6 — Approvals

Open Approvals: Rosalía's visit(s). Approve one; send the 1 h 52 min one back with "Session ran 22 minutes past the booking — add why in the note."

**Done when:** the approved one leaves the queue; the sent-back one reaches Rosalía.

**Outcome: done, with a fix.** At 4:44 AM Approvals read "1 visit needs your review": Rosalía's visit 1, "Sat, Dec 12 · 2:34–4:39 AM · 2 h 5 min · 2 h", "Address not on the map and 1 more". The pane left out Rosalía's miles reason and the $4.75 parking: #064, fixed. It now reads "Miles claimed 14.0 mi · $9.80 · Typed 26.0 mi, less the 12.0 mi usual commute" and "Parking $4.75 · Receipt · Estacionamiento en la calle Yosemite, Madera". The session did not run 1 h 52 min; it ran 39 minutes past the 2:30–4:00 booking. So Kwame sent it back with "Session ran 39 minutes past the booking — add why in the note." Approvals then read "No visit is waiting for review. 1 visit is back with the consultant." Rosalía added why and signed again (P05 act 8). Kwame double-clicked Approve visit: one approval, and "All caught up". The pane still read "Consultant's explanation · Rosalía Méndez did not add one.", because the answer went in the note as he asked. Not filed. Only one of Rosalía's visits was waiting at 4:44, so "approve one, send one back" was done on the same visit. Visit 2 reached review at 5:27 AM; its review is not in the log.

### Act 7 — He approves his own visit by mistake

He delivered a visit himself and tries to approve it.

**Done when:** it is refused with words that say why and who can approve it.

**Outcome: done after fixes #081 and #082.** Kwame scanned Mateo's card at 5:35:02 (checked in 0.5 s from the scan, 0.8 s from the tap) and checked out at 6:05: "30 min · Bills 0.5 h". His note could not be signed: nothing on the plan happened, and "Target behaviors seen" said "Answer this before you sign" with no honest answer (#081, fixed: "None of these happened"; the signed note reads so). The sign dialog read "1 check is flagged · Address not on the map" and "the 0.5 hours stay as recorded". In the office app his Approvals read "1 visit needs your review" with a badge, and showed his own visit. My first step pressed Approve on the visit already open in the pane, Rosalía's 4:43–5:26 visit: that approval is real and allowed (he is her supervisor) and is recorded as P05's visit 2 review. On his own visit, Approve visit answered "You cannot approve your own visit. Ask another BCBA": it says why, but Sierra Foothill has no other BCBA (#082, fixed). Now his Approvals reads "No visit is waiting for your review" and "Nothing waits for you. Your own visit waits for another BCBA or an Owner.", with no badge and no Approve button; Delphine's reads "1 visit needs your review" with his visit; the refusal, if reached, reads "You cannot approve your own visit. Another BCBA or an Owner approves it."

---

## What only this persona proves

A plan's whole life — template, review, send, change request, version 2, signatures, the card — and a supervisor's approval judgement.

---

## Standing checks

**Wrong moves.** (1) Approve his own visit (act 7). (2) Edit a section after sending for signatures. (3) Press Send twice.

**Reload and deep link.** Reload the plan editor mid-edit; open v1's address after v2 exists — it must still be v1.

**Dates.** Sign-by date 7 days out crossing a weekend; review due in 12 months.

**Money and units at the edges.** Units the 1 h 52 min visit bills at hour units vs the booking.

**The other side.** Graciela in the portal (P06).

**Without a mouse.** Act 6 by keyboard.

**Somebody else's data.** Open a T&K plan id under Sierra Foothill; search Plans for "Alvarado".

---

## Verification

| | Result |
| --- | --- |
| Acts completed | 7 of 7 |
| Issues filed | #026, #027, #028, #030, #031, #032, #064, #081, #082 (9) |
| Issues fixed and confirmed | all nine, each re-proved on the screen that found it (#031 by Kwame's own "Forgot your password?") |
| Issues blocked, and on what | none |
| Screens scored | staff Today, Plan editor, Settings › Plan templates (rows tagged P04 in rating.md). Approvals (scored after the run, with #078 and #082). Still `—`: Client: Plans |
| **Not checked** | wrong move 2 (edit a section after sending; the Send dialog says "The words lock while signatures are collected"); reload the plan editor mid-edit (only a reload after saving); open v1's address after v2 exists; the 12-month review date; act 6 by keyboard (it was clicked); a T&K plan id under Sierra Foothill and a Plans search for "Alvarado"; the emails from the resend at 2:07 and the v2 send; the card printed (only its preview); Graciela seeing her request answered in the portal (P06); a 1 h 52 min visit (the real one ran 2 h 5 min) |

---

## Run log

- 2026-12-12 1:47 AM PST — Teddy booked tonight's visits: Rosalía 2:30–4:00 and 4:40–5:25, Kwame 5:35–6:05 (check-in uses the real clock). Kwame: invitation, two-step, Today "Nothing needs you" (#026).
- 1:48 — Today task "has no plan yet · Start a plan". Act 2 started.
- 1:49–1:55 — Act 2: four sections filled; #027 named buttons, #028 "SF".
- 1:55–1:58 — Act 3: Delphine sent it back; Kwame fixed step 2 and asked again; Delphine marked it reviewed.
- 1:58–2:04 — Act 4: #030 Clinical supervisor signer; #031 migration reset passwords. Sent with sign-by Dec 19 by double-click: one send, one email.
- 2:06–2:07 — Act 5: Graciela's request; back to draft, step 2 changed, answered, sent again.
- 2:08–2:12 — Kwame (after a password reset), Delphine and Graciela signed v1.
- 2:13–2:16 — #032: template got a Target behaviors table; v2 started, sent and signed by all three. v2 final.
- 2:18 — Committed "CLIENT-02 VISIT-08 VISIT-11: P04 part 1, Kwame's plan from no plan to signed v2" (fe1b15f), shipped in PR #109.
- 4:44–4:45 — Act 6: #064 costs in the review pane; sent back with the 39-minute comment.
- 4:48 — Approved Rosalía's re-signed visit, double-click, one approval.
- 5:28 — Kwame signed in to the consultant app (the step's first try used the wrong password: "That email and password don't match. Check them, then try again.").
- 5:35 — Kwame scanned Mateo's card: checked in 0.5 s from the scan.
- 6:05 — Checked out, 30 min, 0.5 h. The note could not be signed with no behavior seen (#081); fixed; signed 6:08 with "None of these happened".
- 6:09 — Approvals: Approve pressed on Rosalía's visit 2 (allowed, recorded). His own visit: "Ask another BCBA" (#082).
- 6:14 — #082 fixed and re-proved as Kwame and as Delphine.
