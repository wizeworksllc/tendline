# User flows

Status: **Draft**

The flows the platform must support from end to end. Requirement IDs refer to [Functional requirements](requirements.md).

## 1. Referral to first visit

```mermaid
flowchart LR
  A[Service Coordinator submits referral] --> B[Referral created, 24-hr clock starts]
  B --> C[Operations reviews and contacts]
  C -->|Accept| D[Client record created]
  C -->|Decline / waitlist| X[Reason recorded, coordinator notified]
  D --> E[Authorization entered]
  E --> F[BCBA and consultant assigned]
  F --> G[Visit code put in the binder, H.E.L.P. card printed]
  G --> H[First visit scheduled]
```

1. Coordinator submits the online form (REF-01) or emails intake (REF-03).
2. The clock starts (REF-04). Operations sees it at the top of the referral queue.
3. Operations talks with the coordinator, which stops the clock, and plans the next step with a day (REF-05).
4. Accepting creates the client with the referral documents attached (REF-06), and can email the coordinator and make a task to get the authorization.
5. Operations enters the authorization when it arrives (AUTH-01, AUTH-02).
6. Operations assigns the BCBA and consultant (CLIENT-05).
7. The BCBA writes the plan; the H.E.L.P. card for police and emergency crews prints from it (CLIENT-04). Operations prints the visit code page and puts it in the binder at the home (VISIT-02).

## 2. A field visit

```mermaid
flowchart LR
  A[Open Today] --> B[Scan visit code: check in]
  B --> C[Session]
  C --> D[Scan visit code: check out]
  D --> E[Note + behavior data]
  E --> F[Mileage auto-filled]
  F --> G[Sign and submit]
  G --> H{All checks pass?}
  H -->|Yes| I[Auto-approved]
  H -->|No| J[BCBA review queue]
```

1. Consultant opens Today and sees units left on the authorization (VISIT-01).
2. Scans the visit code in the binder at arrival (VISIT-02). Works with no signal (VISIT-06).
3. Scans again on the way out (VISIT-03).
4. Completes the note and behavior data (VISIT-07, VISIT-08). With the AI pack, dictates instead (VISIT-13).
5. Mileage from the previous visit is filled in (EXP-01).
6. Signs and submits (VISIT-09). Verified visits that pass every check are auto-approved (APPR-01); the rest go to the queue (APPR-02).

**Binder missing:** the consultant checks in manually with a reason (VISIT-05); the visit is always flagged; Operations is prompted to print the code again.

**Phone put down:** the app locks after 5 minutes without use (PLAT-01). The consultant types the 6-digit lock code they chose the first time they signed in on that phone; it works with no signal. Five wrong codes sign them out, and they choose a new code at the next sign-in. To change the code, they go to Me, Lock code, and type the code they use now and the new one twice; wrong codes there count toward the same five.

## 3. Supervisor review

1. BCBA opens Approvals and sees only flagged visits, each with its reason (APPR-02).
2. Approves, or sends back with a comment (APPR-03).
3. Once a week, spot-checks auto-approved visits (APPR-04).

## 4. Month-end billing

```mermaid
flowchart LR
  A[Month closes] --> B[Worksheet built per Regional Center]
  B --> C{Held lines?}
  C -->|Yes| D[Fix: approve visit / renew auth / correct]
  D --> B
  C -->|No| E[Enter into each center's eBilling]
  E --> F[Mark entered]
  F --> G[Record payment when received]
```

1. On the first business day, Billing opens the worksheet for each Regional Center (BILL-01).
2. Held lines show their reasons (BILL-03); billing checks flag anything unusual (BILL-04).
3. Billing enters the lines into each center's eBilling portal, then marks the invoice entered (BILL-05).
4. The month locks (APPR-06).
5. Payment is recorded when it arrives (BILL-06).

## 5. Payroll

1. At the end of each pay period, Operations exports approved hours, mileage and expenses (PAY-01).
2. The period locks (PAY-02). Corrections go to the next period.

## 6. Crisis call

1. The family calls the crisis line, printed on the visit code page in the binder. The on-call consultant answers (roster: CRISIS-01).
2. The consultant opens the client's crisis plan from the call screen (CRISIS-03) and supports the caller. If anyone's life is in danger, the screen tells them to have the caller call 911.
3. Logs the call while they talk: who is calling, what is happening, a few words (CRISIS-02). Sends a consultant if someone has to go (CRISIS-04). Ends the call, adds how it ended and what happened, and saves it.
4. The client's BCBA sees the call the next morning (CRISIS-05).

With the phone add-on, step 1 routes automatically and step 3 starts pre-filled (CRISIS-06).

## 7. Authorization running out

1. Units left fall under the threshold, or the end date is 30 days out (AUTH-04).
2. Operations and the BCBA are alerted; the client shows amber on Today and dashboards.
3. Operations writes the renewal request, downloads it, sends it to the Service Coordinator the way the Regional Center takes client details, and marks it sent (AUTH-06, D-54).
4. The new authorization is entered. New terms for the same authorization number go in as a new version with Change terms (AUTH-07); the old version stays on the record as it was.

## 8. Lost or damaged visit code

1. Family or consultant reports it.
2. Operations deactivates the old token and makes a new code in one action, prints the page and puts it in the binder (see [Visit verification](../03-architecture/visit-verification.md)).
3. A scan of the old code still checks the visit in, flagged `CARD_INACTIVE` for the supervisor, and every active Operations person gets a notice ([Visit verification](../03-architecture/visit-verification.md), visit code lifecycle).

## 9. Family or facility signs a plan

1. BCBA shares the plan to the portal (CLIENT-07).
2. The family or facility contact gets an invite or notification (PORTAL-01).
3. They read and sign (PORTAL-03). The signed copy lands on the client record.

## 10. Staff member leaves

1. Operations deactivates the staff account. Before it is done, the dialog says how many booked visits and on-call shifts they still hold, and that those shifts will ring nobody. The dialog takes a last day (D-59): empty switches them off now; with a date they work and sign in as usual through that day, their record and the staff list say "Last day Dec 31", and the worker switches them off when the day ends. Change status > Take back last day keeps them on.
2. Sessions end and cached data on their phone is wiped at next contact. Signing in again says their account at the agency is switched off.
3. The crisis roster keeps their shifts, marked as theirs and deactivated, and shows that time as a gap until someone else takes it. With a last day set, their shifts show it, and time after the end of that day is already a gap.
4. Their clients appear as unassigned until reassigned; open notes stay visible to their supervisor.
