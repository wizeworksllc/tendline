# Adapter: Telephony (phone add-on)

`@tendline/adapter-telephony` · Status: **Contract and test provider** (CRISIS-06). No provider yet: `TELEPHONY_DRIVER=test` with `TELEPHONY_TEST_KEY` on a laptop only.

## What it does

`TelephonyAdapter` for crisis-line routing, behind the `phone_integration` flag.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | Yes, under a BAA |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
