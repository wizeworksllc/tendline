# Tenancy

`@tendline/tenancy` · Status: **Empty**. Folder and contract only; no code yet.

## What it does

Host to tenant lookup (`tenant_domains`), branding tokens, terminology and feature flags (`ai_pack`, `phone_integration`, `payroll_direct`, `nfc_cards`). Placement routing (TEN-09) is in `@tendline/db` (`src/placement.ts`), because `withTenant` uses it.

| | |
| --- | --- |
| Requirements | TEN-02, TEN-03, TEN-04, TEN-08 |
| Specified in | [Architecture: white-label multi-tenancy](../../docs/03-architecture/architecture.md#white-label-multi-tenancy) |
| Depends on | db |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
