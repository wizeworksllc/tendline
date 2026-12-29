# Components

Status: **Locked**. Read before building any overlay, message, form or table. Drawings for every rule are on the [Tendline Components canvas](https://claude.ai/artifact/5n5SkMtDVprD6pyjuUNPr3). If the canvas and this file disagree, this file wins and the canvas gets fixed.

Build with `@wizeworks/silicaui-react` (0.62) through `@tendline/ui`. Don't hand-roll a component Silica already has. Components take the tenant's primary colour from tokens, so never hard-code a colour. Every rule in [Do not do](do-not-do.md) still applies. Sizes, spacing, headings, tables and status cells follow [Layout](layout.md) (D-65).

## Tendline's own components

These seven live in `@tendline/ui`, built on Silica. They are what makes the product recognisable; build them once and use them everywhere they apply. Drawings: [Tendline Components](https://claude.ai/artifact/5n5SkMtDVprD6pyjuUNPr3).

### Verification strip (`VerifyStrip`)

- Four cells, always in this order: card, location, time, note. Each cell is passed, failed, missing or not yet.
- How each state looks:
  - Failed adds a corner dot, so it reads without colour.
  - Missing has a dashed outline.
- The strip is one `role="img"` with an aria-label listing all four checks. Hovering or focusing a cell shows the threshold used and the measured value.
- In tables, add a short label for the first failure ("380 m away"). On phones, use size 32 with labels under each cell.
- The strip explains, it never blocks: Approve stays enabled. Thresholds come from Settings › Visit verification.
- Used in Approvals, Visits (list, day, detail), the client Visits tab, the drawer and the consultant check-out screen.

### Units meter (`UnitsMeter`)

- How to read the bar:
  - Solid: units from approved visits.
  - Hatched: the forecast to the end date at the last 3 weeks' pace.
  - Dark tick: the authorized total.
  - If the forecast passes the total, the hatching past the tick turns amber.
- The label always states the outcome in words ("On pace: about 51 by Mar 12" or "Runs out about Mar 9").
- A timeline under the bar marks the start, today and the end date.
- The forecast needs at least 2 weeks of visits; until then, show "Not enough visits to forecast".
- Never colour the used part red. Clicking the meter opens the visits behind it.
- A compact version (6 px tall, no timeline) is used in tables and lists.

### Undo in the row (`useRowUndo()`)

- Covers reversible row actions: approve, send back, assign, archive.
- The sequence:
  1. The row turns green and says the outcome and its effect ("Approved by you · billing line released"), with an Undo button.
  2. A 3 px countdown bar runs for 8 s.
  3. Then the row collapses out of the queue, and a quiet line counts what was done.
- The server commits at once; Undo sends the reverse action. Leaving the page ends the undo window.
- Announce it with `aria-live="polite"`. With reduced motion there's no countdown bar.
- The consultant app's Tasks (TASK-02, D-98) undoes from a bar instead (`DoneBar`), because the person may be back on the list by then. It is a Silica `Alert` in the page, not a toast: it names the task. It stays until the next task is done or the person leaves Tasks, and focus goes to Undo. The API takes the undo for 10 minutes.

### Crisis mode (`CrisisFrame`)

- Starts with "Log crisis call" and ends only with "End and save".
- A graphite band runs across the top with a running timer, the client's initials, the caller, "Send a consultant" and "End call".
  - This is the only dark band in the product; never reuse it for anything else.
- The client's signed plan steps are pinned beside the form at the `text-lg` step (19 px), one step above body text. The current step is outlined, and ticked steps show "Tried at".
- Navigation is dimmed but still works. Leaving asks "Call still running. Leave anyway?"
- Notes autosave every 2 s. If the connection drops, typing continues locally and the band says so.
- The consultant app has its own frame for the person holding the phone; see "Crisis mode in the consultant app" below.
- Built as `CrisisFrame` in `@tendline/ui/crisis-frame`, with its words in `crisisFrameWords` (English and Spanish), used by the staff app's `/crisis/new`:
  - The band is `role="region"` named "Crisis call in progress", on the theme's `neutral` (graphite) token. As on the consultant canvas (CrisisCallDesktop) it starts with a still dot in the `error` colour (Silica `Status`) and "Live crisis call"; under 32 rem only the dot shows and the words are for screen readers. Then the clock (MM:SS, H:MM:SS past an hour) and "HM · caller Mother". The band runs full-bleed across the page panel with no radius at every width. The clock is a `<time>` that changes each second; a polite live line says "Call running for 4 minutes" at most once a minute. The band shows the client's initials only, never the name, because it can be read across a room, and the caller as soon as "Who called" is typed.
  - "End and save" in the band runs the screen's own save, so missing answers are named as before; the form ends with the same words. Ending the call is the normal way to finish, so it is the light default button on the band, not red. "Send a consultant" is the quieter outline button in the band's light ink. "Send a consultant" sets the follow-up to a visit and puts the cursor on "Who visits". Nothing new is sent to the server.
  - The band goes by its own width: under 56 rem it has two lines (clock, initials, the two actions; then the caller and where the typing is kept), and under 32 rem its small labels are read by screen readers only. Under 42 rem (a phone) the two actions take a row of their own, two across, each with its words; the words may wrap to two lines, and the icons go under 24 rem. No action is ever an icon alone. The caller shows beside the initials only when the band is one line (56 rem and up), and wraps there rather than being cut off. The clock is in the body font with even-width digits. It sticks under the phone bar, and at the top of the page panel from 1024 px.
  - Steps are numbered (DM Mono, muted) and ticked with a box at the end of each row; the current step (the first not ticked) has a 1 px primary line and the primary tint and says "Current step"; a ticked step says "Tried at 3:42 PM" on the reader's clock. The call saves the titles tried, not the times. The steps panel ends with "Danger to life: tell the caller to call 911."
  - Leaving (`LeaveQuestion`, also used alone by the consultant app): a link to another page opens the "Call still running. Leave anyway?" dialog with "Stay on the call" (focused) and "Leave anyway"; a new tab, a download, a jump on the page and a phone link do not ask. Closing or reloading the tab gets the browser's own question. The browser's back button is not caught.
  - Dimmed navigation: the sidebar, the dock and the phone bar's contents turn grey and drop to 85% (the words keep 4.5 to 1) and come back on hover or focus.
  - Autosave: there is no draft on the server. The staff app stores no client details in the browser: the typing stays in the screen's memory, the band says "Kept on this screen until you end the call", and ending with no connection keeps the screen as it is instead of sending.

### Crisis mode in the consultant app

Built for the person on the phone (D-97): `apps/field/components/crisis/`, `lib/crisis-call.ts` (the rules, pure) and `lib/use-crisis-draft.ts` (the draft).

- The same graphite band, words and dimmed sidebar as above, with the initials and what the caller is to them ("Caller: mother"), never a name.
- Two steps: the call, then "Save the call". The band's button is "End call", and nothing is sent until "Save call". A call the phone line already ended shows a still clock and "Next".
- **Leaving does not end the call.** The draft keeps from the first second and after every tap and every key, in IndexedDB, encrypted with the outbox's non-extractable AES-GCM key scheme, in its own database (`tendline-drafts`). Every other page shows `RunningCall`: "Call about JR, 04:12", "Still running." and "Go back". Only the person who took the call sees it on a shared device.
- Leaving asks first only when the draft cannot be kept on the device, or there is no signal to come back on.
- "Wrong person" goes back to the search. Picking another name moves the call: the clock, what is happening, what was typed and the 911 time go with it; the caller, the steps tried and who goes start again.
- A call left open for 3 hours comes back ended at the last moment it was kept, and asks for its length. A draft is dropped after 12 hours, when the call is saved, or with "Discard call".
- "Mark called" keeps when 911 was called and sets how the call ended. "Undo" takes both back. The time goes on from the call's own start, so a wrong device clock does not change it.
- Chips are Silica `Filter` items, at least 48 px high. A long name takes two lines inside its chip.

### Consequence confirm (`ConsequenceDialog`)

- Used for destructive or far-reaching actions: removing people, signing, voiding or replacing plans, changing rates or codes, suspending a tenant.
- The title is the question, with the object named. The body is a list of changes, never a paragraph.
- Each change is a bold result plus a plain detail, with a dot:
  - graphite for a main effect
  - amber for something that must be resolved
  - grey for "nothing else"
- If an effect would leave something broken, the fix goes inside the dialog (the person to assign is picked there) and the button says the action in 1 to 3 words ("Remove and assign").
- Always end with what does not change.
- The list of changes comes from the server (`GET …/impact`), never guessed in the browser.

### Sync card (`SyncCard`, `SyncButton`, `SyncNotice`)

- The consultant app's one way of saying how sending stands on the device (D-66, VISIT-11), in `@tendline/ui/sync-card`. Counts and times only, never a client.
- Four states, each a round icon on a soft tint of its token, a title and a second line:
  - All sent (success, `CloudCheck`): "All sent", "Last sent 11:42 AM", or "Nothing waiting" when nothing was ever sent from the device.
  - Waiting (warning, `CloudUpload`): "2 waiting to send", "They send by themselves when you have signal."
  - No signal (neutral, `CloudOff`): "No signal", "Since 11:20 AM · 2 saved on this device" (the count only above 0).
  - Not accepted (error, `AlertTriangle`): "1 not accepted", "Open to see why, then tell the office." Comes first, even with no signal.
- `SyncCard` is the card (the sidebar footer; under a phone's top bar). One link to Waiting to send over the whole card; a chevron only when something waits or was refused.
- `SyncButton` is the icon alone (the collapsed rail; the end of a phone's top bar): a 44 px link named by the title and line ("All sent, last sent 11:42 AM"), with a dot while something waits.
- `SyncNotice` is the card under a phone's top bar: nothing unless something waits or was refused.
- The words are `outbox.sync` in `@tendline/i18n`; the field app maps the outbox to a state in `components/sync-status.ts`.

### Arc loader (`Loader`)

- The only loading indicator: the approved "Held" mark, geometry untouched. It sits in a pale base and fills with the agency's primary colour (white on primary buttons).
- Determinate (fills to the real percentage) for uploads and exports. Indeterminate (a sweep) for other waits.
- Show it after 300 ms and keep it for at least 500 ms. Always pair it with words.
- With reduced motion the mark shows static at 60%.
- First loads of tables use skeleton rows instead.

## Overlays

| Need | Use | Rules |
| --- | --- | --- |
| Where it opens | The [where things open standard](https://claude.ai/artifact/EXJdbcZHeXRrzqtpMp3s6x#page-std-open) (D-152) | Adding or changing opens a modal with a backdrop. Looking at one thing opens a side panel with no backdrop. A big thing with parts of its own (an individual, a Regional Center, a community partner, a staff member, a customer, a referral, an incident) and long work (a plan, a course, a note, a template, a signature, a live crisis call) is a full page. The number of fields never decides it. |
| Add or change something | `FormModal` (`@tendline/ui/form-modal`), through each app's `PageModal` | 460 px (`size="short"`), 800 px, or 520 px for the Crisis call box (`size="mid" fill`: the whole screen on a phone). Its title and its foot (Cancel, then the main job) stay; the fields scroll between them. A click on the backdrop never closes it. Cancel, the X and Escape ask "Discard what you typed?" in its foot when something was typed. A sheet from the bottom on a phone. It has its own address: pressed on a page it opens over that page, and the address alone draws the page it belongs to behind it. |
| Look at one thing from a list | `SidePanel` (`@tendline/ui/side-panel`), through each app's `ViewPanel` | No backdrop: 480 px beside the list, 560 px from 1920 px, and the list narrows. The open row is marked. A click on any other record on the page, of any kind, takes the place of the open one, so Close always goes back to the page; a link inside the panel opens on top (D-172). Previous, Next and Close in its heading, its actions at its foot. Edit opens the modal on top, and saving comes back to the panel. Over the list on a tablet, the whole screen with Back on a phone. Never a form in it. |
| A short task on a page: one decision, no address of its own | `Dialog` | 460 px wide, a sheet from the bottom under 520 px (`tendline.css` sets it for every dialog and confirm; a dialog keeps its own width class, and says `w-full` so the sheet fills the screen). The title is the task as a verb ("Change lead staff"), with a line under it naming the person or thing. Cancel, then the main job, at the bottom right. Focus starts on the first field and goes back to the trigger when it closes. Escape and the X close it; a click on the backdrop never does (`disablePointerDismissal`). If anything was typed, ask "Discard changes?" before closing. Never open a dialog from a dialog. |
| A destructive or hard-to-reverse action | `ConsequenceDialog` (ours, on `AlertDialog`) | The title is the question and names the object ("Remove Tomás Reyes from this case?"). The body states the consequence. Buttons name the outcomes in 1 to 3 words ("Remove" / "Keep"), never Yes/No/OK, and never with the name inside (the title already names it). Focus starts on the safe button. For irreversible tenant-wide actions, the person types a word to confirm, plus a second operator where the spec requires one. |
| A reversible action | No confirm | Do it, then offer Undo in the row (see Undo in the row below). |
| A quick look at one row | `Drawer`, `side="right"` | 480 px, the whole screen with Back under 640 px. The list behind keeps its scroll and its open row is marked. The header holds the photo or initials, the name with its state badge, Open record (primary) and at most one more button; then sections of three items at most, each with a link to all; a footer with "1 of 132" and Previous and Next. No forms: a change opens a dialog. Don't use it for anything that needs its own URL. |
| Working through a queue, one item after another | `ListAndPanel` | The list at the left, the open item at the right, both on the page, with the item in the address (Referrals). On a phone the list, then the item on its own screen with Back. |
| A big thing with parts of its own, or long work | A full page | Breadcrumb, `PageHeader` (or the record's header), then the content. A record: tabs for its parts, a main column and a side column. Its Edit opens a modal. |
| Explaining one element, or 1 to 2 actions on it | `Popover` | Escape or a click outside closes it. Never put a form in one. |
| Naming an icon-only button | `Tooltip` | Appears after 400 ms on hover and on keyboard focus. The button still needs an `aria-label`. Never on a disabled button. Never the only place something a person needs is written. |
| The settings behind a main page | `SetUp` (`apps/staff/components/settings/set-up.tsx`) | One "Set up" button in the page header, before the page's own actions. Its menu lists each settings page by name with its one line, and only those the reader may open; with none, there is no button. A menu even for one page, so it looks the same everywhere. Which page opens what is `SET_UP` in `apps/staff/lib/settings-nav.ts` (D-147). |
| 3 to 7 secondary actions | `DropdownMenu` | Destructive items go last, in red, ending with "…" because a confirm follows. No menus inside menus. Primary actions get a visible button instead. |
| Jump to a client, page or action | `CommandPalette` via `search-palette` | Ctrl+K. Search results never show a full name the person can't see elsewhere. |

## Messages

**Dark floats, white stays (D-158).** An alert is the dark pill, a toast has the same dark look, and a note in the page is white. All three come from `packages/ui`, once for every app: each layout has `AppAlerts` around its pages and one `AlertPill` at the end of its page column, so no page draws its own. A page says what needs a look with `useAlerts` (or `PageAlerts` from the server), and what just happened with `useToast`, `useDoneToast` (a form's action answered) or `ArrivalToast` (a form saved and came to this page). ESLint refuses Silica's `Alert` anywhere but in `PageNote`. The public websites have toasts and no pill: a visitor has nothing to fix.

| Need | Use | Rules |
| --- | --- | --- |
| Something that just happened (saved, sent, an export ready) | Toast: `useToast().add()`, `useDoneToast`, `ArrivalToast` (`@tendline/ui/alerts`) | Title in the past tense and specific ("3 visits sent"). 5 s, 10 s with a button such as Undo or Open; errors stay until closed. In the bottom right corner, above the pill where there is no room beside it; at the top on phones; at most 3 at once. |
| After a release with changes for this person | `WhatsNewToast` (`@tendline/ui/whats-new`), in the staff and consultant apps | "Tendline was updated", how many changes are for them, and See changes. Once a release on each device, 10 s. Never on a crisis screen; it waits for the next page (REL-18). |
| A video uploading in this tab | `UploadToasts` (`@tendline/ui/course-builder/upload-toasts`), in the office app's and the console's layout | Stays until the video is there: lesson and course name, a progress bar, MB and minutes left, "Keep this tab open", and Open lesson. Then "Video uploaded" for 8 s. An upload that stopped, and each of the person's own after sign-in: "Your video stopped at 62%" with Finish upload, until closed. None on the lesson's own page, which says it already (LMS-06, D-119). |
| A newer version of the app is live | `UpdateReady` (`@tendline/ui/app-updated`), in every app's layout | The other toast that stays until the person acts: "A new version is ready. Finish what you are typing, then reload." with one Reload button (REL-16). The page keeps working until then, so it never reloads by itself. |
| Things on this page that need a look | `useAlerts(name, groups)`, or `PageAlerts` from the server; `ActAlerts` for the office's `ActLine` lists | One dark pill at the bottom in the middle, over the page, for all of them (D-154, D-158). Show them grows it into the list; a row opens to its facts, with a button to go there or to do it in place. It shows only what this page needs, and a home keeps its To do list instead. It can be dismissed, and comes back only when something new is in it, so an id about a count has the count in it, and never a name. Never for safety, a mistake in a form, nor a fact about the record on screen, and never on a crisis call. |
| Safety ("Nobody is on call"), a mistake in a form, a fact about what is on screen ("This plan is not final") | `PageNote` (`@tendline/ui/page-note`) | White, with the pill's shape. A red line for safety and mistakes (`color="error"`), the grey one for the rest; the colour is only on the icon. Placed where the problem is, and it cannot be dismissed. Title states the fact, the body says what to do, one link at most. After a failed submit, the error takes focus. |
| The state of one thing | `Status`, with an icon and a word | The six fixed statuses: Verified, Needs review, Missed, Note due, In progress, Scheduled. Add a new one here before using it. Use the same word in every app. |
| A category or label | `Badge` (chip) | Not clickable. If it does something, make it a button. |
| A count waiting | Count badge | Counts above 99 show "99+". |

**Badges are one word, two at most (D-62).** A badge (a `Status`, a `StateLabel` or a chip) says a state, never a sentence: "Over units", not "Goes past the authorized units". It may carry one value with it: a count, a date, an amount or a version ("Paid Dec 3", "Ends in 12 days", "Replaced by v3"). The reason in full goes in the row text, under the badge, or on the record. A word list a badge reads from has a short form next to its long one when both are needed (`terms().visitFlagShort` beside `terms().visitFlag`). `packages/i18n/test/badges.test.ts` fails the build when a badge word list holds more than two words; add a new badge list to it.

**Every toast has one look (D-120, dark since D-154, in the corner since D-158).** The same dark card as the notice pill, the upload toast too. The tokens are set again on it (`.notice-dark`), so a component inside reads as it does anywhere. A type (success, warning, error, info) colours only its icon, never the whole card. A button is at the end of the row; on a phone it goes on its own line under the words, so they are never squeezed. This is in `packages/ui/src/tokens/tendline.css`, so `useToast().add()` gets it with no class; never pass a colour or layout class in `data.className`.

**No PHI in toasts.** Toasts show on shared and projected screens: use initials and dates only. Never show a toast and a note in the page for the same thing. Errors that block work belong next to the problem, not in a toast.

## Loading and empty

- `Skeleton` on first load, shaped like the real rows. Show nothing for the first 300 ms. Once shown, keep it for at least 500 ms.
- `Loader` (the arc loader above) for uploads, exports and other waits; never a spinner.
- A busy button is disabled and says what it's doing ("Sending…").
- Set `aria-busy="true"` on the loading region. Never use a full-page spinner.
- `EmptyState` says what would appear here and when.
  - When it's empty because of a filter, offer "Clear search".
  - When loading failed, say what failed and offer Retry.
  - No illustrations, no "All caught up!", no exclamation marks.

## Forms

- Use `Field` with `FieldLabel`, `FieldDescription` and `FieldError`. A hint (`FieldDescription`, or `field-description` on a plain line) is small and muted, quieter than the label: the Tendline theme sets it (`packages/ui/src/tokens/tendline.css`), so never restyle one by hand (PLAT-08).
- Every field has a visible label above it. Mark optional fields "(optional)", not required ones with an asterisk. Never use a placeholder as the label.
- The "(optional)" mark looks the same everywhere: the label keeps its weight, the mark is muted and normal weight, never part of a bold label string. In the consultant app it is `<OptionalMark />` from `apps/field/components/optional-mark.tsx` (its word is `optional` in the field words), written inside the label: `<FieldLabel>{label} <OptionalMark /></FieldLabel>` (PLAT-08).
- Validate when the person leaves a field. Once an error shows, re-check on every keystroke. The error goes under the field and says what to do; set `aria-invalid` on the field. Keep what was typed.
- A refused save keeps every choice too. React resets a `<form action>` after each answer, and a select with a `value` then shows, and sends, its first option. The staff app's `FormDialog` holds this off; a form outside it with a controlled select calls `useKeepFields(form)` from `@tendline/ui/keep-fields` (PLAT-08).
- Choosing a control:
  - `NativeSelect` for up to about 10 fixed choices.
  - `Combobox` for long lists such as clients or staff. Show 8 results, then "Keep typing to narrow".
  - Radios for 2 to 4 choices that should all be visible.
  - `Checkbox` for any number of choices, or for a single yes/no that is saved with the form.
  - `Switch` only for a setting that applies at once, with no Save button.
- Each group of choices sits in a `fieldset` with a `legend`. The whole row is clickable and at least 40 px tall.
- Dates: use `DateField` from `@tendline/ui/date-field` (in a staff or console dialog, `DateTextField`). It wraps Silica's two date pieces and sends the day as yyyy-mm-dd under its `name`.
  - `mode="type"` is Silica's `DateInput`: a typed date the person knows, such as a birthday, the day a paper came in, or the day a payment was made. The order of month, day and year follows the person's language.
  - `mode="pick"` is Silica's `DatePicker`: a day chosen from a calendar, mostly one coming up, such as a start, a last day, a holiday or the day shown on Visits.
  - A from–to pair is two `pick` fields. Where the page follows the first day as it changes (the Visits list), the second one's `min` is that day; a dialog checks the order when it is saved.
  - Never `type="date"`: the browser's own date box looks and works differently in each browser and phone. `packages/ui/test/date-fields.test.ts` fails the build when one comes back.
  - Display dates as "Mar 2, 2027".
- `FileUpload` states the size and type limits before anyone picks a file. It shows progress, can be cancelled, and explains a rejected file in the field error. In the apps, use `FileDrop` from `@tendline/ui/file-drop`: it is `FileUpload` with the refusal said in the reader's language (Silica's own note is English only).

## Buttons

- One primary button per screen or dialog. Use secondary for the other choices, ghost for toasts and empty states, and danger only inside a confirm.
- Labels are verbs ("Approve", "Send request"), never "Submit" or "OK".
- A label is 1 to 3 words, a verb first ("Check in", "Try again", "Save miles"). Spanish may take 4 where English takes 3 ("Registrar a mano", "Llamar línea de crisis"). Never a sentence or a question, and never a name, number, date or other changing text inside a label (not "Check in at Harbor Lane Supported Living", not "Add 3 sessions"): the page already shows it, and a screen reader can get the full name from `aria-label`. A label may pick its form ("Check answer" or "Check answers"). A busy label ("Checking in…") counts the same. Any explanation goes in a muted line next to the button ("Can’t scan the card?" beside "Check in by hand", the one 4-word English label, because it is the name of the step (D-95), "You can send it again in 30 s." under a disabled "Send it again"), never inside it. `packages/ui/test/button-labels.test.ts` checks every `<Button>`, `btn` element and dialog button label in the apps and `packages/ui` against the word lists, in English and Spanish. A button looks like a button at every width: never bare link text, never bold heading text.
- Never put a display utility (`flex`, `inline-flex`, `grid`, `block`, `inline`, with or without a prefix such as `lg:`) on a button, not even with `items-center`. Silica centres the label with its own display, and a display utility drops the label to the top. To hide a button at a width, use `max-lg:hidden` (or `lg:hidden`); to make it wide, use `w-full` or `btn-block`. `packages/ui/test/button-centring.test.ts` checks every `<Button>` and every class string that holds `btn`, in every app.
- Buttons perform actions and links go to other pages; never swap the two.
- Prefer an enabled button that explains the error after a click over a disabled one. If a button must be disabled, say why next to it.
- Buttons are at least 44 px tall, or 40 px in dense tables.

## Data

- `Table`:
  - The first column is the row header (`th scope="row"`).
  - Clicking a column's name sorts, shown by an arrow and `aria-sort`; a second click turns the order around. Use `SortHead` (`@tendline/ui/list-page`, D-155). The server sorts the whole list, never one page of it. Where rows are cards there are no column names, so the search bar's menu has Sort, with the same choices.
  - Selecting rows shows a bar of bulk actions above the table.
  - 10 rows a page, and a Rows choice of 10, 25, 50 or 100, with `ListFoot` (`@tendline/ui/list-page`, D-155). A list not moved to it yet has 25 and `Pager`.
  - Wide tables scroll inside their box, never the whole page.
  - On a phone a list turns each row into a card (`stack="xl"` or wider), its name on line 1 and muted facts under it: see [Lists on a phone](layout.md#lists-on-a-phone). The numbers above it are colour tiles (`ListTiles`, [Index pages](layout.md#index-pages)).
  - Numbers are right-aligned in DM Mono.
  - Use a list for fewer than 4 rows of mixed facts. Never use a grid of cards for data that belongs in a table.
- **A row with one destination is clickable as a whole (D-64).** In a table or a list, when a row has exactly one link and it opens the record the row is about, put `row-link-host` on the row (`tr`, `ListRow`, `li`) and `row-link` on the link. The link is stretched over the row, so a click anywhere opens it, while keyboard focus, the screen-reader name, middle-click and Ctrl-click stay the link's own. The row lights on hover and while the link has focus. Never put an onClick on a row, and never wrap buttons or fields in a link. Two links to the same place count as one. A row with one main destination and other controls (a client and their next visit, a user and their "Roles" button) is clickable too: the main link takes `row-link`, and every other link or button in the row takes `row-link-over`, which lifts it above the stretched link so it still works on its own (for a dialog trigger, wrap it in `<span className="row-link-over inline-block">`). A row with no clear main destination, or whose links all point at other records (a crisis call links only to its client), keeps separate controls. A list row with no side padding gets `-mx-2 px-2 rounded-field` so the light has room.
- `Tabs`:
  - Only for different views of the same thing. Each tab has its own URL.
  - 8 tabs at most.
  - A count in a tab is the number of items, never "new".
- `Breadcrumb` on any page more than one level deep.
- `Stats`: up to 4 numbers per page. Each says what it counts and over what period, and links to the records behind it.
- `MetadataList` for pairs of labels and values about one record.
- **Lists on a page that is not a list (D-62).** On Today, a dashboard or a record's overview, a list panel shows its first 3 rows, its count in the heading ("Notes overdue · 21"), and "See all N" to a page that lists every one, with the same filter. Never "And 16 more" with nowhere to go, and never a link that only scrolls the same page. A to-do list such as Today's "Needs you" shows 5 and folds the rest under "Show N more". A line in "Needs you" never repeats a panel the same reader sees on the page.

## Tests

- `VerifyStrip`, `UnitsMeter` and `ConsequenceDialog` get unit tests for every state shown on the canvas.
- A Playwright test for each overlay checks three things: focus moves into it, Escape closes it, and focus returns to what opened it.
- Each toast type has an a11y test checking its role (`status`, or `alert` for errors).
- `pnpm check:slop` must pass.
