# Data model

Status: **Draft**. Field lists are the minimum; discovery adds T&K-specific fields.

Every tenant-owned table has `id` (UUID), `tenant_id` (not null, part of every foreign key), `created_at`, `created_by`, `updated_at`, `updated_by`, and a row-level security policy on `tenant_id`. Platform tables (tenants, domains, plans) have no `tenant_id` and are reachable only by platform roles. Client-facing records are never hard-deleted; they are closed or superseded and kept for the retention period (see [HIPAA compliance](../04-security/hipaa-compliance.md)).

## Entity map

```mermaid
erDiagram
  TENANT ||--o{ TENANT_DOMAIN : "served at"
  TENANT ||--|| TENANT_BRANDING : "looks like"
  TENANT ||--o{ STAFF : employs
  TENANT ||--o{ CLIENT : serves
  REGIONAL_CENTER ||--o{ VENDOR_SERVICE : "vendors T&K for"
  VENDOR_SERVICE ||--o{ VENDOR_SERVICE_RATE : "priced by"
  REGIONAL_CENTER ||--o{ CLIENT : funds
  REFERRAL }o--|| CLIENT : "becomes"
  CLIENT ||--o{ AUTHORIZATION : has
  VENDOR_SERVICE ||--o{ AUTHORIZATION : "coded by"
  CLIENT ||--o{ CLIENT_ASSIGNMENT : "assigned to"
  STAFF ||--o{ CLIENT_ASSIGNMENT : ""
  CLIENT ||--o{ CARD : "carries"
  CLIENT ||--o{ VISIT : receives
  STAFF ||--o{ VISIT : delivers
  AUTHORIZATION ||--o{ VISIT : "billed against"
  VISIT ||--|| SESSION_NOTE : documents
  VISIT ||--o{ BEHAVIOR_RECORD : captures
  VISIT ||--o{ MILEAGE : "drives to"
  VISIT ||--o{ APPROVAL : "reviewed by"
  CLIENT ||--o{ DOCUMENT : has
  CLIENT ||--o{ CRISIS_CALL : logs
  INVOICE ||--o{ INVOICE_LINE : contains
  INVOICE_LINE }o--o{ VISIT : "made of"
  STAFF ||--o{ CREDENTIAL : holds
  PAY_PERIOD ||--o{ PAY_EXPORT_LINE : contains
```

## Platform entities

