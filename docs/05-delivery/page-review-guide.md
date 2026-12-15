# Page review: how each page is tested

Status: **Living**. How Claude drives and reviews each page in the [page review](page-review.md) with Brandon. One page at a time. A page is done when Claude and Brandon both rate it 9 out of 10 or better.

The rubric is the one the persona runs use ([rating.md](../personas/rating.md)). This guide adds what a single-page pass checks and how a fix gets back to the screen.

## Where

Dev first: `https://app.tk.dev.tendline.app` (staff), `field.tk.`, `portal.tk.`, `tk.dev.tendline.app` (the agency's website), `console.dev.tendline.app`, `dev.tendline.app` (Tendline's own site). Dev holds synthetic data only and is reseeded on every release.

Dev signs a person out after 8 hours without use, so a review is not cut off while a fix is built (D-61). Staging and production sign out after 15 minutes. To test the idle sign-out itself, test it on staging or localhost.

Localhost is used only when a fix needs many quick tries. Start the stack from the main checkout, never from a worktree.

## Logins

Every synthetic staff member and operator signs in with the dev password from the vault:

```bash
az keyvault secret show --vault-name kv-tendline-nonprod-cus -n DEV-STAFF-PASSWORD --query value -o tsv
```

The password never goes in this repository, a commit, a PR or a screenshot.

| Who | Email | App | Roles |
| --- | --- | --- | --- |
| Renata Alvarez | `renata.alvarez@tk.example.org` | Staff | Owner |
| Daniela Ortiz | `daniela.ortiz@tk.example.org` | Staff | Operations |
| Marcus Bell | `marcus.bell@tk.example.org` | Staff | Billing |
| Priya Natarajan | `priya.natarajan@tk.example.org` | Staff | BCBA |
| Kayla Whitfield | `kayla.whitfield@tk.example.org` | Staff, field | Consultant, crisis line |
| Nhia Vue | `nhia.vue@tk.example.org` | Staff, field | Consultant |
| The Alvarado family | `family.alvarado@example.test` | Portal | Family (emailed code) |
| Imani Okafor | `imani.okafor@facility.example.test` | Portal | House manager (emailed code) |
| Avery Lane, Jordan Pike | `avery@ops.tendline.test`, `jordan@ops.tendline.test` | Console | Platform admin |
| Riley Chen | `riley@ops.tendline.test` | Console | Platform support |

The second agency (`demo`, Harbor Behavioral) has the same people at `@demo.example.org`. Use it to check that a page holds up in a second brand.

For My training, sign in as Kayla Whitfield: she has a course in each state. De-escalation basics is not started, Parent training has 2 of 4 lessons done, and Home visit safety is finished, with its certificate. Nhia Vue has Parent training, not started.

For the house manager pages, sign in as Imani Okafor. Her home has four staff (Darnell Brooks, Itzel Navarro, Kou Xiong, Rosalinda Ibarra) on three shifts a day, 7 AM, 3 PM and 11 PM, from yesterday to a week ahead, so someone is always on now. The seed fills only days with no shift, so a shift added or removed stays. Her own Training has De-escalation basics with 1 of 3 lessons done, and Parent training finished. On her home, Staff training shows De-escalation basics with 2 of 5 finished, and Parent training with 1 of 1.

Two-step sign-in: the first sign-in asks for an authenticator key. Claude keeps the key in its own scratchpad, never in the repository, and makes each code from it.

## The pass, for each page

Claude does all of this before asking Brandon anything.

1. **Open it as the role that uses it most.** Then as each other role that can open it, to see what changes or is refused.
2. **Look at three widths:** 1440 px (computer), 1024 px (tablet) and 390 px (phone). Each width must look designed on purpose, not squeezed.
3. **Read every word.** Glossary terms, sentence case, verb + object on buttons, no slop words ([do-not-do](../07-standards/do-not-do.md)). Then switch to Spanish and read it again; Spanish runs about 25% longer.
4. **Do every job the page offers.** Every button, link, filter, tab, form and dialog. Save something, then reload and see it stayed. Try the wrong moves: an empty form, a bad value, a double click, the back button.
5. **Check the states:** loading, empty, error, and a long list. Make the state happen if the seed does not have it.
6. **Keyboard:** reach every control with Tab, see the focus ring, open and close each dialog with the keyboard.
7. **Look under the page:** console errors, failed requests, slow requests (more than 1 s).
8. **Compare with the mockup** linked from [screens](../07-standards/screens.md). The docs win when the docs and the mockup disagree.
9. **Components:** each table, dialog, toast, alert, field, chip and tab is the Silica component [components](../07-standards/components.md) names.
10. **Rows with one destination are clickable as a whole** (D-64).

## Scoring

Two numbers, 1 to 10: **Design** (on-system, well composed, holds at every width, all states present) and **Ease** (the person does the job without help). The page's score is the lower of the two. The scale is in [rating.md](../personas/rating.md).

Every score comes with its **gap to 10**: the exact things that would raise it. That list is the fix list.

## What Claude shows Brandon

For each page, short and in this order:

1. The page, the login and the address, so Brandon can open it too.
2. Screenshots at the three widths.
3. What works.
4. What is wrong, as a numbered list. Each item says if it is functional or design.
5. Claude's score, Design and Ease, with the gap to 10.
6. The question: what Brandon sees, and Brandon's score.

## Fixing

- Every item on the list gets fixed on the page's branch, one PR for the page (or more if the page is large). The PR title starts with the requirement IDs and names the page.
- Run lint, typecheck and tests through the shared queue before the PR.
- Merge when CI is green. The release puts it on dev in about 5 minutes.
- Claude re-drives the same steps on dev, shows the result, and rescores.
- If a fix needs Brandon's decision, Claude asks with up to four options and a pick. The page stays open until it is decided.
- A fix larger than the page gets its own row under "Carried" in the tracker, with what it would take. It does not block the page if Brandon agrees.

## When a page is done

Both scores are 9 or better, Claude's and Brandon's. The tracker row gets the final scores, the PRs, and the date. Then the next page.
