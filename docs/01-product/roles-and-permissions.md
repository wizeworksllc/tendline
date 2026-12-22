# Roles and permissions

Status: **Draft**

Roles live at two levels. **Tenant roles** belong to one agency and only ever see that agency's data. **Platform roles** belong to the platform operator (WizeWorks, or T&K if it runs the platform for other agencies) and manage tenants, not clients.

Access follows HIPAA's minimum-necessary standard: each role sees only the client information its job needs. Every view and change of client data is written to the audit log (see [HIPAA compliance](../04-security/hipaa-compliance.md)).

## Tenant roles

| Role | Who | Main surface | What they do |
| --- | --- | --- | --- |
| Owner | Founder/CEO | Web | Business overview, all data, settings, user management |
| Operations manager | Operations Manager (HR, compliance, intake, referrals) | Web | Referral queue, authorizations, billing, staff compliance |
| Billing staff | Whoever prepares invoices (may be Operations) | Web | Month-end worksheets, private-pay invoices, marking invoices entered |
| BCBA supervisor | BCBAs who supervise consultants | Web + mobile | Approve visits and notes, own client plans, team dashboard |
| Consultant | Behavior and crisis consultants | Mobile | Schedule, check-in, notes, behavior data, mileage |
| Crisis line consultant | Staff on the on-call roster | Mobile | Answer and log crisis calls, see crisis plans |
| Facility contact | Group home, day program or supported living staff | Portal | Plans and training for clients at their facility; sign documents |
| Family member / caregiver | Client's family or conservator | Portal | Their client's plans, H.E.L.P. card, training; sign documents |
| Service Coordinator | Regional Center staff | Public form only | Submit referrals; no login in v1 |

A person can hold more than one role (for example a BCBA who also takes crisis calls). Role names can be relabeled per tenant; the permissions behind them stay the same.

## Platform roles

| Role | Who | Main surface | What they do |
| --- | --- | --- | --- |
| Platform admin | Operator staff | Platform console | Create and suspend tenants, set domains, branding, plans and add-on flags; no client data |
| Platform support | Operator support staff | Platform console | Help tenants with settings and issues; no client data by default |
| Break-glass | Platform support, when needed | Inside one tenant | Reason required, logged, expires in 24 hours, visible to that tenant's Owner |

## Data scope by role

| Role | Clients visible |
| --- | --- |
| Owner, Operations manager, Billing | All clients |
| BCBA supervisor | Clients of consultants they supervise, plus clients they own |
| Consultant | Only clients assigned to them |
| Crisis line consultant | While on call: crisis plans, contact info, home address, team and past crisis calls for all crisis-service clients (D-97). Off call: as Consultant |
| Facility contact | Only clients at their facility, and only documents shared with the facility |
| Family member | Only their own client, and only documents shared with family |
| Platform admin and support | No client data in any tenant; break-glass only, as above |

Built now for staff (migration 0031): "assigned" means the client's BCBA is the person, or they have a team row that has not ended, or they had a visit with the client in the last 30 days. A BCBA also sees the clients of the people they supervise. A crisis line consultant sees crisis-service clients only during a current shift, and then only the client, their plans, their contacts and crisis calls: authorizations, visits, notes and documents stay hidden. Opening a new client record is intake: Owner and Operations only, even though a BCBA edits their own clients. A consultant's "Schedule visits: R W own" is their own visits for their own clients: they book, move, cancel and mark missed only visits they go to, in the consultant app ([D-126](../06-decisions/decision-log.md), SCHED-06). Owner, Operations and BCBAs book anyone.

## Permissions matrix

R = read, W = create/edit, A = approve, — = none. "Own" = clients in the role's scope above. The staff columns are also `ROLE_ACCESS` in `@tendline/contracts`, which the Users and roles screen shows; a test fails when the two differ, so change both together.

