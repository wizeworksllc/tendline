# P05 — Rosalía Méndez · Sierra Foothill Behavior Partners

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** done
**Run:** 2026-12-12, 1:58 to 5:27 AM PST (America/Los_Angeles), persona stack. Visits booked 2:30–4:00 and 4:40–5:25 AM, not 3:30–5:00 PM, because check-in uses the real clock.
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

**Outcome: done, with two fixes.** At 360 px Rosalía set the password from the "Set your password" email, signed in and turned on two-step. The invitation opened the office app, and Today said nothing about where to check in: #029, fixed. Today now reads "Check in to your visits on your phone · Open the visit app on your phone and add it to your home screen. Your visits, notes and mileage are there: field.sierra-foothill.localhost:3181". Rosalía followed it and signed in. In Me, Language › Español. Hoy read "Sábado, 12 de diciembre · Sincronizado · Siguiente · 2:30 a. m. · Mateo Y. · Behavior Management Consultant · Hogar · Programada 2:30–4:00 a. m. · Registrar llegada". The service name stays English because the agency typed it so. A phone set to dark changed nothing. At 360 px the date was cut to "Sábado, 12 de dicie…": #035, fixed (short day under 640 px).

### Act 2 — Check in by card

**Done when:** checked in within 3 s of the scan; the time and place checks shown.

**Outcome: done.** At 2:34:02 AM Rosalía tapped Registrar llegada and the camera saw Mateo's printed card (SIER-A4YM). Checked in 1.9 s after the scan (1879 ms), 3.9 s after the tap (measured by the step script). The visit read "Visita en curso · Sincronizado · llegada 2:34 a. m. · La dirección no está en el mapa · Su supervisor revisa esta visita." The checks listed at check-out: "Tarjeta escaneada en la llegada · La dirección no está en el mapa · Llegada registrada a tiempo · Dentro de las fechas de la autorización". The place check could not pass: this stack has no map lookup.

### Act 3 — During the visit

Count behaviors, time the tantrum, read the plan steps.

**Done when:** the counts stay after a reload.

**Outcome: done, with a fix.** Counted 2 Elopement and 1 Aggression toward others; the counts stayed after reloads. The tantrum timer started at 2:34:59 AM was gone by 2:43 ("Medir tiempo", 0), with no word: #043, fixed (the running timer is kept on the phone). Re-proved: started 2:44:17 AM, reloaded at 3 minutes ("Parar · 3 min 03 s"), stopped 2:51:19 AM: "Tiempo: 7 min 00 s", still there after another reload. Then + once: Tantrum over 5 minutes 1. Reading the plan steps during the visit: NOT FOUND IN LOG.

### Act 4 — Lose the signal

Turn the network off, write half the note, check out.

**Done when:** the outbox shows what waits; with the network back it sends by itself and nothing is lost.

**Outcome: done, with a fix; check-out with no signal not done.** With the network off, "Escribir nota" opened a browser error page on the dev server. On the production build (port 3191), "Escribir nota" and "Terminar visita" both went to Por enviar, which said "Todo está enviado · Nada espera en este dispositivo." Rosalía could neither write the note nor end the visit: #050, fixed. Re-proved on the production build at 360 px, network off: the note opened on the visit with the cursor in it, the typed sentence showed "Guardado" (dev showed "1 por enviar" and "Guardado en este dispositivo"). "Terminar visita" asked "¿Terminar la visita con Mateo Y. sin señal?" Rosalía pressed "Seguir con la visita". With the network back the bar read "Sincronizado" and the sentence reached the office (note v1, checked read-only). The check-out itself was done later, with signal.

### Act 5 — Check out, mileage, parking

**Done when:** the miles less the commute and the $4.75 parking show with the receipt.

