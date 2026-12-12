# P07 — Jamal Whitaker-Bey · Sierra Foothill Behavior Partners

**Version:** 1.0
**Author:** Claude, for Brandon Korous
**Last Updated:** 2026-12-12

**Status:** done
**Run:** 2026-12-12, 2:20–2:40 AM PST (America/Los_Angeles)
**Role and door:** Consultant on the crisis line, on call overnight, on a phone

## Account

| Field | Value |
| --- | --- |
| Email | `p07.jamal@sierra-foothill.test` |
| Password | `persona-run-password-2026` |
| Agency | Sierra Foothill Behavior Partners |

## The person

Jamal Whitaker-Bey, 33, he/him. Former psych tech, six years in crisis work, takes the on-call phone two nights a week.

**Technical level.** Good on a phone; at 11:40 PM with a parent screaming on the line he has one hand and no patience.

**What he is nervous about.** Not having the client's plan in front of him during a call, and forgetting to log the call afterwards.

**What made him look today.** His invitation and his first on-call shift on the roster.

## The data

- Roster: Jamal on call Friday 5:00 PM to Saturday 8:00 AM; a gap Sunday 2:00 AM – 6:00 AM nobody covers.
- The call: **11:40 PM**, Graciela Ybarra, Mateo ran out the back gate and is on the sidewalk. Steps 1, 2 and 4 tried; ended "Resolved by phone" after 18 minutes. Follow-up: a visit Monday by Rosalía.
- What happened, in his words: `Mom called 11:40, Mateo out the back gate after the TV went off, standing on the sidewalk on Pecan. Talked mom through steps 1, 2 and 4. Blanket was in the wash; used his grandfather's mariachi playlist. Back inside 11:52, calm by 11:58.`

---

## What must exist at the end

| Item | What it must have |
| --- | --- |
| The roster | His shift, the Sunday gap shown as a gap |
| The call | Logged in crisis mode with the steps ticked, 18 minutes, the follow-up visit |
| Kwame's morning | The call on Kwame's Today and on Mateo's Crisis calls |

**Working end to end:** a crisis call handled with the plan on screen, logged, and seen by the BCBA the next morning.

---

## The run

### Act 1 — Sign in, find his shift (spine at speed)

**Done when:** the app shows he is on call until 8 AM.

**Outcome: done, with a fix.** The roster was empty, so Teddy set it first: Jamal Fri 5 PM–Sat 8 AM, Kwame Sat 8 AM–Sun 2 AM, Jamal Sun 6 AM–Mon 8 AM. Add shift stopped working after a typed date: #034, fixed. The page showed "Sun 2 AM to Sun 6 AM · Nobody on call · Needs someone". Jamal set his password from the invitation, two-step, and staff Today sent him to the visit app (#029). On the phone, Crisis read "You are on call · Until 8:00 AM · (559) 555-0199". But the list was empty and said "Check the spelling": Mateo has a card with the crisis line but only the consulting service, so the person on call could not see him. #033, fixed: Teddy's client record now warns "The crisis line can't find Mateo", she added Crisis behavior management, and Jamal's list showed Mateo Y.

### Act 2 — The call comes

Open Crisis, find Mateo, start the log.

**Done when:** the plan steps are on screen before anything is typed.

**Outcome: done, with a fix.** Searched "mateo", opened Mateo Y.: the four H.E.L.P. steps of plan v2, step 1 marked "Current step", were on screen before anything was typed. At 360 px the call bar crushed "MY" into the Send a consultant button: #038, fixed.

### Act 3 — During the call

Tick steps as tried, type what happened.

**Done when:** the steps show "Tried at" times.

**Outcome: done.** Ticked steps 1, 2 and 4; each read "Tried at 2:28 AM" and step 3 became "Current step". Typed the caller and what happened as written.

### Act 4 — His phone locks mid-call

Close the tab and reopen the log for Mateo within the 12 hours.

**Done when:** what he typed is put back.

**Outcome: done, with a fix.** Closed the browser and opened Mateo again: the caller, Elopement, the three ticked steps and every word of what happened came back, "Saved on this device at 2:28 AM". The call clock had restarted at 00:01: #036, fixed; re-proved 00:03 → closed → 01:10 a minute later.

### Act 5 — End call and save

**Done when:** the call is saved with 18 minutes and the follow-up assigned to Rosalía.

