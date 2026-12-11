# Tenant website

`@tendline/site` · Status: **Built** (home, referral form, referral sent, privacy, terms, nondiscrimination notice, accessibility statement, the footer (WEB-07), the agency's own logo, icon, wordmark and photos (WEB-08), the team (WEB-09), home page sections the agency turns on, orders and fills (WEB-10), careers (WEB-11), the ZIP check in Where we work, run in the browser (WEB-12), card page, not found; English and Spanish). Runs on port 3002 in dev (`http://tk.localhost:3002`).

## What it does

Each tenant's public website from the website module: pages, the public referral form (`POST /public/referrals`), and the card landing page (`/c/{token}`) that shows the crisis line and no client data. Served on the tenant's own domain.

| | |
| --- | --- |
| Requirements | WEB, REF-01, TEN-05 |
| Specified in | [Functional requirements: WEB](../../docs/01-product/requirements.md#web-public-website) |
| Depends on | contracts, ui, i18n |
| Future repository | tendline-web |

Ships as its own container image (`Dockerfile` in this folder) with its own manifests in `deploy/k8s/base/site`.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
