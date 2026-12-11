# Adapter: Email

`@tendline/adapter-email` · Status: **Built** (ACS in Azure, SMTP locally, memory for tests).

## What it does

`EmailAdapter`: one message, as plain text and, when the caller has it, an HTML twin (D-38). Tracking is always off. `acsEmail` sends through Azure Communication Services (`EMAIL_DRIVER=acs`, D-34); `smtpEmail` sends through any SMTP server (Mailpit locally: `EMAIL_DRIVER=smtp`, `SMTP_URL`, `EMAIL_FROM`); `memoryEmail` keeps mail in memory for tests. The provider must sign a BAA.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | Minimal: no client details in bodies |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
