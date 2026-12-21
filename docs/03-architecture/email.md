# Email

Status: **Draft**. Decided in D-38. Built so far: step 1 (the adapter's HTML twin and the agency's mailing address) step 2 (`@tendline/mail`, with the sign-in code as its first template), step 3 (the invite, something to sign, referral received and support access) step 4 (the six emails with no board) and step 5 (one send path). Every email Tendline sends now comes from a template, and a failed send is logged the same way everywhere.

Every email Tendline sends, what it looks like today, what the design canvas asks for, and how to get from one to the other with one templated path. Requirement: PLAT-10. Design source: the "Tendline emails" design canvas (10 boards).

## 1. What is sent today

All mail goes through `EmailAdapter` (`@tendline/adapter-email`): memory in tests, SMTP to Mailpit locally, Azure Communication Services in Azure (D-34). Until D-38 the adapter took plain text only; it now also takes an HTML twin. All eleven are sent through `@tendline/mail`. Dates and money are written in the reader's language, on the agency's clock with its zone named (D-26). Open and click tracking is off.

| # | Email | To | Sent from | Mockup |
| --- | --- | --- | --- | --- |
| 1 | Set your password (staff invite, forgotten password, new operator) | Staff, operators | `packages/auth/src/index.ts` `sendResetPassword` | None |
| 2 | Sign-in code | Portal contacts | `packages/auth/src/index.ts` `sendVerificationOTP` | Sign-in code, Sign-in code (dark mode) |
| 3 | Family portal invite | Portal contact | `apps/api/src/client-people.ts` | Portal invitation, Invitación (español) |
| 4 | Something to sign | Portal signers | `apps/api/src/plans.ts` `tellPortalSigners` | Something to sign |
| 5 | A course for you (family) | Portal contact | `apps/api/src/training.ts` | None |
| 6 | A course for you (staff) | Staff | `apps/api/src/training.ts` `assignStaff` | None |
| 7 | Referral received | Referring coordinator | `apps/api/src/public.ts` | Referral received |
| 8 | New referral from the website | Agency referral inbox | `apps/api/src/public.ts` | None |
| 9 | Private-pay invoice (PDF attached) | Private-pay customer | `apps/api/src/private-pay.ts` `emailInvoice` | None |
| 9a | Reminder that a private-pay invoice is late (PDF attached; staff read it before they send it, D-109) | Private-pay customer | `apps/api/src/private-pay.ts` `emailInvoice` | None |
| 10 | Tendline support has access | Agency Owners | `apps/api/src/platform.ts` `tellOwners` | Break-glass notice |
| 11 | New notices | Staff | `apps/worker/src/digest.ts` | None |
| 12 | What changes in a release (REL-06) | The agency's project lead | `apps/api/src/platform.ts`, from Releases in the console | None |
| 13 | Tendline was updated, on production only (REL-19) | Owners and Operations | `apps/worker/src/release-emails.ts` | None |
| 14 | The answer to a referral: accepted, on the waitlist or declined (REF-05, D-117). The reference and the agency's phone number, never a name, a reason or a note | Referring coordinator | `apps/api/src/referrals.ts` `tellCoordinator` | None |

What is wrong with it:

- **Copy lives in eight files.** Each sender writes its own lines, greeting ("Hi" in some, "Hello" in others) and sign-off. Nothing is shared.
- **English only.** Contacts and staff have a `language`, and the Spanish board shows the need, but no email reads it.
- **No branding.** No agency colour, logo, crisis line, address or "why you got this" line. `PublicBranding` already holds theme, logos, support phone and crisis line; no email uses it.
- **Sender name is mixed.** Some calls pass the agency, some pass "Tendline". ACS shows "Tendline" for all of them anyway (D-34).
- **Failures are handled five different ways** (`catch` to stderr, `allSettled`, a returned message, a thrown error, nothing).
- **No preview and no body tests.** A copy change is seen only in Mailpit by hand.

## 2. What the mockups ask for

Ten boards. Two groups: families and facilities (invite, sign-in code, something to sign, visit reminder, Spanish invite) and staff, coordinators and owners (referral received, staff announcement, Monday summary, dark-mode code, break-glass).

### Shared parts

