# @tendline/www

Tendline's own website: what the platform is, for agencies thinking of using it. It answers on the bare `tendline.app` in production, and on `dev.tendline.app` and `staging.tendline.app` before that; `www.` forwards to each (`deploy/k8s/platform/nonprod/routes.caddy`). Each agency's public website is a different app, [`apps/site`](../site).

```bash
pnpm --filter @tendline/www dev     # http://127.0.0.1:3005
```

## Where things are

| Path | What |
| --- | --- |
| `content/*.ts` | The words on each page, as data. Pages draw them; `/llms-full.txt` prints them as Markdown |
| `lib/pages.ts` | Every page once: title, description, photo, nav. The header, dock, footer, sitemap and llms.txt read it |
| `lib/seo.ts` | Metadata and schema.org structured data |
| `lib/photos.ts`, `photos/` | The photographs and their credits (D-39) |
| `components/frames.tsx` | Pictures of Tendline's screens, drawn with Silica, with synthetic names |
| `app/robots.ts`, `proxy.ts` | Indexing: production only (MKT-05) |
| `app/contact`, `lib/api.ts` | The walkthrough form (MKT-07). It posts to `/contact/send`, which calls the API at `TENDLINE_API_URL` server-side. The API keeps the request, emails `WALKTHROUGH_EMAIL`, and the console lists it |

## Rules

- **Photographs** are public domain (CC0) or similar, credited in `lib/photos.ts`, and shown on `/photo-credits`. Never AI-generated, never presented as an agency's clients, never in the product apps (D-39). To add one: put a 2000 px JPEG with its metadata stripped in `photos/`, add it to `lib/photos.ts` with a full-sentence `alt`, and run the tests.
- **Facts** about the product must match `docs/01-product/requirements.md`. No prices, no customer names, no numbers we can't show.
- **Indexing** is decided per request from `TENDLINE_ENV`, never at build: one image runs in every environment (REL-02). Anything but `prod` gets `X-Robots-Tag: noindex` on every response, photos included. robots.txt lets crawlers in everywhere, so they read that header; a disallowed page can still be listed as a bare address.
- **No sign-in page.** Each agency signs in at its own address (TEN-02). "Book a walkthrough" always opens `/contact`.
- **Canonical links** always point at `https://tendline.app`, from every environment.
