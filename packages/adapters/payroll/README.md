# Adapter: Payroll

`@tendline/adapter-payroll` · Status: **Contract and test sender** (PAY-03). No provider yet (Q-09): `PAYROLL_DRIVER=test` on a laptop only.

## What it does

`PayrollExporter`: the file export each tenant's payroll provider imports; direct API push later behind `payroll_direct`.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | Staff data |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
