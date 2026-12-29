# Tenants

Status: **Draft**

Each folder is one agency's **configuration as data**: branding, terminology, Regional Centers, vendor services, rates, holidays, note and document templates, verification thresholds. It is loaded through the same settings import the platform console uses (TEN-07). Nothing here is code, and no code may read a tenant folder by name.

| Folder | What it is |
| --- | --- |
| `_template/` | The empty shape every new tenant starts from |
| `tkinnovators/` | T&K Innovators, tenant #1. Filled in from discovery |
| `demo-agency/` | A made-up second agency with different branding, domain and terminology. White-label and isolation tests run against it |

Rules:

- **No client data, ever.** Settings and brand only. Client data enters only through the migration tooling, in production, under the BAA.
- **No secrets.** Integration settings name a secret by reference (for example `kv:tk-sso-client-secret`); the value lives in the vault.
- Each folder can move to its own repository, owned by that agency, without changing the platform.

`settings/regional-centers.json` lists each center with its counties, invoice method, worksheet settings, vendor services contact and vendored services (vendor number, codes, unit, `kind` and effective-dated rates in cents). The kind (`crisis`, `fbs`, `consulting` or `training`) picks the note template a visit for that service is written on. Re-running the import only fills what is missing; it never overwrites what staff changed in the app. Until discovery, T&K's vendor numbers, rates and contacts are made up for development.

`templates/plans.json` lists the agency's plan templates (CLIENT-03): for each plan type, its name, its sections in order (text, list, steps or rows; required or not; which steps print on the H.E.L.P. card; `"targets": true` on a rows section makes its rows the target behaviors a session note offers), who signs, and how many months until review. D-40: `nameEs` gives the plan's name in Spanish, and a section's `es: { "title": ..., "hint": ... }` its heading in Spanish; a family member who reads Spanish sees those in the portal. Re-running the import updates a template. A plan already started keeps the sections it was started with. T&K's templates are made up until discovery.

`templates/notes.json` lists the agency's first session note template per service (VISIT-07): its name and fields in order (short or long text, one or many choices, a number, yes or no, or the plan's target behaviors; required or not). The import adds a service's template only when the agency has none: after that, staff change it in Settings > Note templates and each save is a new version. T&K's note fields are made up until discovery.

`settings/credential-types.json` lists the credentials the agency tracks for staff (STAFF-02): the name, the roles that must hold it, and whether it expires. A type with no roles is tracked when someone has one, never required. Re-running the import adds new types only.

`settings/holidays.json` lists the agency's days off (REF-04): a day (`YYYY-MM-DD`) and a name. The 24-hour referral clock skips them and weekends. Re-running the import adds new days only. T&K's list is a placeholder until T&K confirms its own.

`settings/rules.json` says how two switches on Settings: Consultant app start (D-175): `driveTimes` (show drive time and when to leave) and `payMiles` (pay for miles). Both are on when the file or the line is not there. Re-running the import fills only a switch nobody at the agency has chosen yet.

`settings/eligibility.json` lists the youngest age each service takes (REF-07). A referral for someone younger is flagged for a case-by-case review; it is never refused. Re-running the import adds services not listed yet.