**Outcome: done, with a fix.** At 4:32 the check-out read "1 h 59 min · Se factura: 2 h si registra la salida ahora". No road distance ("Escriba sus millas con Cambiar"), so Rosalía typed 26 miles with "Con el contador de viaje del carro, de mi casa en Fresno a Madera." It paid 26.0 mi, $18.20: the 12-mile commute did not come off, and no screen could set one. #063 (blocker), fixed. Delphine typed 12 in "Usual commute, miles" on Rosalía's record ("Usual commute 12.0 mi"). The card then read "De su casa a Mateo Y. 26.0 mi · Menos su trayecto habitual − 12.0 mi · Reclamadas 14.0 mi · Pago por este viaje $9.80", the hand sum. Parking: Estacionamiento, $4.75, note "Estacionamiento en la calle Yosemite, Madera", photo recibo-estacionamiento-madera.jpg. Rosalía double-clicked Guardar gasto: one row, "$4.75 · Recibo". "2 h 4 min" broke across lines at 360 px; fixed, no issue filed. Checked out at 4:39: 2 h 5 min, billed 2.00 h.

### Act 6 — Sign the note

**Done when:** the note locks and says whether it went to review.

**Outcome: done, with a fix to an earlier fix.** The note reached "3 de 3 listos". Note text typed: the file's first two sentences plus "Al final, Mateo pidió un descanso con su tarjeta en vez de correr hacia la puerta." The file's last two sentences were not typed. Target behaviors seen: Elopement and Tantrum over 5 minutes ticked; Aggression (counted 1) not ticked. Firmar y enviar opened "¿Firmar la nota de Mateo Y.? · La nota se bloquea · La visita va a la oficina para revisión · Se factura solo después de aprobarse. · 2 verificaciones están marcadas". It read "9.80." with no "$" and "…mapa; Millas…": a slip in #060's fix, fixed and recorded on #060. Rosalía double-clicked the sign button: one signature. The note read "Firmada y enviada a revisión · La oficina revisa la visita ahora. Si se la devuelven, la verá aquí."

### Act 7 — The torn card

Check in by hand at visit 2.

**Done when:** the visit is flagged MANUAL and the office is told to reprint the card.

