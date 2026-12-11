# Adapter: Object storage

`@tendline/adapter-storage` · Status: **Built** (S3-compatible). Azure Blob comes with Tendline's storage account.

## What it does

`StorageAdapter`: `put` and `get` under `tenants/<tenant_id>/`. There are no signed URLs: the API reads each file and sends it on after its own tenant check, so every open is audited.

- `s3Storage`: any S3 API (MinIO locally, S3 in AWS). It signs each request itself with AWS Signature Version 4, so no vendor SDK is needed, and makes the bucket on first use.
- `memoryStorage`: for tests.
- `storageFromEnv`: `STORAGE_DRIVER=s3` with `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY` and optional `STORAGE_REGION`. With no driver it uses memory, except in production, where it refuses to start.
- `documentKey(tenantId, clientId, documentId)`: the only key shape for a client's files. IDs only.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Integrations](../../../docs/03-architecture/integrations.md) |
| Depends on | config (the interface lives here; vendor SDKs live only here) |
| Touches client data | Yes: cloud BAA |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../../docs/03-architecture/repo-layout.md).
