# Product vision and scope

Status: **Draft**

## The problem

T&K Innovators is a California Regional Center vendor providing behavior and crisis consulting. Its consultants travel to clients' homes, group homes and day programs across Madera, Fresno, Kings, Tulare, Kern and Los Angeles counties.

Operations run on SharePoint and Microsoft Office. A prior development firm was paid more than $200,000 for custom software that is unfinished, has major gaps, and needs more money for continued support.

The work T&K has to get right every month:

1. Take referrals from Regional Center Service Coordinators and respond within 24 business hours.
2. Track authorizations: units authorized, used and left, per client, service code and Regional Center.
3. Prove each visit happened, where and when it happened, and what was done.
4. Have a BCBA approve visits, notes and expenses.
5. Keep service records that support every invoice (California Title 17).
6. Invoice each Regional Center monthly through its own eBilling portal.
7. Pay staff for approved hours and reimburse mileage.
8. Run a 24/7 crisis line for enrolled clients.

## The product

**Tendline** is one HIPAA-compliant platform that runs that loop end to end. It is built as a **white-label, multi-tenant platform from the first line of code**: T&K is the first tenant, and the same platform can be branded and sold to other Regional Center vendors without a rewrite. It is also **portable across clouds**: it launches on Azure and can move to AWS or Google Cloud without code changes (see [Architecture](../03-architecture/architecture.md)).

For each agency it provides:

- a mobile-first consultant app (works offline, QR check-in at every visit),
- a web app for supervisors, operations and leadership,
- a family and facility portal,
- a reworked public website with an online referral form,
- all under the agency's own name, domain, logo and colors.

## Goals

| Goal | Measure | Target |
| --- | --- | --- |
| Bill every authorized, delivered hour | Approved hours not billed at month-end | 0 lines lost; every held line has a stated reason |
| Shrink month-end | Staff time to prepare all Regional Center invoices | [Baseline from discovery] to under 1 business day |
| Verified visits | Visits with QR + GPS + time match | 95%+ auto-verified after pilot |
| Less supervisor review | Visits a BCBA must open by hand | Flagged visits only |
| Faster notes | Notes submitted same day | [Baseline] to 90%+ |
| Retire SharePoint | Daily work done outside the platform | None by Gate 2 |
| Referral response | Referrals answered within 24 business hours | 100%, with the clock visible |

Baselines come from discovery. Targets marked with a baseline are confirmed with T&K before Gate 1.

## Scope: live March 1, 2027

Everything below ships on March 1, 2027 for the fixed build price ($95,000 own / $72,000 license).

| Module | Summary |
| --- | --- |
| Referral intake | Online referral form, email intake, 24-business-hour clock |
| Authorizations | Units, dates, service codes per client and Regional Center; burn-down and alerts |
| Field visits | Consultant app: schedule, QR + GPS check-in/out, offline, service logs, individual notes, behavior data |
| Approvals | BCBA queue; visits passing all checks are pre-approved, exceptions flagged |
| Client record | Assessments, Crisis Prevention & Intervention Plan, de-escalation guide, H.E.L.P. card, FBS plans, progress reports, versioned |
| Billing | Month-end worksheet per Regional Center matching its eBilling screen; private-pay invoices |
| Payroll and expenses | Automatic mileage between verified visits; approved hours and mileage export |
| Crisis line log | On-call roster, each call logged to the client record, follow-ups |
| Dashboards | Owner, operations manager and BCBA supervisor views |
| Authorization and billing checks | Built-in rules that warn before authorizations run out and flag unusual billing lines |
| Family and facility portal | Plans, H.E.L.P. card, training videos, e-signatures, English and Spanish |
| Training courses | Course library for caregivers, facilities and staff (T&K supplies the content) |
| Public website refresh | Reworked tkinnovators.com with online referrals |
| Single sign-on | T&K staff sign in with their existing Microsoft 365 accounts (any agency can connect its own identity provider) |
| White-label platform | Tenants, branding, custom domains, per-tenant settings, and a platform console for onboarding new agencies |

The whole product is bilingual (English and Spanish) from day one.

## Phase 4 (after go-live)

- **NFC cards**: cards that sign each tap so a copied card can't check in a visit. Quoted when scheduled.

## Add-ons (priced separately)

| Add-on | Price (proposed) |
| --- | --- |
| AI pack: voice-to-note, AI note checks, referral reading | $7,500 once + $300/month |
| Crisis line phone integration: on-call routing, calls logged to the client record | $12,000 setup + $400/month, plus carrier costs |
| Direct payroll integration (in place of the export file) | $6,000 to $10,000 once, depending on provider |

The platform is designed so each add-on plugs in without rework (see [Integrations](../03-architecture/integrations.md)).

## Out of scope

- Insurance (commercial or Medi-Cal) claims and clearinghouse submission.
- Automatic submission into DDS eBilling. No published API was found; the platform produces entry-ready worksheets instead. Revisit if one is confirmed.
- A full accounting system or payroll processing. The platform exports to T&K's existing systems.
- Native app store apps. The consultant app is an installable web app (PWA) to avoid app review delays; revisit after go-live if needed.
- Taking over or migrating code from the prior vendor's build.

## Ownership options

T&K chose Option A (D-88).

- **Option A, own:** T&K owns the code and its data, including the right to run the platform for other agencies under its own brand. Monthly management optional.
- **Option B, license:** T&K owns its data and holds a permanent license; WizeWorks keeps the code and may offer it to other providers. Essential plan required.

Either way the platform is built white-label and multi-tenant from day one, so whoever owns it can onboard more agencies (see [Architecture](../03-architecture/architecture.md)).