**Outcome: done.** Visit 2, 4:40–5:25. Wrong move: check-out before check-in went to the visit page, "Programada 4:40–5:25 a. m.", with nothing checked out. Wrong move: a menu QR gave "Ese código no es de una tarjeta de cliente. Escanee el código del reverso de la tarjeta del cliente." Rosalía chose "¿No puede escanear? Registre la llegada a mano". With no reason, the form said "Elija por qué no puede escanear". Reason "El código no se puede escanear", words for the supervisor "La tarjeta está rota a la mitad; la mamá la pegó con cinta y el código no se lee." (not the file's words). Checked in 4:43; the visit read "Tarjeta no escaneada: registro manual". Teddy's Notices: "A visit was checked in by hand without the card. Reprint the card · M.Y. · New · Today, 4:43 AM". It opens Mateo's card tab with Print card. Checked out 5:26. Miles changed from 0.2 (the test's two GPS points, both at Mateo's home) to 0 with "Fue en la misma casa que la visita anterior. No manejé." The sign dialog read "3 verificaciones están marcadas · Tarjeta no escaneada: registro manual. La dirección no está en el mapa. Millas cambiadas a mano." and "las 0.75 horas". Signed. Hoy: visit 1 "Verificada", visit 2 "Por revisar", "Esta semana 2.8 horas" (2 h 5 min + 43 min = 2 h 48 min).

### Act 8 — Sent back

After Kwame sends visit 1 back (P04 act 6), read why and answer it.

**Done when:** she finds it from Hoy, adds why, signs again.

**Outcome: done, with a fix.** At 4:46 Hoy read "1 aviso nuevo" and "Notas por terminar 1 · Mateo Y. · Devuelta · Hoy". The 2:30 AM visit sat under "Más tarde hoy" with "Pendiente de usted": #065, fixed ("Más temprano hoy"). The note read "Dr. Kwame Asante-Lindqvist devolvió esta visita, sáb, 12 de dic · “Session ran 39 minutes past the booking — add why in the note.” · Corrija la nota y fírmela de nuevo. La versión firmada queda archivada." Rosalía added "La sesión se alargó 39 minutos porque Mateo intentó salir otra vez a las 3:55 y me quedé hasta que estuvo tranquilo y su mamá pudo seguir sola." The re-sign dialog read "Reemplaza la nota que la oficina devolvió, que queda archivada." and "$9.80." Signed: "Firmada 4:48 a. m. por Rosalía Méndez"; Hoy "Por revisar". Kwame approved it at 4:48 (P04 act 6).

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
| Acts completed | 8 of 8 (act 4's check-out with no signal not done; act 3's plan steps not found in the log) |
| Issues filed | #029, #035, #043, #050, #063, #065 (6); plus a second confirmation on #060 (a slip in its fix) |
| Issues fixed and confirmed | all six. #035 was re-proved on P07's phone in English ("Sat, Dec 12"), not again in Spanish |
| Issues blocked, and on what | none |
| Screens scored | staff Today, consultant Today, Me, Sign in / Set password / Two-step (rows tagged P05 in rating.md). Visit in progress, Check out and mileage, Session note, Waiting to send, Notices, and staff Approvals (#078 found while scoring). Still `—`: Check in: scan card and Check in by hand, because a done visit no longer opens them and they were not pictured at 1440 px during the run |
| **Not checked** | check-out with no signal; the plan steps on the visit screen; reload mid-note; the note's address signed out; the week's hours across Sunday (seen on Saturday only); thumb reach and tap sizes on a real touch screen (clicks at 360 px only); a field-app search for "Alvarado" and a T&K visit id; visit 1 reaching a worksheet line; an email to Rosalía when the visit came back (Hoy's "1 aviso nuevo" was seen); the sentence typed offline on port 3191 reached the office, but the note later held the sentences typed on port 3181 instead, not followed up |

### The numbers

| Record | Result |
| --- | --- |
| Card scan to checked in | 1.9 s from the scan (1879 ms), 3.9 s from the tap, 2:34 AM; promise under 3 s met from the scan. Kwame's at 5:35: 0.5 s |
| Units billed for 1 h 52 min | not run as 1 h 52 min. The real visit ran 2:34–4:39, 2 h 5 min against 2:30–4:00, and bills 2 h ("Se factura: 2 h", Approvals "2 h 5 min · 2 h"). Visit 2, 43 min, bills 0.75 h |
| Mileage paid against hand sum | (26 − 12) × $0.70 = $9.80; screen $9.80 after #063 (was $18.20). Parking $4.75 separate, with receipt |

---

## Run log

- 2026-12-12 1:58 AM PST — Set password from the email at 360 px; signed in; two-step. Today did not point to the visit app (#029).
- 2:02 — #029 fixed; visit app; Español; Hoy in Spanish; dark changes nothing. #035.
- 2:34 — Act 2: card scan, checked in 1.9 s.
- 2:34–2:51 — Act 3: 2 and 1 counted; timer lost (#043), fixed, 7 min 00 s across a reload; + once.
- 3:14–3:56 — Act 4: no signal; #050 fixed and re-proved on the production build; the sentence reached the office.
- 4:32–4:39 — Act 5: 26 mi paid $18.20 (#063); commute set to 12; $9.80; parking $4.75, one row after a double-click; checked out 4:39.
- 4:39–4:40 — Act 6: signed once after a double-click; "$" slip on #060 fixed.
- 4:40–4:43 — Act 7: check-out first and a menu QR refused; by hand at 4:43; Teddy's reprint notice.
- 4:46–4:48 — Act 8: #065; added why; re-signed 4:48; Kwame approved.
- 5:24–5:27 — Visit 2: checked out 5:26, miles 0, note signed; "Esta semana 2.8 horas".
- 6:09 — Kwame approved visit 2 in Approvals (P04 act 7); its review pane now reads "Rosalía Méndez added no other note. The reasons given are under Checks." (#078).
