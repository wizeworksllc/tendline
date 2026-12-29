# Layout

Status: **Locked** (D-65). Every page in staff, field, portal and console is built to these numbers, so a table, a card or a heading looks the same wherever it is. Read with [Components](components.md), which says which Silica component to use; this file says how big, how far apart and in what colour. `packages/ui/test/layout-consistency.test.ts` fails the build on the rules a grep can check.

Why: Brandon, page review, Dec 14, 2026: "tables, padding, margin, font size, etc... all need to be the same throughout so all pages feel consistent." An audit of the four apps found five page gaps, two table sizes, three muted text colours and section headings at page-title size.

## Page shell

| App | Shell | Page padding |
| --- | --- | --- |
| Staff, console | `<main className="app-canvas …">` in the app layout | `px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pt-7 lg:pb-12`, set once in the layout |
| Field, portal | `.app-canvas` in the layout, then `AppBar` / `TopBar` and `<main className={PAGE …}>` | `PAGE`: `px-4 pt-4 md:px-8 md:pt-6 lg:px-10`, plus the bottom room the page's dock or footer needs |

A page never sets its own side padding. Bars and fixed footers use the same side padding as `PAGE` (`px-4`, `md:px-8`, `lg:px-10`).

## Every page, every screen

A signed-in page uses the whole width it is given, at every size, in every app (D-151). A page or its content column never has a width limit (`max-w-3xl` and the like): more room goes to a table's columns or to a side column (`RecordColumns`), not to empty space.

- A list of records is a table, and in a narrow space each row is a card (`stack="xl"`). An open record is a page of its own, or the split of Tasks and Team messages. Never a narrow list with a panel beside it that only one app has.
- A short form that adds one thing to a list opens over the page from a button in its header (`FormSheet` in the consultant app), not on top of the list.
- Text to read keeps `max-w-prose` on the text itself, inside a card that is as wide as its column.
- Narrow on purpose, and nothing else: the column of a long-work page (`FormColumn`, below), the portal's reading width (80rem), the signed-out pages, and a sheet to print.

`tests/e2e/test/every-size.spec.ts` opens every page of the four apps at 390, 768, 1024, 1440 and 1920 px. It fails on a page that scrolls sideways at any of them, or that leaves the right of the screen empty from 1440 px. The pages come from the app's folders, so a new one is checked with no list to change.

## Page stack

The space between a page's parts is one theme token, `--spacing-page` (1.5rem), in `packages/ui/src/tokens/tendline.css`, used as `gap-page` (D-135). No page writes the number itself. Spacing is in rem, never px, so it grows with the person's text size. Silica has no spacing token yet; when it has one, `--spacing-page` points at it and no page changes.

- **Staff and console:** a page's root is `flex flex-col gap-page`. A record page's root (`<article aria-labelledby="…-title">`) is the same. A page's column grid (list beside a panel, as in `ListAndPanel`, main beside a side column) is `grid … gap-page`.
- **Field and portal:** `main` is `flex flex-col gap-page` at every width, as in staff (D-133).
- Inside a card or a section, items sit `gap-3` or closer. `gap-4` is for a group of cards or fields, never for a page.

## Page header

- Staff and console: `PageHeader` from `@tendline/ui/page-header` (one copy for both apps; never a local copy), or `SettingsPage` for a settings page, or the record's own header (client, staff member, visit, plan, sheet). One `h1` per page.
- Field and portal: the title is in `AppBar` / `TopBar`. A record page is the exception (D-131): under 1024 px its bar holds only the way back, named for the place it goes ("‹ Documents"), and what the app adds there (the portal's other language, the consultant app's sync state, and on an individual the crisis line); the record's `RecordHeader` in the page is the one `h1`, and from 1024 px the breadcrumb sits above it. Each app has it as `RecordPage` in `components/record-parts.tsx`. A form page keeps the task as the bar's title.
- The line under a title (the lede) is `max-w-prose text-secondary`. In field and portal it is `max-w-prose text-sm text-secondary md:text-base`. In the consultant app the line and the page's buttons are `PageLede` (`components/app-bar.tsx`), first in `main` (D-150): from 1024 px it sits 4 px under the title with the buttons at the right, as `PageHeader` does. Never a bare `p` or a row of your own there.

### Header actions

