# Mail

`@tendline/mail` · Status: **Started**. The frame, the blocks and every email Tendline sends today: sign-in code, portal invite, something to sign, referral received, the answer to a referral, support access, new referral, set password, course (family and staff), invoice and the notice digest (see [Email](../../docs/03-architecture/email.md) §3).

## What it does

Every email Tendline sends, as HTML with a plain-text twin (D-38). A caller names a template and gives its data; it never writes a line of copy:

```ts
await sendMail(email, signInCode, { code, minutes }, { to, brand: mailBrand(branding), language });
```

- `templates/` holds one file per email: who reads it, its subject and preheader, its blocks, and why the reader got it.
- `blocks.ts` holds the parts from the "Tendline emails" design canvas: heading, paragraph, steps, ticket, callout, rows, record (a DNS record to copy), button. Each gives Silica email nodes for the HTML and lines for the plain text.
- A template marked `fromTendline` (support access, walkthrough request) is sent as Tendline, in Tendline's Graphite band with its TL mark, with no agency footer.
- `render.ts` composes the agency frame (header band, card, crisis line on family mail, footer) around the card with Silica's `toEmailHtml` (`@wizeworks/silicaui-builder/email`), and adds the dark-mode and phone rules.
- `brand.ts` turns the agency's branding and General settings into hex colours. A theme colour that is not hex keeps Tendline's, because mail clients read hex only.
- The words are in `@tendline/i18n` (`mailWords`), English and Spanish.

`pnpm --filter @tendline/mail preview` writes every template for two sample agencies, in both languages, to `packages/mail/.preview/`. With `EMAIL_DRIVER=smtp` it also sends them to Mailpit.

| | |
| --- | --- |
| Requirements | PLAT-10 |
| Specified in | [Email](../../docs/03-architecture/email.md) |
| Depends on | adapters/email, i18n, `@wizeworks/silicaui-builder` |
| Touches client data | No. A template's data has no field for a client's name, birth date or address |
| Future repository | tendline-platform |

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
