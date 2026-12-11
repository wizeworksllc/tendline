# Family and facility portal

`@tendline/portal` · Status: **Started**. Sign-in by emailed code, home, documents, reading a plan with what changed, signing it, training courses, help, and Spanish are built (PORTAL-01 to PORTAL-04). Codes by text and the course certificate (LMS-03) are not yet.

To try training locally: `pnpm --filter @tendline/db seed-dev` loads a synthetic course for each agency. Give it to a portal contact from Training in the staff app.

Run it with `pnpm dev` at the root; it serves http://portal.tk.localhost:3003 (the public site has 3002). The API builds links in emails from `PORTAL_ORIGIN` in `.env`.

To sign in locally: in the staff app, open a client's Contacts tab and press Invite on a contact with an email. Then sign in at the portal with that email. The code goes to Mailpit at http://127.0.0.1:8025. Use synthetic contacts only.

## What it does

Passwordless sign-in for families and facility contacts; shared plans, H.E.L.P. card, training and e-signature. Sees only what was explicitly shared with that person.

| | |
| --- | --- |
| Requirements | PORTAL, LMS (learner side) |
| Specified in | [Roles and permissions](../../docs/01-product/roles-and-permissions.md), [Screens](../../docs/07-standards/screens.md#family-and-facility-portal-appsportal) |
| Depends on | contracts, ui, i18n |
| Future repository | tendline-web |

Ships as its own container image (`Dockerfile` in this folder) with its own manifests in `deploy/k8s/base/portal`.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
