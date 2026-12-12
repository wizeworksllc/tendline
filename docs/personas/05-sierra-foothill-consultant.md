# P05 — Rosalía Méndez · Sierra Foothill Behavior Partners

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** not started
**Run:** —
**Role and door:** Consultant on a phone, in Spanish, from the invitation email: a real visit end to end

## Account

| Field | Value |
| --- | --- |
| Email | `p05.rosalia@sierra-foothill.test` |
| Password | `persona-run-password-2026` |
| Agency | Sierra Foothill Behavior Partners |
| Device | Phone, 360 px, Spanish |

## The person

Rosalía Méndez, 29, she/her. Behavior consultant for four years, bilingual, reads Spanish first. Drives 120 miles on a heavy day between Madera and Chowchilla.

**Technical level.** Phone-native; has never used a laptop at work. Will not read a long screen in a parked car.

**What she is nervous about.** Losing a note she wrote with no signal, and being flagged for a visit she really did.

**What made her look today.** Her invitation, and Mateo's first visit on her week.

## The business

Sierra Foothill. 5 visits a day, 1 to 2 hours each; signal drops on Avenue 12 and in two group homes.

- **Inconvenient for the software:** the client's card is torn at one home, so she checks in by hand; and a session runs **1 h 52 min** against a 1 h 30 min booking.

## The data

### The visit

Mateo, at `2207 Pecan Ave, Madera`, booked 3:30 PM – 5:00 PM. She checks in at 3:34 PM by scanning the card, counts 2 elopement attempts and 1 aggression, a 7-minute tantrum, checks out at 5:26 PM.

### The note (in her words)

`Mateo estaba tranquilo al llegar. Cuando su mamá apagó la tele, intentó salir por la puerta de atrás dos veces; usamos la cobija azul y el paso 2 del plan funcionó. Pegó una vez a su hermana a las 4:40. Practicamos "primero/después" con la tableta.`

### Mileage and an expense

From home in Fresno (12 miles usual commute) to Madera: about 26 miles. Expense: parking $4.75, photo of the receipt.

### A second visit with a torn card

At the next client (any of hers): "Card damaged" by hand, words for the supervisor: `La tarjeta está rota a la mitad; la familia la guardó en el refri.`

---

## What must exist at the end

| Item | What it must have |
| --- | --- |
| Visit 1 | Checked in by card, behaviors counted, checked out, note signed in Spanish, mileage and parking, sent to review or approved |
| Visit 2 | Checked in by hand with the reason, flagged, note signed |
| The outbox | One step made with no signal, sent by itself when the signal came back |
| Her app | In Spanish throughout, except what people typed |

**Working end to end:** a visit a supervisor and a Regional Center can trust, done on a phone.

---

## The run

### Act 1 — Sign in on her phone and switch to Spanish (spine at speed)

**Done when:** Hoy shows Mateo's visit in Spanish.

### Act 2 — Check in by card

**Done when:** checked in within 3 s of the scan; the time and place checks shown.

### Act 3 — During the visit

Count behaviors, time the tantrum, read the plan steps.

**Done when:** the counts stay after a reload.

### Act 4 — Lose the signal

Turn the network off, write half the note, check out.

**Done when:** the outbox shows what waits; with the network back it sends by itself and nothing is lost.

### Act 5 — Check out, mileage, parking

**Done when:** the miles less the commute and the $4.75 parking show with the receipt.

### Act 6 — Sign the note

**Done when:** the note locks and says whether it went to review.

### Act 7 — The torn card

Check in by hand at visit 2.

**Done when:** the visit is flagged MANUAL and the office is told to reprint the card.

### Act 8 — Sent back

After Kwame sends visit 1 back (P04 act 6), read why and answer it.

**Done when:** she finds it from Hoy, adds why, signs again.

---

## What only this persona proves

A real visit on a phone, in Spanish, with no signal partway: scan, count, note, miles, sign, sent back, fixed.

---

## Standing checks

**Wrong moves.** (1) Press "Firmar y enviar" twice. (2) Scan a QR that is not a card (a restaurant menu QR). (3) Check out before checking in on visit 2.

**Reload and deep link.** Reload mid-note; open the note's address signed out.

**Dates.** A visit that ends after 5 PM; the week's hours across Sunday.

**Money and units at the edges.** 1 h 52 min at hour units (record what bills); 26 mi − 12 mi commute × $0.70 = $9.80.

**The other side.** Kwame sees her answer in Approvals.

**Without a mouse.** Thumbs at 360 px: every tap target in the visit and the note.

**Somebody else's data.** Search clients in the field app for "Alvarado"; open a T&K visit id.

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

### The numbers

| Record | Result |
| --- | --- |
| Card scan to checked in | |
| Units billed for 1 h 52 min | |
| Mileage paid against hand sum | |

---

## Run log
