# Do not do: no AI slop

Status: **Locked**. Change only with a decision record in `06-decisions/`.

Read this before writing any screen, copy, code, test, commit or doc. It applies to people and agents equally.

**What slop is:** a default nobody chose. A tell is evidence that a decision was skipped, not proof that a model made the thing. So the fix is never "make it look less like AI"; it is "make the decision". Every rule below names the default to avoid and what to do instead.

Tendline is a HIPAA platform used by consultants in the field, supervisors, billing staff and families. Plain, dense, exact and calm beats impressive. If a choice doesn't help someone check in, approve, bill or find a plan faster, it doesn't ship.

---

## 1. Colour

| Don't | Do instead |
| --- | --- |
| Purple, indigo or blue-to-purple gradients; Tailwind `indigo-500` buttons | Brand tokens only: Graphite `#2B2B2E`, Cobalt `#3D5AFE`, Cobalt Deep `#2F45D6`, Cobalt Light `#8A9BFF`, Cobalt Wash `#ECEFFF`, Paper `#F5F4F1`, Stone `#E4E2DD`, Slate `#6B6B70` (see [brand guide](../../brand/tendline-brand-guide.md)) |
| Gradient text, gradient washes behind sections, gradient borders | Solid colour. No gradients anywhere in the product UI |
| "Warm editorial" cream + serif + terracotta/clay (`#D97757`) accents | Our palette. That look is the Claude interface, not us |
| "Dark signal": near-black with acid green or neon accent | Graphite surfaces only where the brand board shows them (operator console, site) |
| Glow, neon, glassmorphism, `backdrop-blur` panels | Flat surfaces. Stone borders for separation |
| Low-contrast pastel accents, grey-on-grey captions | Text 4.5:1 minimum; Slate is the lightest text colour on white |
| Hard-coded hex values in components | Tokens from `@tendline/ui`. Tenant colours come from tenant branding, never from code |
| Colour as the only signal (red/green status) | Colour plus a word or icon: "Flagged: outside radius" |

## 2. Typography

| Don't | Do instead |
| --- | --- |
| Inter/Roboto/system as the "brand" face | DM Sans (headings, UI) and DM Mono (IDs, units, codes). Tenants may override through branding |
| Tailwind's default scale 12/14/16/18/24/30/36/48/60/72 | Our scale (ratio 1.2 from 16): 13, 14, 16, 19, 23, 28, 33, 40 |
| Uppercase tracked "eyebrow" labels above headings | No eyebrows. The heading says what the section is |
| Title Case Headings And Buttons | Sentence case everywhere except proper nouns |
| One word in a headline made bold, italic or coloured | Plain headline |
| `01 / 02 / 03` numbered markers on things that aren't steps | Numbers only for real sequences |
| "A · B · C" meta strings, monospace decoration, `→` on every link | Plain labels; mono only for real IDs and codes |
| Everything centred | Left-aligned. Centre only empty states and single-action screens |

## 3. Layout and components

