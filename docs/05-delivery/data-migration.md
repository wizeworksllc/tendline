# Data migration

Status: **Draft**. The actual source list comes from the SharePoint walkthrough in discovery.

Goal: move what T&K needs from SharePoint into the platform without retyping, and leave SharePoint read-only after go-live.

## Likely sources

| Source in SharePoint (to confirm) | Moves to | Approach |
| --- | --- | --- |
| Client list | Client | Scripted import |
| Authorizations tracker | Authorization | Scripted import, validated against settings |
| Staff list | Staff, roles, regions | Scripted import, matched to Microsoft 365 accounts for single sign-on |
| Credentials and expiry tracker | Credential | Scripted import |
| Client plans and documents | Document | File import, linked to client; current versions only as structured data |
| Referral log | Referral (history) | Import open referrals; closed ones as history |
| Current month's visits and notes | Visit (history) | Import only what billing needs for the first month on the platform |
| Facilities and private-pay customers | Facility, customer | Facilities: scripted import. Customers, with their first rates: Settings: Import (PLAT-13), after the facilities, so each links to its place by name |
| Mileage rates, service codes, Regional Center details | Settings | Entered and confirmed by T&K |

Older visit history stays in SharePoint (read-only) unless discovery shows a reason to bring it in.

## Process

1. **Inventory** (Sprint 0): walk through every list, library and spreadsheet in use; record owner, fields and row counts.
2. **Map** (Sprint 1): field-by-field mapping; decide what's cleaned, merged or dropped. T&K signs off on the mapping.
3. **Export** (Sprint 1): export through the Microsoft Graph API or SharePoint export into a locked-down object storage location in the production account. No copies on laptops.
4. **Clean** (Sprints 1 to 3): duplicates, missing UCIs, unmatched staff, out-of-date authorizations, reported back to Operations as a fix list.
5. **Dress rehearsal** (Sprint 4): full import into a protected production-like environment; T&K checks counts and samples.
6. **Final migration** (Sprint 5, the weekend before go-live): freeze SharePoint edits, run import, verify, open the platform.
7. **Read-only** (go-live): SharePoint lists set to read-only; retired at Gate 2.

## Checks

- Row counts match per entity.
- Every client has a Regional Center and UCI (or is on the fix list).
- Every active authorization matches a configured vendor service.
- A sample of 20 clients checked by Operations field by field.
- Documents open and are linked to the right client.

## Rules

- Migration runs only in the production cloud account, under the BAA, and loads only into T&K's tenant.
- The import tooling is generic (CSV/Excel templates per entity), so later tenants onboard with the same importer.
- Export files are deleted after verification; the deletion is logged.
- Nothing is imported from the prior vendor's system unless T&K provides an export and asks for it.
