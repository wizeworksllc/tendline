# Adapter: Email

`@tendline/adapter-email` · Status: **Built** (SMTP; memory for tests).

## What it does

`EmailAdapter` with per-tenant sender domains. `smtpEmail` sends through any SMTP server (Mailpit locally: `EMAIL_DRIVER=smtp`, `SMTP_URL`, `EMAIL_FROM`); `memoryEmail` keeps mail in memory for tests. The provider must sign a BAA.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | Minimal: no client details in bodies |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
