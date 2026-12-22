# Tendline: Platform Documentation

The complete specification for **Tendline**, the care operations platform built by WizeWorks, with T&K Innovators as its first agency. Go-live target: **March 1, 2027**.

Tendline is the platform's own name: it appears on the operator console, the platform's own website (`tendline.app`, `apps/www`), contracts and a "Powered by Tendline" credit. Each agency's staff, families and facilities see that agency's brand. The platform is white-label and multi-tenant from the first line of code (T&K is tenant #1), and portable across clouds: it launches on Azure but depends only on managed Postgres, object storage and Kubernetes, which every major cloud provides.

These docs are the source of truth for what gets built. When code and docs disagree, fix one of them in the same pull request.

## Status key

Each document carries a status line at the top:

- **Draft**: written from what we know before discovery; expect changes.
- **Confirmed**: reviewed against T&K's real data or confirmed by T&K.
- **Locked**: change only with a decision record in `06-decisions/`.

Everything here is **Draft** until the discovery session.

## Contents

### 01 Product
| Doc | What it answers |
| --- | --- |
| [Product vision and scope](01-product/product-vision.md) | What we're building, for whom, what's in and out of scope |
| [Roles and permissions](01-product/roles-and-permissions.md) | Who uses the platform and what each role can see and do |
| [Functional requirements](01-product/requirements.md) | Every module's requirements, with IDs and acceptance criteria |
| [User flows](01-product/user-flows.md) | The end-to-end flows the platform must support |

### 02 Domain
| Doc | What it answers |
| --- | --- |
| [Regional Center billing](02-domain/regional-center-billing.md) | How authorizations, service records and eBilling work |
| [Glossary](02-domain/glossary.md) | Terms used across the docs and the product |

### 03 Architecture
| Doc | What it answers |
| --- | --- |
| [System architecture](03-architecture/architecture.md) | Portability rule, multi-tenancy, white-label, stack, identity, hosting |
| [Data model](03-architecture/data-model.md) | Entities, key fields and relationships |
| [API outline](03-architecture/api.md) | Endpoint groups and conventions |
| [Visit verification](03-architecture/visit-verification.md) | Visit codes (QR), GPS, offline check-in, NFC (Phase 4) |
| [Integrations](03-architecture/integrations.md) | Every outside service, its adapter, and whether it touches client data |
| [Hosting](03-architecture/hosting.md) | Tendline's own AKS cluster: nonprod and production, Caddy, database, OpenTofu, cost |
| [Repository layout](03-architecture/repo-layout.md) | The monorepo tree and the rules that let it split into several repositories |

### 04 Security and compliance
| Doc | What it answers |
| --- | --- |
| [HIPAA compliance](04-security/hipaa-compliance.md) | Safeguards, BAAs, audit logging, breach response |

### 05 Delivery
| Doc | What it answers |
| --- | --- |
| [Project plan](05-delivery/project-plan.md) | Sprints, milestones, gates and payments through March 1 |
| [Testing and acceptance](05-delivery/testing-and-acceptance.md) | How T&K tests each sprint and how releases are accepted |
| [Persona testing](personas/README.md) | Ten people, set up from nothing, driving the real screens; every defect filed, fixed and re-proved; every screen scored |
| [Data migration](05-delivery/data-migration.md) | Moving off SharePoint without retyping |
| [Release](05-delivery/release.md) | Release requirements (REL-), pipelines, gates, and what must exist before the first release and the pilot |
| [Third-party licences](05-delivery/third-party-licenses.md) | Every open-source part and outside service, with its licence and what it asks (MSA 5.4). Made by `pnpm licenses`; checked in CI |
| [Operations](05-delivery/operations.md) | Environments, deployment, monitoring, backups, support |
| [Training and rollout](05-delivery/training-and-rollout.md) | Pilot, go-live and getting every role using it |
| [Page review](05-delivery/page-review.md) | Every page in every app, reviewed with Brandon to 9 out of 10; [how each page is tested](05-delivery/page-review-guide.md) |

### 06 Decisions and open items
| Doc | What it answers |
| --- | --- |
| [Decision log](06-decisions/decision-log.md) | Decisions made so far and why |
| [Open questions](06-decisions/open-questions.md) | What discovery must answer, with owners |
| [Risk register](06-decisions/risks.md) | What could threaten March 1 and how we handle it |

### 07 Standards
| Doc | What it answers |
| --- | --- |
| [Do not do](07-standards/do-not-do.md) | The AI-slop tells to avoid in UI, copy, data, code, tests and PRs, with what to do instead |
| [Navigation: the sidebar](07-standards/navigation.md) | Exact build spec for the staff and console sidebar: anatomy, roles, states, data, accessibility, tests |
| [Screens](07-standards/screens.md) | Every screen in every app: route, mockup link and requirements |
| [Components](07-standards/components.md) | Which Silica component for overlays, messages, forms, tables, and the rules for each |
| [Layout](07-standards/layout.md) | One standard for page spacing, headings, cards, tables, status badges, type and muted text in every app |

## Related material

- Platform proposal deck, pricing options deck and platform mockups (shared with T&K as PDFs, December 2026)
- Discovery brief (Claude Docs)
- Architecture diagrams (whiteboards): [System overview](https://claude.ai/artifact/FFQeGrCr8R8z4Lh67AXMJ1), [Integrations](https://claude.ai/artifact/7waTRhzFFv6o58YQieUWqL), [Technical detail](https://claude.ai/artifact/YawhNT1nVBn4VXstGh5HaH)
