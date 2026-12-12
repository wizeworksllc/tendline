# P09 — Ernesto Villaseñor · Puentes Conductuales del Valle

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** done
**Run:** 2026-12-12, 3:22–4:28 AM PST (America/Los_Angeles), persona stack (machine clock Pacific)
**Role and door:** Owner of a **Spanish-first** agency with **every add-on on** (AI pack, phone integration, payroll direct)

## Account

| Field | Value |
| --- | --- |
| Email | `p09.ernesto@puentes.test` |
| Password | `persona-run-password-2026` |
| Agency slug | `puentes-conductuales-del-valle` |
| Default language | Spanish |
| Staff app | `app.puentes-conductuales-del-valle.localhost:3180` |
| Consultant | Yesenia Carrillo Ávalos, `p09.yesenia@puentes.test`, Consultora de conducta, Delano, (661) 555-0218 |
| Operator who set it up | Avery Lane (seeded platform admin, `avery@ops.tendline.test`) |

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

**Outcome: done, with a fix.** On his phone (390 px) Ernesto booked a walkthrough at `tendline.localhost:3185`. That page is English ("Book a walkthrough"); he wrote in Spanish, and Walkthroughs showed his words as typed: "Ocho de mis nueve empleados leen primero en español. ¿Todo sale en español — pantallas, correos y PDF?…". Avery marked it answered. New tenant read "The agency starts in Setting up, with its four addresses added…" (the #012 fix held on a new tenant). Avery chose Spanish; the short name offered was `puentes-conductuales-del-valle`; the four addresses came verified. Avery turned on AI pack, Phone integration and Direct payroll export, invited Ernesto and went live: "Live since Dec 12, 2026". The invitation came in Spanish: "Elija su contraseña · Puentes Conductuales del Valle le creó una cuenta. Elija una contraseña para entrar… El enlace sirve por 24 horas." In act 3 the AI pack turned out to do nothing on a server with no AI model, and the console had not said so: #051, fixed. Each switch now warns, for example "No AI model is set up on this server. On, the agency sees nothing new until one is." The persona stack now runs test drivers for AI, phone and payroll.

### Act 2 — Spanish by default

**Done when:** every screen he opens is Spanish without a switch; record each English word.

**Outcome: done, with fixes; one gap open (#056).** Ernesto never chose a language. Set password ("Cree su contraseña"), two-step ("Active el acceso en dos pasos") and Today ("Sábado, 12 de diciembre · No hay visitas programadas hoy.") were Spanish. He filled General and Marca (colour #5B3F8C, "8.3:1"), and added Kern RC with both services at $104.50 and $121.00 an hour. English words, and what became of each:

- "Ernesto Villaseñor, Owner" in the Supervisor list, and "Propietario" in the sidebar while sentences said "Dueño": #053, fixed ("Dueño" everywhere).
- "jose-angel-foto.jpg — unsupported type": #052, fixed.
- The sign dialog: "The note locks", "4 checks are flagged", "12.6 mi go in for pay", "Nothing else changes": #060, fixed.
- "No results." in a type-to-pick list: #057, fixed to "Nada coincide. Revise cómo lo escribió."
- "You can't change your own roles. Ask another Owner or Operations manager": #062 (the rule fixed); the English sentence is #056.
- The AI pack's refusals, such as "No words were heard…" (not seen on screen): #055, fixed.
- About 495 other API refusals are English only: #056, open, blocked on scope.
- The AI note check's finding on Approvals ("…is short. Say what was done…"): the test model writes it in English (#055 notes this). A real model is told the language.
- The service name "Focus Based Services" stays English on Spanish screens. Not filed.

Fixed in passing, with no issue: "1 cosa lo necesita" now reads "1 cosa necesita su atención"; "Todas las referencias tienen respuesta" now reads "Todos los referidos tienen respuesta"; "a las 4:05 a. m.." lost its extra dot.

### Act 3 — Referral from a PDF

**Done when:** the fields are filled and he checks each before adding.

**Outcome: done by keyboard, with a fix.** When Agregar referido opened, the PDF box had focus: "Llenar el formulario con el PDF del referido · PDF de hasta 20 MB. El paquete de IA lo lee; el PDF no se guarda." Wrong move 1: he chose `jose-angel-foto.jpg`. The box said "unsupported type" in English (#052, fixed). Now: "jose-angel-foto.jpg no se puede agregar aquí. Revise los tipos de archivo arriba." Enter opened the picker again. The Kern RC PDF gave "Se llenaron 12 campos con el PDF. Revise cada uno antes de agregar el referido." The AI set Idioma en casa to Inglés and Servicio to crisis. He changed them to Español and Focus Based Services, checked the rest and added it. The list showed "José Ángel P. · Nac. 2016 · FBS · Quedan 68 h para responder", due "el final del lun, 14 de dic". He accepted it 4 minutes later: "Respondido en 4 min".

### Act 4 — The dictated note

As one of his consultants on the field app.

**Done when:** empty fields fill from the words; it says it was drafted from dictation.

**Outcome: done after fixes #054, #059, #060.** Ernesto invited Yesenia (the email was Spanish). He put them on José's team, added authorization KRC-062-4471 (60 h, 1 dic 2026 to 31 may 2027) and booked 3:45–5:00 AM. Yesenia checked in by hand at 3:44: the card is not printed yet. The note said "Esta nota ya no se puede cambiar", which was false: FBS had no note form (#054, fixed). Booking now warns "Focus Based Services aún no tiene plantilla de nota…". Ernesto added "Nota de sesión FBS", and the note opened with "Dictar la nota". Dictation filled Narrativa and said "Redactada a partir del dictado. Lea cada respuesta antes de firmar." The words were the test speech driver's fixed text ("Trabajamos en pedir ayuda con palabras…"), not the script's "Llegué a las tres y diez…". The line also read "Se llenaron 1 campo con sus palabras" (plural verb with 1; not filed). After check-out the miles could not be reached (#059, blocker, fixed). Yesenia entered 12.6 mi, "Con el contador de viaje del carro…". The sign dialog was English (#060, fixed). Ernesto sent the visit back: "Contesta si hubo crisis durante la visita. Si no hubo, marca No." Yesenia re-signed in a Spanish dialog: "Firmada 4:16 a. m. por Yesenia Carrillo Ávalos". Ernesto approved it.

### Act 5 — A call to log

**Done when:** the call shows with its number and length and is logged to José.

**Outcome: done, with a fix; #057 open.** Ernesto put Yesenia on call ("Sáb 12 a. m. a dom 12 a. m."). Their languages said only "Inglés". Typing "Esp" and pressing Enter added nothing (#057, open, a Silica change). He opened the list, clicked Español and saved: "Inglés, Español". The test phone driver rang Yesenia's phone at 4:04 for 6 minutes. Calls to log showed "+16615550187". The log form looked live and offered "Usar 1 minuto" next to the real 6 (#058, fixed). Now: "(661) 555-0187 · 4:04 a. m. · 6 min · Sonó a Yesenia Carrillo Ávalos", and the form band reads "Llamada terminada · 06:00". Yesenia logged it to José: "Llamada guardada". On José's Crisis calls tab Ernesto saw "Atendida por Yesenia Carrillo Ávalos · 6 min", caller "La mamá, Rocío Domínguez · (661) 555-0187", "Se calmó por teléfono", follow-up visit by Yesenia.

### Act 6 — Payroll to the provider

**Done when:** "Send to" goes once; the notice names the provider's reference.

**Outcome: partly done; the send is blocked by date.** Ernesto opened a pay period for Dec 1–15 (it offered Nov 28–Dec 11). It read "1 persona · 1 visita · 0.43 horas · 12.6 millas" and paid the miles $0.00 (#061, blocker, fixed). Now it says "12.6 millas no tienen tarifa por milla" and offers no export. He followed "Fijar la tarifa por milla" and set $0.70 from Dec 1. The line became $8.82 (12.6 × $0.70 = $8.82 by hand). The period is "Abierto hasta el 15 dic", so there is no export or "Send to" yet. The provider's reference was not checked.

### Act 7 — He turns the AI pack off

Asks the operator to turn ai_pack off.

**Done when:** the PDF fill and dictation disappear, and nothing breaks.

**Outcome: done for the PDF fill; dictation not checked.** Avery turned AI pack off in the console: on before, off after, with no confirm step. Ernesto's Agregar referido had no PDF box and no AI words, and the page threw no errors. Yesenia's Dictar la nota was not reopened with the pack off. Then, as Ernesto, the isolation check: Clientes search "Ybarra" said "Ningún cliente coincide." A deep link to Sierra Foothill's Ybarra client said "No encontramos esa página · El enlace puede ser antiguo, o el expediente no está en esta agencia." Quick search (Ctrl K) for "Ybarra" said "Sin resultados. Pruebe un apellido o un UCI." He changed his own title. Save said "You can't change your own roles…", and as the only Owner nobody could fix it for him (#062, fixed). His record now reads "Dueño y director clínico.", (661) 555-0412, "Inglés, Español", at 1440 and 360 px.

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
| Acts completed | 6 of 7 done; act 6 partly done (the period is right; export and "Send to" wait for Dec 15) |
| Issues filed | #051 to #062 (12) during the run; #079 and #080 while scoring after it |
| Issues fixed and confirmed | 10: #051, #052, #053, #054, #055, #058, #059, #060, #061, #062. #055's screen proof is partial: the test model still writes the note check's finding in English |
| Issues blocked, and on what | #056 the API's English refusals (about 495): scope. #057 Enter-to-pick in type-to-pick lists: scope (a Silica change; its English "No results." part is fixed) |
| Screens scored | 5, scored after the run from pictures at 1440 and 360 px in Spanish: Visits Día and Lista (#079, fixed: the page scrolled sideways), Archivo de nómina, Idioma, Sin acceso (#080, fixed). The screens he opened during the acts were not scored then |
| **Not checked** | Payroll export, "Send to" and the provider's reference (the period ends Dec 15); wrong move 2, send payroll twice (same reason); wrong move 3 on screen (the test speech driver always hears words, so "No words were heard" never showed); dictation after the AI pack went off; whether the AI pack was turned back on (NOT FOUND IN LOG); the script's own dictated words (the driver gives fixed text); the agency website and its referral form; a Spanish family's emails and portal (no family was added); the visit on Kern RC's worksheet after approval; card scan timing (no printed card); dark-mode check |

Recorded along the way:

- **Referral to reply:** the screen gave 68 h, due "el final del lun, 14 de dic"; it took 4 min.
- **Card scan to checked in:** not checked. Yesenia checked in by hand at 3:44, reason "La tarjeta no está aquí".
- **Visit to billed:** approved by Ernesto. The worksheet line was not checked.
- **Units and money:** visit 3:44–4:10, 26 min. Approvals shows 0.5 h; payroll shows 0.43 h. Miles 12.6 × $0.70 = $8.82, the same as the screen. Money is written US style, "$104.50", "$8.82", not "1.234,50".
- **Dates:** Spanish, "Sábado, 12 de diciembre", "sáb, 12 de dic", "1–15 de dic de 2026", "12 dic 2026". Times read "3:44 a. m.".
- **Reload mid-dictation:** the recording was dropped; the answer already in Próximos pasos stayed.
- **Emails and notices:** both invitations (Ernesto, Yesenia) found in Mailpit, in Spanish. Yesenia's Hoy showed "1 aviso nuevo" when the visit came back. Others not checked.

---

## Run log

- 2026-12-12 3:22 AM PST: started. Ernesto booked a walkthrough on his phone; Avery made the agency in Spanish.
- 3:23: Act 1. Three add-ons on, Ernesto invited, live; the invitation in Spanish.
- 3:24–3:28: password, two-step, Today in Spanish; General, Marca #5B3F8C, Kern RC and two services.
- 3:29–3:31: no PDF fill on a server with no AI model; #051 console warning; test drivers added to the persona stack.
- 3:32–3:36: Act 3 by keyboard. JPEG refused in English, #052; the PDF filled 12 fields; referral added at 3:36.
- 3:37–3:42: Yesenia invited (Spanish email); #053 "Owner"; José accepted in 4 min; team, authorization, visit 3:45–5:00.
- 3:43–3:49: Yesenia checked in by hand at 3:44; no note form, #054; Ernesto added "Nota de sesión FBS".
- 3:50–3:53: dictation filled Narrativa; #055; reload mid-dictation kept the typed answer.
- 3:57–4:03: Yesenia on call; languages, #057.
- 4:04–4:08: Act 5. The call at 4:04, 6 min; #058; logged to José and seen on his Crisis calls.
- 4:08–4:16: payroll needed an approved visit; check-out, miles #059, sign dialog #060; sent back; re-signed 4:16.
- 4:16–4:21: Act 6. Approved; period Dec 1–15; #061; rate $0.70, $8.82. Export waits for Dec 15.
- 4:24–4:25: Act 7. Avery turned AI pack off; the PDF fill was gone. Isolation: "Ybarra" found nothing three ways.
- 4:26–4:27: #062; Ernesto's title "Dueño y director clínico", phone and languages saved.
- 4:28–4:32: typecheck, lint, tests; PR #111 opened at 4:32 and merged at 4:49 AM.