| Capability | Owner | Ops | Billing | BCBA | Consultant | Crisis (on call) | Facility | Family |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Referrals | R W | R W | — | R | — | — | — | — |
| Client demographics | R W | R W | R | R W own | R own | R crisis | R own | R own |
| Authorizations | R W | R W | R | R own | R own (units left) | — | — | — |
| Schedule visits | R W | R W | — | R W own | R W own | — | — | — |
| Check in/out | — | — | — | W own | W own | — | — | — |
| Individual notes | R | R | — | R W own | R W own | R crisis | — | — |
| Behavior data | R | — | — | R W own | R W own | — | — | — |
| Approve visits/expenses | A | — | — | A own | — | — | — | — |
| Client plans and documents | R W | R | — | R W own | R own | R crisis | R shared | R shared |
| E-signatures | R | R W | — | R W | — | — | W shared | W shared |
| Crisis call log | R | R | — | R W own | R W own | R W | — | — |
| Billing worksheets | R W | R W | R W | — | — | — | — | — |
| Payroll export | R W | R W | R W | — | — | — | — | — |
| Dashboards | Owner | Ops | Ops | Supervisor | — | — | — | — |
| Staff records and compliance | R W | R W | — | R own team | R self | R self | — | — |
| User and role management | W | W (non-owner roles) | — | — | — | — | — | — |
| Audit log | R | R | — | — | — | — | — | — |
| Settings (rates, service codes, Regional Centers) | R W | R W | R | — | — | — | — | — |
| Training courses | R W | R W | — | R W own | R own | — | R assigned | R assigned |
| Export all agency data | R | — | — | — | — | — | — | — |
| Record retention | R W | — | — | — | — | — | — | — |
| News and library | R W | R W | R | R | R | R | R addressed | R addressed |
| Web addresses (domains) | R W | R | R | — | — | — | — | — |
| Staff documents | R W | R W | R self | R self | R self | R self | — | — |
| Onboarding and offboarding | R W | R W | R W self | R W self | R W self | R W self | — | — |
| Staff directory | R | R | R | R | R | R | — | — |
| Tasks | R W | R W | R W self | R W self | R W self | R W self | — | — |
| Report deadlines | R W | R W | — | R W own | — | — | — | — |
| Import existing data | W | W | — | — | — | — | — | — |
| Company calendar | R W | R W | R | R | R | R | — | — |
| Goals | R W | R W | — | R W own | R own | — | — | R shown |
| Time outside visits and time off | R W A | R W A | R | R W A own team | R W self | R W self | — | — |
| Incidents | R W A | R W A | R W self | R W A own team | R W own | R W self | — | — |
| Supervision | R W | R W | — | R W own team | — | — | — | — |
| Team messages | R W self | R W self | R W self | R W self | R W self | R W self | — | — |
| Diagnoses | R W | R W | — | R W own | R own | — | — | — |
| Center and partner assignments | R W | R W | R self | R self | R self | R self | — | — |

## Rules

