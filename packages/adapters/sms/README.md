# Adapter: Text messages

`@tendline/adapter-sms` · Status: **Empty**. Folder and contract only; no code yet.

## What it does

`SmsAdapter` for portal sign-in codes and reminders. No client data in messages, by design. Provider must sign a BAA.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | No, by design |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