| Don't | Do instead |
| --- | --- |
| Hand-built components: a table styled with `th`/`td` class strings, chips, pills, tabs, breadcrumbs, pagers, progress bars, boxes, empty-state boxes, restyled headings | The Silica UI component (`@wizeworks/silicaui-react`) or class. Look it up first (the silicaui MCP lists them). Layout utilities (`flex`, `grid`, `gap`, widths) are fine; a component's look is not. The no-slop check fails the build on the common ones |
| Phone navigation hidden behind a menu button at the top | A Silica `Dock` at the bottom with the main places and More ([Navigation](navigation.md) §11) |
| A phone More button that opens the desktop sidebar in a drawer | A bottom sheet built for the phone: only the places the dock has no room for, 44 px rows ([Navigation](navigation.md) §11) |
| Everything in `rounded-2xl` cards with the same soft shadow; cards in cards | Tables and lists for records (visits, clients, invoices). Cards only for genuinely separate objects. No shadows in the app; Stone borders |
| One radius for everything | Radius by role: inputs and buttons 8, cards and panels 12, dialogs 16, pills full |
| Three equal feature cards; stat-tile rows across every dashboard | Lead with the thing the role acts on: the flagged-visit queue, today's schedule, held billing lines |
| Coloured left-border accent cards | A status label in words |
| "Live" badges, pulsing dots, sparkle ✨ "AI" icons | Status only when it is true and useful. AI features are labelled plainly ("Drafted from your voice note") |
| Decorative illustrations, blobs, floating shapes; photos we have no licence to use | No decoration. Photos are welcome where they help people understand the work, stock photos included, but only with a licence that allows the use: CC0 or public domain, or a paid licence on record. Credit a photo where its licence asks. Never present a stock photo as an agency's own clients or staff ([D-39](../06-decisions/decision-log.md), [D-51](../06-decisions/decision-log.md)). On an agency's own website, the agency uploads its photos and confirms it may use each one; each photo is described in both languages ([D-50](../06-decisions/decision-log.md)) |
| Emoji as icons or in headings | One icon set (pick once in `@tendline/ui`, for example Lucide), one stroke weight, only where it speeds recognition |
| Several primary button styles | One primary (Cobalt), the default `btn` for everything else, one tertiary (text). One primary per view. Outline, dashed and the other styles are flavour: add one only when there is a reason, never as the default |
| Two equal-weight hero CTAs on the site | One primary action |
| Generic spinners | Skeletons shaped like the content; progress for long jobs (billing build, exports) |
| Default chart-library styling | Charts in our tokens and type, with axis labels and units |
| Hover-only tooltips | Reachable by focus and tap; consultants are on phones |
| Missing states | Every control has rest, hover, focus, active, disabled; every list has loading, empty, error |
| Always-open add or edit forms beside a list; a full-height drawer or a stretched table for a few short fields | The record table on top and the open record below it; edits in a dialog sized to its fields ([D-25](../06-decisions/decision-log.md)). The container fits its content |
| Content in a centred fixed-width column on an app screen | App screens use the full width. Limit only line length of prose (`max-w-prose`) |

## 4. Motion

| Don't | Do instead |
| --- | --- |
| Fade-and-slide-up on every section, parallax, count-up numbers | No entrance animation in the app |
| Bounce or 600 ms transitions | 100–150 ms for routine feedback, 200–250 ms for panels and dialogs; transform and opacity only |
| Looping animation | Motion only when state changes. Respect `prefers-reduced-motion` |

## 5. Words in the product