- An agency always keeps at least one active Owner: the last one can't lose the role or be deactivated.
- Tenant roles are assigned by that tenant's Owner or Operations manager. Platform roles are assigned only by a platform admin. Nobody can grant themselves a role.
- No tenant role can see or act on another tenant's data, and no platform role can see client data except through break-glass.
- Removing a staff member ends their sessions on every device within 5 minutes and wipes cached client data from their phone at next contact.
- How the portal names a client (D-67): a family member or guardian sees their client's full name; a facility contact sees initials ("A.S.") on every portal screen, because shift staff share the screen. Emails, texts, push notices and URLs to either never carry the name.
- Portal access for families and facilities is per client and per document. Sharing a document is an explicit action with its own audit entry.
- Training courses are assigned to one person at a time: a portal contact, or a staff member. A family member or facility contact sees only the courses assigned to them, and lessons open in order. Staff with Training W own assign courses to contacts of their own clients. Only the office (Training W with no client limit: Owner, Ops) gives courses to staff, and sees staff assignments. Every staff member, whatever their roles, takes their own courses under My training.
- Building courses (LMS-05) is for the office: Owner and Operations. An Owner can let BCBAs build too, in Settings: General (off at first). A BCBA who may build sees drafts and can publish, retire and put back a course; who they can give it to does not change. Nobody at an agency can change a course Tendline made (LMS-10). In the console, a platform admin builds and sends courses; platform support reads them.
- News and library (CONTENT-02, CONTENT-08): everyone reads the items addressed to their role (and region, when the item names regions). Owner and Ops write, publish and see every item and who confirmed. An agency can let BCBAs write and publish too (Settings > General, off by default); a BCBA then sees every item as well. Families and facility contacts read in the portal only what is addressed to them.
- The Owner reads and changes billing (D-57): a small agency is often run by its Owner alone, and nobody can grant themselves a role. Billing also reads and exports payroll (D-58).
- Staff documents (STAFF-05): Owner and Ops upload, rename and remove files on any staff record and see them all. Every staff member sees their own files on Settings: Profile, and changes none. Row-level security holds this in the database too.
- Onboarding and offboarding (STAFF-06): Owner and Ops keep the agency's steps and see and tick every list. Each step says who ticks it, the office or the person. A staff member sees their own lists on Settings: Profile and ticks only their own steps marked for them.
- Staff directory (STAFF-07): every staff role sees each active colleague's name, job title, region, work phone, work email and photo. Never an address, pay, credentials or anything about clients.
- Tasks (TASK-01 to TASK-04): every staff member makes tasks, for themselves or anyone active, and sees the tasks assigned to them or made by them under Tasks. Whoever marked a task done can undo it for 10 minutes; a new due day set by somebody else tells the person who gave the task (D-98). Owner and Ops see every task under All tasks. Whoever sees a crisis call sees its follow-up task. A client named on a task shows only to people who see that client.
- Company calendar (CONTENT-09): every staff role sees the agency's holidays and the events meant for their roles. Owner and Ops add, change and remove events, and see every event. Families and facility contacts never see it.
- Incidents (QA-01 to QA-04, D-76, D-81): every staff member reports incidents and reads the ones they reported. Owner and Ops read and review every incident; a BCBA reads and reviews those reported by the people they supervise. A consultant or BCBA also reads the incidents about their own clients (the client's record, Incidents tab). Nobody reviews their own report. A corrective action's holder sees it on their tasks, and the incident only if one of these rules already lets them. Owner and Ops keep the list of incident kinds. The Incidents report is for those who review (A). Row-level security holds this in the database too.
- Import (PLAT-13, D-73, D-110): Owner and Ops bring in clients, contacts, staff, authorizations and private-pay customers from a CSV on Settings: Import. A staff row matches an existing person by email and never changes their roles. The Customers list links to it for those who may import; Billing alone adds customers one at a time.
- Adding a customer (BILL-07, D-110) from a place on Community partners also sets who that place is billed to. That one field needs the billing right, not the settings right, when it is set this way.
- Adding a partner that pays for itself (VISIT-10, D-111) makes its customer record in the same step, so it needs the settings right and the billing right. Saying what happened to a session nobody checked in to needs the settings right, as booking one does: Owner and Ops.
- Team messages (MSG-01 to MSG-04, D-84): every staff member writes to colleagues, one to one or in a named group, and reads only the conversations they are in. Nobody else reads them, Owner included; Owner and Ops see who is in which conversation, never what was said. Opening a conversation is recorded in the audit log. A person made inactive leaves every conversation. The portal never reads them.
- Diagnoses (CLIENT-09, D-89): apart from Client demographics, because Billing reads those and does not need a diagnosis. The crisis line works from the crisis plan and does not see them either.
- Center and partner assignments (VISIT-18, D-91): only Owner and Ops assign a person to a Regional Center or community partner, and end it. Being on a client's team never does. In the consultant app a person sees the places they are assigned to, and the places of the clients they work with now (on the team, or as their BCBA), while either lasts; a past visit is not one. At a place they see their own clients in full and everyone else there by initials only, with nothing to open. Row-level security holds the assignments in the database too: a person reads only their own.
- Individual notes for the team (VISIT-20, D-93, D-128): whoever sees a client's visits reads every submitted note about them, whoever wrote it. A person assigned to a facility also reads the submitted notes about everyone there now, while the assignment lasts. That read is outside their client scope, so the API first checks the assignment and then returns only the note, with initials for a client they do not work with; the client's record, visits, plans and authorizations stay closed. A draft is read by its writer and the people who see the visit in the staff app. Only the visit's own consultant writes its note. Notes are clinical records: nobody approves or sends back a note, and Billing reads none (D-128). What Billing works from is the visit's service log.
- Goals (GOAL-01 to GOAL-05): Owner, Ops and a client's BCBA add and change goals. Whoever sees a client's goals sees their charts and can export them, a consultant for their own clients. A consultant takes goal data during their own visits, under Behavior data W own. Goals and their data are client data: row-level security narrows them to the reader's clients. GOAL-06 (D-87): a family member reads their own client's active and met goals that are shown to the family (the "Family" switch, which Owner, Ops and the BCBA turn), with values by visit day; never a paused or hidden goal, a note or a staff name, and no export. A facility contact reads no goals. Row-level security holds this for portal sessions (migration 0165).
- Time outside visits and time off (TIME, PTO; D-70, D-74): everyone logs their own time and asks for their own time off (W self). The Owner, Operations and a person's supervisor (a BCBA, for their own team) approve it; nobody approves their own. Billing reads it for payroll.
- Supervision (SUP-01 to SUP-03, D-71, D-82): Owner and Ops log supervision for anyone with the Consultant role, naming the BCBA who led it, and see everyone in the Supervision report. A BCBA logs supervision they led for their own team (the people they supervise) and sees their team's month on Today and in the report. Who was there and for how long is staff data. The client observed and the notes are client data: row-level security shows them only to someone who sees the client, and closes them to the portal. Owner and Ops set the monthly target in Settings. A consultant sees their own month and the supervision they were in under My supervision in the consultant app (D-85): who led it, never who else was there, and the client and notes only for a client they see. That is their own staff data under `/me`, open to every signed-in person, so the Supervision row in the table stays as it is.
- Approving your own visit is not allowed. A BCBA who delivers a visit needs another BCBA or the Owner to approve it.