| Part | Where it shows | Notes |
| --- | --- | --- |
| Agency frame: canvas, white card, header band in the agency's primary colour with its mark and name | Every agency email | Riverbend (red) vs T&K (blue) proves it comes from branding, not code |
| Platform frame: Graphite header with Tendline's mark (TL on Cobalt) and its name, the ticket number at the right, Cobalt button | Break-glass, walkthrough request, set-password from the console | Mail Tendline sends as itself. The mark is drawn in the email like an agency's initials badge: mail clients show no SVG, and Tendline hosts no PNG for email |
| Heading, then one short paragraph | All | |
| Primary button, secondary button, danger button | All; visit reminder has two; break-glass has a danger one | The walkthrough request opens the console's Walkthroughs page (`https://<CONSOLE_HOST>/walkthroughs`); without a console address it has no button |
| Numbered steps | Invite, Send to IT | A real sequence, so numbers are allowed. The number is in the agency's colour on its tint |
| Code ticket: big mono value, dashed divider, short note | Sign-in code, referral received | The same part for a code and a reference. A referral's reference is made from its ID, as `R-D2E9-A2F1` |
| Callout with a due chip ("by Mar 5") | Something to sign (info), announcement (warning) | |
| Detail rows (label, value) | Referral received, break-glass | |
| Record: "Record 1 of 2", then Type, Name, Full name and Value, each label above its value | Send to IT (domain steps) | Something to copy into another system. Values are monospace, left-aligned, on their own full-width line and break anywhere (`word-break: break-all`), so a TXT value copies as one string. The plain-text twin puts each label and each value on its own line |
| Items: a title in bold, then its sentence | Release notes | A list to read, with nothing to press |
| Date tile and time | Visit reminder | |
| Count tiles and a small bar chart | Monday summary | |
| Footer: crisis line box, why you got this, agency · address · phone, "Powered by Tendline" | Every agency email; the crisis box only on family mail | An email that tells a reader what to do if it was not for them says it one way: "Didn’t expect this email? …" ("¿No esperaba este correo? …") |
| Dark mode | Sign-in code (dark) | Apple Mail and Outlook for Mac follow the rules in the head; Gmail inverts on its own. Text in the agency's colour on a tint (a step's number, a ticket's note, a callout's chip) is moved toward black or white until it reads at 4.5:1 on its tint and on the card, in light and in dark, whatever the agency's colour (PLAT-08) |
| Spanish | Invite | |

The canvas note: every email names the agency, never the client; table layout and inline styles; DM Sans falls back to Arial.

### Where the mockups and the product disagree

These need a decision before the matching template is built.

| Mockup | Product today | Suggested fix |
| --- | --- | --- |
| Invite: "We text a 6-digit code to the number ending in 0142"; "this link works for 7 days" | The portal emails the code; the invite link is the plain portal address and never runs out | Decided: the template says we email a code. Text-message codes are a separate feature |
| Visit reminder: date, time, "at home", consultant's name | No visit reminders exist. "No client details in email bodies" (HIPAA doc) | Decided (D-38): day, time and consultant's name, yes; the place, not yet |
| Monday summary (counts for BCBA supervisors) | The worker sends "you have N new notices" | Two different emails. The summary is a new feature (DASH or PLAT ID needed) |
| Staff announcement | No announcements feature | New feature; template comes with it |
| Break-glass: "See what they open", "End access now", engineer's name, ticket | The email names who, why and until when; no links | Built with "See the audit log" (Settings > Audit log). An Owner cannot end support access yet, so there is no "End access now" |
| Footer address | No address field on the agency | Built: `mailing_address` on Settings > General (migration 0047) |
| Sender `notices@tkinnovators.com` | ACS sends from `donotreply@<env>.tendline.app` as "Tendline" | Needs the provider change in Q-30 (per-agency sender). Templates do not wait for it |
| Heading 30 px, body 15 px | Type scale is 13, 14, 16, 19, 23, 28, 33, 40 | Built at 28 and 16 |
| Referral received: a "Service" row | The email names no service | Left out: with the agency's name, the service says what care the person was referred for |
| Sign-in code shown as "481 209" | The portal's code input takes 6 digits | Shown as "481209", so a pasted code fits |
| "Welcome, Rosa." heading on the invite | | Built as "Your family portal is ready"; the subject greets Rosa by first name |
| Phone numbers in DM Mono | "Mono only for real IDs and codes" | Phone numbers in DM Sans |
| "Welcome, Rosa." / "Good morning, Renata" | "No throat-clearing intros" | Open on the work: "T&K set up your family portal" |
| Mockups use flex | Email clients need tables | The renderer outputs tables; the mockups stay the visual reference only |

## 3. Plan

### The shape

One new package, `@tendline/mail`, owns every email. A caller names a template and passes its data; it never writes a line of copy.

```ts
await sendMail(email, { template: "sign-in-code", to, language, brand, data: { code, minutes } });
```

