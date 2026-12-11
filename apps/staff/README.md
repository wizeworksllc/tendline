# Staff web app

`@tendline/staff` · Status: **Started**. Sidebar (navigation.md), Today placeholder, settings frame, Regional Centers with vendored services and rates (PLAT-07), Clients with authorizations (CLIENT-01, AUTH-01, AUTH-06, CLIENT-06), and Staff with credentials and expiry alerts (STAFF-01, STAFF-02, STAFF-03).

## What it does

The web app for Owner, Operations, Billing and BCBA supervisors: referral queue, clients, authorizations, approvals, billing worksheets, payroll export, crisis log, dashboards, settings. Painted in the tenant's brand.

| | |
| --- | --- |
| Requirements | REF, AUTH, APPR, CLIENT, BILL, PAY, CRISIS, DASH, STAFF, PLAT-07 |
| Specified in | [Roles and permissions](../../docs/01-product/roles-and-permissions.md), [User flows](../../docs/01-product/user-flows.md) |
| Depends on | contracts, ui, i18n, tenancy (client side) |
| Future repository | tendline-web (with the other front ends) |

Ships as its own container image (`Dockerfile` in this folder) with its own manifests in `deploy/k8s/base/staff`.

## How it works

- Next.js 16, React 19, Silica UI (`@wizeworks/silicaui-react`) on Tailwind 4.
- Server components call the API with the browser's host in `X-Forwarded-Host`, so the API picks the agency (TEN-02). The browser never calls the API directly. `requestHost()` in `lib/api.ts` reads `X-Forwarded-Host` first: Next.js renders the page a server action redirects to through its own request, whose `Host` is the server's address.
- The root layout injects the agency's theme as `[data-theme="tenant"]`; tokens the agency leaves out fall back to the Tendline theme in `@tendline/ui/tendline.css`.
- `scripts/copy-brand.mjs` copies the Tendline logos from `/brand` into `public/brand` on every `dev` and `build`. Edit `/brand`, never `public/brand`.
- Pages use the full width. The sidebar follows [Navigation](../../docs/07-standards/navigation.md): expanded from 1280 px, an icon rail from 1024 px, a drawer below that. Ctrl+[ toggles it; the choice is kept in the `tl_sidebar` cookie.
- Record pages follow D-25: the record table on top, the open record below it on its own route, edits in dialogs. See `app/settings/regional-centers` for the pattern, and `components/settings/settings-page.tsx` for the settings frame.
- Settings pages not built yet show when they arrive (`lib/settings-nav.ts`).
- Lists use `components/status-tabs.tsx` (status tabs with counts, from the Approvals mockup). Phones get cards or fewer columns, never a table that scrolls sideways where it can be avoided.
- A client's name is PHI: the tab title on a client page stays "Client".

Not built yet: sign-in (PLAT-01; local dev acts as an Owner), sidebar counts, on-call status, pinned clients, the saved sidebar preference API, search, Spanish screens. On Regional Centers, worksheet and invoice tiles show a dash until billing arrives. Units used on an authorization is a stored number until visits arrive.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
