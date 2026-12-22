# Integrations

Status: **Draft**

Every outside service sits behind an interface in `packages/adapters/*`, so it can be swapped without touching the rest of the code (see the portability rule in [Architecture](architecture.md)). Any service that touches client data needs a signed BAA before it sees real data; the BAA status for each is tracked in [HIPAA compliance](../04-security/hipaa-compliance.md).

Integrations are configured **per tenant** where the tenant has its own account (identity provider, payroll provider, email sender domain, SMS sender) and **per platform** where the operator holds the account (cloud, monitoring, routing).

| Integration | Purpose | Interface | Default choice | In March 1 scope | Touches client data |
| --- | --- | --- | --- | --- | --- |
| Tenant identity provider | Staff single sign-on and MFA | Better Auth SSO (OIDC / SAML) | T&K: Microsoft 365 | Yes | Names and emails only |
| Cloud building blocks | Database, object storage, containers, edge | Postgres, `StorageAdapter`, container images | Azure (first deployment) | Yes | Yes: cloud BAA |
| Routing | Road miles between visits | `RoutingAdapter` (`@tendline/adapter-routing`, built) | Valhalla, self-hosted, set with `VALHALLA_URL`. Without it, development uses a straight-line × 1.3 estimate that is marked `estimated`; production refuses to start | Yes | Coordinates only, never leaves our network |
| Geocoding | Address to coordinates, once per address | `GeocodingAdapter` | Built: self-hosted Nominatim (D-27), at `NOMINATIM_URL` | Yes | Addresses (treated as client data) |
| Map display | Staff map views; the consultant app's small client and facility maps | `PinMap` (`@tendline/adapter-map`, built): MapLibre GL, the only package that imports it | Tiles from the style at `MAP_STYLE_URL` (D-47). Production: our own Protomaps PMTiles file in our storage, so no third party sees where staff look. Dev (staff and consultant app) and staging (staff): OpenFreeMap's free public tiles (made-up data only). Local development falls back to OpenFreeMap; production without `MAP_STYLE_URL` shows "The map is not set up yet". Every map credits OpenStreetMap, as its licence requires; the credit is in the code (`OSM_CREDIT`), not a setting, and a test fails without it. `MAP_ATTRIBUTION` adds a second credit | Yes | No. Pins are drawn in the browser; tile requests carry only the map area shown |
| Video | Makes course videos that play on every phone (LMS-06) | `VideoAdapter` (`@tendline/adapter-video`, built) | The ffmpeg program, in the worker's own image | No | A training video may show a client who agreed in writing. Never leaves our network |
| Email | Notifications, portal invites, private-pay invoices | `EmailAdapter` | Provider that signs a BAA | Yes | Minimal; no client details in email bodies. HTML with a plain-text twin, no tracking (D-38). See [Email](email.md) |
| Text messages | Portal sign-in codes (built, PORTAL-01), reminders | `SmsAdapter` | T&K's own provider: T&K chooses it, holds the account, signs its BAA and pays it (D-123). None chosen yet, so nothing offers texts outside a laptop (`SMS_DRIVER=mailpit`). Azure Communication Services, already the email sender, also sends texts | Yes | No, by design; still under a BAA |
| Monitoring | Traces, errors, metrics, alerts | OpenTelemetry | WizeLens | Yes | No: scrubbed before export |
| Payroll | Approved hours, mileage, expenses | `PayrollExporter` (file) | Format set by each tenant's payroll provider | Yes (file) | Staff data |
| Calendar | A person's own visits, sessions, supervision, time off and company events in their own calendar (CAL, D-86) | `CalendarAdapter` (`@tendline/adapter-calendar`, built) | Google Calendar and Microsoft 365, once a provider agreement is in place; `CALENDAR_DRIVER=test` on laptops | No (add-on) | No, by design: an event names only its kind, times and an app link |
| DDS eBilling | Monthly Regional Center invoices | Worksheet export | Entry-ready worksheet per center | Worksheet only | Yes |
| E-signature | Plans and consents | Built in | Signed PDF with audit trail | Yes | Yes |
| Spreadsheet export | Billing worksheets, reports | Built in | Excel and PDF | Yes | Yes |
| SharePoint (one time) | T&K data migration | Microsoft Graph export | — | Yes | Yes. See [Data migration](../05-delivery/data-migration.md) |

