# CLAUDE.md

Tendline: a HIPAA-scoped, white-label, multi-tenant platform. T&K Innovators is tenant #1. Read [docs/README.md](docs/README.md) first; the docs are the source of truth. When code and docs disagree, fix one of them in the same change.

## Commands

Run tests, lint, typecheck and builds through the shared queue:

```bash
node G:/code/@wizeworks/agent-queue/run.mjs pnpm test
node G:/code/@wizeworks/agent-queue/run.mjs pnpm typecheck
```

Database tests need the local stack: `pnpm stack:up`. Each test file makes and drops its own database.

## Rules that are never broken

- **No real client data** in this repository, on a laptop, in dev or in staging. Synthetic data only.
- **No PHI** in logs, traces, URLs, QR codes, emails, text messages or push notifications.
- **Every tenant-owned table** has `tenant_id NOT NULL`, composite foreign keys with `tenant_id`, and a row-level security policy. The app role never bypasses RLS.
- **Nothing tenant-specific in code.** T&K is configuration under `tenants/`, never an `if`.
- **Vendor SDKs only in `packages/adapters/*`.**
- **Import other workspaces by package name** (`@tendline/...`), never by relative path. Apps are never imported.
- Requirement IDs (REF-01, TEN-02, ...) go in commit messages, test names and PR titles.
- **No AI slop.** Read [docs/07-standards/do-not-do.md](docs/07-standards/do-not-do.md) before any UI, copy, data, code, test, commit or PR work, and run its PR checklist before opening a PR.
- **Components.** Before building any dialog, toast, alert, form field or table, read [docs/07-standards/components.md](docs/07-standards/components.md) and use the Silica component it names.
- **Release notes.** Every pull request that changes an app or a package adds one in `packages/releases/notes/next/` ([how](packages/releases/README.md)); CI fails without it.

## Infrastructure

Tendline runs on its own AKS cluster (D-28), not the shared WizeWorks cluster. The cluster, database server, vault, storage, reserved IP and Caddy all live in this repository under `deploy/` (OpenTofu and Kustomize). DNS for `tendline.app` is at Cloudflare. Nothing of Tendline's is in `wize-infrastructure`. See [Hosting](docs/03-architecture/hosting.md) and [Release](docs/05-delivery/release.md).