### Tenant
`slug`, `name`, `status` (Onboarding, Active, Suspended, Closed), `plan`, `placement` (Shared, Dedicated database), `database_ref` (the dedicated database's short name; its address is in the vault), `moving_since` (set while a move runs; changes are paused), `default_language`, `time_zone`, `feature_flags` (`ai_pack`, `phone_integration`, `payroll_direct`, `nfc_cards`), `auth_org_id` (Better Auth organization), `created_at`.

### TenantDomain
`tenant_id`, `host` (unique), `kind` (App, Field, Portal, Website, Card), `verified_at`, `certificate_status`, `is_primary`. The app role reads only its own agency's rows, through `platform.current_tenant_domains()` (migration 0019).

### TenantBranding
`tenant_id`, `display_name`, `logo_light`, `logo_dark`, `mark`, `colors` (design tokens), `fonts`, `pwa_name`, `pwa_icons`, `email_from_name`, `email_from_domain`, `sms_sender`, `card_template`, `placard_template`, `crisis_line_number`, `support_email`, `support_phone`, `privacy_url`, `terms_url`, `terminology` (key → English/Spanish label). The agency changes its short name, support contact, pages, colours (`theme.tokens` `--color-primary`, `--color-primary-content`, `--color-accent`) and terminology through `platform.set_agency_contact`, `set_agency_colors` and `set_agency_terminology` (migration 0080, SECURITY DEFINER, one agency each). Each sets `edited_at` (0079), and the import from `tenants/` then leaves the row.

### Platform health
Built in migration 0052 (TEN-11): `platform.job_runs` (`job`: worker; `finished_at`), written only through `platform.record_job_run(job)` (SECURITY DEFINER), and `platform.restore_tests` (`tested_on`, `passed`, `note` of 10 to 1,000 characters, `recorded_by` an operator, `recorded_at`). Operators read both; a test is inserted only in the acting operator's name and never changed. Neither holds agency data.

### TenantIntegration
`tenant_id`, `kind` (SSO, Payroll, Email, SMS, Telephony, Geocoding), `provider`, `config` (secrets held as references to the secret store, never in the row), `enabled`.

### Operator
Built in migration 0045 (D-32) as `platform.operators`: `user_id` (the sign-in user), `name`, `email` (lowercase, unique), `roles[]` (`platform_admin`, `platform_support`), `active`, `created_at`. Tendline's own staff, never an agency's. The app role reads it only with an acting operator set (`app.operator_id`).

### OperatorRequest
Built in migrations 0045 and 0046 (TEN-06, TEN-10) as `platform.operator_requests`: `tenant_id`, `kind` (suspend, resume, break_glass), `reason` (10 characters or more), `ticket`, `access` (read, write) and `hours` (1, 4 or 24) for support access, `requested_by`, `requested_at`, `decision` (approved, declined), `decided_by` (never the requester), `decided_at`, `ends_at`, `ended_at`. One open request of a kind per agency. A trigger keeps the facts fixed, makes a decision final, and lets `ended_at` go only on an approved grant, once. State is worked out, never stored: waiting, approved, declined, running (approved support access before `ends_at`), ended.

### OperatorEvent
Built in migration 0066 (TEN-06, TEN-10) as `platform.operator_events`: the console's own audit log. `at`, `operator_id`, `action` (`tenant_created`, `tenant_renamed`, `plan_changed`, `flag_changed`, `went_live`, `domain_added`, `domain_verified`, `domain_made_main`, `domain_removed`, `owner_invited`, `request_made`, `request_approved`, `request_declined`, `access_ended`, `restore_test_logged`, `walkthrough_answered`), `tenant_id` (null for a platform-wide change), `detail` (before and after for a name or plan, the switch and its new value, the address and its app, the request's id, kind, access and hours, a restore test's day and result). The API writes one row per change, in the same transaction as the change. Never client data, and never free text: a request's reason and ticket stay on the request, an invited Owner's name and email in the agency's own log. Append-only: a trigger refuses every update and delete, as on `app.audit_events`. Every operator reads it; the app role inserts only in the acting operator's name. What an operator does inside an agency under support access is recorded in that agency's `app.audit_events` instead.

Built in migration 0048 (TEN-10): `platform.support_tickets` (`request_id`, `token_hash`, `expires_at`, `used_at`) and `platform.support_sessions` (`request_id`, `token_hash`, `created_at`, `left_at`). Only SHA-256 hashes of the ticket and the session token are stored. The app role may add a ticket only for its own running grant. Entering, checking and leaving go through `SECURITY DEFINER` functions (`platform.open_support_session`, `platform.support_session`, `platform.leave_support_session`) that check the grant is approved, not ended, before `ends_at`, held by an active operator and for an onboarding or active agency.

## Core entities (all tenant-owned)

### RegionalCenter
`name`, `short_name`, `counties[]`, `invoice_method` (eBilling, Paper), `worksheet_grouping` (Client then authorization, Client, Service then client), `unit_rounding` (Per visit, Per month), `layout_checked_on` (the day the worksheet was checked against a sample invoice; empty until then), `vendor_contact_name`, `vendor_contact_phone`, `ebilling_notes` (notes for billing staff, no client details), `active`. Never deleted: past worksheets and invoices name it. It can be deactivated only when no client has an authorization with it that has not ended (active or on-hold clients alike).

### VendorService
`regional_center_id`, `name`, `kind` (crisis, fbs, consulting or training; migration 0021), `vendor_number`, `service_code`, `sub_code`, `unit` (15 min, hour, day, visit), `active`. Unique per center by vendor number, service code and sub-code. The kind picks the session note template a visit on this service uses; it is required in `tenants/` and when a service is added, and nullable only for rows from before 0021 (those visits show "no note").

### VendorServiceRate
`vendor_service_id`, `rate_cents`, `effective_from`. Append-only: a new rate is a new row with its start date, and a visit bills at the latest rate that started on or before the visit date. A rate that has not started yet may be removed (to fix a typing mistake); a started rate never changes (database trigger).

### Referral
Built in migration 0012: `received_at`, `source` (form, email, phone), `regional_center_id`, `coordinator_name`, `coordinator_email`, `coordinator_phone`, `first_name`, `last_name`, `dob`, `uci`, `language`, `city` (optional, migration 0028), `urgency` (week, month or planning; migration 0028), `service`, `reason`, `status` (new, contacted, accepted, declined, waitlisted), `respond_by` (24 working hours from `received_at`; weekends and the agency's holidays do not count), `responded_at` (the first status change after new; it stops the clock), `client_id` (set once accepted). Migration 0057 adds the crisis referral details (REF-02, D-48): `diagnosis`, `behaviors`, `risks` (a list from `REFERRAL_RISKS`: self_harm, harm_others, property, elopement, police, hospital; what happened in the last 90 days), `living` (family_home, group_home, supported_living, foster_care, own_home, other), `school`, `guardian_name`, `guardian_role` (parent, conservator, legal_guardian, other), `guardian_phone` and `interpreter` (the family needs one). All are optional. The details never change after the referral is made; accepted and declined are final (database trigger). The reference a coordinator quotes ("R-4F7Q-2A1B") comes from the ID and is never stored.

### ReferralFile
Built in migration 0028 (REF-01): `referral_id`, `file_name` (as uploaded, cleaned, for the download name only), `content_type` (PDF, JPEG, PNG or HEIC, read from the first bytes), `size_bytes` (at most 20 MB), `sha256`, `blob_key`, `uploaded_at`. The key is `tenants/<tenant_id>/referrals/<referral_id>/files/<id>`, held to that by a database check. Rows are only added; the app role may read and insert.

### ReferralEvent
`referral_id`, `status`, `note`, `at`, `created_by`. One row per status change, append-only. A note is required to waitlist or decline. The history in the referral panel reads from it.

### Holiday
`day`, `name`. The agency's days off, unique per day. The referral clock skips them, and the Hours report leaves them out of the working days. First imported from `tenants/<slug>/settings/holidays.json`, then edited on Settings > Holidays. Only a holiday after today can be added, moved or removed; earlier ones stay as the clock and past reports used them. Migration 0070 adds `policy` (`crisis_only`, the default, or `closed`): what may be booked that day (PLAT-07).

### AgencySettings
Built in migration 0015. One row per agency for the rules its settings pages switch; no row means every default. `holidays_lower_targets` (default on): a weekday holiday lowers a month's hour target by its share of the month's working days. Off, holidays count as working days. Migration 0016 adds the details the agency keeps itself on the General page: `legal_name` (on invoices), `main_phone` and `referral_email` (where notices of a new referral go). Migration 0047 adds `mailing_address`: one line, at the foot of every email (PLAT-10). The name people see, the crisis line, the time zone and the default language stay in the platform tables. The agency changes them on the General page through `platform.set_agency_setup` (migration 0079), which also sets `tenants.settings_edited_at` and `tenant_branding.edited_at`; once set, the import from `tenants/` leaves those values alone. Migration 0017 adds the mileage rules (see MileageRate) and 0018 the visit verification limits and approval rules (see [Visit verification](visit-verification.md)). Migration 0053 adds `note_overdue_hours` (4 to 168, default 24): how long after check-out an unsigned note counts as overdue (DASH-03, D-42). Migration 0054 adds `retention_years` (5 to 30, default 7) and `retention_minor_age` (18 to 28, default 19): how long a discharged client's records are kept (Q-14, D-43). Migration 0056 adds `mileage_facility_sessions` (default on, Q-29, D-46). Migration 0055 adds `payroll_layout` (`detail` or `earnings`, default `detail`), `payroll_mileage_code` (default `MILEAGE`) and `payroll_expense_code` (default `REIMB`), each code 1 to 20 letters, digits, dashes or underscores (PAY-01, Q-09, D-44). Migration 0058 adds `content_bcba_publish` (default off; CONTENT-08, D-49). Migration 0070 adds `holiday_crisis_visits` (default on): a crisis-only holiday takes crisis visits; off, every holiday is closed (PLAT-07). `updated_at`, `updated_by`.

### ServiceEligibility
`service`, `min_age`. A referral for a younger person shows "case-by-case review" (REF-07). Imported from `tenants/<slug>/settings/eligibility.json`.

### Client
`first_name`, `last_name`, `preferred_name`, `dob`, `uci` (7 digits, unique per agency), `regional_center_id`, `bcba_id` (Staff), `services[]` (crisis, fbs, consulting, training), `language` (a language code such as `es`; migration 0007), `address_line`, `city`, `zip`, `coordinator_name`, `coordinator_email`, `coordinator_phone`, `status` (Active, On hold, Discharged), `discharged_at` (the agency's local day). Discharging ends the client's open authorizations. Built in migration 0004. Migration 0023 adds the address as a map point, `address_lat` and `address_lng` (both or neither; filled by the geocoder, made up by the dev seed), and `address_radius_m` (25 to 1,000; null uses the agency's radius). Migration 0039 adds `facility_id` (VISIT-10): the facility the client lives at or attends, active when chosen. Migration 0054 adds `records_hold` (at most 300 characters; Q-14): why a discharged client's records are kept past their keep-until day, the later of discharge plus `retention_years` and the day they reach `retention_minor_age`. `RETAINED_CLIENTS` in `@tendline/db` works the day out for the API and the worker alike. The API fills the map point from the geocoder when a client is added or the address changes. Migration 0062 adds `address_changed_at`, set by a database trigger whenever the address line, city or ZIP changes; the consultant app marks a visit "New address" when it is later than that consultant's last check-in with the client (VISIT-01). Still to come: more than one address.

### Facility
Built in migration 0039 (VISIT-10): `name` (unique per agency, any case), `type` (group_home, day_program, supported_living, other), `address_line`, `city`, `zip` (all required), `address_lat` and `address_lng` (both or neither; filled by the geocoder on add and when the address changes), `address_radius_m` (25 to 1,000; null uses the agency's radius), `phone`, `customer_id` (the private-pay customer billed for training there), `active`, `created_*`, `updated_*`. Not deleted, only made inactive. Contacts at a facility are client contacts.

### FacilitySession
Built in migration 0040 (VISIT-10): training or consulting at a facility for its own staff, with no client, card, note or authorization. `facility_id`, `staff_id`, `service` (consulting, training), `topic` (what is taught; printed on the invoice, so never a person's name), `scheduled_start`, `scheduled_end`, `status` (scheduled, in_progress, done, cancelled), `check_in_at`, `check_in_lat`, `check_in_lng`, `check_in_accuracy_m`, the same four for check-out, `offline`, `verification`, `flags[]`, `cancel_reason` (required when cancelled, and only then), `invoice_line_id` (the private-pay line that bills it; removing the line from a draft sets it back to null). Check-out makes it done at once. A person is never booked for a visit and a session at the same time. `pay_period_id` (migration 0042): a done session is paid by its checked hours in the next pay export under the pay code `FACILITY-` and its service (`FACILITY-TRAINING`); exporting stamps it, and after that its pay period, times and status can't change (trigger `session_pay_period_kept`). Its hours count on the hours report with the person's visits. With the agency's `mileage_facility_sessions` on (the default, migration 0056, D-46), check-in records the trip that arrived at the session, the next stop's trip starts at it, and its miles are paid on its pay line.

### Authorization
`client_id`, `vendor_service_id` (a service of the client's own Regional Center), `number`, `start_date`, `end_date`, `units_authorized` (in the service's unit), `status` (Active, Renewal requested, Ended), `renewal_requested_at`, `renewal_requested_by`, `version`, `supersedes_id`. The terms never change (database trigger); a change is a new version (AUTH-07): it copies `units_used`, the status and the renewal request, sets `supersedes_id` to the old version, ends the old version and moves its visits not yet billed. Billed visits stay on the version they were billed against. Only `status` and `units_used` change in place. Renewal requests (AUTH-06, D-54, migrations 0068 and 0071) are rows of `renewal_requests` on the authorization: `units`, `start_date`, `end_date`, `reason`, `requested_at`, `requested_by`, `status` (draft, sent, answered), `sent_on`, `sent_by`, `answered_on`, `answered_by`. One draft per authorization. A sent request's words never change (database trigger). A new version of the authorization takes its requests. Client scope and portal-closed policies, like visits. `units_used` is stored for now and becomes derived from approved visits when visits arrive; `units_scheduled` and `units_left` come with scheduling.

### Staff
Built now: `name`, `email` (unique per agency), `roles[]` (owner, operations, billing, bcba, consultant, crisis), `title`, `region`, `phone`, `supervisor_id` (another staff member, never the person themself), `languages[]` (1 to 10 language codes), `start_date`, `active`, `payroll_id` (migration 0055, PAY-01: the ID the payroll system knows them by, at most 40 characters, unique in the agency when set). Deactivating someone clears `clients.bcba_id` and the `supervisor_id` of their reports. Migration 0024 adds the mileage start point `start_lat`, `start_lng` (both or neither) and `commute_miles` (0 to 200, the usual one-way drive that is not paid). Migration 0030 adds `user_id`: the person's sign-in (`auth.user`), set when they are invited. Still to come: `sso_subject` (from the tenant's identity provider, if used), `pay_codes`.

### HourTarget
Built in migration 0014 (DASH-04). `staff_id`, `starts_on` (the first day of the first month it holds), `hours` (0 to 300 a month; 0 stops a target), `created_at`, `created_by`. One per person per month: setting it again for the same month replaces it. A target holds until a newer one starts, so past months keep the target they had. A region's target is the sum of its people's targets; there is no separate region target.

### CredentialType
`name` (unique per agency), `required_for[]` (the roles that must hold it), `expires`, `active`. Each agency's list comes from `tenants/<slug>/settings/credential-types.json`.

### Credential
Built now: `staff_id`, `credential_type_id`, `number`, `issued_on`, `expires_on` (after `issued_on`; empty when the type does not expire). Rows are never changed or deleted: a renewal adds a row and the newest row per type counts. State is derived: current, expiring (within 30 days), expired, or missing (a required type with no row). Still to come: `document_id` (the scanned card).

### ClientAssignment
`client_id`, `staff_id`, `role` (BCBA, consultant), `from`, `to`.

### Card
Built now: `client_id`, `kind` (QR card, site placard, NFC), `token` (26 random base32 characters, unique across every agency, never reused), `short_code` (the printed ID, such as `TK-4F7Q`; the only card value a screen shows), `issued_at`, `deactivated_at`, `deactivated_reason` (lost, damaged, discharged, reissued), `created_by`. One active card per client. The API issues a card when a client is added or made active again after discharge, and on request; discharge and a replacement turn the old card off in the same transaction (CLIENT-04, CLIENT-06). Still to come: `facility_id` for site placards. See [Visit verification](visit-verification.md).

### Visit
Built now: `client_id`, `staff_id`, `authorization_id` (one of this client's authorizations, enforced by a composite foreign key), `scheduled_start`, `scheduled_end` (after the start), `location_type` (home, community, facility), `facility_id` (migration 0039: required by the API for a facility visit and allowed only then), `check_in_at`, `check_in_lat`, `check_in_lng`, `check_in_accuracy_m`, `check_in_card_id`, `check_in_method` (QR, manual, site, NFC; site is a facility visit with no card, migration 0039), `manual_reason_code` (migration 0023: card_missing, code_unreadable, camera_broken, other; required for a manual check-in and only then), `manual_reason` (the consultant's optional words; a manual check-in is always flagged), `check_out_at` (after check-in), `check_out_lat`, `check_out_lng`, `check_out_accuracy_m`, `check_out_card_id`, `device_id`, `offline`, `verification` (Verified, Flagged), `flags[]` (code plus the numbers behind it, such as metres from the address), `units` (in the service's unit, worked out at check-out by `unitsFor` in `@tendline/domain`), `status` (Scheduled, In progress, Submitted, Approved, Sent back, Billed, Locked, Cancelled), `cancel_reason` (required when cancelled, and only then).

Only a scheduled visit can be moved or cancelled. A booking must be today or later, for an active client, inside an open authorization's dates, with an active consultant or BCBA who has no other visit at that time. The unit rounding in `unitsFor` is provisional until the T&K billing rules are confirmed. The service comes from the authorization, so a visit does not store it again.

### NoteTemplate
Built in migration 0020 (VISIT-07): `service` (one of the client services), `version` (from 1, one row per version), `name`, `fields` (JSON: each field has a `key`, `label`, `kind` (short text, long text, choice, multi choice, number, yes/no, behaviors, plan steps: the steps of the client's final plan for the visit's service), `required`, an optional `hint`, `options` for the two choice kinds, and `minSentences` (1 to 10) for long text: a note is not signed while that answer has fewer sentences, though a draft saves), `created_at`, `created_by`. One template per service per agency; a change adds the next version, and a trigger refuses to change or remove a version, so a note always shows the form it was written on. The first version comes from `tenants/<slug>/templates/notes.json`. `cleanNoteFields` in `@tendline/domain` checks the fields for the API and the import alike.

### SessionNote
Built in migration 0022 (VISIT-07, VISIT-09): `visit_id`, `version` (1, then one more for each change after a send-back), `template_id` (the exact NoteTemplate version the note is written on), `answers` (JSON by field key, checked against that template: text length, a listed option, a number, yes/no, up to 30 behaviors), `ai_drafted` (bool), `signed_at`, `signed_by`, `created_*`, `updated_*`. Unique per visit and version. A database trigger refuses deleting a note, and any change once it is signed, so a signed version stays as signed; after a send-back the next change writes a new version. Signing needs a checked-out visit and every required field; it submits the visit, or approves it on its own when the agency's rules allow (APPR-01) and adds its units to the authorization. Target behaviors for a behaviors field come from the client's newest final plan (a plan template's rows section marked `targets`).

### VisitBehavior
Built in migration 0027 (VISIT-08): `visit_id`, `behavior` (a target behavior's name from the client's newest final plan), `count` (0 to 999), `seconds` (0 to 86,400), `updated_*`. One row per visit and behavior. Each save replaces the visit's rows. A zero is kept: "it did not happen" is not the same as "not counted". Only the visit's own consultant saves, after check-in and while the note is not signed. Ratings are not built; no plan template asks for one yet.

### Mileage / Expense
Trip (built in migration 0024, EXP-01, EXP-02): the drive that arrived at a visit, one per visit, written at check-in. Migration 0056 (Q-29, D-46) lets a trip arrive at a facility session instead (`session_id`; exactly one of `visit_id` and `session_id`) and start at one (`from_kind` `session`, `from_session_id`), when the agency's `mileage_facility_sessions` is on; a session's trip is paid as worked out and locked when the session is paid. `visit_id` (unique), `from_kind` (`home`, `visit`, `session` or `none`), `from_visit_id` (set only when `from_kind` is `visit`), `from_lat`/`from_lng`, `to_lat`/`to_lng`, `road_miles` (null when it can't be worked out), `estimated` (a straight-line estimate, not a road route), `commute_miles` (taken off the first trip from home), `calculated_miles`, `claimed_miles` (0 to 500), `edit_reason` (needed whenever the claimed miles differ from the calculated ones), `rate_mills` (the rate in effect on the visit's day), `updated_at`, `updated_by`. The trip starts at the previous visit of the day (its check-out point, else its check-in point); the first trip starts at the staff start point when `mileage_start` is `home`, and pays nothing when it is `first_visit`. Pay is `round(claimed_miles × rate_mills / 10)` cents. Expense (built in migration 0041, EXP-03, `app.visit_expenses`): `visit_id`, `category` (parking, tolls, supplies, meal, other), `amount_cents` (1 to 100,000), `note` (up to 300 characters; needed for other), `receipt_key`, `receipt_type` (JPEG, PNG, HEIC or PDF, read from the bytes), `receipt_bytes` (the three receipt columns are all set or all null), `created_at`, `created_by`. Insert and delete only: a wrong expense is removed and added again. Only the visit's consultant adds or removes one, from check-in until the note is signed. The receipt is kept at `tenants/{tenant}/visits/{visit}/receipts/{expense}` and is never in a document list.

MileageRate (built in migration 0017, EXP-04): `rate_mills` (thousandths of a dollar, so $0.725 is 725), `effective_from` (one rate a day), `created_at`, `created_by`. A rate that has started can't be changed or removed (the same trigger as vendor rates); a mile is paid at the rate in effect on the visit's date. The rules live on AgencySettings: `mileage_start` (`home` or `first_visit`, EXP-01), `mileage_deduct_commute` (default on) and `mileage_flag_percent` (default 10; an edit that changes the worked-out miles by more than this flags the visit with `MILEAGE_EDITED`, EXP-02).

### Approval
Built now: `visit_id`, `decision` (Approved, Auto-approved, Sent back, Reopened), `comment` (required to send back or reopen), `decided_by` (the signed-in staff member; empty for an automatic approval), `decided_at`. Rows are never changed or deleted, so a visit's history stays (APPR-03). A database trigger refuses an approval whose `decided_by` is the visit's own consultant (APPR-05). Approving adds the visit's units to the authorization's `units_used`; reopening an automatic approval takes them off again (APPR-04). The visit also gains `explanation`: the consultant's words on why a flagged visit is still right.

### Plan, PlanTemplate, PlanSigner
Built now. PlanTemplate: `type` (one per agency), `name`, `name_es` (migration 0049, D-40), `sections` (key, title, kind: text, list, steps or rows; hint, required, onCard; `es` with the title and hint in Spanish), `signer_roles`, `review_months`, `edited_at` and `edited_by` (migration 0078). Loaded from the tenant's `templates/plans.json` at first, then changed on Settings: Plan templates (CLIENT-03) in place, not as versions: each plan keeps its own copy of the sections. The first save sets `edited_at`, and the import does not write that template again.

Plan: `client_id`, `template_id`, `type`, `title`, `title_es` (the template's Spanish name when the plan was started; migration 0049, D-40), `version` (unique per client and type), `status` (Draft, Signing, Final, Superseded), `sections` (a copy of the template's, so an old version reads as it was signed), `content` (JSON by section key), `supersedes_id`, `sent_at`, `final_at`, `review_due`, and the optional supervisor review of a draft (CLIENT-02, migration 0081): `reviewer_id`, `review_asked_by`, `review_asked_at`, `reviewed_at`, `review_note`. A client has at most one open version (Draft or Signing) and one Final per type. Database triggers keep the copy fixed, allow content changes only in Draft, and let a Final plan change only to Superseded.

PlanSigner: `plan_id`, `position`, `role` (BCBA, Guardian, Facility, Consultant, Other), `name`, `staff_id` (staff roles), `contact_id` (one of the client's contacts; never both), `signed_on`, `method` (In the app, On paper, In the portal), `recorded_at`. Migration 0035 (PORTAL-03): a portal signature keeps `signed_name` (typed), `signature` (the strokes as SVG path data, at most 60,000 characters) and `signed_at`, and a check holds those three to method portal and a contact. Migration 0084: "Type my name instead" signs with `signed_name` and `signed_at` and no `signature`; the typed name is then the signature. Signers change only in Draft; a signature is recorded only while Signing.

### Document
Built in migration 0026 (CLIENT-07): `client_id`, `kind` (Consent, Authorization, Assessment, Referral, Report, Other), `title`, `file_name` (as uploaded, for the download name only), `content_type` (PDF, JPEG, PNG or HEIC, read from the file's first bytes, not from the browser), `size_bytes` (at most 20 MB), `sha256`, `blob_key`, `family_can_see`, `uploaded_at`, `uploaded_by`, `archived_at`. The key is `tenants/<tenant_id>/clients/<client_id>/documents/<id>`, and a database check holds it to exactly that, so no name ever reaches storage. The file never changes after upload; removing a document archives the row and stops sharing, and the file stays for the retention period. Plans are their own tables above and show beside documents on the record. Still to come: the H.E.L.P. card and e-signature as documents (PORTAL-03).

### ClientTeam, ClientContact
Built in migration 0025. ClientTeam (CLIENT-05): `client_id`, `staff_id`, `role` (Consultant, Crisis line backup, BCBA), `note` (what they do, 120 characters), `started_on`, `ended_on`. One current row per person and role; leaving the team sets `ended_on` and keeps the row. The supervisor stays `clients.bcba_id`.

ClientContact (CLIENT-01): `client_id`, `name`, `relationship` (Guardian, Parent, Conservator, Family, Facility, School, Other), `detail`, `phone`, `email`, `language`, `contact_by[]` (Text, Call, Email), `release_expires_on` (only for those who do not speak for the client), `archived_at`, `user_id` and `portal_invited_at` (PORTAL-01: their portal sign-in; archiving the contact ends it). Texts never name the client or their care.

### CrisisCall
Built in migration 0011. `client_id`, `taken_by` (the staff member who answered), `received_at`, `minutes` (1 to 600, optional), `caller`, `situation`, `actions`, `outcome` (Calmed by phone, Staff or family coached, Client returned or found, 911 called, Other), `follow_up` (None, Visit, Task), `follow_up_staff_id` (required unless None), `follow_up_note`, `follow_up_done_at`. A database trigger lets only `follow_up_done_at` change, and only once, so a logged call stays as it was logged. Migration 0061 adds `concerns` (CRISIS-02): what is happening, one or more of elopement, harm to others, self-harm, property and other (`CRISIS_CONCERNS`); empty on calls logged before it, and kept by the same trigger. Still to come: linking the follow-up to the visit or task it becomes.

### OnCallShift
Built in migration 0011. `staff_id`, `starts_at`, `ends_at` (after the start, at most 7 days later). One person is on call at a time: a database trigger refuses an overlapping shift, and refuses any change to a shift that has ended.

### Invoice and InvoiceLine
Built in migration 0013, for Regional Centers. Until a month is marked entered, its worksheet is not stored: it is built from the visits each time it is read. A visit is held, not billed, when it is not approved yet, falls outside its authorization's dates, goes past the units authorized (the line bills up to the limit), has no rate for its service, or was approved after the month was entered.

Invoice: `regional_center_id`, `month` (the first day), `lines`, `units`, `amount_cents`, `entered_on` (on or after the month ends), `entered_at`, `entered_by`, `paid_cents`, `paid_on` (on or after `entered_on`), `payment_note`. One per Regional Center per month. A database trigger lets only the payment fields change. The state shown (Draft, Ready, Entered, Paid) comes from these fields and is not stored.

InvoiceLine: `invoice_id`, `client_id`, `authorization_id`, `days` (each day and its units), `units`, `rate_cents`, `amount_cents`. One per authorization per invoice. Lines are never changed.

`visits.invoice_line_id` links a billed visit to its line. A database trigger then locks the visit's status, units, times, client and authorization (APPR-06), and only an approved visit can be billed.

### Customer and PrivateInvoice
Built in migration 0034 (BILL-07). Customer (`app.customers`): a facility or agency billed directly. `name` (unique per tenant, case ignored), `contact_name`, `email`, `phone`, `address_line`, `city`, `state`, `zip`, `terms_days` (0 to 120, default 30), `active`. CustomerRate (`app.customer_rates`): `customer_id`, `service` (consulting, training), `unit` (hour, session), `rate_cents`, `effective_from`; insert and delete only, one per customer, service and day. PrivateInvoice (`app.private_invoices`): `customer_id`, `status` (draft, issued, paid, void), `memo`, `number` (unique per tenant, set at issue), `issued_on`, `due_on`, `issued_at`, `issued_by`, `emailed_to`, `emailed_at`, `paid_cents`, `paid_on`, `payment_note`, `voided_at`, `void_reason`. Checks tie each status to its fields. Trigger `private_invoice_rules`: only a draft can be deleted, an issued invoice keeps its number, customer, dates and memo and never goes back to draft, and a void invoice is final. PrivateInvoiceLine (`app.private_invoice_lines`): `invoice_id`, `day`, `service`, `unit`, `description` (never a client's name), `quantity` (up to 2 decimals), `rate_cents`, `amount_cents` (= quantity × rate, rounded); added and removed only while the invoice is a draft (trigger `private_invoice_line_rules`).

### PayPeriod and PayExportLine
Built in migration 0033. PayPeriod (`app.pay_periods`): `starts_on`, `ends_on` (at most 31 days apart), `status` (open, exported), `exported_at`, `exported_by`. Periods can't overlap, and an exported period can't change or be deleted (trigger `pay_period_rules`). PayExportLine (`app.pay_export_lines`): `pay_period_id`, `staff_id`, `day`, `pay_code`, `visits`, `hours`, `miles`, `mileage_cents`, `expenses_cents`, `late`; written once at export, insert only. A session line's `visits` counts its facility sessions. A visit gets `pay_period_id` when its period is exported; after that the visit keeps it and its trip can't change. Until T&K's payroll format is known (Q-09) the pay code is the service code plus its sub-code, and `expenses_cents` is the sum of the visits' expenses (EXP-03). The file is a CSV built from the stored lines in the agency's layout (D-44): `detail`, one row a person, day and pay code; or `earnings`, one row a person and earning code for the period, with mileage and expenses as amounts under the agency's codes. Both carry the person's `payroll_id`.

### Portal user
Not a table: a portal user is a Better Auth user whose agency membership has role portal, and the client contacts that point at them (`client_contacts.user_id`). Migration 0035: a portal session runs with `app.portal` on, sees only its own contact rows, plans sent to sign or final, and files shared with the family, and can write nothing but its own signature. Migration 0084: it may also see a superseded plan row, because its signature can be the last one on a new version, which makes the version before it superseded in the same transaction and Postgres checks the changed row against the read rule too; the API still shows a family only versions sent to sign or final. Every other table is closed to it. Migration 0067 (PORTAL-02): it may read a client's current team (`client_team` rows with no `ended_on`, still only for its own clients), for "Your team" on the family home; it never writes there, and the API never sends a member's note.

### Course, CourseLesson, CourseEnrollment, LessonCompletion
Course (LMS-01, LMS-04): `key` (one per agency), `title` and `summary` as `{ en, es? }`, `loaded_at`, `archived_at`. Loaded from a folder with `pnpm --filter @tendline/db load-course <tenant-slug> <course-key> <folder>`: a `course.json` and the lesson files; loading again updates in place and archives a lesson no longer listed. CourseLesson: `key`, `position`, `kind` video or document, `title`, `summary`, `minutes`, `file_key` (`tenants/<tenant>/courses/<course>/lessons/<lesson>`, captions beside it as `.en.vtt` and `.es.vtt`), `content_type` (MP4, WebM or PDF, read from the file's bytes), `captions`, `quiz` (up to 10 questions, each with 2 to 5 choices and the right one). CourseEnrollment (LMS-02, PORTAL-04): one course for one person: a client contact (`contact_id` and `client_id`) or a staff member (`staff_id`, migration 0037), never both and never neither; with `assigned_by`, `completed_at`, and `ended_at`/`ended_by` when staff take it back; one open per course and person. A contact's follows the client's scope; a staff member's is seen by the office and by that staff member only; a portal session sees only its own and may only set `completed_at`, which a trigger enforces. LessonCompletion: one row per lesson done, insert only. Lessons open in order and every answer must be right; the answers never leave the API. The certificate (LMS-03) is not stored: `@tendline/documents` draws it from the enrollment each time it is asked for, with the person's name, the course, the agency and a code (the first 8 characters of the enrollment ID), never the client.

### UserPreferences, UserPinnedClient
Built (migration 0032, NAV-05, NAV-08): `user_preferences` holds one row a staff member: `staff_id`, `sidebar_collapsed` (null until they choose), `show_pinned`, and `language` (`en` or `es`, null until they choose; migration 0043, VISIT-11). `user_pinned_clients` holds `staff_id`, `client_id`, `pinned_at`; at most 5 a person (a trigger). Restrictive `own_rows` policies let a person see only their own rows, and pins also follow client scope (0031), so a pin whose client leaves the person's scope is hidden.

### Notification
Built (migration 0044, PLAT-04): one notice for one staff member: `staff_id`, `kind` (`authorization_ending`, `authorization_units_low`, `credential_expiring`, `referral_due_soon`, `referral_overdue`, `visit_sent_back`, `card_inactive_scan` (migration 0050), `card_far_scans` (migration 0051), `records_due` (migration 0054), `content_reminder` (migration 0058; `entity_id` is the item, and the notice shows its title only), `content_published` (migration 0076, D-56; the same, made by the worker when an item goes live)), `entity_id` (the record it is about), `detail` (`days` for a credential only), `dedupe_key`, `created_at`, `read_at`, `emailed_at`. One row per person and `dedupe_key` (unique), so the worker can run its checks again and again. No client name is stored: the list reads the record when it is shown and gives initials. The app role may insert and update but never delete; a trigger lets only `read_at` and `emailed_at` change. A restrictive `own_rows` policy lets a person read only their own; anyone in the agency may make one for someone else (the API does this when a visit is sent back). `platform.working_tenants()` (SECURITY DEFINER) gives the worker the agencies to visit without reading the tenants table.

Who gets what (the worker, `apps/worker/src/alerts.ts`):

| Kind | When | To |
| --- | --- | --- |
| `authorization_ending` | An active client's open authorization ends within `AUTH_ENDING_ALERT_DAYS` (30) days and no later one starts | Operations, and the client's BCBA |
| `authorization_units_low` | Less than `AUTH_UNITS_LOW_SHARE` (20%) of its units are left | Operations, and the client's BCBA |
| `credential_expiring` | An active person's credential expires in 60 days, then again in 30 (`CREDENTIAL_ALERT_DAYS`), and no newer one of the type is on file | The holder, and Operations |
| `referral_due_soon` | A new referral has less than `REFERRAL_DUE_SOON_HOURS` (4) hours left to answer | Owner and Operations |
| `referral_overdue` | A new referral is past its answer time | Owner and Operations |
| `visit_sent_back` | A reviewer sends a visit back (made by the API at once) | The visit's consultant |
| `card_inactive_scan` | A check-in scans a turned-off card (made by the API at once; the notice is about the visit) | Operations |
| `card_far_scans` | A working card has `CARD_FAR_SCANS` (3) check-ins flagged `OUTSIDE_RADIUS` within `CARD_FAR_SCAN_DAYS` (30) days; once a card (the notice is about the card and opens the client's card page) | Operations |
| `records_due` | A discharged client's records pass their keep-until day and are not held; once a client (opens Settings: Record retention). Nothing is deleted | Owner |

The email (one per person per pass, for notices not emailed yet) says only how many new notices there are and links to `/notifications`; it names no client. A notice not emailed within 48 hours is marked emailed without sending, so a worker that was down does not send old news.

### ReportSchedule

Built (migration 0077, DASH-05): one report a staff member gets an email about: `staff_id`, `report`, `every` (`week` or `month`), `last_sent_on` (an agency day; it starts as the day the schedule is made, so the first email waits for the next Monday or 1st). One per person and report. A restrictive `own_rows` policy lets a person read and change only their own; the worker runs with no person set. The email names the report and links to it, never its numbers.

### ContentItem, ContentVersion, ContentRead
Built (migration 0058, CONTENT-01 to CONTENT-08, D-49). ContentItem: `kind` (`announcement` or `article`), `audience` (roles from `CONTENT_AUDIENCES`: staff roles, `family`, `facility`, `public`), `regions` (empty is every region), `pinned`, `require_confirm`, `version` (the latest saved), `live_version` and `publish_at` (both null for a draft, both set once published; a later `publish_at` is scheduled), `ends_at` (an announcement must have one once live; an article never does), `reminded_at`, `archived_at`, `created_by`, `updated_by`. Checks: `public` never with `require_confirm`. ContentVersion: insert only, one per item and `version`: `title_en`, `body_en`, and `title_es`/`body_es` both set or both null. A body is a JSON list of blocks (`heading`, `text`, `list`, `link`, `image`, `file`), never HTML. ContentRead: one per item and staff member: `read_version`, `first_read_at`, `read_at`, `confirmed_version`, `confirmed_at`; restrictive own-row policies let a person write only their own. A confirmation counts only while `confirmed_version` is the live version. Portal sessions read live items for `family` or `facility` and only their live version (`portal_addressed`), and never reads (`portal_closed`). ContentContactRead (migration 0082, CONTENT-04): a family member or facility contact confirmed a guide in the portal: `item_id`, `contact_id`, `client_id` (composite key to the contact), `confirmed_version`, `confirmed_at`. One per item and contact; a person with contacts for several clients gets one row each, so each client's record shows it. It follows its client (`client_scope`). A portal session reads and writes only its own contacts' rows; staff read them but never write them (`portal_own`). ContentMedia (migration 0072, CONTENT-05): one picture or PDF uploaded to one item: `item_id`, `kind` (`image` or `file`), `name` (`picture.webp` or `document.pdf`: the uploaded name is not kept, as it could name a client), `content_type` (`image/webp` for a picture, `application/pdf` for a file), `size_bytes` (at most 20 MB), `sha256`, `width` and `height` (a picture only, width at most 1600), `blob_key`, `created_at`, `created_by`. Insert only. Blocks of kind `image` (`mediaId`, `alt`, `width`, `height`) and `file` (`mediaId`, `text`, `name`, `bytes`) name a row of the same item. A portal session reads a row only while its item is visible to it (`portal_addressed`).

### AuditEvent
`at`, `actor_id`, `actor_type` (staff, portal, platform, system), `action` (view, create, update, export, share, sign, sign_in, break_glass), `entity`, `entity_id`, `client_id`, `ip`, `device_id`, `detail`. Append-only: a trigger refuses every update and delete. An entry from the field app carries its `device_id`; one from the platform console has `actor_type` platform. See [HIPAA compliance](../04-security/hipaa-compliance.md).

## Rules worth enforcing in the database

- Times follow [D-26](../06-decisions/decision-log.md): a moment is stored in UTC (`timestamptz`) and goes out on the reader's clock; a plain date (`date`) is never converted. Every agency transaction runs in the agency's time zone (`platform.tenant_time_zone`, set by `withTenant`), so `current_date` and `::date` are the agency's day: use them only for a money or legal day (a visit's service date, the billing month, pay periods, mileage rates, hour targets, the referral clock). The reader's zone is `app.viewer_zone()` and their today `app.viewer_today()` (migration 0038); `apps/api/src/time.ts` holds the helpers (`local`, `dayOf`, `at`, `dayStart`, `minutesApart`), so a route never writes `to_char` or `::timestamptz` for a reader.

- `units` on a visit can't push an authorization past `units_authorized` without a flag.
- A visit's dates must fall within its authorization's dates to be billable.
- An approved visit can't be approved by its own `staff_id`.
- Locked visits and exported pay periods reject updates except through the logged override.
- Card tokens are unique across all tenants and never reused.
- No row may reference a row with a different `tenant_id` (composite foreign keys).
- The app's database role has no `BYPASSRLS`; only migrations and the platform console's own role touch platform tables.
- Client scope (migration 0031): restrictive policies limit a BCBA, consultant or crisis line consultant to the clients `withTenant` puts on the session. `app.client_is_own(id)` and `app.client_in_scope(id)` are the two checks; see [Roles and permissions](../01-product/roles-and-permissions.md#data-scope-by-role).