## Add-ons

### AI pack ($7,500 once + $300/month)

- Behind a `ModelAdapter`, so any model provider that signs a BAA can be used. While the platform runs on Azure, the default is Azure OpenAI and Azure speech under Microsoft's BAA.
- **Voice-to-note:** speech is transcribed by a BAA-covered service, then drafted into the tenant's note template. The consultant edits and signs; drafts are marked `ai_drafted`.
- **AI note checks:** notes are checked for documentation gaps before billing; results are suggestions for the BCBA.
- **Referral reading:** PDF referrals are converted to text by a BAA-covered service first.
- No client data is used to train models. Prompts and outputs are logged without client data.
- Feature flag: `ai_pack`, per tenant. The pack runs only when the switch is on and the API has a model (`MODEL_DRIVER`). No provider is chosen yet; `MODEL_DRIVER=test` is a test model for laptops that answers each task from simple rules.
- Built: AI note checks (CLIENT-08), on the Approvals review panel; referral reading (REF-08), in the Add referral dialog; voice-to-note (VISIT-13), on the consultant app's note screen.

### Crisis line phone integration ($12,000 setup + $400/month, plus carrier costs)

- Behind a `TelephonyAdapter`. Calls to the tenant's crisis number route to whoever is on that tenant's roster.
- Each call creates a pre-filled crisis call log with time and caller number.
- Requires a telephony provider that signs a BAA. Moving T&K's existing number may take weeks.
- Depends on how the crisis line is answered today (open question).
- Feature flag: `phone_integration`, per tenant.
- Built (CRISIS-06): `TelephonyAdapter` in `@tendline/adapter-telephony`, with a test provider (`TELEPHONY_DRIVER=test` and `TELEPHONY_TEST_KEY`, laptops only). The provider calls `/api/v1/telephony/inbound` and `/update` on the agency's own address. The field app lists calls to log; a log made from one starts with its time, number and length. A real provider (it must sign a BAA) plugs in later.

### Direct payroll integration ($6,000 to $10,000 once)

- A `PayrollExporter` that pushes approved hours and mileage to the provider's API instead of a file.
- Depends on the provider offering an API. Built once per provider, then reusable by any tenant on that provider.
- Feature flag: `payroll_direct`, per tenant.
- Built (PAY-03): `PayrollPusher` in `@tendline/adapter-payroll`, with a test sender (`PAYROLL_DRIVER=test`, laptops only). The staff app's pay period page sends an exported period once. A real provider plugs in when T&K's is known (Q-09).

### Calendar sync

- Behind a `CalendarAdapter`: `authorizeUrl` and `exchange` for the provider's own sign-in, then `put`, `remove` and `revoke` for events. The provider SDKs stay in `@tendline/adapter-calendar`.
- One way only: Tendline writes events and never reads the calendar. Two-way sync is not built (D-86).
- An event holds the kind of event in the person's language, its times and a link back to the app with an opaque ID. No client name, initials, UCI, address, service details, notes or goal data, so the calendar provider needs no BAA. Company events keep their own title and place.
- Access tokens never go in the database. `exchange` returns an opaque `tokenRef`; a real driver keeps the tokens in the vault under that reference and reads them there for each call.
- Feature flag: `calendar_sync`, per tenant, then the agency's own switch and providers in Settings: Calendar sync.
- Built (CAL-01 to CAL-05): `CalendarAdapter` with a test calendar (`CALENDAR_DRIVER=test`, laptops only; refused in production; an unknown value stops the API). The connect link carries a signed, short-lived state with no PHI. The worker brings each calendar up to date every 2 minutes and sends only what changed. Google and Microsoft 365 drivers plug in once a provider agreement is in place.

## Phase 4: NFC cards

See [Visit verification](visit-verification.md). Hardware sourcing and field testing drive the schedule. Feature flag: `nfc_cards`.
