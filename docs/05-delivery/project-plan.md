# Project plan

Status: **Draft**. Dates assume the agreement is signed and discovery runs the week of December 14, 2026.

**Commitment:** the full platform live on **Monday, March 1, 2027**. NFC cards follow as Phase 4.

## Timeline

| Sprint | Dates | Delivers | T&K tests |
| --- | --- | --- | --- |
| Sprint 0: discovery and foundation | Dec 10 to Dec 18 | Discovery workshop; BAAs; repo, CI/CD, Docker Compose stack; OpenTofu for Tendline's own AKS cluster and environments (D-28); tenancy core (tenants, domains, row-level security, Better Auth organizations); white-label design system with T&K as tenant #1; SharePoint export started | Confirms samples, formats and volumes |
| Sprint 1 (3 weeks, holiday-light) | Dec 21 to Jan 8 | Data model, roles, Microsoft 365 single sign-on for T&K, settings, clients, referrals with 24-hr clock, authorizations, audit log; tenant branding and domains; website module started | Referral form, client and authorization entry |
| Sprint 2 | Jan 11 to Jan 22 | Consultant app: Today, QR check-in/out, offline sync, session notes, behavior data, mileage; visit code printing | Scanning real visit codes on real phones |
| Sprint 3 | Jan 25 to Feb 5 | Approvals and auto-approval, client plans and documents, e-signature, billing worksheets, private-pay invoices, payroll export | **Pilot starts:** selected consultants use it for real visits |
| Sprint 4 | Feb 8 to Feb 19 | Crisis line log and roster, dashboards (owner, ops, supervisor), family and facility portal, training courses, website ready to launch; platform console; penetration test including cross-tenant attempts; migration dress rehearsal | Dashboards, portal, crisis log; pilot continues |
| Sprint 5: hardening | Feb 22 to Feb 26 | Fixes from pilot and pen test; final SharePoint migration; all-staff training; go-live checklist | Final acceptance |
| **Go-live** | **Mon Mar 1** | Whole team on the platform; new website live | |
| Hypercare | Mar 1 to Mar 31 | Daily check-ins first week, fast fixes | |
| **Gate 1** | **Early April** | March billed from the platform | Billing staff |
| 30 stable days | Early April to May | No open critical defects | |
| **Gate 2** | By May | SharePoint no longer needed for daily work; retired | Ops |

Every sprint ends with a demo and a release to the staging site that T&K staff test that week (see [Testing and acceptance](testing-and-acceptance.md)).

## Milestones and payments

T&K chose Option A, own, at $95,000 (D-88). The discovery fee is part of that price: it is billed first and credited on the last invoice.

| Milestone | When | Share | Invoice |
| --- | --- | --- | --- |
| Discovery workshop | Dec 2026 | Credited on the last invoice | $7,500 |
| Signing | Dec 2026 | 25% ($23,750) | $23,750 |
| Pilot live: QR check-in used by pilot consultants | Early Feb 2027 | 25% ($23,750) | $23,750 |
| Gate 1: first month-end billed from the platform | Early Apr 2027 | 30% ($28,500) | $28,500 |
| 30 stable days after Gate 1 | May 2027 | 20% ($19,000), less the $7,500 discovery fee | $11,500 |
| **Total** | | | **$95,000** |

## Dependencies on T&K

These dates hold when T&K provides the following on time:

| Item | Needed by |
| --- | --- |
| Signed agreement and BAA | Dec 14 |
| Discovery workshop participants (Owner, Operations, a BCBA, Billing) | Week of Dec 14 |
| Sample documents, client details removed: referral form, authorization, session note, crisis plan, H.E.L.P. card, mileage log, monthly invoice | Dec 18 |
| Screenshots or exports of each Regional Center's eBilling invoice | Dec 18 |
| Microsoft 365 admin to approve the single sign-on app | Dec 18 |
| Which cloud account hosts the platform (T&K's own under Option A, or WizeWorks') | Dec 18 |
| Domains T&K wants for the app, portal and website, with DNS access | Jan 8 |
| SharePoint access for export | Dec 18 |
| Payroll provider and import format | Jan 8 |
| Named sprint testers and pilot consultants | Jan 8 |
| Phones for pilot consultants confirmed working | Jan 22 |
| Training course content | Feb 12 |
| Website photos, testimonial text, crisis line number, logo files and brand colors | Feb 12 |

## Ways of working

- Two-week sprints (sprint 1 runs three weeks over the holidays).
- Backlog in kanNINJA, shared with T&K, using the requirement IDs from [Functional requirements](../01-product/requirements.md).
- Sprint review demo each second Friday; T&K testers have the following week to test on staging.
- Weekly 30-minute check-in with the T&K project lead.
- Scope changes go through the decision log; anything outside [Product vision and scope](../01-product/product-vision.md) is a quoted change.
