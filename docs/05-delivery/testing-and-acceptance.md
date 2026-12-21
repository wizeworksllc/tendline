# Testing and acceptance

Status: **Draft**

T&K staff test every sprint on a staging site, so problems are found and fixed mid-stream rather than at the end.

## Environments

| Environment | Data | Who |
| --- | --- | --- |
| Dev | Synthetic only | WizeWorks |
| Staging | Synthetic only, realistic volumes | WizeWorks + T&K testers |
| Production | Real client data | Everyone, after go-live (pilot from early February) |

Real client data never goes to dev or staging.

## What WizeWorks tests

| Layer | Approach | Gate |
| --- | --- | --- |
| Unit | Business rules: authorization math, units, billing holds, verification checks, mileage | Required for every rule in the requirements |
| Tenant isolation | Two or more test tenants; every entity and role tries to read and write across tenants, by API and directly in the database | Build fails on any leak |
| Database | Row-level security: each role sees only its scope within its tenant | A test per role per entity; build fails on a leak |
| Portability | Full suite runs on Docker Compose with no cloud services; lint blocks cloud SDKs outside adapters | Every build |
| White-label | A second test tenant with different branding, domain and terminology renders every screen, email and card correctly | Every release to staging |
| API | Contract tests generated from the OpenAPI document | Required for every endpoint |
| Offline sync | Scripted offline sessions: check-in, note, check-out, reconnect, conflict cases | Required before pilot |
| End to end | The ten [user flows](../01-product/user-flows.md), automated in a browser | Run on every release to staging |
| PHI in logs | Test that fails if a PHI field reaches a log | Every build |
| Accessibility | Automated: axe on every main screen of every app, desktop and phone ([tests/e2e](../../tests/e2e/README.md), built). Manual keyboard and screen-reader pass still to do | WCAG 2.1 AA before go-live |
| Performance | Screen speed on 4G (PLAT-09): automated on production builds ([tests/e2e](../../tests/e2e/README.md), built; every main screen under 2 s, code scan to checked in under 3 s, measured locally). Load test at 5× expected volume still to do | Before go-live |
| Security | Third-party penetration test | High findings fixed before go-live |

## What T&K tests each sprint

1. WizeWorks demos the sprint on Friday.
2. Testers get a short script for the week: which flows to try, on which devices.
3. Testers log issues in the shared board (or tell the T&K project lead), with screenshots.
4. WizeWorks triages within one business day; fixes land in the next sprint, or sooner for blockers.

Suggested testers: Operations manager, one BCBA, two consultants (one Spanish-speaking), whoever does billing.

## Issue severity

| Severity | Meaning | Fix target |
| --- | --- | --- |
| Critical | Data wrong, data exposed, can't check in, can't bill | Same day during pilot and hypercare |
| High | A flow is blocked with no workaround | Next release (within days) |
| Medium | Works with a workaround | Next sprint |
| Low | Cosmetic, wording | Scheduled |

## Pilot (from early February)

- Pilot consultants use the app for real visits with real cards.
- SharePoint stays in use in parallel until go-live.
- Pilot success: 95%+ of pilot visits verified without manual check-in, notes submitted same day, no critical defects open.

## Acceptance

| Milestone | Accepted when |
| --- | --- |
| Pilot live | QR check-in in use by pilot consultants for real visits |
| Go-live | Go-live checklist complete (security, migration verified, training done), no critical or high defects open |
| Gate 1 | March invoices for every Regional Center prepared from the platform and entered in eBilling |
| 30 stable days | No open critical defects for 30 days after Gate 1 |

## Warranty

Defects in delivered scope are fixed free for 90 days after go-live; after that they are covered by the management plan or billed hourly.
