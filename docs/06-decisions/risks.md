# Risks

Status: **Living**. Reviewed at each sprint review.

| # | Risk | Likelihood | Impact | Mitigation | Owner |
| --- | --- | --- | --- | --- | --- |
| R-01 | Sample documents and eBilling screens arrive late | Medium | High | Ask in the signing week; build billing last within sprint 3 | T&K Ops |
| R-02 | BAAs with subprocessors delayed | Low | High | Use Microsoft services under its standard terms first; pick email/SMS vendors with click-through BAAs | WizeWorks |
| R-03 | SharePoint data messier than expected | Medium | Medium | Inventory in sprint 0; fix list to Ops early; dress rehearsal in sprint 4 | WizeWorks + Ops |
| R-04 | T&K testers lack time during the holidays and January | Medium | Medium | Short weekly scripts; name backups; sprint 1 holiday-light | T&K lead |
| R-05 | Consultants resist the new app | Medium | High | Pilot champions; offline that works; fewer steps than SharePoint; adoption measures | Ops + WizeWorks |
| R-06 | Poor GPS indoors or rural coverage causes false flags | Medium | Medium | Tunable radius; accuracy-aware checks; offline mode; tune in pilot | WizeWorks |
| R-07 | PWA limits on some phones (iOS install, storage) | Low | Medium | Confirm devices early (Q-12); store fallback plan if needed | WizeWorks |
| R-08 | Penetration test finds high issues late | Low | High | Security built in from sprint 0; internal scans each sprint; test early in sprint 4 | WizeWorks |
| R-09 | Scope grows mid-build | Medium | High | Requirement IDs; changes go through the decision log and are quoted | Both |
| R-10 | Regional Center rules differ more than expected | Medium | Medium | Per-center settings; billing side-by-side at Gate 1 | Billing |
| R-11 | Single-developer delivery risk | Medium | High | Clean repo, docs, CI from day one; WizeWorks backup engineer briefed | WizeWorks |
| R-12 | Crisis line process unclear | Medium | Medium | Discovery question Q-08; core log works with any process | Ops |
| R-13 | Multi-tenancy adds work before March 1 | Medium | Medium | Tenancy core built in sprint 0 so everything after inherits it; console kept minimal for go-live | WizeWorks |
| R-14 | A tenant-isolation bug exposes one agency's data to another | Low | High | Row-level security plus composite keys; cross-tenant test suite on every build; pen test includes it | WizeWorks |
| R-15 | Self-hosted pieces (Valhalla, Better Auth) need upkeep | Medium | Low | Pinned versions, monthly patching in the management plan, adapters allow swapping | WizeWorks |
