# HIPAA compliance

Status: **Draft**. This is the engineering plan for HIPAA and California privacy, not legal advice. T&K's counsel should review the policies, BAAs and retention periods.

## Roles under HIPAA

- **Each tenant** (T&K first) is the covered entity, or a business associate of the Regional Centers; T&K to confirm with counsel.
- **The platform operator** (WizeWorks, or T&K if it runs the platform for other agencies under Option A) is a business associate of every tenant and signs a BAA with each one before that tenant's real client data enters the platform.
- **Every subprocessor** that stores or processes client data signs a BAA with the operator.
- Tenant isolation (see [Architecture](../03-architecture/architecture.md)) is itself a safeguard: one agency's staff must never see another agency's clients.

## BAA tracker

| Party | Covers | Status |
| --- | --- | --- |
| T&K ↔ WizeWorks | The platform and its management | To sign before data migration |
| Each later tenant ↔ operator | That tenant's data | Signed at tenant onboarding |
| Cloud provider (Azure first) | Database, storage, containers, edge, and Azure OpenAI/speech if the AI pack is used | Standard product terms; confirm each service in scope. AWS and Google Cloud offer equivalents |
| Geocoding provider (unless self-hosted) | Address to coordinates | None needed: self-hosted Nominatim (D-27) |
| Email provider | Notifications and invites | To select |
| SMS provider | Sign-in codes and reminders | T&K chooses it, holds the account and signs its BAA (D-123). To select |
| WizeLens | Monitoring | Receives scrubbed telemetry only; covered by the WizeWorks BAA as a backstop |
| Telephony provider | Phone add-on only | If add-on purchased |
| Calendar providers (Google, Microsoft 365) | A person's own work events, calendar sync only (CAL, D-86) | None needed: an event names only its kind, times and an app link, never a client. Tokens kept in our vault |
| Better Auth, Valhalla | Open source running inside our own containers | No BAA needed: no third party sees the data. Better Auth's usage reports are off, and the API will not start with them on (D-124) |

## Administrative safeguards

- [ ] Security officer named at T&K and at WizeWorks
- [ ] Written risk assessment before go-live, updated yearly and after major changes
- [ ] Policies: access control, acceptable use, device use, incident response, breach notification, retention, sanctions
- [ ] HIPAA training for every user before access; completion tracked in the platform's training module
- [ ] Access reviews each quarter (Essential plan includes this)
- [ ] Vendor (BAA) review yearly
- [ ] Contingency plan: backups, disaster recovery, emergency access, tested yearly

## Technical safeguards

| Control | How the platform does it |
| --- | --- |
| Unique user IDs | Better Auth accounts per person, per tenant; SSO through the tenant's identity provider where it has one; no shared logins |
| MFA | Required for all staff and portal users |
| Minimum necessary | Tenant isolation and role scope, both enforced by database row-level security (see [Roles and permissions](../01-product/roles-and-permissions.md)) |
| Automatic logoff | Web: 15 minutes idle. Mobile: app lock after 5 minutes, re-auth after 12 hours. Built (PLAT-01): every sign-in ends 12 hours after it was made, used or not. The office app, the family portal and the console ask "Are you still there?" a minute before and sign the person out after 15 minutes without use in the browser, 10 seconds before the server would (every tab shares one clock); the API ends any session on those addresses unused for 15 minutes on its own, for a laptop that slept or a closed tab. The 15 minutes is the server's `IDLE_MINUTES` (unset is 15); only dev, with made-up data, may set more, and sets 8 hours for page review; the API refuses to start with more than 15 anywhere else (D-61). The consultant app locks after 5 minutes without use and before it draws a page after that; a 6-digit lock code the person chooses on that phone opens it, with or without a signal; only a salted hash is kept on the phone; 5 wrong codes sign them out. The person changes the code in Settings: Security by typing the current code and the new one twice; a wrong current code there counts toward the same 5 tries. The 5 minutes is the field server's `LOCK_MINUTES` (unset is 5); only dev may set more, and sets 8 hours for page review; the field app refuses more than 5 anywhere else (D-61). Support access in the staff app is timed the same way: after 15 minutes without use it leaves the agency, even while its grant runs, and the support page says to open the agency again from the console |
| Encryption in transit | TLS 1.2+ everywhere; HSTS |
| Encryption at rest | Cloud-managed encryption for database and storage; device cache encrypted |
| Audit controls | Append-only audit log of every view, change, export, share, sign-in and break-glass, retained 6+ years |
| Integrity | Submitted notes and signed plans lock; a note is fixed with an addendum; changes create versions; month lock on billed visits |
| Device control | Remote wipe of cached data on deactivation; cache expires after 7 days offline |
| Transmission security | No PHI in URLs, push notifications, text messages, email bodies or QR codes. One exception: a visit reminder gives the visit's day and time and the consultant's name, never the place or the client (D-38). Calendar events name only the kind of event, its times and an app link (D-86) |
| Break-glass | Platform operator access to a tenant's data requires a reason, is time-limited, logged, and visible to that tenant's Owner |
| Secrets | Delivered as environment variables from the cloud's secret store or Doppler; none in code or images |
| Logging hygiene | Client data stripped from logs and traces before export to WizeLens; tests enforce it |

## Physical safeguards

- Data lives only in cloud data centers covered by that cloud's BAA (Azure for the first deployment).
- Staff phones: screen lock required to install the app (checked on first launch where the platform allows), app lock on top.
- Printed H.E.L.P. cards and visit code pages carry no name, UCI, diagnosis or address. The H.E.L.P. card prints the first step titles of the crisis plan.

## Before go-live checklist

- [ ] BAA signed T&K ↔ WizeWorks
- [ ] Every subprocessor BAA in place
- [ ] Risk assessment completed and signed
- [ ] Penetration test by a third party, including attempts to cross tenants; high findings fixed
- [ ] Cross-tenant isolation tests pass for every entity and role
- [ ] Backup restore tested
- [ ] Audit log reviewed against a sample of actions
- [ ] Staff HIPAA training complete
- [ ] Incident response contacts and runbook confirmed

## Incident and breach response

1. Anyone who suspects an incident reports it to the WizeWorks and T&K security contacts at once.
2. Contain: disable accounts, rotate secrets, block access as needed.
3. Investigate with the audit log; record what data, whose, and how many people.
4. WizeWorks notifies T&K without unreasonable delay and within the time set in the BAA.
5. T&K, with counsel, decides on notifications to individuals, HHS and California authorities. HIPAA's outer limit for notifying individuals is 60 days after discovery; California rules may be stricter.
6. Post-incident review and fixes, logged in the decision log.

## Retention

- Audit logs and HIPAA documentation: at least 6 years.
- Client records: per Title 17 and T&K policy (confirm the period with counsel). The Owner sets it on Settings: Record retention: 7 years after discharge by default (5 at least), and a minor's records at least until 19 (D-43).
- Discharged clients' cards deactivated at once; records kept read-only for the retention period. When the period ends, the worker tells the Owner, who can hold the records longer. Disposal is a separate, logged step the Owner starts after counsel agrees; it is not built yet.

## California

- California's Confidentiality of Medical Information Act (CMIA) applies alongside HIPAA. Counsel to confirm which obligations apply to T&K.
- Consumer privacy rules for the public website are handled in WEB-02: each agency's site has a privacy policy (`/privacy`) and terms of use (`/terms`), filled with the agency's own name and contact details, unless its branding points to its own pages. The site sets only three cookies (language, time zone, a 15-minute referral confirmation) and runs no analytics, advertising or tracking. Counsel to review the text before real client data.