The same in `PageHeader`'s action slot and in a record's own header:

- At most three buttons: one primary (`color="primary"`, the page's main job) and at most two plain default buttons (`btn`, `<Button>`), at the primary's size. A link that looks like a button is `className="btn"`.
- Never bare link text, never `ghost` or `outline`, never a red button in the header.
- A rare or destructive action (Cancel visit, Delete, Void, Take down, Make inactive, Make active) goes in the More menu: `MoreMenu` from `@tendline/ui/more-menu`, the last thing in the row, an icon button named "More" (`t.common.more`). Each item opens its confirm dialog, which the page holds with `open` and `onOpenChange`. A destructive item takes `danger: true`, which shows it in red, last, its label ending in "…".
- A status change with its own choices (a staff member's or a client's status) stays its own labelled menu.

## Headings

There are three heading sizes in an app page, and only three.

| What | How | Size |
| --- | --- | --- |
| Page title | `h1` (`PageHeader`, a record header) | Silica h1 |
| Section or panel heading | `<Heading level={2} size={5}>`, or a bare `h2` | 18 px, 600 (the Today panel heading) |
| Heading inside a section | `<Heading level={3} size={6}>`, or a bare `h3` | 16 px, 600 |

`tendline.css` sizes a bare `h2` and `h3` inside `.app-canvas` to these steps, so a section heading never reads as a second page title. Field and portal cards use `level={2} size={6}`: the phone apps are one step smaller everywhere, on purpose.

A report's title under the Reports page header and a lesson title (My training, the consultant app, the portal) are section headings too, `size={5}`.

Exceptions: the title of a record open beside a list (`ListAndPanel`: Referrals, `size={4}`), a crisis call's title on the client record (`size={4}`), sign-in pages (`size={4}` card titles in `@tendline/ui`), and the support pages (`level={1} size={4}`).

## Cards

- `Card` with `CardBody` at its default padding. A card that holds a table puts the heading in a `CardBody className="… pb-0"` and the `Table` straight under it, full width.
- **Every table in a card starts and ends at the card's padding (D-149)**: 24 px in the office and console, 20 px in the consultant app and portal (16 px on a phone). `tendline.css` does it for every `.card`, so a page adds nothing and never sets its own edge padding. A title, the toolbar, the rows and the pager share one left and one right edge (`--card-edge`), also when the last column hides. A table inside the title's `CardBody` works too.
- Field and portal cards: one padding, 14 by 16 px on a phone and 16 by 20 px from 768 px. The shells are marked `app-compact` and `tendline.css` pads every `card-body` inside, so a `CardBody` never sets its own `px-*`/`py-*`. It may trim one side (`pb-2` above a list) or take `p-0` for a list that fills the card.
- Field and portal: a client's name at the top of a screen or a card is `text-xl font-semibold`.
- No coloured card backgrounds. A card that needs attention gets a `StateLabel` or a `PageNote` inside it.

## Tables

- Every `Table` is `size="sm"`: the compact rows the reviewed pages settled on (Approvals, Referrals, Visits, Staff, Settings), on a page, beside a record, in a panel or in a dialog alike. One row height everywhere.
- No `hover` prop. A clickable row lights from `row-link-host` (D-64); a row that opens nothing does not light.
- A list stacks into cards on a phone: see [Lists on a phone](#lists-on-a-phone).
- The first column is `th scope="row"`. Numbers right-aligned with `tabular-nums`.
- Muted second lines in a cell: `text-sm text-secondary` (or `text-secondary` under a `th`).

## Lists on a phone

Every list looks the same on a phone (390 to 500 px): each row is a card, as on Clients, Referrals, Staff and the billing worksheets.

- **Line 1** is the row's name, bold, from the `th scope="row"`. A state badge may sit on the same line or at the row's end.
- **Line 2** is muted facts joined with " · " (`text-sm text-secondary`): the UCI and city, the email, "5 lessons · 1 h 20 min". A fact that has its own column on a wide screen joins this line on a phone (`@xl:hidden` in the `th`, `hidden @xl:table-cell` on the column).
- **Line 3**, when there is one, is one key number or bar (units used, an amount). The row's action button sits at the end.
- **Silica does the cards.** Every list `Table` in staff and console takes `stack="xl"`, or `"2xl"`/`"3xl"` for a wide list, so a row is a card below 36rem of table. Never `sm`, `md` or `lg`: those leave a squashed table on a large phone. A class that changes only while stacked uses the same width (`@max-xl:`).
- **No label column.** A cell drops its `data-label` when the value says what it is: a state badge, a name, a role, a language, "Calmed by phone". A label stays only where a bare value would be unclear: a number, an amount, a date or time ("Finished 2 of 3", "Checked out Fri, 3:00 PM"). `tendline.css` shows that label muted, like line 2, never bold.
- **Fixed tables stay tables:** a grid read across and down (the week, the roles) or two or three short columns that fit 360 px (mileage rates, the payroll file's columns). The layout test lists each one and why.

## Number strips

A row of numbers at the top of a page, a record tab or a report is `StatStrip` from `@tendline/ui/stat-strip`, holding Silica `Stat`s. It is never inside a `Card` (it has its own border).

- On a phone the numbers stay side by side at a smaller size: two or three to a row, never one big box per screen and never `stats-vertical`.
- Three or five numbers sit three to a row, so on a phone they are one size smaller: a money amount must fit in about 95 px.
- With room (from 48rem of strip for four, 56rem for five or six), they share one row.
- On an index page the numbers are colour tiles, not a strip (`ListTiles`, see [Index pages](#index-pages)). Today's day strip links to its lists. Elsewhere the numbers are plain.

## Search on list pages

Why: Brandon, page review, Dec 14, 2026: the consultant app's Clients search sat inside the list's card, while the staff lists put it above the card on the right. "These should be consistent even between apps."

One place in staff, field, portal and console (D-159; it replaces the box in the list's card of D-143):

- **The search bar is the search.** `IndexFilters` is over the list and its box finds rows as well as filters. Its words say what it finds ("Find a center or add a filter"). There is no second box.
- **What is typed never goes in the address.** A list the page loads whole filters its own rows (`ListSearch` around the page, `ListRows` around the rows). A list the API pages asks the API in a request's body (`FoundList`).
- **It looks through the whole list**, not the page on screen, and what it finds has its own pages.
- **Not list searches:** the search palette (Ctrl K), and a picker that chooses one record (the staff Crisis page's "Log a call" Combobox; the consultant app's "Who is the call about?" card, where the search is the question). Those stay where their task is. Team messages keep Find in their own card.

## Index pages

Status: **Locked** (D-131, D-154 to D-159). Brandon signed off [the drawings](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-list-pages) on Dec 26, 2026. Every list page in every app has these parts, in this order:

1. **Page header** (`PageHeader`): the title, one line under it, at most three buttons.
2. **The search bar** (`IndexFilters`): the only place that sets a filter, for the tiles and the list together.
3. **Colour tiles** (`ListTiles`), only on a list that has numbers worth a look. Service logs has its own taller set (`UsageTiles`, D-156).
4. **The list**: a table in a card, or the same rows as cards.
5. **The foot** (`ListFoot`): "Showing 1–10 of 38", Rows, and the pages.

What needs a look is the app's pill (`PageAlerts`, D-158), never a box over the list. `IndexList` (`@tendline/ui/index-parts`) lays out 2 to 5. Table view from 640 px is one card: the table and its foot. Cards view, and every list on a phone, has no card around the cards.

**The bar**

- What is on shows in it, each with an X. A click lists quick picks and every filter; typing finds a row or a choice.
- Filters is last, at its right end. The page's own views (`ViewMenu`: List, Week, Day) and the Table and Cards buttons (`IndexViews`) are joined on before it, never inside the box. The bar has the border every card has (`base-300`); only focus changes it.
- Under 48rem the tags go below the bar; on a phone the menu fills the screen and holds Sort and Export too.
- A list by dates has a `period` with arrows: a whole month steps by months, any other days by their own length.

**The tiles**

- One short row, two to five. The first is the whole list. The colours are the agency's own (D-168): the first tile is its main colour, the rest are light mixes of it. Amber is soon a problem and red is a problem, the same for every agency, and a tile at 0 is grey.
- Visits on a calendar use the same colours (`visitColor`): light main is booked, the accent is happening now, a stronger light main is done, amber needs someone. The whole visit has the colour, never one edge.
- Every tile opens the rows it counts, a grey one too, and each has the same arrow (D-157). The one in use has an outline.
- A page with no numbers people act on has no tiles, so more rows show.

**The list**

- **Column names sort it** (`SortHead`), all that can be. Most lists start by name or with the newest; a list of work starts with what is late. The start is written once in the page's `filters.ts`.
- **10 rows a page**, or 25, 50 or 100. Pages, rows and sorting never change the tiles or the counts in the bar. A new sort, size or filter starts again at page 1. All three live in the address (`page`, `size`, `sort`, with a minus in front for last to first), and Clear leaves the sort and the size.
- **Filters, not tabs.** Status is the first filter and starts on its usual value (Active); each choice shows its count. Tabs stay only where they split one page or record into parts (a client record's Overview and Service logs).
- **Every filter has All (D-139).** That choice leaves nothing out: no status, no age limit. All is always the first choice in the menu. The list may start on another choice.
- **Table or Cards.** A list whose rows are people or places has a Table and Cards switch. The view lives in the address (`?view=cards`). A phone has no switch: its table already stacks. Cards hold what the row holds, in the same order, three across with room (`@5xl`), two on a tablet, one on a phone; the name's link covers the card (D-64).
- **Photos.** A row or card about a person or a place shows their photo, or two initials when there is none (`PersonAvatar`, PLAT-12): `sm` in a table row, `lg` on a card, `xs` beside a staff member in a cell. The name stays written beside it, so the picture is `aria-hidden`.
- **A row that opens** ends with a chevron (`OpenHead`, `OpenCell`).
- **Spacing.** The page's `gap-page` between the parts; in Cards view and on a phone, `gap-3` between the list and its foot.

**The parts** are in `@tendline/ui`. Each app makes them once with its router, link and language (`makeListParts` in `components/list-parts.tsx`); a list page uses those and writes none of its own.

## Home pages

Status: **Locked** (D-132). Brandon signed off the [home page standard](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-std-home) on Dec 23, 2026. A home is the first page of an app or of an area: Today in each app, and the Billing, Payroll, Private pay and Reports homes. It has these parts, in this order:

1. **Page header** (`PageHeader`): the page's name and one line that says what it holds now (the date and one count). At most three buttons, one of them primary. No greeting.
2. **To do** (`HomeTodo`): first on the page. One row per job: what, why in one line, and the one button that does it. Five rows at most, then "See all N". With nothing to do it stays as one line, "Nothing to do. You are up to date.", so the reader knows it looked.
3. **Number strip** (`StatStrip`): up to four numbers. Each is a link to its list with the filters already set. A number that needs no one is left out.
4. **Panels** (`HomePanels`, `HomePanel`): two columns from 64rem of page width, one below. Each is a card with its icon and title, a count badge when it helps, three rows at most (`HomeRow`, the whole row opens its record, D-64) and "See all N" at the bottom right. An empty panel says what will show there and when (`PanelEmpty`), with one button only when the reader can start it.
5. **A graph panel**: one chart and one sentence that says what it shows. Its footer opens the full report. Bars and lines only: no pie, no gauge.

Rules:

- **No filters, search or tables on a home.** Those live on the list the home links to.
- **Loading**: each panel loads on its own (its own `Suspense`), with grey bars the size of what comes, so one slow panel never holds the page.
- **Spacing**: `gap-page` between the parts and between panels; `gap-4` between panels on a phone. Rows: `py-2.5`, `px-5` from the card's edge.
- **The parts** are `home-parts` in `@tendline/ui` (`HomeTodo`, `HomeNumber` for a number of the strip, `HomePanels`, `HomePanel`, `PanelLink` for a second footer link, `HomeRows`, `HomeRow`, `RowText`, `PanelEmpty`, `HomePanelLoading`, `PANEL_ROWS`, `TODO_ROWS`). Their words are `homeParts` in `@tendline/i18n`. Each app wraps them once with its link (office: `apps/staff/components/home-parts.tsx`; consultant app: `apps/field/components/home-parts.tsx`, with the words as `homeParts` in the field words; portal: `apps/portal/components/home-parts.tsx`). A home uses these and writes none of its own.
- **See all on To do** opens the same home with every job shown (`?todo=all`), when no list holds the jobs.

### Today in the office app and the consultant app

Status: **Locked** (D-173). [Drawings](https://claude.ai/artifact/3q3j1TtEna1HjFDMfwps8F#page-picked). These two pages are numbers first, so they have their own parts and order. The Portal's and the console's homes follow the list above.

1. **Page header**: the date and what matters most today in one line; 7 days, 28 days or Year for the chart (`BoardRangeSwitch`, `?range=`); then the page's buttons.
2. **The large chart** (`BoardHero`): up to four numbers on the agency's colour. A number is a button that draws it. Hover, a tap or the arrow keys read out one day in the bar under the chart, and the bar links to the page behind the number.
3. **The visit now** beside it, **To do** (`BoardTodo`, the same five jobs and "See all N") and **the month** (`MonthCard`).
4. **The cards** (`BoardCard` in `BoardRest`): a title, a short fact or a count, one graph or three to five rows, one sentence, and one link to the page behind it. A card whose data the reader's roles do not open does not show, and the last row shares the width, so there is no hole.
5. **The panels** no card covers (`BoardPanels`, `TodayPanel`, `TodayRow`), in the look of the cards.

The parts are `today-board` in `@tendline/ui`, and their words are `todayBoardWords` in `@tendline/i18n`. One column under 42rem of page, two from there, three from 64rem; `gap-4` between cards. One hue for amounts (`bg-primary` in steps, `bg-tile-main-deep` the darkest); orange (`warning`) only for what is behind or waits too long, and the words beside it say so. A chart is drawn in SVG from its values, with a name that says what it shows.

## Settings pages

Status: **Locked** (D-132). Brandon signed off the [settings standard](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-std-settings) on Dec 23, 2026. It covers every page under Settings in every app, and each person's own settings (Profile, Language, Security).

**The Settings home**: the title with a find box at its right; the setup steps left in the app's pill, each with one link; then the groups as cards, two columns from 64rem. Each row is a page with what it is set to now ("38 people · 6 roles"), and opens it.

**A settings page** (`SettingsPage`):

1. **Breadcrumb and header**: Settings / the page's name. The title and one line that says what the page decides and where it shows. Header buttons only when the whole page has one job.
2. **The settings menu**: from 1024 px, 220 px wide at the left: All settings, a find box, then the pages under their groups, the open one marked. Below 1024 px it is one link back to All settings.
3. **A section of values**: a heading with Edit at its right. The label at the left, the value at the right, and under the value where it is used ("On invoices"). Edit opens a dialog or a modal (D-152).
4. **A section of switches** (`RuleSwitch`): one row per rule: what it does in bold, then what On and Off mean, then the switch. It saves at once and says so in a toast. Never a Save button for a switch.
5. **A section with a list**: the list's name with its Add button at the right, then a table in a card. The whole row opens the item in a dialog.

Sections sit `gap-7` apart; a section's heading sits `gap-3` above its card.

**The parts** are `settings-parts` in `@tendline/ui`, one copy for the office and the consultant app: `SettingsSection`, the heading with its one small button; `SwitchCard`, the card of switches; `Used`, a value with where it is used; `RowButton`, the name in a list row that opens the item's dialog, stretched over the row; `RowChevron`. Each app has its own frame: the office's is `apps/staff/components/settings/` (`SettingsPage`, `RuleSwitch`); the consultant app's is `apps/field/components/settings-page.tsx` (the bar's way back under 1024 px; from 1024 px the breadcrumb over the title and the menu of the person's own pages, in two groups). A settings page uses these and writes no heading row of its own. Builders that are their own editors (note and plan templates, the website, domains) keep their editor inside these parts.

## Record pages

Status: **Locked** (D-131). From the [dialogs, drawers and pages standard](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-std-overlays), board "Full page: a record". A record is one person, place or thing people come back to: an individual, a staff member, a partner, an incident, a plan, a referral, an invoice, a course. A visit, a service log, a task, a note, a question and a center's service are read in the side panel instead (D-152). Its root is `<article aria-labelledby="…">`, `flex flex-col gap-6`, with these parts in order:

1. **Breadcrumb** (`PageCrumbs`): the list it belongs to, then the record. Never the app name.
2. **Header** (`RecordHeader`): the photo or two initials for a person or place (64 px, hidden on a phone), the name with its state badge, one line of facts joined by " · ", and at most three buttons at the right: the main job primary, Edit plain, rare or destructive ones behind More (`MoreMenu`), last.
3. **Tabs** when the record has parts that are pages of their own (each tab its own URL, with its count): `LinkTabs` as on the individual's record. A record with one part has no tabs.
4. **Columns** (`RecordColumns`): the main column (two thirds) and the side column (one third) from 62rem of page width; one column below it, the side column after the main one.
   - **Main column**: up to four numbers (`StatStrip`) when they help (D-133), then sections (`RecordSection`): a heading with "See all N" at its right, and a card of three rows at most (the whole row opens its record).
   - **Side column**: the record's facts as cards (Details, Team, Authorization), each with its heading and one small button (Edit, Change) that opens a dialog of one to four fields.
5. A change opens a **modal** over the record (D-152).

## Where things open

Status: **Locked** (D-152). Brandon signed off [where things open](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-std-open) on Dec 24, 2026. Add or change: a modal. Look: a side panel. Big things and long work: a full page. The parts and their rules are in [components.md](components.md#overlays). How an address opens over a page:

- Each app's root layout has two slots, `@modal` and `@panel`. `@modal/(.)tasks/new/page.tsx` re-exports `tasks/new/page.tsx`, so the same page opens over the page it was pressed on.
- Opened by its address alone, the route's `layout.tsx` draws the page it belongs to behind it (`PageBehind`). The portal has no slots: its layouts always do this.
- A plain page whose address looks like one of these (`/visits/week` beside `/visits/[id]`) lives in a `~` folder and is listed in `lib/plain-pages.ts`; `proxy.ts` sends its address there. So does a task on Tasks, and a service log opened from its own visit's screens. `test/open-over.test.ts` fails when one is missing.

## Long-work pages

Status: **Locked** (D-131, D-152), board "Full page: a form". Only for work people do for a long time or come back to: writing a note, the special incident report, a template, signing a plan, a live crisis call:

- **Breadcrumb**, then a `PageHeader` with the task as its title ("Add individual") and one line that says what is needed now and what can wait. No header buttons.
- **One column** (`FormColumn`), 680 px at most, never two columns of sections. Sections (`FormSection`): a heading, a line that says why when that helps, then the fields; a line between sections. Two short related fields may sit side by side (`FieldPair`); everything else stacks.
- **Cancel, then the main job** at the bottom right (`FormActions`); the main job says what it does ("Add individual", "Send report"), never Submit or Save alone. On a phone each takes half the width.
- Errors: each field says its own under it, and a summary at the top links to each one when the page is long.
- The parts are `record-parts` in `@tendline/ui` (`PageCrumbs`, `RecordHeader`, `RecordColumns`, `RecordSection`, `FormColumn`, `FormSection`, `FieldPair`, `FormActions`). Each app wraps the ones that need a link once with its own `Link`.

## Step-by-step pages

Status: **Locked** (D-174). Brandon signed off [step-by-step pages](https://claude.ai/artifact/YGpnYp6KKwGyevzNBEH7hV) on Dec 29, 2026. The example is the office's Import individuals, in 4 steps, and two-step sign-in, in 3.

- **Only when the steps must go in order**, and a later step needs an earlier answer. 3 to 5 steps. Anything else is one form, in a modal or on a page, with sections.
- **Where:** short (3 steps or fewer, 4 fields or fewer a step) opens in the 460 px modal of [where things open](#where-things-open). Longer, or with a file or a table, is a full page in the app, with the sidebar and a breadcrumb.
- **Title and step:** the title, then "Step 2 of 4: Match columns". No Leave button: the sidebar and the breadcrumb leave, and they ask first when something was typed (Keep draft or Throw away). On a phone the bar has an X at its left.
- **Step line:** every step, named, in order. A done step has a tick and is a link back. The current step is outlined. A later step is grey and is not a link. In a modal the line is thin bars with the names under them; on a phone it is one thin line across the top.
- **One step, one card:** a heading with the step's name and one line that says what to do, then the fields. Only what this step needs; Tendline fills what it can and says so ("We matched 6 of 7 for you"). `gap-page` between the parts of the page.
- **Buttons** at the bottom of the card: Back at the left, with the time the draft was saved. One primary button at the right that names the next step ("Next: Check rows"). The last one names what happens ("Import 42 individuals"). On a phone, Back and Next sit side by side at the bottom, each half the width.
- **Problems:** Next is never disabled. Pressing it checks the step. A `PageNote` (`color="error"`) at the top of the step says how many things need a fix, and each one is marked at its field (D-158). Never the dark pill.
- **Drafts:** each Next saves a draft. A draft shows where the job starts, with Continue and Throw away.
- **The last step** lists every answer, with Change for each part. Change goes to that step, and its Next comes back to the last step.
- **After:** a page that says what happened, with numbers, and one or two buttons for what comes next. Never only a toast.
- **On a phone:** the whole screen, no dock. The bar holds the X, the title, "Step 2 of 3" and the red Crisis call button (D-162). A phone cannot scan its own screen, so a QR code gives way to a button that opens the app (two-step sign-in does this today).
- **Inside the sign-in frame** (two-step sign-in), the frame is already the card: the steps sit in it with no card of their own, and the end (`WizardDone bare`) has the page's heading. **No Back** on a step where going back would run a server step again (a new two-step key) or show a secret again; the done steps are then not links, and Next takes the whole width on a phone.
- The parts are `wizard-parts` in `@tendline/ui` (`WizardTitle`, `WizardSteps`, `WizardCard`, `WizardFoot`, `WizardProblems`, `WizardReview`, `WizardDone`), and their words are `wizardParts` in `@tendline/i18n`. The page keeps which step is open; a done step goes back by its address or by a function.

## Pages that fill the window

Status: **Locked** (D-134). Team messages and Tasks (D-137) are the pages that never scroll as a whole: from 1024 px they fill the window, and their own boxes scroll. Drawings: [All apps: Team messages](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-msg). Its root carries `data-fill-screen`, so the canvas drops its bottom padding to 24 px and stops scrolling (`tendline.css`).

1. The page header, then `MessagesFrame`, which takes the rest of the height: two cards side by side, a page gap (`gap-page`, 1.5rem) apart (D-142). The conversations in the left card (21rem, a find box on top), the open conversation in the right card, filling the rest. Never one card around both. Drawings: [Messages and Tasks: no card](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-nocard), row C.
2. The open conversation: its header (the picture, the name, who is in it or the person's role, and People for a group), the messages, and the box to write in at the foot, always in view.
3. A group's people open inside the conversation's card: beside the conversation from 90rem, and over it below that (`?people=1`). Never a third card.
4. Below 1024 px the list and the conversation are one screen each: the conversation has Back, its header stays under the top bar, and the box to write in stays above the dock.
5. Office and consultant app use the same parts, `@tendline/ui/messages`; each app passes only its links, server actions and dialogs.

Tasks (D-137, drawings: [All apps: Tasks](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-tk)) uses the same frame, `TasksFrame` from `@tendline/ui/tasks`:

1. The page header (the line of what is late, and New task), then two cards a page gap apart (D-142): the tasks in the left card, filling the rest, and the open task in the right card. They share the width 2 to 3, list to task (D-144): the list never under 20rem, the task never under 22rem, so a wide screen widens both. Every split page does the same: Approvals and the Time tabs (`ListAndPanel`), and the consultant app's Service logs and Incidents.
2. Above the tasks, the Show menu, Filters on Everyone's tasks, and Find a task. The tasks sit under Overdue, Today, Next 7 days and Later, and under All my tasks and Everyone's tasks (D-139) then Done this week and Done earlier; each row has the circle that marks it done, the title, who it is from or for and the individual, how it repeats, and when it is due at the end (a red badge when late). Undo shows at the foot of the list.
3. The open task: its title, where it stands and the due day, then Change day, Write and More; its notes; its facts. The note on how it went and Mark done stay at its foot.
4. Below 1024 px the list and the task are one screen each, one card at a time: the task has Back, and Mark done stays above the dock.

## Row actions

- An action in a table or list row (Edit, Remove, Invite, Change roles, Mark done, Finish draft, Record payment) is `<Button size="sm">`: the plain default button, small, in every app. One that opens a page is a `Link` with `btn btn-sm`. Never bare link text, never `variant="outline"` or `ghost`, never a primary colour. A dangerous one (Remove) opens a `ConsequenceDialog`; the row button itself stays plain. The same goes for a card's own small action (Add, Edit).
- The one exception is an icon-only control in an editor list (move up, move down, remove a field): a `ghost` square button with an `aria-label`.
- Actions sit together at the row's end, in a `flex justify-end gap-2` cell.
- In a row that opens on a click (D-64), each action button takes `row-link-over` (a dialog trigger is wrapped in `<span className="row-link-over inline-block">`).

## Section headers

A section's heading row (a record's sections, a card's title row) holds its actions at the right, `flex flex-wrap items-center justify-end gap-x-4 gap-y-1`:

- A link that goes somewhere is a text link: "See all 21", "Every version", "All contacts", "Ended", "Who opened this record". On a phone it is a 44 px tap target (`min-h-11`).
- A thing that changes data or opens a dialog is `<Button size="sm">` (or a `Link` with `btn btn-sm` when it opens the page that does it): "Edit", "Change", "Print or replace", "Add authorization", "Add". 44 px tall on a phone (`max-sm:min-h-11`).
- The button comes first, then the link, so "See all N" is at the row's end on every section (D-161).

## Key and value lists

- Record details (date of birth, address, the card code, a contact's email) are `Definitions` from `@/components/definitions`: Silica `MetadataList` on a card. Never a hand-made two-column grid.
- One style per page. A page whose lists sit in columns of different widths (the client record: Profile in the main column, Card and Service Coordinator beside it) uses `layout="stack"` on every list: the label above its value, at every width. Elsewhere the default reads its own width.
- In the two-column form the row's line runs unbroken from label to value.
- An empty value says so in a word ("None", "Not set"), muted. A hint about how to fill it goes under it in `text-sm text-secondary` (`EmptyWithHint`), never as a long right-aligned paragraph.

## Status cells

Every state in a status column is a badge, one or two words (D-62): `StateLabel` in staff, console and www, the field app's `StateLabel` in field. Its tone comes from the state:

| Tone | Badge | When |
| --- | --- | --- |
| `ok` | soft success, check icon | done, in use, approved |
| `waiting` | soft info | on its way, nothing to do yet |
| `warning` | soft warning | act soon |
| `error` | soft error | blocks work now |
| `muted` | soft neutral (grey), no icon | over, replaced, inactive, past, draft |

Never bold or plain text for a state, never a ghost badge (it reads as bold text beside a soft one), and never a second line that repeats the badge. A line under the badge may add a fact the badge does not hold (who approved it), never the state again.

## Badges

- A state: `StateLabel`.
- A count or a "New" marker: `<Badge color="primary" variant="soft">`, `size="sm"` in a tab or a title.
- A code or version: `<Badge variant="outline" className="font-mono">`.
- A badge never wraps onto a second line: `StateLabel` is `whitespace-nowrap`, `tendline.css` holds every `.badge` to one line, and no badge may ask for `whitespace-normal`. When a badge does not fit, the column gives it room: a longer neighbour (a list of counties, an address) truncates first, with its whole text in a tooltip.

## Type

- The scale is in `tendline.css` (`@theme`): `text-xs` 13 px, `text-sm` 14, `text-base` 16, `text-lg` 19, `text-xl` 23, `text-2xl` 28.
- Staff and console body text in tables and panels is `text-sm`; field and portal body text is `text-base` and `text-sm` for secondary lines.
- Never an arbitrary size (`text-[13px]`, `text-[1.25rem]`). Use the step.

## Muted text

`text-secondary` (5.3:1 on white), in every app. Never `text-base-content/70` or another opacity: it changes with the background and fails contrast on grey.

## Icons

- `size-4` beside text and in buttons, `size-5` as a row's leading icon, chevrons `size-4`.
- Icons are `aria-hidden` unless they are the only content of a control.

## Allowed arbitrary values

The test allows these, and only these, arbitrary values in app code:

- Printed card sizes in `mm` (the client card).
- Fixed heights of a map, a skeleton or a chart (`h-[420px]` and the like), and `calc(100dvh-…)` heights.
- Safe-area padding: `pb-[calc(…env(safe-area-inset-bottom))]`.
- Widths: dialog `max-w-[460px]`, `max-w-[680px]` (settings forms), `w-[200px]` (settings nav), `max-w-[80rem]` (portal reading width), `min-w-[56rem]` (day timeline).
- Grid templates (`grid-cols-[…]`) and container query sizes (`@[56rem]:`).
