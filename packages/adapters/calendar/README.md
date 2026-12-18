# Adapter: Calendar sync

`@tendline/adapter-calendar` · Status: **Contract and test provider** (CAL-05, D-86). No real provider yet: `CALENDAR_DRIVER=test` on a laptop only.

## What it does

`CalendarAdapter`: connect a person's own calendar (an OAuth-style redirect: `authorizeUrl`, then `exchange`), then put, change and remove the events Tendline keeps there. One way only; nothing is read back. Behind the `calendar_sync` switch.

Tokens never reach Tendline's database. `exchange` answers with an opaque `tokenRef`; a real driver keeps the provider's tokens in the vault under that reference. The test driver needs none.

| | |
| --- | --- |
| Requirements | CAL-01 to CAL-05 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | nothing (the interface lives here; vendor SDKs live only here) |
| Touches client data | No: an event is a kind title, start and end, and a link by ID (CAL-04) |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