| Piece | What it is |
| --- | --- |
| `templates/<id>.ts` | One per email: its audience, its frame, a typed `data` shape, and a builder that returns Silica email nodes. The data types have no field for a client's name, date of birth or address, so client details cannot be passed in |
| `blocks.ts` | The shared parts in section 2 (steps, code ticket, callout, detail rows, date tile, count tiles, buttons), built once from Silica email nodes |
| `frames.ts` | Agency frame and platform frame: header, footer, crisis box on family mail, "why you got this" line per template, "Powered by Tendline" |
| Words | `@tendline/i18n` `mail.ts`, English and Spanish, one entry per template line. Glossary terms only |
| `render()` | Builds the `EmailDocument` and runs Silica's `toEmailHtml` (`@wizeworks/silicaui-builder/email`), which makes table-based, inline-styled HTML. The agency theme is resolved to hex, because mail clients cannot read CSS variables. Also returns a plain-text twin built from the same words, and the subject and preheader |
| Brand | `getMailBranding(host)` beside `getPublicBranding`: name, theme, support phone, crisis line, mailing address, and `emailImages`: the logo, icon and wordmark the agency uploaded (WEB-08), each as `https://<agency host>/media/<id>?as=email` with its shape. That address is a PNG copy made at upload (or the first time it is asked for, for an older upload), at most 600 by 128 pixels, because mail clients show no SVG and Outlook on Windows shows no WebP. Never a `data:` URI. The header band shows the logo drawn for its colour (the dark-background one when its text is light); else the icon in place of the initials and the wordmark in place of the name. An image's alt text is the agency's name in the band's own type, so mail that blocks images still reads |

The adapter gains `html` beside `text`. SMTP sends both as one message; ACS sends `content.html` and `content.plainText`. Tracking stays off. Every email still has a full plain-text part.

Why Silica's email builder and not hand-written HTML: it already does the hard email parts (tables, inline styles, Outlook buttons, webfont fallback), it takes the agency's Silica theme, and the same node tree can later back an editor where an agency changes its own wording. It follows "Silica components only".

### Checks

- A snapshot test per template, in English and Spanish, of the subject, the text and the HTML.
- A guard test: render every template with sentinel client values in reach and fail if any appears in the output.
- Every rendered email is under 100 KB (Gmail cuts longer mail), every link is `https`, and every image has alt text.
- `pnpm mail:preview` writes each template, with synthetic data, for T&K and the demo agency, light and dark, to HTML files and to Mailpit.

### Steps

Each step is one PR.

1. **Decision and adapter.** Decision record: HTML email with a plain-text twin, tracking off (reverses the adapter's "No HTML"). Add `html` to `EmailMessage`, SMTP and ACS. Add `mailingAddress` to agency settings and branding.
2. **The package.** `@tendline/mail` with frames, blocks, `render()`, `sendMail()`, the i18n file, the preview script and the checks. First template: sign-in code (smallest, and it has the dark board).
3. **Mockup emails.** Move the four others that have a board onto templates: portal invite (with Spanish), something to sign, referral received, break-glass (platform frame).
4. **Emails with no board.** Built from the same blocks:
   - Set your password: like the invite (heading, one line, button, "works for N hours").
   - Course for you (family and staff): the course name in a line, button. Only the family one carries the crisis line.
   - New referral (agency inbox): code ticket with the reference, due row, "Open Referrals" button. Sent as the agency now, not as Tendline.
   - Invoice: detail rows (number, amount, due date), "The PDF is attached", reply line.
   - New notices (page review E08): what happened and what to do, in the Notices page's words. One notice: its line, one sentence, a button that opens it (`/notifications/<notice id>`). Several: a line a kind with how many. Never a client detail.
   - The set-password email from the operator console, where no agency answers, is sent as Tendline in its own band.
5. **One send path.** Remove the inline copy from the eight callers. `sendMail` logs one line on failure (template id and error code, never the address) and answers false; the invoice keeps its message to the user, and the notice digest leaves the notices unmarked so the next run tries again.
6. **Later, with their own features:** visit reminder, staff announcement, Monday summary, per-agency sender name and domain (Q-30).

## 4. Decided (D-38)

| Choice | Decision |
| --- | --- |
| HTML email at all, or keep plain text | HTML with a plain-text twin, tracking off |
| Engine | Silica email builder (`toEmailHtml`) |
| Visit time and place in a reminder | Day, time and consultant's name. Not the place, for now |
| Invite copy | "We email you a code", not a text message |
| Language of an email | The recipient's `language`; the agency's default when there is none |