**Outcome: done.** Changed the start to Fri Dec 11, 11:40 PM. Wrong move 1: End call and save with How it ended empty → "Answer this before you save", nothing saved. Then Calmed by phone (the screen has no "Resolved by phone"; this is the nearest), 18 minutes, follow-up Visit, Rosalía Méndez, note "Monday: check the back gate latch and where the blanket is kept." Saved: "Call saved · The office and the client's BCBA can see it now." Database: received Fri Dec 11 11:40 PM, 18, calmed, visit, Rosalía, steps_used the three titles. The follow-up visit is a task on the call with a note; no visit is booked for Monday (the persona file asks for the follow-up assigned, not booked).

### Act 6 — The office edits the roster

As Teddy, fill the Sunday gap with Jamal 2:00–6:00 AM.

**Done when:** the gap is gone.

**Outcome: done.** As Teddy, Edit roster, Add shift (it started at Mon 8 AM after the last shift, not in the gap: noted in rating.md), Jamal Sun Dec 13 2:00–6:00 AM, Save. The roster shows "Sun 2 AM to Sun 6 AM · Jamal Whitaker-Bey" and no "Needs someone".

### Act 7 — Kwame's morning

**Done when:** Kwame sees the call on Today and on the client's Crisis calls.

**Outcome: done, with a fix.** Kwame's Today: "1 crisis call for your clients since yesterday · The last: Ybarra-Quiñónez, Mateo, yesterday at 11:40 PM, taken by Jamal Whitaker-Bey · Read log". Read log opened Crisis calls filtered to his clients. Mateo's Crisis calls tab (1) shows the call with 18 min, the steps and the visit for Rosalía. The steps ran together with commas: #037, fixed.

---

## What only this persona proves

The crisis line under pressure: on-call roster, plan on screen, a call kept through a closed tab, the BCBA told next morning.

---

## Standing checks

**Wrong moves.** (1) End call and save with "How it ended" empty. (2) Log the same call twice. (3) Start a call for the wrong client and back out.

**Reload and deep link.** Reload mid-call; open `/crisis/new?client=` for a client he cannot see.

**Dates.** 11:40 PM call ending 11:58 PM; shift crossing midnight; DST not in range (record).

**Money and units at the edges.** Call length 18 minutes against start and end times.

**The other side.** Kwame's Today; Graciela's (does the portal show the call? record).

**Without a mouse.** The whole call by thumbs at 360 px.

**Somebody else's data.** Search crisis clients for "Alvarado".

---

## Verification

| | Result |
| --- | --- |
| Acts completed | 7 of 7 |
| Issues filed | #033, #034, #036, #037, #038 (and #035 from P05, confirmed here) |
| Issues fixed and confirmed | all five, each re-proved on the screen that found it |
| Issues blocked, and on what | none |
| Screens scored | staff /crisis, /crisis/calls, /clients/[id], /clients/[id]/crisis-calls; consultant /crisis, /crisis/new |
| **Not checked** | wrong move 3 (start a call for the wrong client and back out): Mateo is the only crisis client, so there is no wrong one to pick; tap targets with a real touch screen (clicks at 360 px only); DST (not in range) |

---

## Run log

- 2026-12-12 2:20 AM PST — Teddy set the roster (#034). Jamal: invite, two-step, Crisis on the phone, on call until 8 AM; Mateo missing (#033).
- 2:27 — Act 2: plan steps on screen first (#038). Act 3: three steps "Tried at 2:28 AM".
- 2:29–2:31 — Act 4: closed and reopened, all kept; clock fix #036 re-proved.
- 2:31 — Act 5: wrong move 1 refused; saved 11:40 PM, 18 min, visit by Rosalía. Back after saving went to the crisis line, not the form: no second log (wrong move 2).
- 2:32 — Act 6: Teddy filled Sun 2–6 AM. Act 7: Kwame's Today and Mateo's Crisis calls (#037).
- 2:34 — Standing checks: search "Alvarado" → "No client matches"; /crisis/new?client= for Joaquín (same agency, not crisis) and for a T&K client both went back to the crisis line with nothing shown. Reload mid-call kept the typing. Graciela's portal does not show the call (recorded, not changed). Dates: the 11:40 PM call shows as "Yesterday, 11:40 PM" on Saturday; the Fri 5 PM–Sat 8 AM shift crosses midnight and read right. Call length: typed 18; the screen's own clock was not used for it.
