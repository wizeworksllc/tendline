# Domain rules

`@tendline/domain` · Status: **Started**. Visit units (`unitsFor`, `minutesBetween`) are built; the rest is to come.

## What it does

Pure business rules with no I/O: authorization unit math, visit verification checks and flag codes, billing holds, month lock, auto-approval, mileage, business-hour clocks. The most heavily unit-tested code in the repo.

| | |
| --- | --- |
| Requirements | AUTH-03, AUTH-05, VISIT-04, APPR-01, APPR-05, BILL-03, BILL-04, EXP-01, REF-04 |
| Specified in | [Regional Center billing](../../docs/02-domain/regional-center-billing.md), [Visit verification](../../docs/03-architecture/visit-verification.md) |
| Depends on | nothing (no framework, no database, no cloud) |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