| Don't | Do instead |
| --- | --- |
| "Elevate", "empower", "unlock", "seamless", "robust", "leverage", "streamline", "supercharge", "game-changer", "next-level", "cutting-edge" | Say what it does: "Check in", "Approve 12 visits", "Build March worksheet" |
| "Get started", "Learn more", "Submit", "OK" on buttons | Verb + object: "Send back to consultant", "Mark as entered in eBilling" |
| A sentence, a question or a name as a button label ("Can't scan? Check in by hand", "Check in at Harbor Lane Supported Living", "Add 3 sessions") | 1 to 3 words, a verb first ("Check in", "Add sessions"), the explanation in a muted line beside it ("Can’t scan the code?"); `packages/ui/test/button-labels.test.ts` checks it ([Components](components.md#buttons)) |
| "Oops!", "Something went wrong", "Uh oh" | What happened, why, what to do: "Card TK-4F7Q is deactivated. Ask Operations for the client's new card." |
| "Welcome back, Sarah! 👋", throat-clearing intros | Open on the work: "6 visits today. 2 need notes." |
| Exclamation marks, emoji, cheerleading ("Great job!") | Calm, plain statements |
| "It's not just X, it's Y", "Not only… but also", rule-of-three lists for rhythm | One clear claim |
| Vague reassurance: "Your data is safe with us" | Specific: "Only you and your BCBA can see this note." |
| Inconsistent words for one thing (visit/session/appointment) | Use the [glossary](../02-domain/glossary.md) term, every time, in English and Spanish |

## 6. Data and content

| Don't | Do instead |
| --- | --- |
| John Doe, Jane Smith, Sarah Johnson, Michael Chen, Maria Garcia, Acme Corp | Synthetic names generated from a seeded list that fits the Central Valley and LA (varied, realistic, obviously not real clients). Never real people |
| Round, invented numbers: "98% satisfaction", "10,000+ visits", "3x faster" | Only numbers we can source. Placeholders read `[BASELINE]` until discovery gives the figure |
| Lorem ipsum, "Feature one/two/three" | Real copy, or a clearly marked `[COPY NEEDED: …]` |
| Fake testimonials and logos on the platform site | Real, permissioned quotes only, or none |
| Dashboards with decorative metrics nobody asked for | Each number on a dashboard traces to a requirement (DASH-xx) and a query |

## 7. Code

| Don't | Do instead |
| --- | --- |
| Big diffs. Code volume is the strongest predictor of structural smells | Smallest change that meets the requirement ID. Split work into reviewable PRs |
| A fixed list of values (roles, statuses, services, units, languages, URL filter keys) or its words typed into the file that uses it | The list once in `@tendline/contracts`; its English and Spanish words once in `@tendline/i18n` (`terms()`). The API, the database schema and every screen read those. Store codes, never display words. The no-slop check fails the build on a local list or label map |
| New helper that duplicates one that exists; a growing `utils.ts` everyone imports | Search first. Put helpers in the domain package that owns them |
| Interfaces, factories, base classes, "strategies" with one implementation | Plain functions until a second real variant exists (adapters in `packages/adapters` are the exception: they exist for portability) |
| Functions over ~40 lines mixing I/O and logic; deep nesting | One job per function; guard clauses; validate at the boundary |
| `try { … } catch (e) { console.warn(e); return null }` | Let it fail, or handle a specific error with a specific response. Catch broadly only at process boundaries (job runner, request handler) |
| `?? 0`, `?? ''`, `.get(key, default)` hiding missing required data | Parse with the Zod contract; required fields are required and fail loudly |
| Null and type checks inside internal helpers "just in case" | Validate once at ingress (API contract, sync queue, import); trust types inside |
| Comments that narrate the code (`// loop through visits`) | Comments only for why: a regulation, a workaround, a non-obvious constraint, with the requirement ID |
| Stubs with full signatures and `TODO` / `throw new Error('Not implemented')` bodies merged to main | Working end-to-end slices, or don't merge |
| `any`, `as unknown as`, `// @ts-ignore`, `eslint-disable` | Fix the type. If truly unavoidable, one line, with a reason and an issue link |
| Drive-by renames and reformatting of untouched code | Diffs limited to the change asked for |
| New dependencies for small things | Standard library or an existing dependency; new deps need a line in the PR on why |
| User text interpolated into an LLM prompt; LLM output used unvalidated (AI pack) | Separate system and user content; validate model output against a schema with a safe fallback |
| `console.log` left in | Structured logging through `@tendline/telemetry`, no PHI |
| A time shown on the agency's or the server's clock; `new Date().toISOString().slice(0, 10)` or `current_date` as the reader's today; a zone saved for a person; minutes worked out from two clock readings | [D-26](../06-decisions/decision-log.md): moments on the reader's device clock through `apps/api/src/time.ts` and the `tz` cookie (`readerToday()` in an app's server code); the agency's day only for money and legal days; durations from the stored moments |

## 8. Tests

| Don't | Do instead |
| --- | --- |
| Tests that mock the thing under test, or assert that a mock was called | Test behaviour through the real boundary: API contract tests, real Postgres with RLS |
| Snapshot tests of whole pages | Assertions on what the user sees or the data that changes |
| `it('should work')`, `it('handles edge cases')` | Name the requirement and the case: `VISIT-07 flags a check-in outside the radius` |
| Tests written after the fact to make coverage green | A test per acceptance criterion in [requirements](../01-product/requirements.md) |
| Deleting or loosening a failing test to pass CI | Fix the code, or change the requirement through the decision log |

## 9. Docs, commits and PRs

| Don't | Do instead |
| --- | --- |
| Emoji headers, badges, "🚀 Features" READMEs | Plain headings; what it is, how to run it, where the docs are |
| "This PR enhances robustness and improves the overall experience" | What changed, why, requirement IDs, how it was tested, screenshots for UI |
| Summaries that restate the diff file by file | The decision and its risk; reviewers can read the diff |
| Bold on every other phrase; walls of bullets | Short paragraphs; bullets for real lists; tables for comparisons |
| Docs that describe intent the code doesn't meet | Docs and code agree in the same PR (see [CLAUDE.md](../../CLAUDE.md)) |
| "In conclusion", "I hope this helps", "Let's dive in" | End when the content ends |

## 10. Product and AI features

- No chatbot, "Ask AI" box or assistant panel unless a requirement asks for it. The AI pack is three specific features (voice-to-note, note checks, referral reading) behind a flag.
- AI output is always a draft a person edits and signs. It is marked `ai_drafted` in data, labelled in plain words in the UI, and never auto-submitted.
- No AI-generated images, avatars or illustrations anywhere in the product or site.
- No "insights" cards generated from data a role didn't ask about.

---

## Before you open a PR

- [ ] Every colour, size, radius and spacing value comes from `@tendline/ui` tokens.
- [ ] No gradients, glows, blur, shadows on cards, eyebrows, emoji or Title Case.
- [ ] Every button label is a verb + object; every error says what to do next.
- [ ] Every number shown is real or a marked placeholder; every name is synthetic.
- [ ] Loading, empty and error states exist for every list and form.
- [ ] Diff touches only what the requirement needs; no new `utils`, no one-implementation abstractions.
- [ ] No `any`, `ts-ignore`, `eslint-disable`, swallowed errors, silent defaults or `console.log`.
- [ ] Tests named by requirement ID and hit real boundaries.
- [ ] A release note in `packages/releases/notes/next/`, in the reader's words, in English and Spanish ([how](../../packages/releases/README.md)).
- [ ] Works at 390 px wide, by keyboard, and with Spanish strings (they run ~25% longer).

These rules are enforced in the build: `pnpm check:slop` (also part of `pnpm lint`) runs [`tooling/checks/src/no-slop.mjs`](../../tooling/checks/src/no-slop.mjs) over `apps/`, `packages/` and `tenants/` and fails on any finding. A genuine exception is suppressed for one line only, with a reason a reviewer can judge:

```ts
// slop-ok: logo artwork uses the exact brand hex
```

A new tell found in review gets a rule and a test in the checker, not only a line here.

## Sources

These tells move fast; review this list each quarter.

- Capital and Compute, "How to fix AI slop in web design, tell by tell" (2026): https://capitalandcompute.net/blog/fix-ai-slop-design/
- Laith Aljunaidy, "Anti-AI slop ban list" (May 2026): https://github.com/Laith0003/ux-skill/wiki/Anti-AI-slop-ban-list
- "How to detect AI slop in your design" (May 2026): https://github.com/Laith0003/ux-skill/wiki/How-to-detect-AI-slop-in-your-design
- Noqta, "Escaping AI slop: fix the 4 overused AI UI patterns" (June 2026): https://noqta.tn/blog/ai-design-slop-overused-ui-patterns-fix-2026
- Built In, "AI makes bad design look good enough" (June 2026): https://builtin.com/articles/ai-design-slop-era
- 925 Studios, "AI slop fonts and gradients" (2026): https://www.925studios.co/blog/ai-slop-design-tells
- "73.5% of AI-generated code has these 9 smells" (2026), summarising arXiv 2605.02741 and ICSE 2026 work: https://dev.to/akaranjkar08/735-of-ai-generated-code-has-these-9-smells-taxonomy-and-detection-guide-2026-5dno
- "Signs of AI code" (2026): https://dev.to/funsize_engineer/signs-of-ai-code-48jd
- Baltes, Cheong, Treude, "An endless stream of AI slop" (arXiv 2603.27249, March 2026): https://arxiv.org/html/2603.27249v1
- Search Engine Land, AI writing tics study (2026): https://searchengineland.com/ai-writing-tics-engagement-study-470051
- Decrypt, "5 biggest tells something was written by AI": https://decrypt.co/348923/5-biggest-tells-something-written-ai
