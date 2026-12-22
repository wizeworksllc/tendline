# Build checks

`@tendline/checks` · Status: **Partly built**

Checks that fail the build:

| Check | Fails when | Requirement |
| --- | --- | --- |
| `no-cloud-sdk` | A cloud vendor SDK is imported outside `packages/adapters/*`. **Built:** ESLint `no-restricted-imports` in the root `eslint.config.js` | PLAT-10 |
| `migrations-rls` | A new table lacks `tenant_id NOT NULL` or a row-level security policy. **Built:** `packages/db/test/catalog.test.ts` | TEN-01 |
| `phi-in-telemetry` | A known client-data field reaches a log or trace | PLAT-11 |
| `workspace-boundaries` | A workspace imports another by relative path, or a package imports an app. **Partly built:** relative paths blocked in `eslint.config.js` | Repo layout |
| `licenses` | A production package has a licence that is not allowed (GPL, AGPL, SSPL, unknown), or is missing from [Third-party licences](../../docs/05-delivery/third-party-licenses.md). **Built:** `src/licenses.mjs`, run by `pnpm check:licenses` in CI; `pnpm licenses` rewrites the list; self-tests in `test/licenses.test.mjs` | MSA 5.4 |
| `no-slop` | A UI, copy, data, code or test tell from [Do not do](../../docs/07-standards/do-not-do.md) appears in `apps/`, `packages/` or `tenants/`. **Built:** `src/no-slop.mjs`, run by `pnpm lint` and `pnpm check:slop`; self-tests in `test/no-slop.test.mjs`. Suppress one line only with `// slop-ok: <reason>` | Do not do |
