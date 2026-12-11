# Tendline

The white-label, multi-tenant care operations platform. T&K Innovators is tenant #1. Go-live: **March 1, 2027**.

- What we're building and why: [docs/](docs/README.md) (the source of truth)
- How this repository is laid out: [Repository layout](docs/03-architecture/repo-layout.md)
- Where it runs for now: [Hosting during early development](docs/03-architecture/hosting.md)
- Brand: [brand/tendline-brand-guide.md](brand/tendline-brand-guide.md)

## Start

Needs Node 24, pnpm 10 and Docker.

```bash
pnpm install
pnpm dev:setup       # .env, Postgres 18, MinIO, Mailpit, migrations, synthetic agencies
pnpm dev             # API on :4000, staff app on :3000
pnpm dev:reset       # wipe the local database and refill it with made-up staff, clients and authorizations
```

All local data is made up. Wipe it whenever you like.

Each agency is its own address, so open one of these (no hosts-file changes; browsers send `*.localhost` to your own machine):

| Address | Agency |
| --- | --- |
| http://app.tk.localhost:3000 | T&K Innovators (Tendline default theme until T&K's brand arrives) |
| http://app.demo.localhost:3000 | Harbor Behavioral (Demo), a fictional agency with its own theme |
| http://field.tk.localhost:3001 | The consultant phone app for T&K (pick a consultant on Me first) |

Sign-in is skipped locally (`TENDLINE_DEV_NO_AUTH=1` in `.env`) until Better Auth lands in sprint 1. The API refuses to start with it in production.

Local data is synthetic only. Real client data never enters this repository or a developer machine.
