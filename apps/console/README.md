# Platform console

`@tendline/console` · Status: **Built** (D-32). Tenants, tenant detail, usage and break-glass.

## What it does

The operator's console, on its own address (`CONSOLE_HOST`):

- Create agencies and give them addresses and a first Owner.
- Turn add-ons on and off.
- Suspend and resume agencies.
- See usage.
- Ask for and approve support access (break-glass), and open the agency's staff app under it.

It never shows client data: every number comes from counts the API makes inside each agency. It carries the Tendline brand, never an agency's.

| | |
| --- | --- |
| Requirements | TEN-06, TEN-07, TEN-08, TEN-09 (shows where the data lives and a running move; the move itself is the engineer's move tool), TEN-10, TEN-11 |
| Specified in | [API outline: Platform API](../../docs/03-architecture/api.md#platform-api), [Screens](../../docs/07-standards/screens.md#operator-console-appsconsole), D-32 in the [decision log](../../docs/06-decisions/decision-log.md) |
| Depends on | contracts, ui, i18n (`consoleWords`) |
| Port | 3004 (`http://console.localhost:3004`) |

## Run it locally

1. Set `CONSOLE_HOST=console.localhost` in `.env` (it is in `.env.example`).
2. Run `pnpm --filter @tendline/auth dev-logins`. This makes three synthetic operators with `DEV_STAFF_PASSWORD`:
   - `avery@ops.tendline.test` and `jordan@ops.tendline.test`: platform admins. Two of them, because a suspension or support access needs a second one to approve it.
   - `riley@ops.tendline.test`: support.
3. Run `pnpm exec turbo run dev --filter=@tendline/api --filter=@tendline/console`.
4. Open `http://console.localhost:3004`. The first sign-in sets up two-step sign-in.

`TENDLINE_DEV_NO_AUTH` does not apply here: the console always needs a real operator sign-in.

## How it talks to the API

- Pages call the API server-side (`lib/api.ts`). They forward the console host and the operator's cookie.
- The browser's sign-in calls go to `/api/v1/auth/*` on this app, which passes them on.
- Every change is a server action in `app/actions.ts`. The API checks the role and the two-person rule. The console only hides buttons that would be refused.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
